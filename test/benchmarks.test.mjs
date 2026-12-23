// Checks of the benchmark validator and sync against the fixtures in
// test/fixtures: Gufo's schemas and model files without their evidence (gufo/,
// gufo-benchmarks/2; gufo-v1/, the same models before the move to /2), an
// invented speech model that exercises every result status (gufo-example/,
// still /1), and the core.py parity corpus (core-parity*.json).
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { checkSchemaFile, parseJson, platformFor, readRegistry, upgradeFromV1, validateBenchmarks, publishedSamples, SAMPLES_SCHEMA, validateSamples } from '../scripts/lib/benchmarks.mjs';
import { isV1, materialize, siteVerdict, upgradeRecord } from '../scripts/lib/core-parity.mjs';

const root = path.dirname(path.dirname(new URL(import.meta.url).pathname));
const fixtures = path.join(root, 'test/fixtures');
const json = (file) => JSON.parse(fs.readFileSync(path.join(fixtures, file), 'utf8'));
const registry = readRegistry(json('gufo/schemas/benchmark-metrics.json'));
const example = () => json('gufo-example/docs/internal/models/example-tts/benchmarks.json');
const problems = (doc, options = {}) => {
  try {
    validateBenchmarks(doc, registry, options);
    return [];
  } catch (error) {
    return error.problems ?? [error.message];
  }
};

test('fixtures validate and lose their evidence', () => {
  const { doc, warnings } = validateBenchmarks(example(), registry, { id: 'example-tts' });
  assert.ok(!JSON.stringify(doc).includes('evidence'));
  assert.deepEqual(warnings, []);
  for (const fixture of ['gufo', 'gufo-v1']) {
    for (const id of fs.readdirSync(path.join(fixtures, `${fixture}/docs/internal/models`))) {
      const out = validateBenchmarks(json(`${fixture}/docs/internal/models/${id}/benchmarks.json`), registry, { id }).doc;
      assert.equal(out.schema, 'gufo-benchmarks/2');
      assert.equal(out.model.highlights, undefined);
    }
  }
});

test('a Gufo revision still on /1 syncs with its own registry', () => {
  // The migration writes fixed.drafter, a parameter registries before /2 lack.
  const v1 = readRegistry(json('gufo-v1/schemas/benchmark-metrics.json'));
  assert.equal(v1.parameters.drafter.type, 'string');
  for (const id of fs.readdirSync(path.join(fixtures, 'gufo-v1/docs/internal/models'))) {
    validateBenchmarks(json(`gufo-v1/docs/internal/models/${id}/benchmarks.json`), v1, { id });
  }
});

test('unknown fields are ignored', () => {
  const doc = example();
  doc.future = { anything: true };
  doc.model.future = 1;
  doc.suites[0].results[0].future = 'x';
  const out = validateBenchmarks(doc, registry).doc;
  assert.equal(out.future, undefined);
  assert.equal(out.model.future, undefined);
  assert.equal(out.suites[0].results[0].future, undefined);
});

test('schema majors outside the accepted range fail', () => {
  const doc = example();
  doc.schema = 'gufo-benchmarks/3';
  assert.match(problems(doc).join(), /renders gufo-benchmarks\/2 and \/1/);
  assert.throws(() => checkSchemaFile({ properties: { schema: { const: 'gufo-benchmarks/3' } } }), /Teach/);
  assert.deepEqual(checkSchemaFile(json('gufo/schemas/benchmarks.schema.json')), ['gufo-benchmarks/2']);
  // A Gufo revision still on /1 keeps syncing until it moves.
  assert.deepEqual(checkSchemaFile(json('gufo-v1/schemas/benchmarks.schema.json')), ['gufo-benchmarks/1']);
});

