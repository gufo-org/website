#!/usr/bin/env node
// Copy Gufo's measured benchmarks at one revision into src/data/benchmarks.json,
// which the benchmarks page reads.
//
//   node scripts/sync-benchmarks.mjs --ref <commit|branch>      # fetch gufo-org/gufo
//   node scripts/sync-benchmarks.mjs --gufo-dir ../gufo           # a local checkout
//
// It reads schemas/benchmarks.schema.json, schemas/benchmark-metrics.json and
// every docs/internal/models/<model>/benchmarks.json and
// docs/internal/loom/<package>/benchmarks.json, validates them with
// scripts/lib/benchmarks.mjs and writes the models with the metric registry.
// With --ref only those files are fetched: a depth-1, blobless, sparse checkout.
// With --gufo-dir the files are read from disk as they are; --label names the
// revision (e.g. `placeholder`), else the HEAD of a Git work tree does. The
// output has no timestamps: unchanged inputs give an unchanged file.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { BenchmarkError, CURRENT_MAJOR, checkSchemaFile, parseJson, readRegistry, validateBenchmarks, validateSamples } from './lib/benchmarks.mjs';

const { values: args } = parseArgs({
  options: {
    ref: { type: 'string' },
    'gufo-dir': { type: 'string' },
    label: { type: 'string' },
    repository: { type: 'string', default: 'https://github.com/gufo-org/gufo' },
    out: { type: 'string', default: 'src/data/benchmarks.json' },
    samples: { type: 'string', default: 'public/benchmarks/samples' },
  },
});
if (!args.ref === !args['gufo-dir']) throw new Error('pass exactly one of --ref and --gufo-dir');

const SCHEMA = 'schemas/benchmarks.schema.json';
const REGISTRY = 'schemas/benchmark-metrics.json';
// Gufo's models, then the Loom packages it measures (their files name the package in `model.package`).
const ROOTS = ['docs/internal/models', 'docs/internal/loom'];

const git = (cwd, ...argv) => execFileSync('git', argv, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] }).trim();

// The revision and its commit date, when `dir` is the top of a Git work tree.
function revisionOf(dir) {
  try {
    if (fs.realpathSync(git(dir, 'rev-parse', '--show-toplevel')) !== fs.realpathSync(dir)) return null;
    return { ref: git(dir, 'rev-parse', 'HEAD'), date: git(dir, 'show', '-s', '--format=%cs', 'HEAD') };
  } catch {
    return null;
  }
}

let root = args['gufo-dir'];
let scratch;
let gufo;
try {
  if (args.ref) {
    scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'gufo-benchmarks-'));
    root = scratch;
    git(root, 'init', '--quiet');
    git(root, 'remote', 'add', 'origin', args.repository);
    git(root, 'sparse-checkout', 'set', '--no-cone', `/${SCHEMA}`, `/${REGISTRY}`, ...ROOTS.flatMap((r) => [`/${r}/*/benchmarks.json`, `/${r}/*/BENCHMARKS.md`, `/${r}/*/samples/`]));
    git(root, 'fetch', '--quiet', '--depth', '1', '--filter=blob:none', 'origin', args.ref);
    git(root, 'checkout', '--quiet', 'FETCH_HEAD');
    gufo = revisionOf(root);
  } else {
    gufo = args.label ? { ref: args.label, date: null } : (revisionOf(root) ?? { ref: null, date: null });
  }

  const read = (file) => {
    const full = path.join(root, file);
    if (!fs.existsSync(full)) {
      throw new Error(`${file} does not exist at ${gufo.ref ?? root}: this Gufo revision predates the benchmark schema`);
    }
    try {
      return parseJson(fs.readFileSync(full, 'utf8'));
    } catch (error) {
      throw new BenchmarkError(file, [`is not valid JSON: ${error.message}`]);
    }
  };

  checkSchemaFile(read(SCHEMA), SCHEMA);
  const registry = readRegistry(read(REGISTRY), REGISTRY);

  // Each entry is a model's directory under one of ROOTS; the directory names the model.
  const dirsOf = (base) =>
    fs.existsSync(path.join(root, base))
      ? fs.readdirSync(path.join(root, base), { withFileTypes: true })
          .filter((d) => (d.isDirectory() || d.isSymbolicLink()) && fs.existsSync(path.join(root, base, d.name, 'benchmarks.json')))
          .map((d) => ({ id: d.name, dir: `${base}/${d.name}` }))
          .sort((a, b) => a.id.localeCompare(b.id))
      : [];
  const dirs = ROOTS.flatMap(dirsOf);
  if (!dirsOf(ROOTS[0]).length) throw new Error(`no ${ROOTS[0]}/*/benchmarks.json at ${gufo.ref ?? root}`);
  const seen = new Map();
  for (const { id, dir } of dirs) {
    if (seen.has(id)) throw new Error(`${dir} and ${seen.get(id)} share the model id ${id}`);
    seen.set(id, dir);
  }

  // Each model's samples are copied under --samples, replacing what an older sync left.
  fs.rmSync(args.samples, { recursive: true, force: true });
  const samplesOf = (id, base) => {
    const dir = path.join(root, base, 'samples');
    const file = `${base}/samples/samples.json`;
    if (!fs.existsSync(path.join(dir, 'samples.json'))) return undefined;
    const samples = validateSamples(read(file), file, (name) => fs.existsSync(path.join(dir, name)));
    const target = path.join(args.samples, id);
    fs.mkdirSync(target, { recursive: true });
    return samples.map(({ audio, image, ...sample }) => {
      const name = audio ?? image;
      fs.copyFileSync(path.join(dir, name), path.join(target, name));
      return { ...sample, url: `/benchmarks/samples/${id}/${name}` };
    });
  };

  // Collect every file's problems before failing, so one run lists them all.
  const models = [];
  const failures = [];
  const warnings = [];
  for (const { id, dir } of dirs) {
    const file = `${dir}/benchmarks.json`;
    try {
      const result = validateBenchmarks(read(file), registry, { file, id });
      warnings.push(...result.warnings);
      const doc = `${dir}/BENCHMARKS.md`;
      const samples = samplesOf(id, dir);
      models.push({ ...result.doc, doc: fs.existsSync(path.join(root, doc)) ? doc : null, ...(samples ? { samples } : {}) });
    } catch (error) {
      if (!(error instanceof BenchmarkError)) throw error;
      failures.push(error.message);
    }
  }
  for (const w of warnings) console.warn(`warning: ${w}`);
  if (failures.length) {
    console.error(failures.join('\n'));
    process.exit(1);
  }

  const out = {
    gufo: { repository: 'gufo-org/gufo', ref: gufo.ref, date: gufo.date },
    schema: `gufo-benchmarks/${CURRENT_MAJOR}`,
    registry,
    models,
  };
  fs.writeFileSync(args.out, `${JSON.stringify(out, null, 2)}\n`);
  console.log(`Wrote ${models.length} models from gufo ${gufo.ref ?? root} to ${args.out}`);
} finally {
  if (scratch) fs.rmSync(scratch, { recursive: true, force: true });
}
