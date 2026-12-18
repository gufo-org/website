#!/usr/bin/env node
// Check that scripts/lib/benchmarks.mjs and src/data/benchmarks.ts agree with
// Gufo's tools/gufo/benchmarks/core.py on the corpus in
// test/fixtures/core-parity.json, and record core.py's answers for the tests.
//
//   node scripts/check-core-parity.mjs --gufo-dir ../gufo          # compare
//   node scripts/check-core-parity.mjs --gufo-dir ../gufo --write  # and record
//
// It compares, case by case: the validity verdict (core.py `validate`, as the
// repository check runs it for in-tree files and as the extension registry
// runs it for extensions), `upgrade` of every /1 fixture, and `highlights` of
// every /2 fixture, and of each case marked "highlights"; and `upgrade` of
// every mutated /1 case. Run it after copying a new Gufo revision into
// test/fixtures/gufo, or after changing the validator. Needs python3.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { registerHooks } from 'node:module';
import path from 'node:path';
import { isDeepStrictEqual, parseArgs } from 'node:util';
import { caseDocument, highlightRecord, isV1, materialize, recordFiles, siteVerdict, upgradeRecord } from './lib/core-parity.mjs';
import { parseJson, readRegistry, upgradeFromV1, validateBenchmarks } from './lib/benchmarks.mjs';

const { values: args } = parseArgs({ options: { 'gufo-dir': { type: 'string' }, write: { type: 'boolean', default: false } } });
if (!args['gufo-dir']) throw new Error('pass --gufo-dir <a Gufo checkout>');
const core = path.resolve(args['gufo-dir'], 'tools/gufo/benchmarks/core.py');
if (!fs.existsSync(core)) throw new Error(`${core} does not exist`);

// src/data/benchmarks.ts imports the synced JSON; load it as a module.
registerHooks({
  load(url, context, next) {
    if (!url.endsWith('.json')) return next(url, context);
    return { format: 'module', source: `export default ${fs.readFileSync(new URL(url), 'utf8')};`, shortCircuit: true };
  },
});
const { profileHighlights } = await import('../src/data/benchmarks.ts');

const root = path.dirname(path.dirname(new URL(import.meta.url).pathname));
const fixtures = path.join(root, 'test/fixtures');
const corpus = JSON.parse(fs.readFileSync(path.join(fixtures, 'core-parity.json'), 'utf8'));
const cases = materialize(fixtures, corpus);
const files = recordFiles(fixtures);
const registryRaw = JSON.parse(fs.readFileSync(path.join(fixtures, corpus.registry), 'utf8'));
const read = (f) => JSON.parse(fs.readFileSync(f.file, 'utf8'));
const pick = (o, keys) => Object.fromEntries(keys.map((k) => [k, o[k]]));

// core.py as Gufo's tools import it (it reads display ratio styles from render.py).
const PYTHON = String.raw`
import json, sys
sys.path.insert(0, sys.argv[1])
from gufo.benchmarks import core
data = json.load(sys.stdin)
registry = data["registry"]
out = {"cases": {}, "upgrades": {}, "highlights": {}, "case_highlights": {}, "case_upgrades": {}}

def record(doc, reg):
    return [
        {**{k: h[k] for k in ("suite", "metric", "label", "params", "platform")}, **({"over": h["over"]} if "over" in h else {}),
         "points": [{"params": p["params"], "value": (p["result"] or {}).get("metrics", {}).get(h["metric"], {}).get("value")}
                    for p in h["points"]]}
        for h in core.highlights(doc, reg)]

for c in data["cases"]:
    if c["registryCase"]:
        problems = core.validate_registry(c["registry"])
    else:
        problems = core.validate_registry(c["registry"]) or core.validate(
            c["doc"], c["registry"], model_dir=c["id"], require_sources=not c["extension"], in_tree=not c["extension"])
        if len(problems) == 1 and "is the previous major" in problems[0]:
            # The site reads Gufo's own /1 files as core.py's readers do, through upgrade,
            # checked as /2 in-tree files except for the max_context the migration adds.
            problems = [p for p in core.validate(core.upgrade(c["doc"]), c["registry"], model_dir=c["id"], in_tree=True)
                        if not p.startswith("model.max_context: required")]
    out["cases"][c["key"]] = problems
    if c["v1"]:
        out["case_upgrades"][c["key"]] = core.upgrade(c["doc"])
    if c["highlights"]:
        out["case_highlights"][c["key"]] = record(core.upgrade(c["doc"]), c["registry"])
for key, doc in data["upgrades"].items():
    out["upgrades"][key] = core.upgrade(doc)
for key, doc in data["highlights"].items():
    out["highlights"][key] = record(doc, registry)
json.dump(out, sys.stdout)
`;
const input = {
  registry: registryRaw,
  cases: cases.map((c) => ({ ...pick(c, ['key', 'doc', 'registry', 'id', 'extension', 'registryCase', 'highlights']), v1: isV1(c) && c.mutated })),
  upgrades: Object.fromEntries(files.upgrades.map((f) => [f.id, read(f)])),
  highlights: Object.fromEntries(files.highlights.map((f) => [f.id, read(f)])),
};
const python = JSON.parse(execFileSync('python3', ['-I', '-c', PYTHON, path.resolve(args['gufo-dir'], 'tools')], { input: JSON.stringify(input), encoding: 'utf8', maxBuffer: 1 << 28, stdio: ['pipe', 'pipe', 'inherit'] }));

