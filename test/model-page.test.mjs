// Model pages as src/data/benchmarks.ts derives them from a validated file.
// Node strips the TypeScript; the synced JSON it imports loads as a module.

import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerHooks } from 'node:module';
import path from 'node:path';
import test from 'node:test';
import { readRegistry, registryFor, validateBenchmarks } from '../scripts/lib/benchmarks.mjs';
import { caseDocument, highlightRecord, materialize } from '../scripts/lib/core-parity.mjs';

registerHooks({
  // Site modules import each other without an extension, as Vite resolves them.
  resolve(specifier, context, next) {
    try {
      return next(specifier, context);
    } catch (error) {
      if (!specifier.startsWith('.') || /\.\w+$/.test(specifier)) throw error;
      return next(`${specifier}.ts`, context);
    }
  },
  load(url, context, next) {
    if (!url.endsWith('.json')) return next(url, context);
    return { format: 'module', source: `export default ${fs.readFileSync(new URL(url), 'utf8')};`, shortCircuit: true };
  },
});
const { modalitiesOf, compareSets, deriveModel, modelSlug, profileHighlights, withHeadlines } = await import('../src/data/benchmarks.ts');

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
  assert.equal(model(gorgon).measured, 'December 9, 2026');
});

// Gufo's own models at the fixture revision (gufo-benchmarks/2).
const models = Object.fromEntries(
  fs.readdirSync(path.join(fixtures, 'gufo/docs/internal/models')).map((id) => {
    const doc = validateBenchmarks(json(`gufo/docs/internal/models/${id}/benchmarks.json`), registry, { id }).doc;
    return [id, { doc, model: deriveModel(doc, registry) }];
  }),
);

test('highlights derive from the profile as core.py derives them', () => {
  const expected = json('core-parity.expected.json').highlights;
  for (const [id, { doc }] of Object.entries(models)) {
    const mine = profileHighlights(doc, registry).map((h) => ({
      suite: h.suite, metric: h.metric, label: h.label, params: h.params, ...(h.over ? { over: h.over } : {}), platform: h.platform,
      points: h.points.map((p) => ({ params: p.params, value: p.result?.metrics?.[h.metric]?.value ?? null })),
    }));
    assert.deepEqual(mine, expected[id], id);
  }
});

test('models of one category show the same cards and canonical suites, in the same order', () => {
  const byCategory = {};
  for (const { doc, model } of Object.values(models)) (byCategory[doc.model.category] ??= []).push(model);
  for (const [category, list] of Object.entries(byCategory)) {
    const profile = registry.profiles[category];
    for (const m of list) {
      assert.deepEqual(m.highlights.map((h) => h.label), (profile.highlights ?? []).map((h) => h.label), `${m.id} cards`);
      // Canonical suites first, in profile order (a variant suite under its base id); then the others; retired last.
      const base = (v) => Object.keys(profile.suites).find((id) => v.id === id || v.id.startsWith(`${id}-`));
      const canonical = m.views.filter((v) => v.group === 'canonical').map(base);
      assert.deepEqual([...new Set(canonical)], Object.keys(profile.suites), `${m.id} suites`);
      const groups = m.views.map((v) => v.group);
      assert.deepEqual(groups, [...groups].sort((a, b) => ['canonical', 'other', 'retired'].indexOf(a) - ['canonical', 'other', 'retired'].indexOf(b)), `${m.id} order`);
    }
  }
});