test('the site agrees with core.py on the parity corpus', () => {
  // Recorded from core.py by scripts/check-core-parity.mjs, which also compares upgrades and highlights.
  const expected = json('core-parity.expected.json');
  const cases = materialize(fixtures);
  assert.deepEqual(cases.map((c) => c.key).sort(), Object.keys(expected.verdicts).sort(), 'core-parity.json changed: rerun scripts/check-core-parity.mjs --write');
  for (const c of cases) assert.equal(siteVerdict(c).valid, expected.verdicts[c.key], c.key);
  for (const [id, suites] of Object.entries(expected.upgrades)) {
    const mine = upgradeFromV1(json(`gufo-v1/docs/internal/models/${id}/benchmarks.json`));
    assert.deepEqual(upgradeRecord(mine), suites, id);
  }
  const upgraded = cases.filter((c) => isV1(c) && c.mutated);
  assert.deepEqual(upgraded.map((c) => c.key).sort(), Object.keys(expected.caseUpgrades).sort());
  for (const c of upgraded) assert.deepEqual(JSON.parse(JSON.stringify(upgradeRecord(upgradeFromV1(c.doc)))), expected.caseUpgrades[c.key], c.key);
});

test('a /1 file reads as /2: drafter suites renamed, retired or upgraded, highlights dropped', () => {
  const v1 = (id) => json(`gufo-v1/docs/internal/models/${id}/benchmarks.json`);
  const flash = validateBenchmarks(v1('qwen3.8-flash-next'), registry, { id: 'qwen3.8-flash-next' }).doc;
  const drafter = flash.suites.find((s) => s.id === 'multi-drafter');
  assert.equal(drafter.fixed.drafter, 'mtp');
  assert.deepEqual([...new Set(drafter.results.map((r) => r.params.mode))].sort(), ['ar', 'drafter']);
  assert.ok(flash.suites.some((s) => s.id === 'single-drafter-tp2'));
  const inkling = validateBenchmarks(v1('inkling-2-mini'), registry, { id: 'inkling-2-mini' }).doc;
  assert.match(inkling.suites.find((s) => s.id === 'single-dspark').retired.reason, /#1573/);
  const asr = validateBenchmarks(v1('qwen3-asr'), registry, { id: 'qwen3-asr' }).doc;
  assert.ok(asr.suites.some((s) => s.id === 'devices') && !asr.suites.some((s) => s.id === 'npu'));
  // The input is left as it was.
  const raw = v1('inkling-2-mini');
  upgradeFromV1(raw);
  assert.equal(raw.schema, 'gufo-benchmarks/1');
  assert.ok(raw.model.highlights);
});

test('/2 files keep what the comparison needs: max_context, drafter and retired reasons', () => {
  const { doc } = validateBenchmarks(json('gufo/docs/internal/models/inkling-2-mini/benchmarks.json'), registry, { id: 'inkling-2-mini' });
  assert.equal(doc.model.max_context, 1048576);
  assert.equal(doc.model.drafter, 'dflash2');
  assert.ok(doc.suites.find((s) => s.id === 'multi-dspark').retired.reason);
  assert.deepEqual(registry.profiles.llm.drafter, ['single-drafter', 'multi-drafter']);
  assert.deepEqual(registry.profiles.llm.highlights.map((h) => h.label), ['Prefill', 'Decode', 'Decode, 8 users', 'Drafter decode']);
  assert.equal(registry.profiles.llm.suites['single-ar'].context_fit.align, 4096);
});

test('invalid files report every problem', () => {
  const doc = example();
  doc.model.id = 'other';
  doc.runs[Object.keys(doc.runs)[0]].date = '2026-13-01';
  doc.suites[0].metrics.push('no_such_metric');
  doc.suites[0].results[1].params = { workload: 'sentence' };
  doc.suites[1].results[3].run = Object.keys(doc.runs)[0];
  doc.suites[3].id = 'memory-q4';
  delete doc.suites[2].results[0].metrics.load_ready_s;
  const found = problems(doc, { id: 'example-tts' }).join('\n');
  for (const expected of [/must equal its directory/, /required ISO date/, /unknown metric "no_such_metric"/, /duplicate result/, /todo results carry no run/, /load_ready_s: measured results need every suite metric/, /requires suite "memory"/]) {
    assert.match(found, expected);
  }
});

test('extension results need the extension build and no sources', () => {
  const doc = example();
  delete doc.model.sources;
  assert.match(problems(doc).join(), /model.sources/);
  assert.match(problems(doc, { extension: true }).join(), /needs its extension build/);
  for (const run of Object.values(doc.runs)) if (run.engine === 'gufo') run.extension = { name: 'x', version: '1.0.0', revision: 'abc' };
  assert.deepEqual(problems(doc, { extension: true }), []);
});

test('sync reads a local checkout and fails without the schema', () => {
  const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'bench-sync-'));
  const out = path.join(scratch, 'out.json');
  const samples = path.join(scratch, 'samples');
  const sync = (dir) => execFileSync('node', ['scripts/sync-benchmarks.mjs', '--gufo-dir', dir, '--label', 'fixture', '--out', out, '--samples', samples], { cwd: root, stdio: 'pipe' });
  sync('test/fixtures/gufo-example');
  const data = JSON.parse(fs.readFileSync(out, 'utf8'));
  assert.deepEqual(data.models.map((m) => m.model.id), ['example-tts']);
  // Samples are copied under --samples and linked from the model.
  assert.deepEqual(data.models[0].samples.map((s) => s.url), ['/benchmarks/samples/example-tts/speech.opus']);
  assert.ok(fs.existsSync(path.join(samples, 'example-tts', 'speech.opus')));
  assert.ok(!fs.readFileSync(out, 'utf8').includes('evidence'));
  assert.equal(data.gufo.ref, 'fixture');
  const empty = fs.mkdtempSync(path.join(os.tmpdir(), 'bench-empty-'));
  assert.throws(() => sync(empty), (e) => /predates the benchmark schema/.test(String(e.stderr)));
});

