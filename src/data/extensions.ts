// Extension catalogue, in two tiers:
// - core: listed in gufo-org/gufo extensions.lock and shipped in official
//   artifacts; fields copied by hand from src/models/<name>/extension.json, and
//   summaries from docs/models/<model>.md.
// - loom: the Loom packages loom-fun publishes on Hugging Face, which the core
//   `loom` extension serves. They are models, installed with `gufo model
//   install`, not extensions: scripts/sync-loom.mjs writes loom.json from the
//   Hub, and none of them is in the registry.
// - community: the reviewed extensions of the gufo-org/gufo-extension registry,
//   which live in their authors' repositories. Generated from registry.json,
//   which scripts/sync-extensions.mjs rewrites on every registry merge; only
//   their display titles live here.
import registry from './registry.json';
import loomData from './loom.json';
import loomOverrides from './loom-overrides.json';
import { benchmarkDocs, benchmarkFor, benchmarkForPackage, benchmarkRegistry, deriveModel, withHeadlines, type BenchDoc, type BenchModel, type BenchRegistry } from './benchmarks';

export type Capability = 'text' | 'embeddings' | 'rerank' | 'asr' | 'tts' | 'image' | 'video' | 'decision' | 'audio' | 'upscale' | 'object';

export interface CapabilityInfo {
  label: string;
  /** `gufo serve` subcommand for this capability. */
  command: string;
  /** Accent for its chips and pills. */
  color: string;
}

export const capabilities: Record<Capability, CapabilityInfo> = {
  text: { label: 'Text generation', command: 'llm', color: '#2f5d3a' },
  embeddings: { label: 'Embeddings', command: 'embedding', color: '#4f7fae' },
  rerank: { label: 'Reranking', command: 'rerank', color: '#3d6f6a' },
  asr: { label: 'Speech recognition', command: 'asr', color: '#2e817c' },
  tts: { label: 'Speech synthesis', command: 'tts', color: '#80559e' },
  image: { label: 'Image generation', command: 'image', color: '#c06f12' },
  video: { label: 'Video generation', command: 'video', color: '#bf4d43' },
  decision: { label: 'Decisions', command: 'decision', color: '#6b6a24' },
  audio: { label: 'Audio generation', command: 'audio-generation', color: '#a5487a' },
  upscale: { label: 'Upscaling & interpolation', command: 'frame-postprocess', color: '#8a5a2b' },
  object: { label: '3D objects', command: 'object-generation', color: '#4b5d9a' },
};

export interface Provider {
  id: string;
  capability: Capability;
  keys: string[];
  modelIds: string[];
  speculative?: string[];
}

export type Tier = 'core' | 'loom' | 'community';

export interface TierInfo {
  label: string;
  color: string;
}

export const tiers: Record<Tier, TierInfo> = {
  core: {
    label: 'Core',
    color: '#2f5d3a',
  },
  loom: {
    label: 'Loom',
    color: '#9a5c8a',
  },
  community: {
    label: 'Community',
    color: '#4f7fae',
  },
};

export interface Release {
  version: string;
  revision: string;
  digest: string;
  apiVersion: string;
  platforms: string[];
  notes?: string;
}

export interface ReportedBenchmarks {
  release: string;
  /** The file in the extension's repository, at the release revision. */
  url: string;
  /** The extension's repository, for links to the revisions its runs name. */
  source: string;
  /** The file as synced, for the comparisons on /benchmarks. */
  doc: BenchDoc;
  registry: BenchRegistry;
  model: BenchModel;
}

/** Shape of a release's benchmarks as sync-extensions.mjs writes them. */
type SyncedBenchmarks = BenchDoc & { release: string; path: string; registry: BenchRegistry };

