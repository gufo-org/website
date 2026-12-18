// The core.py parity corpus (test/fixtures/core-parity.json): fixture files
// with one mutation each, which the site's validator must judge as Gufo's
// tools/gufo/benchmarks/core.py does. scripts/check-core-parity.mjs runs them
// through both and records core.py's verdicts, upgrades and highlights in
// test/fixtures/core-parity.expected.json; test/benchmarks.test.mjs checks the
// site against that record without Python.
import fs from 'node:fs';
import path from 'node:path';
import { parseJson, readRegistry, upgradeFromV1, validateBenchmarks } from './benchmarks.mjs';

const MODELS = 'docs/internal/models';

/** Files a case names: `<fixture>/<model>`, or `<fixture>/*` for every model of the fixture. */
function filesOf(fixtures, spec) {
  const [fixture, model] = spec.split('/');
  const dir = path.join(fixtures, fixture, MODELS);
  const ids = model === '*' ? fs.readdirSync(dir).filter((id) => fs.existsSync(path.join(dir, id, 'benchmarks.json'))).sort() : [model];
  return ids.map((id) => ({ fixture, id, file: path.join(dir, id, 'benchmarks.json') }));
}

// A '/'-separated path; on a list a segment picks the element with that id, else the index.
function locate(root, pointer) {
  const parts = pointer.split('/');
  let node = root;
  for (const part of parts.slice(0, -1)) node = step(node, part, pointer);
  return [node, parts[parts.length - 1]];
}
function step(node, part, pointer) {
  if (Array.isArray(node)) {
    const found = node.find((x) => x?.id === part) ?? node[Number(part)];
    if (found === undefined) throw new Error(`${pointer}: no element ${part}`);
    return found;
  }
  if (node === null || typeof node !== 'object' || !(part in node)) throw new Error(`${pointer}: no key ${part}`);
  return node[part];
}
function apply(root, edits) {
  for (const [pointer, value] of Object.entries(edits.set ?? {})) {
    const [node, key] = locate(root, pointer);
    if (Array.isArray(node)) node[node.findIndex((x) => x?.id === key) >= 0 ? node.findIndex((x) => x?.id === key) : Number(key)] = structuredClone(value);
    else node[key] = structuredClone(value);
  }
  for (const pointer of edits.delete ?? []) {
    const [node, key] = locate(root, pointer);
    if (Array.isArray(node)) {
      const at = node.findIndex((x) => x?.id === key);
      node.splice(at >= 0 ? at : Number(key), 1);
    } else if (!(key in node)) throw new Error(`${pointer}: no key ${key}`);
    else delete node[key];
  }
  return root;
}

/**
 * Every case of the corpus as {key, doc, registry, id, extension, registryCase, highlights, mutated}.
 * An extension's subject runs gain the extension build the site asks for, a
 * rule core.py does not have.
 */
export function materialize(fixtures, corpus = JSON.parse(fs.readFileSync(path.join(fixtures, 'core-parity.json'), 'utf8'))) {
  const rawRegistry = JSON.parse(fs.readFileSync(path.join(fixtures, corpus.registry), 'utf8'));
  const out = [];
  for (const c of corpus.cases) {
    for (const { fixture, id, file } of filesOf(fixtures, c.file)) {
      const doc = parseJson(fs.readFileSync(file, 'utf8'));
      const registry = structuredClone(rawRegistry);
      apply(c.registry ? registry : doc, c);
      if (c.extension) {
        for (const run of Object.values(doc.runs ?? {})) if (doc.engines?.[run.engine]?.role === 'subject') run.extension = { name: id, version: '0.1.0', revision: 'parity' };
      }
      out.push({ key: `${c.name} :: ${fixture}/${id}`, doc, registry, id, extension: Boolean(c.extension), registryCase: Boolean(c.registry), highlights: Boolean(c.highlights), mutated: Boolean(c.set || c.delete), site: c.site });
    }
  }
  return out;
}

/** The site's verdict on a case, and its problems. */
export function siteVerdict(c) {
  try {
    const registry = readRegistry(c.registry);
    if (!c.registryCase) validateBenchmarks(c.doc, registry, { id: c.id, extension: c.extension });
    return { valid: true, problems: [] };
  } catch (error) {
    return { valid: false, problems: error.problems ?? [error.message] };
  }
}

/** Whether a case's document is a gufo-benchmarks/1 file. */
export const isV1 = (c) => c.doc?.schema === 'gufo-benchmarks/1';

/**
 * The document whose highlights a case compares: the validated one, else (an
 * invalid file, as core.py's `highlights` reads any) the file itself, upgraded when /1.
 */
export function caseDocument(c) {
  try {
    return validateBenchmarks(c.doc, readRegistry(c.registry), { id: c.id, extension: c.extension }).doc;
  } catch {
    return isV1(c) ? upgradeFromV1(c.doc) : c.doc;
  }
}

/** A /1 case's upgrade as the record keeps it: suite ids, fixed settings and retired. */
export const upgradeRecord = (doc) => doc.suites.map((s) => ({ id: s.id, fixed: s.fixed, ...(s.retired ? { retired: s.retired } : {}) }));

/** A derived highlight as the record keeps it: cells and the measured value at each. */
export const highlightRecord = (h) => ({
  suite: h.suite, metric: h.metric, label: h.label, params: h.params, ...(h.over ? { over: h.over } : {}), platform: h.platform,
  points: h.points.map((p) => ({ params: p.params, value: p.result?.metrics?.[h.metric]?.value ?? null })),
});

/** Files whose highlights and (for /1) upgrades the record keeps. */
export const recordFiles = (fixtures) => ({ highlights: filesOf(fixtures, 'gufo/*'), upgrades: filesOf(fixtures, 'gufo-v1/*') });