test('variant suites meet the profile and the committed placeholder matches the fixtures', () => {
  const out = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'bench-sync-')), 'out.json');
  execFileSync('node', ['scripts/sync-benchmarks.mjs', '--gufo-dir', 'test/fixtures/gufo', '--label', 'fixture', '--out', out, '--samples', path.join(path.dirname(out), 'samples')], { cwd: root, stdio: 'pipe' });
  const synced = JSON.parse(fs.readFileSync(out, 'utf8'));
  const q27 = synced.models.find((m) => m.model.id === 'qwen3.8-27b');
  assert.ok(q27.suites.some((s) => s.id === 'memory-q4' && s.variant === 'q4'));
  // Until the first dispatch sync replaces it, src/data/benchmarks.json is synced
  // from the Gufo revision the fixtures were copied from (test/fixtures/gufo/REVISION).
  const committed = JSON.parse(fs.readFileSync(path.join(root, 'src/data/benchmarks.json'), 'utf8'));
  if (committed.gufo.ref === fs.readFileSync(path.join(fixtures, 'gufo/REVISION'), 'utf8').trim()) {
    assert.deepEqual({ ...synced, gufo: committed.gufo }, committed);
  }
});

test('display and digits are kept, and checked', () => {
  const asr = json('gufo/docs/internal/models/qwen3-asr/benchmarks.json');
  const { doc } = validateBenchmarks(asr, registry, { id: 'qwen3-asr' });
  const npu = doc.suites.find((s) => s.id === 'devices');
  assert.deepEqual(npu.display.units, { wall_s: 'ms' });
  assert.equal(npu.display.ratio.of, 'NPU');
  assert.equal(npu.results[0].metrics.wall_s.digits, 0);
  const bad = json('gufo/docs/internal/models/qwen3-asr/benchmarks.json');
  const suite = bad.suites.find((s) => s.id === 'devices');
  suite.display.units.wall_s = 'tok/s';
  suite.display.columns = 'nope';
  suite.results[0].metrics.wall_s.digits = -1;
  const found = problems(bad, { id: 'qwen3-asr' }).join('\n');
  for (const expected of [/cannot show s as "tok\/s"/, /"nope" is not an axis/, /digits: must be a non-negative integer/]) assert.match(found, expected);
});

