#!/usr/bin/env node
// Writes src/data/loom.json: the Loom text packages loom-fun publishes on
// Hugging Face, which Gufo's core `loom` extension serves. Gufo installs them
// with `gufo model install loom-fun/<name>`; they are models, not extensions,
// so they never enter the extension registry.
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

const response = await fetch(API, { headers: { 'User-Agent': 'gufo-website-sync' } });
if (!response.ok) throw new Error(`${API}: HTTP ${response.status}`);
const models = await response.json();

const packages = models
  .filter((m) => !m.private && !m.gated)
  .map((m) => ({ m, name: m.id.split('/')[1] }))
  // A Loom package's repository name ends in "loom" (the organization also hosts GGUF files).
  .filter(({ m, name }) => /loom/i.test(name) && (m.tags ?? []).includes('loom') && !UNSERVED.has(m.pipeline_tag))
  .map(({ m, name }) => {
    const base = m.cardData?.base_model;
    return {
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

const data = { source: `https://huggingface.co/${AUTHOR}`, synced: new Date().toISOString().slice(0, 10), packages };
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, `${JSON.stringify(data, null, 2)}\n`);
console.log(`${packages.length} Loom packages written to ${out}`);
