// The models built into Gufo by machine, class and slot: the homepage tree and
// llms.txt read it. Keep it aligned with gufo's README model table and its
// docs/figures/model-classes.svg; each slot holds at most two models.
import { docsUrl, latest, versions, type DocsVersion } from '../lib/docs';

const hasPage = (v: DocsVersion, slug: string) =>
  v.nav.some((g) => g.items.some((item) => item.slug === slug || item.children?.some((c) => c.slug === slug)));

/** A page of the newest release's docs; for a model newer than that release, of the first version that has it. */
export const doc = (slug: string) => docsUrl((hasPage(latest, slug) ? latest : versions.find((v) => hasPage(v, slug)) ?? latest).version, slug);

export interface Model { name: string; href: string; npu?: boolean }
export interface Slot { label: string; models: Model[]; note?: string; tone: string; pending?: boolean }

export const machines = [
  { name: 'Strix Halo', arch: 'gfx1151', memory: 'up to 128 GiB' },
  { name: 'Gorgon Halo', arch: 'gfx1151', memory: 'up to 192 GiB' },
  { name: 'Strix Point', arch: 'gfx1150' },
  { name: 'Gorgon Point', arch: 'gfx1150' },
  { name: 'Krackan Point', arch: 'gfx1152', memory: 'in progress', pending: true },
];

export const text: Slot[] = [
  { label: 'Frontier', tone: 'rose', note: 'Beside it: nothing', models: [{ name: 'DeepSeek V4.1 Flash', href: doc('models/deepseek-v4.1-flash') }] },
  {
    label: 'Large MoE', tone: 'amber', note: 'Beside it: companions',
    models: [{ name: 'Qwen3.8 Flash-Next', href: doc('models/qwen3.8-flash-next') }, { name: 'NemoChonk Nano 95B-A7B', href: doc('models/nemochonk-nano') }],
  },
  { label: 'Medium dense', tone: 'blue', note: 'Beside it: another medium model', models: [{ name: 'Qwen3.8 27B', href: doc('models/qwen3.8-27b') }] },
  {
    label: 'Medium MoE', tone: 'blue', note: 'Beside it: another medium model',
    models: [{ name: 'Inkling 2 Mini', href: doc('models/inkling-2-mini') }, { name: 'Qwen4 35B-A3B', href: doc('models/qwen4-35b-a3b') }],
  },
  { label: 'Small', tone: 'muted', note: 'Dense or MoE, in progress', models: [], pending: true },
];

export const companion: Slot[] = [
  { label: 'Embedding', tone: 'teal', models: [{ name: 'EmbeddingGemma 2', href: doc('models/embeddinggemma-2'), npu: true }] },
  { label: 'Reranking', tone: 'teal', models: [{ name: 'Qwen3-Reranker 0.6B', href: doc('models/qwen3-reranker-0.6b') }] },
  { label: 'Speech to text', tone: 'teal', models: [{ name: 'Qwen3-ASR 1.7B', href: doc('models/qwen3-asr'), npu: true }] },
  { label: 'Text to speech', tone: 'teal', models: [{ name: 'Qwen3-TTS 1.7B', href: doc('models/qwen3-tts'), npu: true }] },
  { label: 'Decision', tone: 'teal', models: [{ name: 'Clef-2', href: doc('models/clef-2') }] },
];

export const studio: Slot[] = [
  { label: 'Image', tone: 'plum', models: [{ name: 'Qwen-Image-2.1 & Turbo', href: doc('models/qwen-image-2.1') }] },
  { label: 'Video', tone: 'plum', models: [{ name: 'MiniMax H3', href: doc('models/minimax-h3') }] },
  { label: 'Music', tone: 'plum', models: [{ name: 'YuE2 3B', href: doc('models/yue2') }] },
  { label: '3D', tone: 'muted', note: 'In progress', models: [], pending: true },
];

export const groups = [
  { head: 'Text classes', sub: 'one slot each', slots: text, cols: 'sm:grid-cols-2 lg:grid-cols-3' },
  { head: 'Companion', sub: 'a slot per task, run beside a text model', slots: companion, cols: 'sm:grid-cols-2 lg:grid-cols-5' },
  { head: 'Studio', sub: 'a slot per task, usually on its own', slots: studio, cols: 'sm:grid-cols-2 lg:grid-cols-4' },
];