test('display units, axis labels and parameter digits follow the registry', () => {
  assert.equal(registry.metrics.peak_device_memory_bytes.display_unit, 'GiB');
  assert.equal(registry.parameters.audio_s.digits, 2);
  const raw = json('gufo/schemas/benchmark-metrics.json');
  raw.metrics.wall_s.display_unit = 'GiB';
  raw.parameters.transport.digits = 1;
  assert.throws(() => readRegistry(raw), (e) =>
    /wall_s\.display_unit: must be a unit "s" converts to/.test(e.problems.join('\n')) && /transport\.digits: must be a non-negative integer, on a numeric parameter/.test(e.problems.join('\n')));

  const { doc } = validateBenchmarks(json('gufo/docs/internal/models/loom/benchmarks.json'), registry, { id: 'loom' });
  assert.ok(doc.suites.some((s) => s.display?.labels?.model_variant === 'Package'));
  const bad = json('gufo/docs/internal/models/loom/benchmarks.json');
  bad.suites.find((s) => s.display?.labels).display.labels = { nope: 'X' };
  assert.match(problems(bad, { id: 'loom' }).join('\n'), /labels\.nope: must label an axis of the suite/);
});

test('unsupported results may name a run, and every run and host is referenced', () => {
  const doc = example();
  const [runKey, run] = Object.entries(doc.runs).find(([, r]) => r.engine === 'audio.cpp');
  const unsupported = doc.suites.flatMap((s) => s.results).find((r) => r.status === 'unsupported' && r.engine === 'audio.cpp');
  unsupported.run = runKey;
  assert.deepEqual(problems(doc), []);
  unsupported.run = 'missing';
  assert.match(problems(doc).join('\n'), /unsupported results need a known run/);
  const extra = example();
  extra.runs.unused = { ...run };
  extra.hosts.spare = { gpuArchitecture: 'gfx1151' };
  const found = problems(extra).join('\n');
  assert.match(found, /runs\.unused: no result references it/);
  assert.match(found, /hosts\.spare: no run references it/);
});

test('integer parameters written as floats are rejected', () => {
  const text = fs.readFileSync(path.join(fixtures, 'gufo/docs/internal/models/qwen3.8-flash-next/benchmarks.json'), 'utf8');
  const doc = parseJson(text.replace('"depth": 4096', '"depth": 4096.0').replace('"prompt_tokens": 2048', '"prompt_tokens": 2.048e3'));
  const found = problems(doc, { id: 'qwen3.8-flash-next' }).join('\n');
  assert.match(found, /params\.depth: must be a integer/);
  assert.match(found, /fixed\.prompt_tokens: must be a integer/);
  // Elsewhere a float-written whole number is an ordinary number.
  const ok = parseJson(text.replace(/"value": (\d+)\.(\d+)/, '"value": $1.0'));
  assert.deepEqual(problems(ok, { id: 'qwen3.8-flash-next' }), []);
});

test('patterns do not accept a trailing newline', () => {
  const doc = example();
  doc.model.id = 'example-tts\n';
  const run = Object.values(doc.runs)[0];
  run.date = '2026-12-01\n';
  run.patch_id = `${'a'.repeat(40)}\n`;
  doc.suites[0].id = 'single-request\n';
  const found = problems(doc).join('\n');
  for (const expected of [/model\.id: required/, /date: required ISO date/, /patch_id: must be a 40-digit/, /\.id: required key/]) assert.match(found, expected);
});