export interface Extension {
  /** Manifest `name`. */
  name: string;
  /** Anchor and identity on the catalogue page: the name, unless a core extension already has it. */
  key: string;
  title: string;
  tier: Tier;
  summary: string;
  version: string;
  apiVersion: string;
  platforms: string[];
  providers: Provider[];
  /** Manifest `options`, by canonical name. */
  options: string[];
  /** Manifest help text of each option, when synced. */
  optionHelp?: Record<string, string>;
  /** GitHub repository holding the manifest. */
  repo: string;
  /** Directory of the manifest inside `repo`; empty for a repository root. */
  path?: string;
  /** Model guide under docs/models/ in gufo-org/gufo. */
  docPath?: string;
  /** Gufo model id of its page under /benchmarks, when it has one (derived from the model's code paths). */
  benchmarks?: string;
  /** A Loom package's benchmarks: the revision they measured, when the package has moved on since. */
  benchmarkedRevision?: string;
  /** Results the maintainer publishes with the newest release: one per model and category it names. */
  reportedBenchmarks?: ReportedBenchmarks[];
  license?: string;
  /** Registry maintainers, as GitHub handles. */
  maintainers?: string[];
  /** Reviewed releases, newest first. */
  releases?: Release[];
  /** Gufo versions (`gufoVersions`) that can run it. */
  worksWith: string[];
  /** The model it serves; builds of one model share it. */
  baseModel: string;
  /** The extension it rebuilds the same model of, in another way. */
  variantOf?: string;
  /** Weight formats it serves. */
  quantization: string[];
  /** Speculative decoding methods, as manifests and the registry name them. */
  drafting: string[];
  /** Whether requests can include images. */
  imageInput: boolean;
  /** When a Loom package last changed on Hugging Face (YYYY-MM-DD). */
  updated?: string;
  /** Its model class, as the homepage's model tree groups models; absent when nothing tells. */
  modelClass?: ModelClass;
  /** Every class its models have: an extension can serve a text model and companions. */
  classIds?: string[];
  /** The registry's class for each model id, as its review wrote them. */
  registryClasses?: Record<string, string>;
  /** The labs that made its models, as people name them. */
  labs?: string[];
  /** A Loom package's parameter count and architecture, as Hugging Face reports its origin. */
  measured?: { params: number | null; architecture: string | null };
}

/**
 * A model class (frontier, large MoE, ...) and how the catalogue knows it:
 * declared in a benchmarks file, from its family's core model, from its task
 * (companion and studio), or estimated from the parameter counts in its name.
 */
export interface ModelClass {
  id: string;
  label: string;
  source: 'registry' | 'declared' | 'override' | 'family' | 'task' | 'estimated';
  /** What an estimate read, e.g. "35B-A3B at Q4". */
  note?: string;
}

const gufo = 'gufo-org/gufo';