const failures = [];
const verdicts = {};
for (const c of cases) {
  const problems = python.cases[c.key];
  const valid = problems.length === 0;
  verdicts[c.key] = valid;
  const site = siteVerdict(c);
  if (site.valid !== valid) failures.push(`${c.key}: core.py says ${valid ? 'valid' : `invalid (${problems.join('; ')})`}, the site ${site.valid ? 'valid' : `invalid (${site.problems.join('; ')})`}`);
}

// upgrade: the whole document, value for value.
const upgrades = {};
for (const f of files.upgrades) {
  const mine = JSON.parse(JSON.stringify(upgradeFromV1(parseJson(fs.readFileSync(f.file, 'utf8')))));
  if (!isDeepStrictEqual(mine, python.upgrades[f.id])) failures.push(`upgrade ${f.fixture}/${f.id}: the site's /1 migration differs from core.upgrade`);
  upgrades[f.id] = upgradeRecord(python.upgrades[f.id]);
}

// The cases: a /1 case's upgrade, value for value, and the highlights of a case marked so.
const caseUpgrades = {};
const caseHighlights = {};
for (const c of cases) {
  if (isV1(c) && c.mutated) {
    const mine = JSON.parse(JSON.stringify(upgradeFromV1(c.doc)));
    if (!isDeepStrictEqual(mine, python.case_upgrades[c.key])) failures.push(`upgrade ${c.key}: the site's /1 migration differs from core.upgrade`);
    caseUpgrades[c.key] = upgradeRecord(python.case_upgrades[c.key]);
  }
  if (c.highlights) {
    const mine = JSON.parse(JSON.stringify(profileHighlights(caseDocument(c), readRegistry(c.registry)).map(highlightRecord)));
    if (!isDeepStrictEqual(mine, python.case_highlights[c.key])) failures.push(`highlights ${c.key}: the site derives ${JSON.stringify(mine)}, core.py ${JSON.stringify(python.case_highlights[c.key])}`);
    caseHighlights[c.key] = python.case_highlights[c.key];
  }
}

// highlights: the same cells and values, on the synced (validated) document.
const registry = readRegistry(registryRaw);
for (const f of files.highlights) {
  const { doc } = validateBenchmarks(parseJson(fs.readFileSync(f.file, 'utf8')), registry, { id: f.id });
  const mine = JSON.parse(JSON.stringify(profileHighlights(doc, registry).map(highlightRecord)));
  if (!isDeepStrictEqual(mine, python.highlights[f.id])) failures.push(`highlights ${f.fixture}/${f.id}: the site derives ${JSON.stringify(mine)}, core.py ${JSON.stringify(python.highlights[f.id])}`);
}

if (args.write) {
  const record = { gufo: fs.readFileSync(path.join(fixtures, 'gufo/REVISION'), 'utf8').trim(), verdicts, upgrades, highlights: python.highlights, caseUpgrades, caseHighlights };
  fs.writeFileSync(path.join(fixtures, 'core-parity.expected.json'), `${JSON.stringify(record, null, 1)}\n`);
}
if (failures.length) {
  console.error(failures.join('\n'));
  process.exit(1);
}
console.log(`core.py and the site agree on ${cases.length} cases, ${files.upgrades.length} upgrades and ${files.highlights.length} highlight sets${args.write ? '; recorded' : ''}`);
