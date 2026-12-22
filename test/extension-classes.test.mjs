// Model classes of the extension catalogue, as src/data/extensions.ts derives them.
// Node strips the TypeScript; the synced JSON it imports loads as a module.

import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerHooks } from 'node:module';
import test from 'node:test';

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
const { extensions, modelClasses } = await import('../src/data/extensions.ts');

test('every class is one the benchmarks registry defines, with how the catalogue knows it', () => {
  const ids = new Set(modelClasses.map((c) => c.id));
  for (const e of extensions.filter((x) => x.modelClass)) {
    assert.ok(ids.has(e.modelClass.id), `${e.key}: ${e.modelClass.id}`);
    assert.ok(['registry', 'declared', 'override', 'family', 'task', 'estimated'].includes(e.modelClass.source), e.key);
    if (e.modelClass.source === 'estimated') assert.ok(e.modelClass.note, e.key);
  }
});

test('a model without text generation is a companion or a studio model', () => {
  for (const e of extensions.filter((x) => x.providers.length && !x.providers.some((p) => p.capability === 'text')))
    assert.ok(['companion', 'studio'].includes(e.modelClass?.id), `${e.key}: ${e.modelClass?.id}`);
});

test('a build of a core model takes its class, unless its own files declare one', () => {
  const byKey = new Map(extensions.map((e) => [e.key, e]));
  for (const e of extensions) {
    const parent = e.variantOf && byKey.get(e.variantOf);
    if (!parent || parent.tier !== 'core' || !parent.modelClass || e.modelClass?.source === 'declared') continue;
    assert.equal(e.modelClass?.id, parent.modelClass.id, e.key);
  }
});

test('every registry entry takes its classes and labs from the registry', () => {
  for (const e of extensions.filter((x) => x.tier === 'community')) {
    assert.equal(e.modelClass?.source, 'registry', e.key);
    assert.ok(e.labs?.length, e.key);
    assert.deepEqual(e.classIds, [...new Set(Object.values(e.registryClasses))], e.key);
  }
});

test('every Loom override names a package and a class the catalogue knows', async () => {
  const { default: overrides } = await import('../src/data/loom-overrides.json', { with: { type: 'json' } });
  const { default: loom } = await import('../src/data/loom.json', { with: { type: 'json' } });
  const names = new Set(loom.packages.map((p) => p.name));
  const ids = new Set(modelClasses.map((c) => c.id));
  for (const [name, o] of Object.entries(overrides.packages)) {
    assert.ok(names.has(name), name);
    if (o.class) assert.ok(ids.has(o.class), `${name}: ${o.class}`);
  }
});