const core: Omit<Extension, 'worksWith' | 'key'>[] = [
  {
    name: 'qwen',
    title: 'Qwen3.8 27B',
    tier: 'core',
    baseModel: 'Qwen3.8 27B',
    quantization: ['UD-Q4_K_XL', 'UD-Q8_K_XL'],
    drafting: ['dflash2'],
    imageInput: true,
    summary: 'Dense text and images, with DFlash2 speculative decoding.',
    version: '0.1.0',
    apiVersion: '>= 0.3.0',
    platforms: ['linux', 'windows'],
    providers: [{ id: 'qwen27-q4', capability: 'text', keys: ['gguf:qwen27'], modelIds: ['qwen27'], speculative: ['dflash2'] }],
    options: ['--dflash-model'],
    repo: gufo,
    path: 'src/models/qwen',
    docPath: 'docs/models/qwen3.8-27b.md',
    license: 'MIT',
  },
  {
    name: 'qwen38_flash_next',
    title: 'Qwen3.8 Flash-Next',
    tier: 'core',
    baseModel: 'Qwen3.8 Flash-Next',
    quantization: ['UD-Q4_K_XL'],
    drafting: ['mtp', 'dflash2'],
    imageInput: true,
    summary: 'Mixture-of-experts text and images, with DFlash2 or its own MTP head for speculative decoding.',
    version: '0.1.0',
    apiVersion: '>= 0.3.0',
    platforms: ['linux', 'windows'],
    providers: [{ id: 'flash-next-q4', capability: 'text', keys: ['gguf:qwen4exp'], modelIds: ['flash-next-q4'], speculative: ['mtp', 'dflash2'] }],
    options: ['--mtp-model', '--dflash-model'],
    repo: gufo,
    path: 'src/models/qwen38_flash_next',
    docPath: 'docs/models/qwen3.8-flash-next.md',
    license: 'MIT',
  },
  {
    name: 'nemochonk_nano',
    title: 'NemoChonk Nano 95B-A7B',
    tier: 'core',
    baseModel: 'NemoChonk Nano 95B-A7B',
    quantization: ['UD-Q4_K_XL'],
    drafting: ['mtp'],
    imageInput: true,
    summary: 'Mixture-of-experts text and images, with its own MTP layer for speculative decoding.',
    version: '0.1.0',
    apiVersion: '>= 0.3.90',
    platforms: ['linux', 'windows'],
    providers: [{ id: 'nemochonk-nano', capability: 'text', keys: ['gguf:nemochonk'], modelIds: ['nemochonk-nano-95b-a7b-q4'], speculative: ['mtp'] }],
    options: ['--mtp-model'],
    repo: gufo,
    path: 'src/models/nemochonk_nano',
    docPath: 'docs/models/nemochonk-nano.md',
    license: 'MIT',
  },
  {
    name: 'qwen4_35b_a3b',
    title: 'Qwen4 35B-A3B',
    tier: 'core',
    baseModel: 'Qwen4-35B-A3B',
    quantization: ['UD-Q4_K_XL', 'UD-Q8_K_XL'],
    drafting: ['dflash2', 'mtp'],
    imageInput: true,
    summary: 'Mixture-of-experts text and images in Q4 and Q8, with DFlash2 or MTP speculative decoding.',
    version: '0.1.0',
    apiVersion: '>= 0.3.0',
    platforms: ['linux', 'windows'],
    providers: [
      { id: 'qwen4-35b-a3b-q4', capability: 'text', keys: ['gguf:qwen4exp'], modelIds: ['qwen4-35b-a3b-q4'], speculative: ['dflash2', 'mtp'] },
    ],
    options: ['--dflash-model', '--mtp-model'],
    repo: gufo,
    path: 'src/models/qwen4_35b_a3b',
    docPath: 'docs/models/qwen4-35b-a3b.md',
    license: 'MIT',
  },
  {
    name: 'inkling2',
    title: 'Inkling 2 Mini',
    tier: 'core',
    baseModel: 'Inkling 2 Mini',
    quantization: ['UD-Q4_K_XL'],
    drafting: ['dflash2'],
    imageInput: true,
    summary: "Thinking Machines' 26B mixture-of-experts text and images, with DFlash2 speculative decoding.",
    version: '0.1.0',
    apiVersion: '>= 0.3.0',
    platforms: ['linux', 'windows'],
    providers: [
      { id: 'inkling2', capability: 'text', keys: ['gguf:inkling2', 'gguf:inkling2_loop'], modelIds: ['inkling-2-mini'], speculative: ['dflash2'] },
    ],
    options: ['--dflash-model'],
    repo: gufo,
    path: 'src/models/inkling2',
    docPath: 'docs/models/inkling-2-mini.md',
    license: 'MIT',
  },
  {
    name: 'deepseek41flash',
    title: 'DeepSeek V4.1 Flash',
    tier: 'core',
    baseModel: 'DeepSeek V4.1 Flash',
    quantization: ['UD-IQ2_XXS'],
    drafting: ['dspark'],
    imageInput: true,
    summary: 'Mixture-of-experts text and images, streaming routed experts from the SSD, with DSpark speculative decoding.',
    version: '0.7.0',
    apiVersion: '>= 0.3.43',
    platforms: ['linux', 'windows'],
    providers: [{ id: 'deepseek41', capability: 'text', keys: ['gguf:deepseek41'], modelIds: ['deepseek41'], speculative: ['dspark'] }],
    options: ['--dspark-model', '--stream-experts', '--expert-cache-bytes'],
    repo: gufo,
    path: 'src/models/deepseek41flash',
    docPath: 'docs/models/deepseek-v4.1-flash.md',
    license: 'MIT',
  },
  {
    name: 'loom',
    title: 'Loom packages',
    tier: 'core',
    baseModel: 'loom-fun packages',
    quantization: ['Per package'],
    drafting: [],
    imageInput: false,
    summary: "Any loom-fun text package on AMD's Loom kernels: Qwen3, Qwen3.5, Qwen3.8, gemma, gpt-oss, Llama 3.2 and more. Experimental.",
    version: '0.3.6',
    apiVersion: '>= 0.3.37',
    platforms: ['linux', 'windows'],
    providers: [{ id: 'loom-text', capability: 'text', keys: ['manifest:loom'], modelIds: [] }],
    options: [],
    repo: gufo,
    path: 'src/models/loom',
    docPath: 'docs/models/loom.md',
    license: 'MIT',
  },
  {
    name: 'embedding_gemma2',
    title: 'EmbeddingGemma 2',
    tier: 'core',
    baseModel: 'EmbeddingGemma 2',
    quantization: ['BF16'],
    drafting: [],
    imageInput: false,
    summary: 'Text embeddings, with its own batch scheduler.',
    version: '0.1.0',
    apiVersion: '>= 0.3.0',
    platforms: ['linux', 'windows'],
    providers: [
      {
        id: 'embeddinggemma-2',
        capability: 'embeddings',
        keys: ['safetensors:embedding_gemma2', 'safetensors:EmbeddingGemma2Model'],
        modelIds: ['embeddinggemma-2'],
      },
    ],
    options: ['--default-prompt-name', '--npu'],
    repo: gufo,
    path: 'src/models/embedding_gemma2',
    license: 'MIT',
  },
  {
    name: 'qwen3_reranker',
    title: 'Qwen3-Reranker 0.6B',
    tier: 'core',
    baseModel: 'Qwen3-Reranker 0.6B',
    quantization: ['BF16'],
    drafting: [],
    imageInput: false,
    summary: 'Scores how well each document answers a query, to reorder search results before showing them or handing them to a language model.',
    version: '0.1.0',
    apiVersion: '>= 0.3.0',
    platforms: ['linux', 'windows'],
    providers: [{ id: 'qwen3-reranker', capability: 'rerank', keys: ['safetensors:qwen3_reranker'], modelIds: ['qwen3-reranker-0.6b'] }],
    options: [],
    repo: gufo,
    path: 'src/models/qwen3_reranker',
    docPath: 'docs/models/qwen3-reranker-0.6b.md',
    license: 'MIT',
  },
  {
    name: 'qwen3_asr',
    title: 'Qwen3-ASR 1.7B',
    tier: 'core',
    baseModel: 'Qwen3-ASR 1.7B',
    quantization: ['BF16'],
    drafting: [],
    imageInput: false,
    summary: 'Speech recognition for files and realtime streaming, 15.27× realtime.',
    version: '0.1.0',
    apiVersion: '>= 0.3.0',
    platforms: ['linux', 'windows'],
    providers: [{ id: 'qwen3-asr', capability: 'asr', keys: ['safetensors:qwen3_asr', 'safetensors:Qwen3ASRModel'], modelIds: ['qwen3-asr'] }],
    options: ['--npu'],
    repo: gufo,
    path: 'src/models/qwen3_asr',
    docPath: 'docs/models/qwen3-asr.md',
    license: 'MIT',
  },
  {
    name: 'qwen3_tts',
    title: 'Qwen3-TTS 12Hz 1.7B',
    tier: 'core',
    baseModel: 'Qwen3-TTS 1.7B',
    quantization: ['BF16'],
    drafting: [],
    imageInput: false,
    summary: 'Speech synthesis and voice cloning over WAV, PCM, SSE and WebSocket; 201 ms to first audio.',
    version: '0.1.0',
    apiVersion: '>= 0.3.0',
    platforms: ['linux', 'windows'],
    providers: [{ id: 'qwen3-tts', capability: 'tts', keys: ['safetensors:qwen3_tts', 'safetensors:Qwen3TTSModel'], modelIds: ['qwen3-tts'] }],
    options: ['--npu'],
    repo: gufo,
    path: 'src/models/qwen3_tts',
    docPath: 'docs/models/qwen3-tts.md',
    license: 'MIT',
  },
  {
    name: 'qwen_image_21',
    title: 'Qwen-Image-2.1',
    tier: 'core',
    baseModel: 'Qwen-Image-2.1',
    quantization: ['BF16'],
    drafting: [],
    imageInput: true,
    summary: 'Image generation and editing with reference images, including the Qwen Image 2.1 and the Turbo checkpoints.',
    version: '0.1.0',
    apiVersion: '>= 0.3.0',
    platforms: ['linux', 'windows'],
    providers: [
      {
        id: 'qwen-image-21',
        capability: 'image',
        keys: ['safetensors:qwen_image_21', 'safetensors:QwenImage21Model'],
        modelIds: ['qwen-image-2.1'],
      },
    ],
    options: [],
    repo: gufo,
    path: 'src/models/qwen_image_21',
    docPath: 'docs/models/qwen-image-2.1.md',
    license: 'MIT',
  },
  {
    name: 'minimax_h3',
    title: 'MiniMax H3 FL2VA',
    tier: 'core',
    baseModel: 'MiniMax H3',
    quantization: ['BF16'],
    drafting: [],
    imageInput: false,
    summary: 'Text to video and audio, with exact, fast and aggressive denoiser modes. In progress.',
    version: '0.1.0',
    apiVersion: '>= 0.3.0',
    platforms: ['linux', 'windows'],
    providers: [{ id: 'minimax-h3', capability: 'video', keys: ['safetensors:minimax_h3', 'safetensors:MiniMaxH3Model'], modelIds: ['minimax-h3'] }],
    options: [],
    repo: gufo,
    path: 'src/models/minimax_h3',
    docPath: 'docs/models/minimax-h3.md',
    license: 'MIT',
  },
];