test('an invalid extension benchmarks file skips only its results', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ext-sync-'));
  const git = (cwd, ...argv) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', '-c', 'init.defaultBranch=main', ...argv], { cwd, encoding: 'utf8', stdio: 'pipe' }).trim();
  const repo = (dir, files) => {
    fs.mkdirSync(dir);
    git(dir, 'init', '-q');
    for (const [name, content] of Object.entries(files)) {
      fs.mkdirSync(path.dirname(path.join(dir, name)), { recursive: true });
      fs.writeFileSync(path.join(dir, name), content);
    }
    git(dir, 'add', '.');
    git(dir, 'commit', '-qm', 'x');
    return git(dir, 'rev-parse', 'HEAD');
  };
  repo(path.join(tmp, 'gufo'), {
    'schemas/benchmarks.schema.json': fs.readFileSync(path.join(fixtures, 'gufo/schemas/benchmarks.schema.json'), 'utf8'),
    'schemas/benchmark-metrics.json': fs.readFileSync(path.join(fixtures, 'gufo/schemas/benchmark-metrics.json'), 'utf8'),
  });
  const bench = example();
  delete bench.model.sources;
  for (const r of Object.values(bench.runs)) if (r.engine === 'gufo') r.extension = { name: 'x', version: '0.1.0', revision: 'abc' };
  const broken = structuredClone(bench);
  broken.suites[0].results[0].run = 'missing';
  const index = { schema: 1, extensions: {} };
  for (const [name, doc] of [['good', bench], ['bad', broken]]) {
    const revision = repo(path.join(tmp, name), {
      'extension.json': JSON.stringify({ name, version: '0.1.0', providers: [{ id: name, capability: 'speech_synthesis', keys: [`gguf:${name}`], model_ids: [name] }] }),
      'bench.json': JSON.stringify(doc),
    });
    index.extensions[name] = {
      description: name, homepage: 'https://example.invalid', source: path.join(tmp, name), base_model: name, quantization: ['F16'],
      drafting: [], image_input: false, license: 'MIT', releases: [{ version: '0.1.0', revision, digest: 'sha256:0', api_version: '>= 0.3.0', platforms: ['linux'], benchmarks: 'bench.json' }],
    };
  }
  fs.mkdirSync(path.join(tmp, 'registry'));
  fs.writeFileSync(path.join(tmp, 'registry/index.json'), JSON.stringify(index));
  const summary = path.join(tmp, 'summary.md');
  const out = path.join(tmp, 'registry.json');
  execFileSync('node', ['scripts/sync-extensions.mjs', '--registry', path.join(tmp, 'registry'), '--ref', 'test', '--gufo', path.join(tmp, 'gufo'), '--out', out, '--samples', path.join(tmp, 'samples')], {
    cwd: root, stdio: 'pipe', env: { ...process.env, GITHUB_STEP_SUMMARY: summary },
  });
  const synced = JSON.parse(fs.readFileSync(out, 'utf8'));
  const byName = Object.fromEntries(synced.extensions.map((e) => [e.name, e]));
  assert.ok(byName.good.benchmarks);
  assert.equal(byName.bad.benchmarks, undefined);
  assert.match(fs.readFileSync(summary, 'utf8'), /\*\*bad\*\*: benchmarks not published[\s\S]*need a known run/);
});

