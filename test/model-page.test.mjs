// Model pages as src/data/benchmarks.ts derives them from a validated file.
// Node strips the TypeScript; the synced JSON it imports loads as a module.

import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerHooks } from 'node:module';
import path from 'node:path';
import test from 'node:test';
import { readRegistry, validateBenchmarks } from '../scripts/lib/benchmarks.mjs';

registerHooks({
  load(url, context, next) {
    if (!url.endsWith('.json')) return next(url, context);
    return { format: 'module', source: `export default ${fs.readFileSync(new URL(url), 'utf8')};`, shortCircuit: true };
  },
});
const { deriveModel } = await import('../src/data/benchmarks.ts');

const fixtures = path.join(path.dirname(path.dirname(new URL(import.meta.url).pathname)), 'test/fixtures');
const json = (file) => JSON.parse(fs.readFileSync(path.join(fixtures, file), 'utf8'));
const registry = readRegistry(json('gufo/schemas/benchmark-metrics.json'));
const example = () => json('gufo-example/docs/internal/models/example-tts/benchmarks.json');

// The example measured on Strix Halo on 2026-12-01, and again on a Strix Point host on 2026-12-09.
function withStrixPoint() {
  const doc = example();
  doc.hosts.point = { gpuArchitecture: 'gfx1150', cpuModel: 'AMD Ryzen AI 9 HX 470 w/ Radeon 890M', platform: 'Strix Point' };
  for (const [key, run] of Object.entries(structuredClone(doc.runs))) doc.runs[`${key}-point`] = { ...run, host: 'point', date: '2026-12-09' };
  for (const s of doc.suites) for (const r of [...s.results]) if (r.run) s.results.push({ ...structuredClone(r), run: `${r.run}-point` });
  return doc;
}

test('the measured date comes from the default platform', () => {
  const model = (doc) => deriveModel(validateBenchmarks(doc, registry).doc, registry);
  assert.equal(model(example()).measured, 'December 1, 2026');
  assert.equal(model(withStrixPoint()).measured, 'December 1, 2026');

  const point = withStrixPoint();
  point.model.platform = 'Strix Point';
  assert.equal(model(point).measured, 'December 9, 2026');

  // A default platform without runs falls back to every run.
  const gorgon = withStrixPoint();
  gorgon.model.platform = 'Gorgon Halo';
  for (const h of gorgon.model.highlights) h.platform = 'Strix Point';
  assert.equal(model(gorgon).measured, 'December 9, 2026');
});