/** Display titles of community extensions; the registry name is the fallback. */
const communityTitles: Record<string, string> = {
  deepseek41flash: 'DeepSeek V4.1 Flash',
  flint: 'Flint 40B',
  lfm3: 'LFM3',
};

export const registryRevision = registry.registry.revision;

/** Recent Gufo releases, newest first, then `development` (main), with their extension API version. */
export const gufoVersions: { version: string; api: string }[] = registry.gufo;

// Registry rule: same MAJOR.MINOR series, a revision at least the floor and, when
// the requirement has one (`>= 0.3.67, < 0.3.76`), below the exclusive upper bound.
function satisfies(api: string, requirement: string) {
  const want = requirement.match(/^>=\s*(\d+)\.(\d+)\.(\d+)(?:\s*,\s*<\s*(\d+)\.(\d+)\.(\d+))?$/);
  const have = api.match(/^(\d+)\.(\d+)\.(\d+)$/);
  if (!want || !have) return false;
  if (want[1] !== have[1] || want[2] !== have[2] || Number(have[3]) < Number(want[3])) return false;
  if (want[4] === undefined) return true;
  return want[4] === have[1] && want[5] === have[2] && Number(have[3]) < Number(want[6]);
}

// Core extensions ship inside Gufo; a community one runs where any reviewed release fits.
const worksWith = (requirements: string[]) =>
  gufoVersions.filter((g) => requirements.some((r) => satisfies(g.api, r))).map((g) => g.version);