test('a release lists one benchmarks file per model, with the samples beside each', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ext-list-'));
  const git = (cwd, ...argv) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', '-c', 'init.defaultBranch=main', ...argv], { cwd, encoding: 'utf8', stdio: 'pipe' }).trim();
  const repo = (dir, files) => {
    fs.mkdirSync(dir);
    git(dir, 'init', '-q');
    for (const [name, content] of Object.entries(files)) {
      fs.mkdirSync(path.dirname(path.join(dir, name)), { recursive: true });
      fs.writeFileSync(path.join(dir, name), content);
    }
    git(dir, 'add', '.');
    git(dir, 'commit', '-qm', 'x');
    return git(dir, 'rev-parse', 'HEAD');
  };
  repo(path.join(tmp, 'gufo'), {
    'schemas/benchmarks.schema.json': fs.readFileSync(path.join(fixtures, 'gufo/schemas/benchmarks.schema.json'), 'utf8'),
    'schemas/benchmark-metrics.json': fs.readFileSync(path.join(fixtures, 'gufo/schemas/benchmark-metrics.json'), 'utf8'),
  });
  const doc = (id) => {
    const bench = example();
    bench.model.id = id;
    delete bench.model.sources;
    for (const r of Object.values(bench.runs)) if (r.engine === 'gufo') r.extension = { name: 'multi', version: '0.1.0', revision: 'abc' };
    return JSON.stringify(bench);
  };
  const samples = { schema: 'gufo-benchmark-samples/1', samples: [{ id: 'speech-default', kind: 'speech', title: 'Reading', audio: 'speech.opus' }] };
  const revision = repo(path.join(tmp, 'multi'), {
    'extension.json': JSON.stringify({ name: 'multi', version: '0.1.0', providers: [{ id: 'multi', capability: 'speech_synthesis', keys: ['gguf:multi'], model_ids: ['multi'] }] }),
    'docs/a/benchmarks.json': doc('multi-a'),
    'docs/b/benchmarks.json': doc('multi-b'),
    'docs/b/samples/samples.json': JSON.stringify(samples),
    'docs/b/samples/speech.opus': 'OggS',
  });
  const index = { schema: 1, extensions: { multi: {
    description: 'multi', homepage: 'https://example.invalid', source: path.join(tmp, 'multi'), base_model: 'multi', quantization: ['F16'], drafting: [], image_input: false, license: 'MIT',
    releases: [{ version: '0.1.0', revision, digest: 'sha256:0', api_version: '>= 0.3.0', platforms: ['linux'], benchmarks: ['docs/a/benchmarks.json', 'docs/b/benchmarks.json'] }],
  } } };
  fs.mkdirSync(path.join(tmp, 'registry'));
  fs.writeFileSync(path.join(tmp, 'registry/index.json'), JSON.stringify(index));
  const out = path.join(tmp, 'registry.json');
  const copied = path.join(tmp, 'samples');
  execFileSync('node', ['scripts/sync-extensions.mjs', '--registry', path.join(tmp, 'registry'), '--ref', 'test', '--gufo', path.join(tmp, 'gufo'), '--out', out, '--samples', copied], { cwd: root, stdio: 'pipe' });
  const [multi] = JSON.parse(fs.readFileSync(out, 'utf8')).extensions;
  assert.deepEqual(multi.benchmarks.map((b) => [b.path, b.model.id]), [['docs/a/benchmarks.json', 'multi-a'], ['docs/b/benchmarks.json', 'multi-b']]);
  assert.equal(multi.benchmarks[0].samples, undefined);
  assert.equal(multi.benchmarks[1].samples[0].url, '/benchmarks/extension-samples/multi/multi-b/speech.opus');
  assert.equal(fs.readFileSync(path.join(copied, 'multi/multi-b/speech.opus'), 'utf8'), 'OggS');
});

test('highlights come from the profile: /1 ones are dropped, /2 ones rejected, bad results do not crash', () => {
  const doc = example();
  doc.model.highlights[0].suite = 'nope';
  assert.deepEqual(problems(doc), []);
  const v2 = upgradeFromV1(example());
  v2.model.highlights = [];
  assert.match(problems(v2).join('\n'), /model\.highlights: removed in gufo-benchmarks\/2/);
  const broken = example();
  broken.suites[0].results = {};
  assert.match(problems(broken).join('\n'), /results: required list/);
});