test('LLM cards draw the depth curves, with unmeasured depths as gaps', () => {
  const flash = models['qwen3.8-flash-next'].model;
  const [prefill, decode, users, drafter] = flash.highlights;
  // 262,144-token context: 4K to 128K (depth 0 is not run), then the deepest 4,096-aligned depth that fits pp2048 + tg128.
  assert.deepEqual(prefill.curve.points.map((p) => p.label), ['4K', '8K', '16K', '32K', '64K', '128K', '252K']);
  assert.equal(prefill.value, '1,727.95 tok/s');
  assert.equal(prefill.at, 'at depth 4K');
  assert.equal(prefill.curve.points.at(-1).value, null);
  assert.match(prefill.curve.points.at(-1).tip, /258,048: not measured yet/);
  assert.match(prefill.note, /1 of 7 not measured yet/);
  assert.ok(decode.curve && !decode.pending);
  assert.equal(users.curve, undefined);
  assert.match(users.note, /llama\.cpp .* \+\d/);
  // It serves DFlash2, not yet measured; its MTP suites are outside the comparison.
  assert.match(drafter.note, /^dflash2 · mixed · 7 of 7 not measured yet$/);
  assert.ok(drafter.pending);

  // Inkling serves DFlash2, measured nowhere yet; its DSpark suites are history.
  const inkling = models['inkling-2-mini'].model;
  const card = inkling.highlights.find((h) => h.label === 'Drafter decode');
  assert.ok(card.pending && card.curve.points.every((p) => p.value === null));
  assert.equal(card.value, 'Not measured yet');
  const retired = inkling.views.filter((v) => v.group === 'retired');
  assert.deepEqual(retired.map((v) => v.id), ['single-dspark', 'multi-dspark']);
  assert.ok(retired.every((v) => /#1573/.test(v.retired) && v.kicker === 'Retired'));
  assert.ok(!inkling.views.some((v) => v.group !== 'retired' && /dspark/.test(v.id)));

  // Loom serves no drafter and has no measurements: placeholders, not missing cards.
  const loom = models.loom.model;
  assert.deepEqual(loom.highlights.map((h) => h.value), ['Not measured yet', 'Not measured yet', 'Not measured yet', 'No drafter served']);
  assert.equal(loom.views.find((v) => v.id === 'single-drafter').kicker, 'No drafter served');
});

test('a model that serves a drafter shows its headline numbers with it', () => {
  const cases = materialize(fixtures).filter((c) => c.name?.startsWith('drafted') || c.key.startsWith('drafted highlights'));
  const [served, none] = ['qwen4-35b-a3b', 'loom'].map((id) => cases.find((c) => c.id === id));
  const drafted = readRegistry(served.registry);
  const cards = (c, registry) => deriveModel(caseDocument(c), registry).highlights;
  assert.deepEqual(cards(served, drafted).map((h) => [h.label, h.drafter]), [['Prefill', 'DFlash2'], ['Decode', 'DFlash2'], ['Decode, 8 users', 'DFlash2']]);
  assert.ok(cards(served, drafted).every((h) => /^UD-Q4_K_XL · dflash2/.test(h.note)), 'the default variant, with the drafter');
  assert.deepEqual(cards(none, drafted).map((h) => h.drafter), [null, null, null]);
  // An extension's older registry takes the site's headline numbers, unless it lacks their suites.
  const older = readRegistry(json('gufo/schemas/benchmark-metrics.json'));
  assert.equal(older.profiles.llm.highlights.length, 4);
  assert.deepEqual(withHeadlines(older, drafted).profiles.llm.highlights, drafted.profiles.llm.highlights);
  delete older.profiles.llm.suites['multi-drafter'];
  assert.equal(withHeadlines(older, drafted).profiles.llm.highlights.length, 4);
});

test('canonical cells without a result read as not measured yet in the tables', () => {
  const view = models['qwen3.8-flash-next'].model.views.find((v) => v.id === 'single-ar');
  const row = view.table.rows.find((r) => r[0].text === '258,048');
  assert.ok(row, 'the 258,048 ceiling has a row');
  assert.equal(row[1].text, 'Not measured yet');
  // A measured depth outside the grid stays.
  assert.ok(view.table.rows.some((r) => r[0].text === '12,288'));
  assert.ok(!view.table.rows.flat().some((c) => c.text === 'TODO'));
});

test('extension results get the same cards from the registry part they carry', () => {
  const doc = example();
  delete doc.model.sources;
  for (const run of Object.values(doc.runs)) if (run.engine === 'gufo') run.extension = { name: 'x', version: '1.0.0', revision: 'abc' };
  const valid = validateBenchmarks(doc, registry, { extension: true }).doc;
  const carried = registryFor(valid, registry);
  assert.deepEqual(carried.profiles.tts.highlights, registry.profiles.tts.highlights);
  const model = deriveModel(valid, carried);
  assert.deepEqual(model.highlights.map((h) => h.label), registry.profiles.tts.highlights.map((h) => h.label));
  assert.deepEqual(model.highlights, deriveModel(valid, registry).highlights);
});

test('highlights of the parity cases match core.py', () => {
  // Recorded from core.py by scripts/check-core-parity.mjs.
  const expected = json('core-parity.expected.json').caseHighlights;
  const cases = materialize(fixtures).filter((c) => c.highlights);
  assert.deepEqual(cases.map((c) => c.key).sort(), Object.keys(expected).sort());
  for (const c of cases) {
    const mine = JSON.parse(JSON.stringify(profileHighlights(caseDocument(c), readRegistry(c.registry)).map(highlightRecord)));
    assert.deepEqual(mine, expected[c.key], c.key);
  }
});

test('a model page splits its suites into benchmark, mode and variant', () => {
  const qwen4 = models['qwen4-35b-a3b'].model;
  const facet = (id) => qwen4.views.find((v) => v.id === id).facet;
  assert.deepEqual(facet('single-ar-q8'), { base: 'Single user', option: 'Autoregressive', variant: 'UD-Q8_K_XL', nodes: '1' });
  // A canonical drafter suite names the drafter it holds; another drafter's suite keeps its own name.
  assert.deepEqual(facet('single-drafter-q4'), { base: 'Single user', option: 'DFlash2 drafter', variant: 'UD-Q4_K_XL', nodes: '1' });
  assert.equal(facet('multi-drafter-mtp-q4').option, 'MTP drafter');
  assert.deepEqual(facet('loading'), { base: 'Loading time', option: '', variant: '', nodes: '1' });
  // A tensor-parallel suite is its one-node sibling's choice, on the most nodes it ran.
  const flash = models['qwen3.8-flash-next'].model;
  const tp = flash.views.find((v) => v.id === 'single-ar-tp2');
  if (tp) assert.deepEqual(tp.facet, { ...flash.views.find((v) => v.id === 'single-ar').facet, nodes: '2' });
  // Every suite is reachable: no two share all three choices.
  for (const { model } of Object.values(models)) {
    const keys = model.views.map((v) => JSON.stringify(v.facet));
    assert.equal(new Set(keys).size, keys.length, model.id);
  }
  // Retired suites say so; placeholders read as the canonical title, not the id.
  assert.equal(models['inkling-2-mini'].model.views.find((v) => v.id === 'single-dspark').facet.option, 'DSpark, retired');
  assert.deepEqual(models.loom.model.views.find((v) => v.id === 'single-drafter').facet, { base: 'Single user', option: 'Drafter', variant: '', nodes: '1' });
});

test('slugs read as path segments, never as file extensions', () => {
  assert.equal(modelSlug('qwen3.8-27b'), 'qwen3-8-27b');
  assert.equal(models['qwen3.8-27b'].model.slug, 'qwen3-8-27b');
  for (const { model } of Object.values(models)) assert.match(model.slug, /^[a-z0-9-]+$/);
});

test('cards carry raw values on one scale, with the reference at the same cell', () => {
  const users = models['qwen3.8-flash-next'].model.highlights.find((h) => h.label === 'Decode, 8 users');
  assert.equal(typeof users.raw, 'number');
  assert.equal(users.better, 'higher');
  assert.equal(users.reference.engine, 'llama.cpp');
  assert.equal(typeof users.reference.raw, 'number');
  const prefill = models['qwen3.8-flash-next'].model.highlights[0];
  assert.equal(prefill.raw, prefill.curve.points.find((p) => p.raw !== null).raw);
  assert.ok(prefill.curve.points.some((p) => typeof p.refRaw === 'number'));
});

test('models of one category compare at the canonical cells', () => {
  const docs = Object.values(models).map(({ doc }) => doc);
  const sets = compareSets(docs, registry, 'llm');
  const single = sets.find((s) => s.id === 'single-ar');
  assert.equal(single.title, 'Single user, autoregressive');
  const [prefill] = single.facets[0].charts;
  assert.equal(prefill.type, 'line');
  assert.equal(prefill.yTitle, 'Prefill (tok/s)');
  // Gufo does not run the canonical suites at depth 0: the axis starts past it.
  assert.equal(prefill.labels[0], '4,096');
  // One series per model with a value, keyed by model; at least two to compare.
  assert.ok(prefill.series.length >= 2);
  assert.ok(prefill.series.every((s) => docs.some((d) => d.model.id === s.key)));
  assert.equal(new Set(prefill.series.map((s) => s.color)).size, prefill.series.length);
  // Depths past a model's context are no cell of it: its line runs past them.
  const loomless = prefill.series.find((s) => s.skip);
  if (loomless) assert.equal(loomless.skip.length, prefill.labels.length);
  // A drafter suite splits by its other axes.
  assert.deepEqual(sets.find((s) => s.id === 'single-drafter').facets.map((f) => f.label), ['mixed', 'repetitive']);
  // Suites pick as a model page does: what they measure, then how, then each other axis.
  assert.deepEqual(sets.map((s) => [s.base, s.option]), [
    ['Single user', 'Autoregressive'], ['Single user', 'Drafter'], ['Multiple users', 'Autoregressive'], ['Multiple users', 'Drafter'], ['Loading time', ''], ['Memory occupation', ''],
  ]);
  // A drafter suite's autoregressive cells are its baseline, left to the autoregressive suite.
  const multi = sets.find((s) => s.id === 'multi-drafter');
  assert.deepEqual(multi.axes, [{ id: 'workload', label: 'Workload', values: ['Mixed', 'Repetitive'] }]);
  assert.deepEqual(multi.facets.filter((f) => f.nodes === 1).map((f) => f.cell), [{ workload: 'Mixed' }, { workload: 'Repetitive' }]);
  // Canonical suites run on one node; a chart group on more draws the models' tensor-parallel suites.
  for (const f of sets.flatMap((s) => s.facets.filter((x) => x.nodes > 1))) assert.ok(f.charts.every((c) => c.series.length >= 2));
  // Suites without a numeric axis draw bars per cell.
  assert.equal(sets.find((s) => s.id === 'memory').facets[0].charts[0].type, 'bar');
  // A category of one model still draws its own charts, one series each.
  const alone = compareSets(docs, registry, 'tts');
  assert.ok(alone.length > 0);
  assert.ok(alone.every((set) => set.facets.every((f) => f.charts.every((c) => c.series.length === 1))));
});

test('speech, audio, visual, embedding and reranking categories have a tab each', () => {
  const docs = Object.values(models).map(({ doc }) => doc);
  const classes = modalitiesOf(Object.values(models).map(({ model }) => model), docs, registry);
  const present = new Set(docs.map((d) => d.model.category));
  const category = { text: 'llm', reranking: 'reranker' };
  const expected = ['text', 'asr', 'tts', 'music', 'image', 'video', '3d', 'embedding', 'reranking', 'decision'].filter((id) => present.has(category[id] ?? id));
  assert.deepEqual(classes.map((c) => c.id), expected);
  assert.equal(classes.reduce((n, c) => n + c.count, 0), docs.length);
  for (const c of classes) assert.equal(c.categories.length, 1, c.id);
});

test('extension results join their category, marked as reported by the extension', async () => {
  const { catalog, benchmarkModalities, extensionBenchmarkPath } = await import('../src/data/benchmark-catalog.ts');
  const reported = catalog.filter((m) => m.extension);
  for (const m of reported) {
    // Their own ids and pages, apart from Gufo's models.
    assert.ok(m.id.endsWith('-extension'), m.id);
    // An extension that publishes several models links to the first one's page.
    const first = reported.find((o) => o.extension.name === m.extension.name);
    assert.equal(extensionBenchmarkPath(m.extension.name), `/benchmarks/${first.slug}`);
    const category = benchmarkModalities.flatMap((c) => c.categories).find((c) => c.id === m.categoryId);
    assert.ok(category.models.includes(m));
    // Gufo's own models come first; every series that draws the extension says so.
    assert.ok(category.models.indexOf(m) >= category.models.filter((x) => !x.extension).length);
    const series = category.compare.flatMap((s) => s.facets.flatMap((f) => f.charts.flatMap((c) => c.series))).filter((s) => s.key === m.id);
    assert.ok(series.every((s) => s.label.endsWith('(extension)')));
  }
  assert.equal(extensionBenchmarkPath('no-such-extension'), undefined);
});

test('generated speech captions show the input, timed by the words heard', async () => {
  const { alignWords } = await import('../src/data/benchmarks.ts');
  const heard = [{ text: 'Guppo', t: 0.5 }, { text: 'runs', t: 0.9 }, { text: 'speech', t: 1.2 }, { text: 'models.', t: 1.6 }];
  assert.deepEqual(alignWords('Gufo runs speech models.', heard), [
    { text: 'Gufo', t: 0.5 }, { text: 'runs', t: 0.9 }, { text: 'speech', t: 1.2 }, { text: 'models.', t: 1.6 },
  ]);
  assert.deepEqual(alignWords('One two', []).map((w) => w.t), [0, 0]);
  // A dropped word takes the next heard time; a trailing one the last.
  assert.deepEqual(alignWords('a b c d', [{ text: 'a', t: 1 }, { text: 'c', t: 3 }]).map((w) => w.t), [1, 3, 3, 3]);
});

test("a model's other variants carry their own highlights, the default variant left out", () => {
  for (const { doc, model } of Object.values(models)) {
    const keys = Object.keys(doc.model.variants ?? {});
    if (keys.length < 2) {
      assert.deepEqual(model.variants, [], model.id);
      continue;
    }
    const preferred = doc.model.default_variant && keys.includes(doc.model.default_variant) ? doc.model.default_variant : keys[0];
    assert.equal(model.variantLabel, doc.model.variants[preferred].label.replace(/`/g, ''), model.id);
    for (const v of model.variants) {
      assert.ok(keys.includes(v.key) && v.key !== preferred, `${model.id} ${v.key}`);
      assert.equal(v.highlights.length, model.highlights.length, `${model.id} ${v.key}`);
      assert.ok(v.highlights.some((h) => !h.pending), `${model.id} ${v.key}`);
    }
  }
});

test('a category lists each hardware its models have results on, in machine order, with those models only', async () => {
  const { benchmarkModalities } = await import('../src/data/benchmark-catalog.ts');
  const { PLATFORMS } = await import('../src/data/benchmarks.ts');
  for (const cat of benchmarkModalities.flatMap((c) => c.categories)) {
    const order = cat.platforms.map((p) => p.platform);
    assert.deepEqual(order, [...order].sort((a, b) => PLATFORMS.indexOf(a) - PLATFORMS.indexOf(b)), cat.id);
    for (const p of cat.platforms) {
      assert.ok(p.models.length > 0, `${cat.id} ${p.platform}`);
      for (const m of p.models) {
        assert.ok(m.platforms.includes(p.platform), `${m.id} on ${p.platform}`);
        assert.equal(m.highlights, m.onPlatform[p.platform].highlights, `${m.id} on ${p.platform}`);
      }
    }
  }
});

test('decision answers read in words, and match by the documented rules', async () => {
  const { exampleAnswers } = await import('../src/data/benchmarks.ts');
  const sample = {
    id: 'a', kind: 'decision', title: 'A', set: 'custom', input: 'x',
    questions: {
      no: { type: 'noul', instructions: 'Is it?' }, pick: { type: 'choice', criteria: { a: 'First', b: 'Second' } },
      level: { type: 'score', instructions: 'How much?', criteria: ['Low', 'Mid', 'High'] }, box: { type: 'boxes' },
    },
    expected: { no: false, pick: 'a', level: 2 },
    answers: { no: { noul: 0.25 }, pick: { choice: 'b', confidence: 0.7 }, level: { score: 1.766, confidence: 0.8 }, box: { boxes: [] } },
  };
  assert.deepEqual(exampleAnswers(sample).map((a) => [a.question, a.answer, a.probability, a.match, a.expected]), [
    ['Is it?', 'No', 0.75, true, 'No'], ['pick', 'Second', 0.7, false, 'First'], ['How much?', 'High', 0.8, true, 'High'], ['box', '{"boxes":[]}', undefined, undefined, undefined],
  ]);
  // Malformed answers are printed, not trusted.
  assert.equal(exampleAnswers({ ...sample, answers: { no: null } })[0].answer, 'null');
});
