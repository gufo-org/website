// Extension catalogue, in two tiers:
// - core: listed in gufo-org/gufo extensions.lock and shipped in official
//   artifacts; fields copied by hand from src/models/<name>/extension.json, and
//   summaries from docs/models/<model>.md.
// - community: the reviewed extensions of the gufo-org/gufo-extension registry,
//   which live in their authors' repositories. Generated from registry.json,
//   which scripts/sync-extensions.mjs rewrites on every registry merge; only
//   their display titles live here.
import registry from './registry.json';
import { benchmarkFor, deriveModel, type BenchDoc, type BenchModel, type BenchRegistry } from './benchmarks';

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

export type Tier = 'core' | 'community';

export interface TierInfo {
  label: string;
  color: string;
}

export const tiers: Record<Tier, TierInfo> = {
  core: {
    label: 'Core',
    color: '#2f5d3a',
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
  return { release: synced.release, url, source, doc: synced, registry: synced.registry, model: deriveModel(synced, synced.registry, { docUrl: url, extensionSource: source }) };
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
  };
});

export const extensions: Extension[] = [
  // A core extension links to the /benchmarks page of the model whose code it is.
  ...core.map((e) => {
    const benchmarks = e.repo === gufo && e.path ? benchmarkFor(e.path) : undefined;
    return { ...e, ...(benchmarks ? { benchmarks } : {}), key: e.name, worksWith: gufoVersions.map((g) => g.version) };
  }),
  ...community,
];