test('platforms follow core.py: hosts name theirs, and a comparison stays within one', () => {
  const doc = example();
  const [hostKey] = Object.keys(doc.hosts);
  // In-tree hosts record their platform; an extension's may leave it to the fingerprint.
  delete doc.hosts[hostKey].platform;
  assert.match(problems(doc).join('\n'), /hosts\..*\.platform: required/);
  for (const run of Object.values(doc.runs)) if (run.engine === 'gufo') run.extension = { name: 'x', version: '1.0.0', revision: 'abc' };
  delete doc.model.sources;
  const { doc: out } = validateBenchmarks(doc, registry, { extension: true });
  assert.equal(out.hosts[hostKey].platform, 'Strix Halo');
  assert.equal(out.model.platform, 'Strix Halo');

  const wrong = example();
  wrong.hosts[hostKey].platform = 'Gorgon Halo';
  assert.match(problems(wrong).join('\n'), /platform: "Gorgon Halo", but the fingerprint is "Strix Halo"/);

  // The same results on a Gorgon Halo host are a second platform, not duplicates.
  const two = example();
  two.hosts.gorgon = { gpuArchitecture: 'gfx1151', cpuModel: 'AMD RYZEN AI MAX+ 495', platform: 'Gorgon Halo' };
  for (const [key, run] of Object.entries(structuredClone(two.runs))) two.runs[`${key}-gorgon`] = { ...run, host: 'gorgon' };
  for (const s of two.suites) for (const r of [...s.results]) if (r.run) s.results.push({ ...structuredClone(r), run: `${r.run}-gorgon` });
  const valid = validateBenchmarks(two, registry).doc;
  assert.equal(valid.hosts.gorgon.platform, 'Gorgon Halo');

  // A subject result compared with a reference measured on another platform fails.
  const cross = example();
  cross.hosts.gorgon = { gpuArchitecture: 'gfx1151', gpuName: 'AMD Radeon 8065S', platform: 'Gorgon Halo' };
  for (const run of Object.values(cross.runs)) if (run.engine === 'gufo') run.host = 'gorgon';
  delete cross.hosts[hostKey].platform;
  cross.hosts[hostKey].platform = 'Strix Halo';
  cross.model.platform = 'Gorgon Halo';
  const found = problems(cross).join('\n');
  assert.match(found, /the subject ran on Gorgon Halo and "audio\.cpp" on Strix Halo; compare within one platform/);
});

test('Strix Point covers the Ryzen AI 300 and 400 series', () => {
  for (const cpuModel of ['AMD Ryzen AI 9 HX 370 w/ Radeon 890M', 'AMD Ryzen AI 9 365 w/ Radeon 880M', 'AMD Ryzen AI 9 HX 470 w/ Radeon 890M', 'AMD Ryzen AI 9 465']) {
    assert.equal(platformFor({ cpuModel }), 'Strix Point', cpuModel);
  }
  assert.equal(platformFor({ cpuModel: 'AMD Ryzen AI 7 350' }), null);
});

test('a declared unsupported cell carries no run', () => {
  const doc = example();
  const cell = doc.suites.flatMap((s) => s.results).find((r) => r.status === 'unsupported' && !r.run);
  cell.declared = true;
  const out = validateBenchmarks(doc, registry).doc;
  assert.ok(out.suites.flatMap((s) => s.results).some((r) => r.declared === true));
  cell.declared = false;
  assert.match(problems(doc).join('\n'), /declared: only true, on an unsupported result without a run/);
  const measured = example();
  measured.suites[0].results.find((r) => r.status === 'measured').declared = true;
  assert.match(problems(measured).join('\n'), /declared: only true/);
});

test('a model names a class of the registry and how many machines serve it', () => {
  const classes = { 'large-moe': { label: 'Large MoE', description: 'Leaves room for companions.' } };
  const withClasses = readRegistry({ ...json('gufo/schemas/benchmark-metrics.json'), classes });
  assert.deepEqual(withClasses.classes, classes);
  const doc = { ...example(), model: { ...example().model, class: 'large-moe', max_nodes: 2 } };
  const out = validateBenchmarks(doc, withClasses, { id: 'example-tts' }).doc;
  assert.equal(out.model.class, 'large-moe');
  assert.equal(out.model.max_nodes, 2);
  const failing = (model) => {
    try { validateBenchmarks({ ...doc, model: { ...doc.model, ...model } }, withClasses, { id: 'example-tts' }); return []; } catch (error) { return error.problems; }
  };
  assert.ok(failing({ class: 'huge' }).some((p) => p.startsWith('model.class')));
  assert.ok(failing({ max_nodes: 0 }).some((p) => p.startsWith('model.max_nodes')));
  // A registry before the field has no classes, so a file naming one is rejected only there.
  assert.equal(registry.classes, undefined);
  assert.throws(() => readRegistry({ ...json('gufo/schemas/benchmark-metrics.json'), classes: { x: { label: 'X' } } }), /classes\.x/);
});

