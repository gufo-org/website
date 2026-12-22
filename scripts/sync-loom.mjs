#!/usr/bin/env node
// Writes src/data/loom.json: the Loom text packages loom-fun publishes on
// Hugging Face, which Gufo's core `loom` extension serves. Gufo installs them
// with `gufo model install loom-fun/<name>`; they are models, not extensions,
// so they never enter the extension registry.
//
// For the catalogue's model class and lab, each package's `base_model` is read
// on Hugging Face, and its own `base_model` after it, back to the original:
// the first repository with a parameter count (GGUF or safetensors metadata)
// gives `params` and `architecture`, and the nearest organization that is not
// a converter or quantizer `lab`.
// Mistakes are corrected by hand in src/data/loom-overrides.json.
//
//   node scripts/sync-loom.mjs [--out src/data/loom.json]
import fs from 'node:fs';
import path from 'node:path';

const AUTHOR = 'loom-fun';
const API = `https://huggingface.co/api/models?author=${AUTHOR}&limit=1000&full=true&cardData=true`;
// Gufo serves text packages only: image, video and audio generation packages are left out.
const UNSERVED = new Set(['text-to-image', 'image-to-image', 'text-to-video', 'image-to-video', 'audio-generation', 'text-to-audio']);
// Tags the catalogue reads: drafters, hardware and image input.
const KEPT = /^(dflash|dspark|mtp|vision|strix-halo|gorgon-halo|radeon-r9700|gfx\d+[a-z0-9-]*)$/;

const args = process.argv.slice(2);
const out = args.includes('--out') ? args[args.indexOf('--out') + 1] : 'src/data/loom.json';

const headers = { 'User-Agent': 'gufo-website-sync' };
const response = await fetch(API, { headers });
if (!response.ok) throw new Error(`${API}: HTTP ${response.status}`);
const models = await response.json();

// Organizations that convert or quantize other labs' models: never a package's lab.
const CONVERTERS = new Set(['unsloth', 'bartowski', 'ggml-org', 'lmstudio-community', 'mradermacher', 'turboderp', 'loom-fun', 'aessedai', 'xylolabs', 'angelslim', 'atomicchat', 'amd', 'rippertnt']);
const firstBase = (card) => (Array.isArray(card?.base_model) ? card.base_model[0] : card?.base_model) ?? null;
const cache = new Map();
async function info(id) {
  if (!cache.has(id)) {
    const r = await fetch(`https://huggingface.co/api/models/${id}`, { headers });
    cache.set(id, r.ok ? await r.json() : null);
  }
  return cache.get(id);
}
/** Parameters, architecture and lab of the model a package names, following `base_model` back at most four steps. */
async function origin(id) {
  let params = null, architecture = null, lab = null;
  for (let step = 0; id && step < 4; step++) {
    const m = await info(id);
    if (!m) break;
    params ??= m.gguf?.total ?? m.safetensors?.total ?? null;
    architecture ??= m.gguf?.architecture ?? m.config?.model_type ?? null;
    const org = id.split('/')[0];
    // The nearest maker: a fine-tune is its own lab's, not its base model's.
    if (!lab && !CONVERTERS.has(org.toLowerCase())) lab = org;
    id = firstBase(m.cardData);
  }
  return { params, architecture, lab };
}

const packages = models
  .filter((m) => !m.private && !m.gated)
  .map((m) => ({ m, name: m.id.split('/')[1] }))
  // A Loom package's repository name ends in "loom" (the organization also hosts GGUF files).
  .filter(({ m, name }) => /loom/i.test(name) && (m.tags ?? []).includes('loom') && !UNSERVED.has(m.pipeline_tag))
  .map(({ m, name }) => {
    const base = m.cardData?.base_model;
    return {
      m,
      name,
      revision: m.sha,
      updated: m.lastModified.slice(0, 10),
      baseModel: Array.isArray(base) ? base[0] ?? null : base ?? null,
      license: m.cardData?.license ?? null,
      imageInput: m.pipeline_tag === 'image-text-to-text' || (m.tags ?? []).includes('vision'),
      tags: [...new Set((m.tags ?? []).filter((t) => KEPT.test(t)))].sort(),
    };
  })
  .sort((a, b) => a.name.localeCompare(b.name));
for (const p of packages) {
  delete p.m;
  const found = p.baseModel ? await origin(p.baseModel) : { params: null, architecture: null, lab: null };
  p.params = found.params;
  p.architecture = found.architecture;
  p.lab = found.lab;
}

// The date moves only with the packages, so a daily run with nothing new changes no file.
const previous = fs.existsSync(out) ? JSON.parse(fs.readFileSync(out, 'utf8')) : null;
const same = previous && JSON.stringify(previous.packages) === JSON.stringify(packages);
const data = { source: `https://huggingface.co/${AUTHOR}`, synced: same ? previous.synced : new Date().toISOString().slice(0, 10), packages };
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, `${JSON.stringify(data, null, 2)}\n`);
console.log(`${packages.length} Loom packages written to ${out}`);