const coreNames = new Set(core.map((e) => e.name));

function reported(source: string, revision: string, synced: SyncedBenchmarks): ReportedBenchmarks {
  const url = `${source.replace(/\.git$/, '')}/blob/${revision}/${synced.path}`;
  const registry = withHeadlines(synced.registry);
  return { release: synced.release, url, source, doc: synced, registry, model: deriveModel(synced, registry, { docUrl: url, extensionSource: source }) };
}

const community: Extension[] = registry.extensions.map((r) => {
  const [latest] = r.releases;
  // A list since releases name one file per model; a single file before that.
  const value = 'benchmarks' in r ? (r.benchmarks as unknown as SyncedBenchmarks | SyncedBenchmarks[]) : [];
  const reportedBenchmarks = (Array.isArray(value) ? value : [value]).map((synced) => reported(r.source, latest.revision, synced));
  return {
    ...(reportedBenchmarks.length ? { reportedBenchmarks } : {}),
    name: r.name,
    // A community build can share its name with the core extension it rebuilds.
    key: coreNames.has(r.name) ? `${r.name}-community` : r.name,
    title: communityTitles[r.name] ?? r.name,
    tier: 'community',
    summary: r.description,
    version: latest.version,
    apiVersion: latest.apiVersion,
    platforms: latest.platforms,
    providers: r.providers.map((p) => ({ ...p, capability: p.capability as Capability })),
    options: r.options.map((o) => o.name),
    optionHelp: Object.fromEntries(r.options.flatMap((o) => ('help' in o && o.help ? [[o.name, o.help]] : []))),
    repo: r.source.replace(/^https:\/\/github\.com\//, '').replace(/\.git$/, ''),
    license: r.license,
    maintainers: r.maintainers,
    releases: r.releases,
    worksWith: worksWith(r.releases.map((release) => release.apiVersion)),
    baseModel: r.baseModel,
    ...(r.variantOf ? { variantOf: r.variantOf } : {}),
    quantization: r.quantization,
    // The registry lists every manifest method (its CI checks), and ones without a provider.
    drafting: [...new Set([...r.drafting, ...r.providers.flatMap((p) => ('speculative' in p ? (p.speculative ?? []) : []))])],
    imageInput: r.imageInput,
    ...('classes' in r && r.classes ? { registryClasses: r.classes as unknown as Record<string, string> } : {}),
    ...('labs' in r && r.labs ? { labs: r.labs as string[] } : {}),
  };
});

/** The labs behind the core extensions' models; the loom extension serves many. */
const coreLabs: Record<string, string[]> = {
  qwen: ['Qwen'],
  qwen38_flash_next: ['Qwen'],
  nemochonk_nano: ['Mistral AI'],
  qwen4_35b_a3b: ['Qwen'],
  inkling2: ['Thinking Machines'],
  deepseek41flash: ['DeepSeek'],
  embedding_gemma2: ['Google'],
  qwen3_reranker: ['Qwen'],
  qwen3_asr: ['Qwen'],
  qwen3_tts: ['Qwen'],
  qwen_image_21: ['Qwen'],
  minimax_h3: ['MiniMax'],
};

const coreEntries: Extension[] = core.map((e) => {
  // A core extension links to the /benchmarks page of the model whose code it is.
  const benchmarks = e.repo === gufo && e.path ? benchmarkFor(e.path) : undefined;
  return { ...e, ...(benchmarks ? { benchmarks } : {}), ...(coreLabs[e.name] ? { labs: coreLabs[e.name] } : {}), key: e.name, worksWith: gufoVersions.map((g) => g.version) };
});

// --- Loom packages ------------------------------------------------------------

/** Hand corrections of a package's class and lab (src/data/loom-overrides.json). */
const overrides: Record<string, { class?: string; lab?: string }> = loomOverrides.packages;
/** Display names of the Hugging Face organizations Loom packages come from; the organization is the fallback. */
const ORG_LABS: Record<string, string> = {
  google: 'Google', LiquidAI: 'Liquid AI', 'meta-models': 'Meta', 'meta-llama': 'Meta', thinkingmachines: 'Thinking Machines',
  openbmb: 'OpenBMB', 'deepseek-ai': 'DeepSeek', mistralai: 'Mistral AI', 'ibm-granite': 'IBM', openai: 'OpenAI', nvidia: 'NVIDIA',
  poolside: 'Poolside', 'naver-hyperclovax': 'NAVER', jdopensource: 'JD', 'deepreinforce-ai': 'DeepReinforce', 'ornith-ai': 'Ornith AI',
};
const loomLab = (p: (typeof loomData.packages)[number]) => overrides[p.name]?.lab ?? (p.lab ? (ORG_LABS[p.lab] ?? p.lab) : undefined);

/** A model name compared loosely: case, dots, dashes and spaces ignored. */
const loose = (name: string) => name.toLowerCase().replace(/[^a-z0-9]/g, '');
/** Uploaders whose name prefixes a package's repository name. */
const UPLOADERS = /^(unsloth|bartowski|ggml-org|lmstudio-community|amd|qwen|nvidia|openbmb|ibm-granite|jdopensource|internscience|recursivesi|rippertnt|thinkingmachines|xhtoken)-/i;
/** The model a package serves, from its card's `base_model` without the uploader and format; else from its name. */
function loomBase(p: (typeof loomData.packages)[number]) {
  const from = p.baseModel ? p.baseModel.split('/').pop()! : p.name.replace(UPLOADERS, '');
  return from.replace(/-(GGUF|safetensors|loom)$/i, '').replace(/-loom.*$/i, '');
}
const QUANT = /(UD-)?(IQ\d_[A-Z]+|Q\d_K(_[A-Z]+)?|Q\d_\d|MXFP4|NVFP4|AWQ|BF16|F16|FP8|INT4|int4|qat)/g;
/** Hardware a package names beyond Strix Halo, from its tags and name. */
const loomTargets = (p: (typeof loomData.packages)[number]) =>
  [
    (p.tags.includes('radeon-r9700') || /R9700/.test(p.name)) && 'Radeon R9700',
    p.tags.includes('gorgon-halo') && 'Gorgon Halo',
    /780M-890M/.test(p.name) && 'Radeon 780M and 890M',
  ].filter((t): t is string => Boolean(t));

const loomBuilds: Extension[] = loomData.packages.map((p) => {
  const base = loomBase(p);
  // The core model it serves, when Gufo has one: the package joins that family.
  const coreMatch = coreEntries.find((e) => e.name !== 'loom' && loose(base).startsWith(loose(e.baseModel)) && loose(e.baseModel).length >= 8);
  const id = `loom-fun/${p.name}`;
  const drafting = ['dflash', 'dspark', 'mtp'].filter((d) => p.tags.includes(d));
  const targets = loomTargets(p);
  // Gufo measures some packages itself (docs/internal/loom): the file names the package and its revision.
  const bench = benchmarkForPackage(id);
  return {
    name: id,
    key: `loom-${p.name}`,
    title: p.name.replace(/-loom$/i, ''),
    tier: 'loom' as const,
    summary: `${coreMatch?.baseModel ?? base} as a Loom package, compiled for AMD's Loom kernels${targets.length ? `, for ${targets.join(', ')}` : ''}.`,
    version: p.revision.slice(0, 7),
    apiVersion: '—',
    platforms: ['linux', 'windows'],
    providers: [{ id: 'loom-text', capability: 'text' as const, keys: ['manifest:loom'], modelIds: [id], ...(drafting.length ? { speculative: drafting } : {}) }],
    options: ['--speculative'],
    repo: `https://huggingface.co/${id}`,
    docPath: 'docs/models/loom.md',
    ...(p.license ? { license: p.license.toUpperCase() === 'MIT' ? 'MIT' : p.license } : {}),
    maintainers: ['loom-fun'],
    worksWith: gufoVersions.map((g) => g.version),
    baseModel: coreMatch?.baseModel ?? base,
    ...(coreMatch ? { variantOf: coreMatch.key } : {}),
    quantization: [...new Set(p.name.match(QUANT) ?? [])].length ? [...new Set(p.name.match(QUANT))] : ['Loom'],
    drafting,
    imageInput: p.imageInput,
    updated: p.updated,
    measured: { params: p.params, architecture: p.architecture },
    ...(loomLab(p) ? { labs: [loomLab(p)!] } : {}),
    ...(bench ? { benchmarks: bench.model.id } : {}),
    ...(bench && bench.model.package!.revision !== p.revision ? { benchmarkedRevision: bench.model.package!.revision } : {}),
  };
});
// Packages of one model without a core build: the first one is the family's reference.
for (const e of loomBuilds) {
  if (e.variantOf) continue;
  const first = loomBuilds.find((o) => !o.variantOf && loose(o.baseModel) === loose(e.baseModel));
  if (first && first !== e) e.variantOf = first.key;
}

// --- Model classes -------------------------------------------------------------

/** The classes the benchmarks registry defines, in the homepage's order. */
export const modelClasses = Object.entries(benchmarkRegistry.classes ?? {}).map(([id, c]) => ({ id, label: c.label, description: c.description }));
const classLabel = (id: string) => modelClasses.find((c) => c.id === id)?.label ?? id;
const COMPANION: Capability[] = ['embeddings', 'rerank', 'asr', 'tts', 'decision'];

/** Architectures (GGUF or transformers names) that are mixtures of experts. */
const MOE_ARCHITECTURE = /moe|mixtral|deepseek|qwen3next|qwen4exp|gpt-?oss|bailing|hunyuan|minimax|kimi|dbrx|jamba|nemochonk|inkling/i;

/** Bits per weight of a quantization, for the memory an estimate assumes; Q4-class when none is named. */
function bitsOf(quantization: string[]) {
  const q = quantization.join(' ').toUpperCase();
  if (/BF16|F16|FP16/.test(q)) return 16;
  if (/Q8|FP8|INT8/.test(q)) return 8.5;
  if (/Q6/.test(q)) return 6.6;
  if (/Q5/.test(q)) return 5.5;
  if (/Q3|IQ3/.test(q)) return 3.6;
  if (/Q2|IQ2|IQ1/.test(q)) return 2.8;
  return 5;
}

/**
 * A text model's class from the parameter counts in its name: "74B-A9B" is a
 * mixture of experts, "27B" dense, "E4B" small. Weights past 100 GiB are
 * frontier, past 52 GiB (no longer leaving room in 64 GiB) a large MoE; a
 * dense model that large has no class.
 */
function estimateClass(e: Extension): ModelClass | undefined {
  const text = `${e.baseModel} ${e.title} ${e.name}`;
  const moe = text.match(/(\d+(?:\.\d+)?)B-A(\d+(?:\.\d+)?)B/i);
  const effective = text.match(/(?:^|[-_ ])E(\d+(?:\.\d+)?)B\b/i);
  const sizes = [...text.replace(/(\d+(?:\.\d+)?)B-A\d+(?:\.\d+)?B/gi, '').matchAll(/(?:^|[-_ ])(\d+(?:\.\d+)?)B\b/gi)].map((m) => Number(m[1]));
  // A Loom package's origin reports its parameter count; a name only suggests one.
  const params = e.measured?.params ? e.measured.params / 1e9 : undefined;
  const total = params ?? (moe ? Number(moe[1]) : effective ? Number(effective[1]) : sizes.length ? Math.max(...sizes) : undefined);
  if (total === undefined) return undefined;
  const experts = Boolean(moe) || MOE_ARCHITECTURE.test(e.measured?.architecture ?? '');
  const bits = bitsOf(e.quantization);
  const gib = (total * bits) / 8;
  const size = params !== undefined ? `${params.toFixed(1)}B parameters${experts ? ', experts' : ''}` : moe ? `${moe[1]}B-A${moe[2]}B` : effective ? `E${effective[1]}B` : `${total}B`;
  const note = `${size}, about ${Math.round(gib)} GiB of weights`;
  const id = gib > 100 ? 'frontier' : total <= 12 ? 'small' : experts ? (gib > 52 ? 'large-moe' : 'medium-moe') : gib > 52 ? undefined : 'medium-dense';
  return id && modelClasses.some((c) => c.id === id) ? { id, label: classLabel(id), source: 'estimated', note } : undefined;
}

/** What the entry's own files or task say: a declared class, else companion or studio, else an estimate. */
function ownClass(e: Extension): ModelClass | undefined {
  // The registry's review classified each model: a text model's class stands for the entry.
  if (e.registryClasses) {
    const ids = Object.values(e.registryClasses);
    const id = ids.find((c) => c !== 'companion' && c !== 'studio') ?? ids[0];
    return { id, label: classLabel(id), source: 'registry' };
  }
  const fixed = e.tier === 'loom' ? overrides[e.name.replace(/^loom-fun\//, '')]?.class : undefined;
  if (fixed) return { id: fixed, label: classLabel(fixed), source: 'override' };
  const caps = e.providers.map((p) => p.capability);
  const text = caps.includes('text');
  const docs = e.benchmarks ? benchmarkDocs.filter((d) => d.model.id === e.benchmarks) : (e.reportedBenchmarks ?? []).map((r) => r.doc);
  // A text model's class comes from its text results, so a companion it also serves never stands for it.
  const declared = docs.find((d) => d.model.class && (!text || d.model.category === 'llm'))?.model.class;
  if (declared) return { id: declared, label: classLabel(declared), source: 'declared' };
  if (!text && caps.length) return COMPANION.some((c) => caps.includes(c)) ? { id: 'companion', label: classLabel('companion'), source: 'task' } : { id: 'studio', label: classLabel('studio'), source: 'task' };
  return text ? estimateClass(e) : undefined;
}

const all: Extension[] = [...coreEntries, ...loomBuilds, ...community];
const byKey = new Map(all.map((e) => [e.key, e]));
const rootOf = (e: Extension): Extension => {
  const parent = e.variantOf ? byKey.get(e.variantOf) : undefined;
  return parent && parent !== e ? rootOf(parent) : e;
};
const own = new Map(all.map((e) => [e, ownClass(e)]));
for (const e of all) {
  // A build of a core model is that model, whatever its own name suggests.
  const root = rootOf(e);
  const inherited = root !== e && root.tier === 'core' ? own.get(root) : undefined;
  const mine = own.get(e);
  const found = mine && mine.source !== 'estimated' ? mine : inherited ? { ...inherited, source: 'family' as const } : mine;
  if (found) e.modelClass = found;
  e.classIds = e.registryClasses ? [...new Set(Object.values(e.registryClasses))] : found ? [found.id] : [];
  // A build of a model shares its family's labs when it names none.
  if (!e.labs && root !== e && root.labs) e.labs = root.labs;
}

export const extensions: Extension[] = all;