test('a Loom package file names its repository and the revision it measured', () => {
  const pkg = { repo: 'loom-fun/Example-loom', revision: 'a'.repeat(40) };
  const doc = { ...example(), model: { ...example().model, package: pkg } };
  assert.deepEqual(validateBenchmarks(doc, registry, { id: 'example-tts' }).doc.model.package, pkg);
  const failing = (value) => {
    try { validateBenchmarks({ ...doc, model: { ...doc.model, package: value } }, registry, { id: 'example-tts' }); return []; } catch (error) { return error.problems; }
  };
  for (const bad of ['loom-fun/Example-loom', { repo: 'Example-loom', revision: pkg.revision }, { ...pkg, revision: 'main' }, { ...pkg, extra: 1 }]) {
    assert.ok(failing(bad).some((p) => p.startsWith('model.package')), JSON.stringify(bad));
  }
});

test('samples manifests are checked before the site copies their files', () => {
  const manifest = {
    schema: SAMPLES_SCHEMA,
    samples: [
      { id: 'transcription', kind: 'transcription', title: 'Live', audio: 'transcription.opus', words: [{ text: 'It', t: 1.8 }] },
      { id: 'image-turbo-512x512', kind: 'image', title: '512 × 512', image: 'image-turbo-512x512.webp', width: 512, height: 512 },
    ],
  };
  assert.equal(validateSamples(manifest, 'samples.json').length, 2);
  assert.throws(() => validateSamples(manifest, 'samples.json', (name) => name !== 'transcription.opus'), /transcription\.opus is missing/);
  const bad = { schema: SAMPLES_SCHEMA, samples: [{ id: 'a', kind: 'speech', title: 'x', audio: '../a.wav', words: [{ text: 1 }] }] };
  assert.throws(() => validateSamples(bad, 'samples.json'), /\.opus file name[\s\S]*\{ text, t \}/);
});

const decisionExample = {
  id: 'receipt', kind: 'decision', set: 'standard', title: 'A receipt', input: 'See <b>this</b>.', image: 'decision-receipt.webp', media: 'A receipt.',
  questions: {
    twice: { type: 'noul', instructions: 'Charged twice?' },
    place: { type: 'choice', instructions: 'Which place?', criteria: { cafe: 'A cafe', garage: 'A garage' } },
    urgent: { type: 'score', instructions: 'How urgent?', criteria: ['Can wait', 'Today', 'Now'] },
  },
  expected: { twice: false, place: 'cafe', urgent: 2 },
  answers: { twice: { noul: 0.25 }, place: { choice: 'cafe', confidence: 0.9 }, urgent: { score: 1.4, confidence: 0.6 } },
  run: 'r',
};

test('decision examples are checked, and one without a file has no URL', () => {
  // Its own `url` is not trusted.
  const plain = { ...decisionExample, id: 'plain', image: undefined, media: undefined, url: 'javascript:alert(1)', media_type: 'image' };
  const skipped = { ...plain, id: 'voice', answers: undefined, unsupported: 'Text only.' };
  const samples = validateSamples({ schema: SAMPLES_SCHEMA, samples: [decisionExample, plain, skipped] }, 'samples.json');
  assert.deepEqual(publishedSamples(samples, '/x').map((s) => [s.url, s.media_type]), [['/x/decision-receipt.webp', 'image'], [undefined, undefined], [undefined, undefined]]);
  const failing = (edit) => {
    try { validateSamples({ schema: SAMPLES_SCHEMA, samples: [{ ...decisionExample, ...edit }] }, 'samples.json'); return ''; } catch (error) { return error.problems.join(); }
  };
  assert.match(failing({ set: 'other' }), /set: standard or custom/);
  assert.match(failing({ answers: { twice: {} } }), /answers: one for each question/);
  assert.match(failing({ unsupported: 'No.' }), /without answers/);
  assert.match(failing({ image: '../x.webp' }), /\.webp file name/);
  assert.match(failing({ audio: 'a.opus' }), /not both/);
  assert.match(failing({ questions: [] }), /questions: named/);
});
