// Benchmarks as Gufo records them: docs/internal/models/<model>/benchmarks.json
// in gufo-org/gufo, validated and copied into benchmarks.json by
// scripts/sync-benchmarks.mjs. Extensions publish the same file beside their
// manifest, and sync-extensions.mjs copies it into registry.json. This module
// holds no numbers: it turns any category's suites into the tables, charts and
// highlights the pages draw. Highlights and the canonical suites come from the
// category profile, so models of one category show the same cards and suites
// in the same order. Pending cells read "Not measured yet" and comparisons a
// reference cannot run read N/A, as the files report them.
import data from './benchmarks.json';

// --- The synced files ---------------------------------------------------------

export interface MetricInfo {
  label: string;
  /** The base unit values are recorded in. */
  unit?: string;
  /** The unit values are shown in, when not `unit`. */
  display_unit?: string;
  better: 'higher' | 'lower';
  /** Decimals values are shown with, unless a value says otherwise. */
  digits?: number;
  description?: string;
}

export interface ParameterInfo {
  label: string;
  unit?: string;
  type: 'integer' | 'number' | 'string' | 'boolean';
  /** Decimals a numeric value is shown with. */
  digits?: number;
  /** The values the parameter may take, when it is an enumeration. */
  values?: ParamValue[];
  description?: string;
}

/**
 * A canonical suite of a category: its fixed settings, metrics and cells,
 * crossed from `grid` ("$variants" stands for the model's variants) or listed
 * in `points`. `context_fit` keeps the depths whose turn fits `max_context`.
 */
export interface ProfileSuite {
  axes?: string[];
  metrics?: string[];
  fixed?: Record<string, ParamValue>;
  grid?: Record<string, ParamValue[] | '$variants'>;
  points?: Record<string, ParamValue>[];
  context_fit?: { axis: string; limit?: string; align?: number };
}

/** A headline number of a category: one cell, or a curve over the canonical values of `over`. */
export interface ProfileHighlight {
  suite: string;
  metric: string;
  over?: string;
  /** "$variant" stands for the model's default variant (`model.default_variant`, else the first). */
  params?: Record<string, ParamValue>;
  label: string;
  /** What replaces `suite` and `params` when the model serves a drafter, as users run it. */
  drafted?: { suite: string; params?: Record<string, ParamValue> };
}

export interface ProfileInfo {
  label: string;
  required: string[];
  description?: string;
  /** Suites required when the model serves a drafter. */
  drafter?: string[];
  suites?: Record<string, ProfileSuite>;
  highlights?: ProfileHighlight[];
}

export interface BenchRegistry {
  metrics: Record<string, MetricInfo>;
  parameters: Record<string, ParameterInfo>;
  profiles: Record<string, ProfileInfo>;
  /** Model classes (frontier, large MoE, ...), in page order; absent in registries older than the field. */
  classes?: Record<string, { label: string; description: string }>;
}

type ParamValue = string | number | boolean;

export interface MetricValue {
  value: number | null;
  sd?: number;
  n?: number;
  /** Decimals the value was reported with, in the suite's display unit. */
  digits?: number;
  status?: 'unsupported';
}

export interface BenchResult {
  engine: string;
  params: Record<string, ParamValue>;
  status: 'measured' | 'todo' | 'unsupported' | 'inconclusive';
  run?: string;
  /** Why a result is unsupported or pending. */
  reason?: string;
  /** An unsupported cell declared by hand, not found by a run. */
  declared?: boolean;
  metrics?: Record<string, MetricValue>;
}

export interface BenchSuite {
  id: string;
  title: string;
  description?: string;
  variant?: string;
  fixed: Record<string, ParamValue>;
  axes: string[];
  metrics: string[];
  compare?: string;
  /** Kept as history, outside the comparison: what it measured is no longer supported. */
  retired?: { reason: string };
  /** Presentation only: an axis as column groups, a ratio between two of its values, axis labels, display units. */
  display?: {
    columns?: string;
    ratio?: { label: string; of: ParamValue; to: ParamValue; style?: 'percent' | 'times'; digits?: number };
    labels?: Record<string, string>;
    units?: Record<string, string>;
  };
  results: BenchResult[];
}

export interface BenchRun {
  engine: string;
  version: string;
  dirty?: boolean;
  patch_id?: string;
  build?: string;
  date: string;
  host: string;
  command?: string[];
  notes?: string[];
  extension?: { name: string; version: string; revision: string };
}

export interface BenchDoc {
  schema: string;
  model: {
    id: string;
    name: string;
    short?: string;
    category: string;
    summary: string;
    format?: string;
    /** The platform shown first, and that results without a run belong to (Strix Halo when absent). */
    platform?: string;
    variants?: Record<string, { label: string; description?: string }>;
    /** Markdown notes about the whole model. */
    notes?: string[];
    /** Path globs of the code the model runs on (Gufo's own models). */
    sources?: string[];
    /** Native context in tokens: the LLM profile's canonical depths stop where a turn no longer fits. */
    max_context?: number;
    /** The drafter the published serving command runs; the profile's drafter suites are then required and hold it only. */
    drafter?: string;
    /** The variant every highlight shows (a key of variants); the first listed when absent. */
    default_variant?: string;
    /** The model's class, a key of the registry's `classes`; absent when the file spans classes. */
    class?: string;
    /** The most machines one instance is served across with tensor parallelism; 1 when absent. */
    max_nodes?: number;
    /** A Loom package's file: the Hugging Face repository and the revision measured. */
    package?: { repo: string; revision: string };
  };
  hosts: Record<string, Record<string, string | number | boolean>>;
  engines: Record<string, { name: string; role: 'subject' | 'reference'; homepage?: string }>;
  runs: Record<string, BenchRun>;
  suites: BenchSuite[];
  /** Path of the model's BENCHMARKS.md in Gufo, when it has one. */
  doc?: string | null;
  /** What the benchmark run produced (samples/samples.json in Gufo), its files under /benchmarks/samples/. */
  samples?: BenchSample[];
}

/** One sample of a run: a transcribed recording, generated speech or a generated image. */
export interface BenchSample {
  id: string;
  kind: 'transcription' | 'speech' | 'image' | 'decision';
  title: string;
  /** The file's URL on this site; a decision example may have no file. */
  url?: string;
  variant?: string;
  audio_s?: number;
  /** The text a transcription heard, or the words Qwen3-ASR heard in generated speech. */
  text?: string;
  /** Live captions: each word at the time, from the start of the audio, the live transcription sent it. */
  words?: { text: string; t: number }[];
  captions?: string;
  /** Generated speech: the text it was asked to say, and its voice. */
  input?: string;
  voice?: string;
  first_audio_s?: number;
  wall_s?: number;
  source?: string;
  /** Generated images. */
  width?: number;
  height?: number;
  prompt?: string;
  seed?: number;
  steps?: number | null;
  /** Decision examples: asked of every model, or chosen by the model's author. */
  set?: 'standard' | 'custom';
  /** What the picture or recording shows, and which of the two the file is. */
  media?: string;
  media_type?: 'image' | 'audio';
  questions?: Record<string, { type: string; instructions?: unknown; criteria?: unknown }>;
  /** The answers the author expected, written before the run. */
  expected?: Record<string, boolean | string | number>;
  /** The server's answers, unedited. */
  answers?: Record<string, unknown>;
  /** Why the model was not asked. */
  unsupported?: string;
}

/** One question of a decision example and what the model answered, in words. */
export interface ExampleAnswer {
  name: string;
  question: string;
  options: string[];
  answer: string;
  /** Of the answer shown. */
  probability?: number;
  expected?: string;
  match?: boolean;
}

/**
 * A decision example's answers in words. A noul is a yes from 0.5 up, and a
 * score, which may be fractional, is the level it rounds to; those are also
 * the rules for a match, as Gufo's docs/internal/benchmarks.md states them.
 */
export function exampleAnswers(sample: BenchSample): ExampleAnswer[] {
  const text = (value: unknown) => (typeof value === 'string' ? value : JSON.stringify(value) ?? '');
  const number = (value: unknown) => (typeof value === 'number' && Number.isFinite(value) ? value : undefined);
  return Object.entries(sample.questions ?? {}).map(([name, q]) => {
    const raw = sample.answers?.[name];
    const a = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
    const wanted = sample.expected && Object.hasOwn(sample.expected, name) ? sample.expected[name] : undefined;
    const base = { name, question: q.instructions === undefined ? name : text(q.instructions) };
    const judged = (say: (v: unknown) => string, got: unknown) => (wanted === undefined ? {} : { expected: say(wanted), match: got === wanted });
    const noul = number(a.noul);
    if (q.type === 'noul' && noul !== undefined) {
      const yes = noul >= 0.5;
      const say = (v: unknown) => (v ? 'Yes' : 'No');
      return { ...base, options: [], answer: say(yes), probability: yes ? noul : 1 - noul, ...judged(say, yes) };
    }
    if (q.type === 'choice' && typeof a.choice === 'string' && q.criteria && typeof q.criteria === 'object' && !Array.isArray(q.criteria)) {
      const labels = q.criteria as Record<string, unknown>;
      const say = (v: unknown) => (typeof v === 'string' && typeof labels[v] === 'string' ? (labels[v] as string) : text(v));
      return { ...base, options: Object.keys(labels).map(say), answer: say(a.choice), probability: number(a.confidence), ...judged(say, a.choice) };
    }
    const score = number(a.score);
    if (q.type === 'score' && score !== undefined && Array.isArray(q.criteria)) {
      const levels = q.criteria;
      const say = (v: unknown) => text(levels[v as number] ?? v);
      const level = Math.round(score);
      return { ...base, options: levels.map(text), answer: say(level), probability: number(a.confidence), ...judged(say, level) };
    }
    return { ...base, options: [], answer: text(raw) };
  });
}

// --- What the pages draw ------------------------------------------------------

export interface BenchSeries {
  label: string;
  data: (number | null)[];
  color: string;
  dashed?: boolean;
  /** The model the series draws, in a comparison across models. */
  key?: string;
  /** Points that are no cell of this series (past its model's context): its line runs past them instead of breaking. */
  skip?: boolean[];
}

export interface BenchChart {
  id: string;
  title: string;
  type: 'line' | 'bar';
  labels: string[];
  series: BenchSeries[];
  xTitle?: string;
  yTitle: string;
}

export type CellKind = 'axis' | 'subject' | 'value' | 'gain' | 'missing' | 'inconclusive';

export interface BenchCell {
  text: string;
  kind: CellKind;
  /** Standard deviation, shown after the value. */
  sd?: string;
  title?: string;
}

export interface BenchColumn {
  label: string;
  kind: 'axis' | 'subject' | 'value' | 'gain';
}

export interface BenchTable {
  columns: BenchColumn[];
  rows: BenchCell[][];
}

export interface RunView {
  engine: string;
  version: string;
  url?: string;
  date: string;
  detail: string;
  host: string;
}

/**
 * One selectable benchmark: a table, the charts that visualize it and the runs
 * behind it, on one platform. Results on other platforms are never mixed in:
 * they follow in `others`, one view per platform, each with its own gains.
 */
export interface BenchView {
  id: string;
  /** The hardware platform every result of this view was measured on. */
  platform: string;
  /** The same suite on other platforms, after this one. */
  others: BenchView[];
  label: string;
  kicker: string;
  heading: string;
  description?: string;
  fixed: string;
  /** No result is measured yet: the page shows a short note instead of a table. */
  pending: boolean;
  charts: BenchChart[];
  table: BenchTable;
  inconclusive: boolean;
  runs: RunView[];
  hosts: string[];
  /** Why cells read N/A or not measured, one entry per distinct reason. */
  reasons: { engine: string; text: string }[];
  /** Where the suite stands against the category profile. */
  group: 'canonical' | 'other' | 'retired';
  /** Why a retired suite is kept as history. */
  retired?: string;
  /**
   * The suite split into the choices a model page offers: what it measures
   * ("Single user"), how ("autoregressive", "DFlash2 drafter") and the
   * model variant it ran ("Q4"); empty when there is no such choice.
   */
  facet: { base: string; option: string; variant: string; nodes: string };
}

/** One point of a highlight curve, along the canonical values of its axis. */
export interface HighlightPoint {
  /** The axis value, short ("128K"). */
  label: string;
  /** In the shown unit; null when not measured yet. */
  value: number | null;
  /** Hover text: the full axis value and the value with its unit. */
  tip: string;
  /** The value in the metric's recorded unit, so models compare on one scale; null when not measured yet. */
  raw: number | null;
  /** The compared reference at the same cell, in the recorded unit; null when it has no value there. */
  refRaw?: number | null;
}

export interface BenchHighlight {
  label: string;
  /** The headline value with its unit, or what keeps it from being measured. */
  value: string;
  /** The headline value in the metric's recorded unit, for bars and sorting across models; null when not measured. */
  raw: number | null;
  /** Whether a higher or a lower value is better. */
  better: 'higher' | 'lower';
  /** The compared reference at the headline cell, in the recorded unit. */
  reference?: { engine: string; raw: number | null; text: string };
  /** Where the headline value is read, e.g. "at depth 0". */
  at?: string;
  note: string;
  /** Nothing measured yet: the card reads as a placeholder. */
  pending: boolean;
  /** A curve over the canonical cells of the highlight's axis. */
  curve?: { axis: string; points: HighlightPoint[] };
  /** The drafter the value was measured with; null when the card shows drafters but this model serves none. */
  drafter?: string | null;
}

export interface BenchModel {
  id: string;
  /** The model's page under /benchmarks: its id, with dots and anything else outside [a-z0-9-] as dashes, so no path reads as a file extension. */
  slug: string;
  name: string;
  short: string;
  /** The category's profile key, e.g. `llm`. */
  categoryId: string;
  /** The category's label, e.g. "Text generation". */
  category: string;
  /** The model's class, e.g. "Large MoE", with what it leaves room for; null when none is named. */
  modelClass: { id: string; label: string; description: string } | null;
  /** The most machines one instance runs across (1 without tensor parallelism). */
  maxNodes: number;
  summary: string;
  format?: string;
  /** Platforms with results, the default first. */
  platforms: string[];
  /** Reference engines and builds, e.g. "llama.cpp b11069, 6fcaa16f". */
  reference: string | null;
  /** Reference engine names, for the model tab. */
  versus: string | null;
  measured: string;
  docPath?: string;
  docUrl?: string;
  /**
   * Set when an extension publishes the results: its maintainers measured
   * them, on their own hosts, not Gufo's maintainers in their controlled runs.
   */
  extension?: { name: string; title: string; key: string; version: string; maintainers: string[] };
  highlights: BenchHighlight[];
  /** The default variant's label, when the model has several variants. */
  variantLabel?: string;
  /** The model's other measured variants, with their highlights at the same cells. */
  variants: { key: string; label: string; highlights: BenchHighlight[] }[];
  /** The same highlights and variants on each platform the model has results on (`platforms`). */
  onPlatform: Record<string, Pick<BenchModel, 'highlights' | 'variantLabel' | 'variants'>>;
  views: BenchView[];
  notes: string[];
  samples: BenchSample[];
}

const GUFO = '#e8891c';
const REF = '#6a9bcc';
const PURPLE = '#8a76c4';
const GOLD = '#c2a14d';
const ACCENT = '#2f5d3a';
const GREY = '#9a958c';
// Colors by series within a role; the first pivot value gets the role's main color.
const palette = { subject: [GUFO, PURPLE, ACCENT, '#a5487a', '#8a5a2b'], reference: [REF, GOLD, GREY, '#3d6f6a', '#4b5d9a'] };

const GUFO_REPO = 'https://github.com/gufo-org/gufo';
const COMMIT = /^[0-9a-f]{40}$/;

// --- Formatting ---------------------------------------------------------------

const DATE = new Intl.DateTimeFormat('en-US', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' });
export const longDate = (iso: string) => DATE.format(new Date(`${iso}T00:00:00Z`));

/** Table precision: `digits` decimals when known, else two, or three significant digits below one. */
function plain(v: number, digits?: number) {
  if (digits !== undefined) return v.toFixed(digits);
  if (v !== 0 && Math.abs(v) < 1) return String(Number(v.toPrecision(3)));
  return v.toFixed(2);
}
/** Highlight precision, with thousands separators. */
function grouped(v: number, digits?: number) {
  if (digits !== undefined) return v.toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits });
  if (v !== 0 && Math.abs(v) < 1) return String(Number(v.toPrecision(3)));
  return v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}
const withUnit = (text: string, unit?: string) => (!unit ? text : unit === 'x' || unit === '%' ? `${text}${unit === 'x' ? '×' : '%'}` : `${text} ${unit}`);
const unitSuffix = (unit?: string) => (unit ? ` (${unit === 'x' ? '×' : unit})` : '');

// Units a metric can be shown in instead of its registry unit, as Gufo's
// render.py converts them: dimension and size in the base unit.
const UNIT_SCALES: Record<string, [string, number]> = {
  s: ['time', 1], ms: ['time', 1e-3], us: ['time', 1e-6],
  B: ['bytes', 1], KiB: ['bytes', 2 ** 10], MiB: ['bytes', 2 ** 20], GiB: ['bytes', 2 ** 30],
  'tok/s': ['token rate', 1], 'ktok/s': ['token rate', 1e3],
};

/**
 * The unit a metric is shown in and the divisor from its recorded unit: the
 * suite's unit for it, else the registry's `display_unit`, else its unit.
 */
function scaleFor(info: MetricInfo | undefined, suiteUnit?: string) {
  const unit = info?.unit;
  const shown = suiteUnit ?? info?.display_unit ?? unit;
  const from = unit ? UNIT_SCALES[unit] : undefined;
  const to = shown ? UNIT_SCALES[shown] : undefined;
  if (from && to && from[0] === to[0]) return { unit: shown, factor: to[1] / from[1] };
  return { unit, factor: 1 };
}

function paramText(registry: BenchRegistry, id: string, value: ParamValue) {
  const p = registry.parameters[id];
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (typeof value === 'number' && (p?.type === 'integer' || p?.type === 'number')) {
    return p.digits === undefined ? value.toLocaleString('en-US') : value.toLocaleString('en-US', { minimumFractionDigits: p.digits, maximumFractionDigits: p.digits });
  }
  return String(value);
}
const paramLabel = (registry: BenchRegistry, id: string, labels?: Record<string, string>) => {
  const p = registry.parameters[id];
  return `${labels?.[id] ?? p?.label ?? id}${unitSuffix(p?.unit)}`;
};
const isNumericAxis = (registry: BenchRegistry, id: string) => ['integer', 'number'].includes(registry.parameters[id]?.type);

/** Gain of the subject over the reference, positive when the subject is better. */
export function gain(subject: number, reference: number, better: 'higher' | 'lower') {
  const ratio = better === 'higher' ? subject / reference : reference / subject;
  if (!Number.isFinite(ratio)) return null;
  const text = ((ratio - 1) * 100).toFixed(1).replace(/^-0\.0$/, '0.0');
  return `${text.startsWith('-') ? '' : '+'}${text}%`;
}

function hostSummary(host: Record<string, string | number | boolean> | undefined) {
  if (!host) return '';
  const gpu = host.gpuName ? `${host.gpuName}${host.gpuArchitecture ? ` (${host.gpuArchitecture})` : ''}` : host.gpuArchitecture;
  const memory = typeof host.memoryTotalBytes === 'number' && host.memoryTotalBytes > 0 ? `${Math.round(host.memoryTotalBytes / 2 ** 30)} GiB ${host.memoryType ?? 'memory'}` : '';
  const os = [host.osName ?? (host.kernelRelease ? 'Linux' : ''), host.kernelRelease].filter(Boolean).join(' ');
  return [gpu, host.cpuModel, memory, host.rocmVersion && `ROCm ${host.rocmVersion}`, os]
    .filter(Boolean)
    .join(' · ');
}

/**
 * Inline Markdown of notes as HTML: `code`, **bold**, *emphasis* and
 * [links](https://...). Everything else is escaped text.
 */
export function inlineMarkdown(text: string) {
  const escape = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  return text
    .split(/(`[^`]+`)/)
    .map((part) => {
      if (/^`[^`]+`$/.test(part)) return `<code>${escape(part.slice(1, -1))}</code>`;
      return escape(part)
        .replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer" class="underline decoration-line-strong hover:decoration-ink">$1</a>')
        .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
        .replace(/(^|[^*])\*([^*\s][^*]*)\*/g, '$1<em>$2</em>');
    })
    .join('');
}

// --- Derivation ---------------------------------------------------------------

interface Context {
  doc: BenchDoc;
  registry: BenchRegistry;
  subject: string;
  /** URL of the source of an extension's runs, for revision links. */
  extensionSource?: string;
}

/** The platform results without a run belong to, and that the page shows first. */
export const DEFAULT_PLATFORM = 'Strix Halo';
const defaultPlatform = (doc: BenchDoc) => doc.model.platform ?? DEFAULT_PLATFORM;
/** The platform a run was measured on: its host's, else the model's default. */
function runPlatform(doc: BenchDoc, run: BenchRun | undefined) {
  const host = run ? doc.hosts[run.host] : undefined;
  return typeof host?.platform === 'string' && host.platform ? host.platform : defaultPlatform(doc);
}
/** The platform a result was measured on: its run's, else the model's default. */
const resultPlatform = (doc: BenchDoc, r: BenchResult) => runPlatform(doc, r.run ? doc.runs[r.run] : undefined);
/** Platforms a suite has results on, the default first; the default alone when it has none. */
function suitePlatforms(doc: BenchDoc, s: BenchSuite) {
  const found = new Set(s.results.map((r) => resultPlatform(doc, r)));
  const others = [...found].filter((p) => p !== defaultPlatform(doc)).sort();
  return found.has(defaultPlatform(doc)) || !others.length ? [defaultPlatform(doc), ...others] : others;
}
/** The suite with only its results on `platform`, so tables and gains never mix platforms. */
const onPlatform = (doc: BenchDoc, s: BenchSuite, platform: string): BenchSuite => ({ ...s, results: s.results.filter((r) => resultPlatform(doc, r) === platform) });
const platformSlug = (platform: string) => platform.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

const sameParams = (a: Record<string, ParamValue>, b: Record<string, ParamValue>, axes: string[]) => axes.every((x) => a[x] === b[x]);
const find = (s: BenchSuite, engine: string, params: Record<string, ParamValue>) =>
  s.results.find((r) => r.engine === engine && sameParams(r.params, params, s.axes));

/** A metric's numeric value in one result, or null when there is none to draw. */
function numeric(r: BenchResult | undefined, metric: string) {
  if (!r || (r.status !== 'measured' && r.status !== 'inconclusive')) return null;
  return r.metrics?.[metric]?.value ?? null;
}

const NOT_MEASURED = 'Not measured yet';

function valueCell(r: BenchResult | undefined, metric: string, factor: number, subject: boolean, digits?: number): BenchCell {
  if (!r) return { text: '—', kind: 'missing' };
  if (r.status === 'todo') return { text: NOT_MEASURED, kind: 'missing', ...(r.reason ? { title: r.reason } : {}) };
  if (r.status === 'unsupported') return { text: 'N/A', kind: 'missing', title: r.reason ?? 'Not supported by this engine' };
  const m = r.metrics?.[metric];
  if (!m || m.value === null) return { text: 'N/A', kind: 'missing', title: r.reason ?? 'Not supported by this engine' };
  const d = m.digits ?? digits;
  const sd = m.sd ? plain(m.sd / factor, d) : undefined;
  if (r.status === 'inconclusive') return { text: plain(m.value / factor, d), sd, kind: 'inconclusive', title: 'Inconclusive measurement' };
  return { text: plain(m.value / factor, d), sd, kind: subject ? 'subject' : 'value' };
}

function gainCell(mine: BenchResult | undefined, theirs: BenchResult | undefined, metric: string, better: 'higher' | 'lower'): BenchCell {
  if (!mine || !theirs) return { text: '—', kind: 'missing' };
  if (mine.status === 'todo' || theirs.status === 'todo') return { text: '—', kind: 'missing', title: NOT_MEASURED };
  const a = numeric(mine, metric);
  const b = numeric(theirs, metric);
  if (a === null || b === null) return { text: 'N/A', kind: 'missing' };
  // As Gufo's render.py: a zero or negative value has no meaningful gain.
  if (a <= 0 || b <= 0) return { text: '—', kind: 'missing' };
  const text = gain(a, b, better) ?? 'N/A';
  return mine.status === 'inconclusive' || theirs.status === 'inconclusive'
    ? { text, kind: 'inconclusive', title: 'Inconclusive measurement' }
    : { text, kind: 'gain' };
}

/** A suite as one view per platform: the default (or first) platform, then the others. */
function deriveSuite(ctx: Context, s: BenchSuite, group: BenchView['group']): BenchView {
  const [first, ...others] = suitePlatforms(ctx.doc, s).map((p) => derivePlatform(ctx, onPlatform(ctx.doc, s, p), p));
  // The sidebar describes the suite by its first measured platform; a retired one by its state.
  const kicker = s.retired ? 'Retired' : ([first, ...others].find((v) => !v.pending)?.kicker ?? first.kicker);
  const retired = s.retired ? { retired: s.retired.reason } : {};
  return { ...first, kicker, group, ...retired, others: others.map((o) => ({ ...o, group, ...retired })) };
}

// Titles of the canonical suites a model may not have recorded, as Gufo's own models title them.
const CANONICAL_TITLES: Record<string, string> = {
  'single-ar': 'Single user, autoregressive',
  'single-drafter': 'Single user, drafter',
  'multi-ar': 'Multiple users, autoregressive',
  'multi-drafter': 'Multiple users, drafter',
  'single-request': 'Single request',
  'multi-request': 'Concurrency',
  requests: 'Requests',
  loading: 'Loading time',
  memory: 'Memory occupation',
};
const titleOf = (id: string) => CANONICAL_TITLES[id] ?? `${id.charAt(0).toUpperCase()}${id.slice(1).replace(/-/g, ' ')}`;
const capitalized = (text: string) => `${text.charAt(0).toUpperCase()}${text.slice(1)}`;

/**
 * A suite as a model page's choices: its title's first part is what it
 * measures, the rest how ("autoregressive", "DFlash2 drafter"), and its
 * variant label which build. Parts that repeat the variant are dropped.
 */
function suiteFacet(ctx: Context, s: BenchSuite): BenchView['facet'] {
  const variant = s.variant ? (ctx.doc.model.variants?.[s.variant]?.label.replace(/`/g, '') ?? s.variant) : '';
  const named = drafterTitle(ctx, s);
  const parts = named.title.split(', ').filter((p) => p !== variant);
  // A canonical drafter suite reads "drafter" in its title: the choice names which.
  const rest = parts.slice(1).map((p) => (named.canonical && named.drafter && p === 'drafter' ? `${named.drafter} drafter` : p));
  const option = [...rest, ...(s.retired ? ['retired'] : [])].join(', ');
  const facet = { base: parts[0] ?? s.id, option: option && capitalized(option), variant, nodes: '1' };
  if (!s.axes.includes('tp_ranks')) return facet;
  // A tensor-parallel suite (`single-ar-tp2`) is its one-node sibling's choice on more nodes: the most it ran.
  const ranks = s.results.map((r) => Number(r.params.tp_ranks)).filter(Number.isFinite);
  const nodes = String(ranks.length ? Math.max(...ranks) : 1);
  const sibling = ctx.doc.suites.find((x) => x.id === s.id.replace(/-tp\d+$/, '') && !x.axes.includes('tp_ranks'));
  return { ...facet, ...(sibling ? { option: suiteFacet(ctx, sibling).option } : {}), nodes };
}

/** A canonical suite the model has not recorded: a placeholder in its place in the category's order. */
function placeholderView(ctx: Context, id: string, served: boolean): BenchView {
  const why = served ? NOT_MEASURED : 'No drafter served';
  const title = titleOf(id);
  const [base, ...rest] = title.split(', ');
  return {
    id, platform: defaultPlatform(ctx.doc), others: [], label: title, kicker: why, heading: title,
    description: served ? `The category's canonical suite ${id} has no results for this model yet.` : 'The model serves no drafter, so it has no drafter suites.',
    fixed: '', pending: true, charts: [], table: { columns: [], rows: [] }, inconclusive: false, runs: [], hosts: [], reasons: [], group: 'canonical',
    facet: { base, option: capitalized(rest.join(', ')), variant: '', nodes: '1' },
  };
}

// Drafters by their published names; others read as their id.
const DRAFTER_NAMES: Record<string, string> = { mtp: 'MTP', dflash2: 'DFlash2', dspark: 'DSpark' };
const DRAFTER_FAMILY = /^(?:single|multi)-drafter(?:-.+)?$/;

/**
 * A drafter suite's title and drafter. The category's drafter suites read
 * generically ("Single user, drafter"), with the drafter as their kicker: they
 * hold whichever drafter the model serves. Another drafter's suites
 * (`single-drafter-mtp`) name it ("Single user, MTP drafter").
 */
function drafterTitle(ctx: Context, s: BenchSuite): { title: string; drafter?: string; canonical?: boolean } {
  const drafter = s.fixed.drafter;
  if (typeof drafter !== 'string' || s.retired) return { title: s.title };
  const name = DRAFTER_NAMES[drafter] ?? drafter;
  const canonical = (profileOf(ctx.doc, ctx.registry)?.drafter ?? []).some((id) => s.id === id || (s.variant && s.id === `${id}-${s.variant}`));
  const parts = s.title.split(', ');
  const at = parts.findIndex((p) => p.toLowerCase() === name.toLowerCase());
  if (at >= 0 && (canonical || DRAFTER_FAMILY.test(s.id))) parts[at] = canonical ? 'drafter' : `${name} drafter`;
  return { title: parts.join(', '), drafter: name, canonical };
}

function derivePlatform(ctx: Context, s: BenchSuite, platform: string): BenchView {
  const { doc, registry, subject } = ctx;
  const named = drafterTitle(ctx, s);
  // A canonical drafter suite says which drafter it measures in its kicker.
  const kickerOf = (text: string) => (named.canonical && named.drafter ? `${named.drafter} · ${text}` : text);
  const engineIds = Object.keys(doc.engines);
  const name = (e: string) => doc.engines[e]?.name ?? e;
  const variant = s.variant ? doc.model.variants?.[s.variant]?.label.replace(/`/g, '') : undefined;
  // Variant keys read as their labels, without Markdown code marks.
  const valueText = (a: string, v: ParamValue) =>
    a === 'model_variant' && typeof v === 'string' && doc.model.variants?.[v] ? doc.model.variants[v].label.replace(/`/g, '') : paramText(registry, a, v);
  const display = s.display ?? {};
  const measured = (r: BenchResult) => r.status === 'measured' || r.status === 'inconclusive';

  const fixed = Object.entries(s.fixed)
    .map(([k, v]) => {
      const p = registry.parameters[k];
      return `${p?.label ?? k} ${valueText(k, v)}${p?.unit ? ` ${p.unit}` : ''}`;
    })
    .join(' · ');
  const reasons = [...new Map(s.results.filter((r) => r.reason).map((r) => [`${r.engine} ${r.reason}`, { engine: name(r.engine), text: r.reason! }])).values()];
  const base = {
    id: s.id,
    platform,
    others: [] as BenchView[],
    label: named.title,
    // Gufo's titles often name the variant already.
    heading: variant && !named.title.split(', ').includes(variant) ? `${named.title}, ${variant}` : named.title,
    ...(s.description ? { description: s.description } : {}),
    fixed,
    reasons,
    group: 'canonical' as BenchView['group'],
    facet: suiteFacet(ctx, s),
  };

  // Nothing measured yet: a short note, no empty table.
  if (!s.results.some(measured)) {
    return { ...base, kicker: kickerOf(variant ? `${variant} · ${NOT_MEASURED.toLowerCase()}` : named.canonical ? NOT_MEASURED.toLowerCase() : NOT_MEASURED), pending: true, charts: [], table: { columns: [], rows: [] }, inconclusive: false, runs: [], hosts: [] };
  }

  // Subject first, then the compared reference, then any other engine with results.
  // An engine whose every result is unsupported gets no columns: its reasons say why.
  const engines = [...new Set([subject, ...(s.compare ? [s.compare] : []), ...engineIds])].filter((e) =>
    s.results.some((r) => r.engine === e && !(r.status === 'unsupported' || (r.status === 'measured' && s.metrics.every((m) => r.metrics?.[m]?.value == null)))),
  );
  const compare = s.compare && s.compare !== subject && engines.includes(s.compare) && engines.includes(subject) ? s.compare : undefined;

  // Which axes are rows and which become column groups. `display.columns` says
  // so; otherwise a numeric first axis is the rows and the few other axes
  // become column groups when they fill most of the grid (depth by workload).
  // Anything else lists every axis as rows.
  const distinctBy = (axes: string[]) => [...new Map(s.results.map((r) => [JSON.stringify(axes.map((a) => r.params[a])), r])).values()];
  let rowAxes: string[];
  let pivotAxes: string[];
  if (display.columns) {
    pivotAxes = [display.columns];
    rowAxes = s.axes.filter((a) => a !== display.columns);
  } else if (s.axes.length > 1 && isNumericAxis(registry, s.axes[0])) {
    const [first, ...rest] = s.axes;
    const perEngine = Math.max(...engines.map((e) => s.results.filter((r) => r.engine === e).length));
    const groups = distinctBy(rest).length;
    const pivot = groups >= 2 && groups <= 4 && perEngine >= 0.5 * distinctBy([first]).length * groups;
    rowAxes = pivot ? [first] : s.axes;
    pivotAxes = pivot ? rest : [];
  } else {
    rowAxes = s.axes;
    pivotAxes = [];
  }

  // Rows in result order, sorted along a single numeric row axis.
  // A skipped cell (depth 0) only the reference recorded has nothing of the subject's to show.
  const subjectAt = (r: BenchResult) => s.results.some((x) => x.engine === subject && sameParams(x.params, r.params, rowAxes));
  let rowResults = rowAxes.length ? distinctBy(rowAxes).filter((r) => !skipped(r.params) || subjectAt(r)) : [];
  if (rowAxes.length === 1 && isNumericAxis(registry, rowAxes[0])) rowResults = rowResults.sort((a, b) => Number(a.params[rowAxes[0]]) - Number(b.params[rowAxes[0]]));
  const rowParams = rowResults.map((r) => Object.fromEntries(rowAxes.map((a) => [a, r.params[a]])));
  // Column groups in result order when display.columns names them, else the fullest first.
  const pivotKey = (r: BenchResult) => JSON.stringify(pivotAxes.map((a) => r.params[a]));
  const pivotCount = (r: BenchResult) => s.results.filter((x) => pivotKey(x) === pivotKey(r)).length;
  const pivots = distinctBy(pivotAxes)
    .map((r, i) => ({ r, i, n: display.columns ? 0 : pivotCount(r) }))
    .sort((a, b) => b.n - a.n || a.i - b.i)
    .map(({ r }) => Object.fromEntries(pivotAxes.map((a) => [a, r.params[a]])));
  // Numeric pivot values follow their parameter, as in Gufo's tables ("Hosts 2");
  // variant keys read as their labels.
  const pivotText = (p: Record<string, ParamValue>) =>
    pivotAxes.map((a) => (isNumericAxis(registry, a) ? `${display.labels?.[a] ?? registry.parameters[a]?.label ?? a} ${paramText(registry, a, p[a])}` : valueText(a, p[a]))).join(', ');
  const rowText = (row: Record<string, ParamValue>) => rowAxes.map((a) => valueText(a, row[a])).join(', ');
  // An output size reads "W × H"; a chart labels its bars with only the axes that vary.
  const sized = rowAxes.includes('width') && rowAxes.includes('height');
  const varying = rowAxes.filter((a) => new Set(rowParams.map((r) => JSON.stringify(r[a]))).size > 1);
  const chartText = (row: Record<string, ParamValue>) => {
    const parts = varying.filter((a) => !(sized && (a === 'width' || a === 'height'))).map((a) => valueText(a, row[a]));
    return (sized ? [...parts, `${row.width} × ${row.height}`] : parts).join(', ') || rowText(row);
  };

  const metricInfo = (m: string) => registry.metrics[m] ?? { label: m, better: 'higher' as const };
  const scales = Object.fromEntries(
    s.metrics.map((m) => [m, scaleFor(registry.metrics[m], display.units?.[m])]),
  );
  const cell = (e: string, params: Record<string, ParamValue>, m: string) => valueCell(find(s, e, params), m, scales[m].factor, e === subject, metricInfo(m).digits);

  // A ratio of the subject's value between two column groups, by the metric's direction.
  const ratio = display.ratio && display.columns ? display.ratio : undefined;
  const ratioCell = (row: Record<string, ParamValue>, m: string): BenchCell => {
    const value = numeric(find(s, subject, { ...row, [display.columns!]: ratio!.of }), m);
    const of = numeric(find(s, subject, { ...row, [display.columns!]: ratio!.to }), m);
    if (value === null || of === null || value <= 0 || of <= 0) return { text: '—', kind: 'missing' };
    const x = metricInfo(m).better === 'higher' ? value / of : of / value;
    return ratio!.style === 'times' ? { text: `${x.toFixed(ratio!.digits ?? 2)}×`, kind: 'gain' } : { text: `${(x * 100).toFixed(ratio!.digits ?? 0)}%`, kind: 'gain' };
  };

  // Table.
  const columns: BenchColumn[] = [];
  const rows: BenchCell[][] = [];
  if (!rowAxes.length && !pivotAxes.length) {
    columns.push({ label: 'Measurement', kind: 'axis' }, ...engines.map((e) => ({ label: name(e), kind: e === subject ? 'subject' as const : 'value' as const })));
    if (compare) columns.push({ label: 'Gain', kind: 'gain' });
    for (const m of s.metrics) {
      const row: BenchCell[] = [{ text: `${metricInfo(m).label}${unitSuffix(scales[m].unit)}`, kind: 'axis' }];
      for (const e of engines) row.push(cell(e, {}, m));
      if (compare) row.push(gainCell(find(s, subject, {}), find(s, compare, {}), m, metricInfo(m).better));
      rows.push(row);
    }
  } else {
    if (rowAxes.length) for (const a of rowAxes) columns.push({ label: paramLabel(registry, a, display.labels), kind: 'axis' });
    else columns.push({ label: 'Result', kind: 'axis' });
    const one = s.metrics.length === 1 && !pivotAxes.length;
    for (const m of s.metrics) {
      for (const p of pivots) {
        const what = [pivotText(p), metricInfo(m).label.toLowerCase()].filter(Boolean).join(' ');
        for (const e of engines) {
          const who = engines.length > 1 || one ? name(e) : '';
          columns.push({ label: `${[who, one ? '' : what].filter(Boolean).join(' ')}${unitSuffix(scales[m].unit)}`, kind: e === subject ? 'subject' : 'value' });
        }
        if (compare) columns.push({ label: 'Gain', kind: 'gain' });
      }
    }
    if (ratio) for (const m of s.metrics) columns.push({ label: s.metrics.length === 1 ? ratio.label : `${ratio.label} ${metricInfo(m).label.toLowerCase()}`, kind: 'gain' });
    for (const row of rowParams.length ? rowParams : [{}]) {
      const cells: BenchCell[] = rowAxes.length ? rowAxes.map((a) => ({ text: valueText(a, row[a]), kind: 'axis' as const })) : [{ text: variant ?? s.title, kind: 'axis' }];
      for (const m of s.metrics) {
        for (const p of pivots) {
          const params = { ...row, ...p };
          for (const e of engines) cells.push(cell(e, params, m));
          if (compare) cells.push(gainCell(find(s, subject, params), find(s, compare, params), m, metricInfo(m).better));
        }
      }
      if (ratio) for (const m of s.metrics) cells.push(ratioCell(row, m));
      rows.push(cells);
    }
  }

  // Charts: a single numeric row axis draws lines across it; otherwise bars.
  // Suites with several row axes, or a single value to draw, keep to the table.
  const line = rowAxes.length === 1 && isNumericAxis(registry, rowAxes[0]);
  const points = rowParams.length ? rowParams : [{}];
  const labels = rowParams.length ? rowParams.map(sized ? chartText : rowText) : [variant ?? s.title];
  const rowTitle = rowAxes.map((a) => registry.parameters[a]?.label.toLowerCase() ?? a).join(', ');
  const charts: BenchChart[] = [];
  if ((rowAxes.length <= 1 || sized) && points.length <= 16) {
    for (const m of s.metrics) {
      const info = metricInfo(m);
      const series: BenchSeries[] = [];
      for (const e of engines) {
        const role = doc.engines[e]?.role === 'subject' ? 'subject' : 'reference';
        pivots.forEach((p, k) => {
          const data = points.map((row) => {
            const v = numeric(find(s, e, { ...row, ...p }), m);
            return v === null ? null : v / scales[m].factor;
          });
          series.push({
            label: [name(e), pivotText(p)].filter(Boolean).join(' '),
            data,
            color: palette[role][k % palette[role].length],
            ...(line && role === 'reference' ? { dashed: true } : {}),
          });
        });
      }
      const drawn = series.filter((x) => x.data.some((v) => v !== null));
      if (drawn.reduce((n, x) => n + x.data.filter((v) => v !== null).length, 0) < 2) continue;
      charts.push({
        id: `${doc.model.id}-${s.id}${platform === defaultPlatform(doc) ? '' : `-${platformSlug(platform)}`}-${m}`,
        title: line ? `${info.label} across ${rowTitle}` : sized ? `${info.label} by output size` : rowAxes.length ? `${info.label} by ${rowTitle}` : info.label,
        type: line ? 'line' : 'bar',
        labels,
        series: drawn,
        ...(rowAxes.length === 1 ? { xTitle: paramLabel(registry, rowAxes[0], display.labels) } : {}),
        yTitle: `${info.label}${unitSuffix(scales[m].unit)}`,
      });
    }
  }

  // The runs behind the suite, subject first.
  const runIds = [...new Set(s.results.flatMap((r) => (r.run ? [r.run] : [])))].sort(
    (a, b) => Number(doc.runs[b].engine === subject) - Number(doc.runs[a].engine === subject) || doc.runs[a].date.localeCompare(doc.runs[b].date),
  );
  // Runs of one build on one day read the same; list each once.
  const runs = [...new Map(runIds.map((id) => runView(ctx, doc.runs[id])).map((r) => [JSON.stringify([r.engine, r.version, r.date, r.detail]), r])).values()];
  const hosts = [...new Set(runIds.map((id) => hostSummary(doc.hosts[doc.runs[id].host])).filter(Boolean))];

  return {
    ...base,
    kicker: kickerOf(variant ?? (s.axes.length ? s.axes.map((a) => display.labels?.[a] ?? registry.parameters[a]?.label ?? a).join(' · ') : 'Summary')),
    pending: false,
    charts,
    table: { columns, rows },
    inconclusive: rows.some((row) => row.some((c) => c.kind === 'inconclusive')),
    runs,
    hosts,
  };
}

function runView(ctx: Context, r: BenchRun): RunView {
  const engine = ctx.doc.engines[r.engine]?.name ?? r.engine;
  const gufoBuild = r.engine === 'gufo' && COMMIT.test(r.version);
  const ext = r.extension;
  const extUrl = ext && ctx.extensionSource && COMMIT.test(ext.revision) ? `${ctx.extensionSource.replace(/\.git$/, '')}/tree/${ext.revision}` : undefined;
  return {
    engine,
    version: ext ? `${ext.name} ${ext.version} (${ext.revision.slice(0, 7)})` : gufoBuild ? r.version.slice(0, 8) : r.version,
    url: extUrl ?? (gufoBuild ? `${GUFO_REPO}/commit/${r.version}` : undefined),
    date: r.date,
    detail: [ext && `Gufo ${COMMIT.test(r.version) ? r.version.slice(0, 8) : r.version}`, r.build, r.dirty && 'uncommitted changes'].filter(Boolean).join(' · '),
    host: hostSummary(ctx.doc.hosts[r.host]),
  };
}

// --- The category profile -----------------------------------------------------
//
// As Gufo's tools/gufo/benchmarks/core.py: a profile's `suites` are the
// category's canonical suites and cells, and its `highlights` the headline
// numbers every model of the category shows. Results at canonical cells
// compare across models; other suites and cells stay outside the comparison.

const profileOf = (doc: BenchDoc, registry: BenchRegistry): ProfileInfo | undefined =>
  Object.hasOwn(registry.profiles, doc.model.category) ? registry.profiles[doc.model.category] : undefined;

/** Live (not retired) suites meeting `id`: the suite itself, or `<id>-<variant>` per variant. */
const matchingSuites = (doc: BenchDoc, id: string) => doc.suites.filter((s) => !s.retired && (s.id === id || (s.variant && s.id === `${id}-${s.variant}`)));

const variantKeys = (doc: BenchDoc) => {
  const keys = Object.keys(doc.model.variants ?? {});
  return keys.length ? keys : ['default'];
};

/** How far a measured depth may be from its target, as core.py's `depth_tolerance`: max(32, 0.5% of it). */
const DEPTH_TOLERANCE = 0.005;
const depthTolerance = (depth: number) => Math.max(32, Math.trunc(depth * DEPTH_TOLERANCE));

/** The variant a model's highlights show: `model.default_variant`, else the first listed; null without variants. */
export function defaultVariant(doc: BenchDoc): string | null {
  const keys = Object.keys(doc.model.variants ?? {});
  const wanted = doc.model.default_variant;
  if (typeof wanted === 'string' && keys.includes(wanted)) return wanted;
  return keys[0] ?? null;
}

/** The profile's required suites, plus its drafter suites when the model serves a drafter. */
function requiredIds(doc: BenchDoc, profile: ProfileInfo | undefined) {
  const ids = [...(profile?.required ?? [])];
  if (doc.model.drafter) for (const s of profile?.drafter ?? []) if (!ids.includes(s)) ids.push(s);
  return ids;
}

/** The canonical cells of a profile suite for this model; null when `model.max_context` is needed but unset. */
export function canonicalCells(doc: BenchDoc, spec: ProfileSuite): Record<string, ParamValue>[] | null {
  if (Array.isArray(spec.points)) return spec.points.map((p) => ({ ...p }));
  const grid: Record<string, ParamValue[]> = Object.fromEntries(
    Object.entries(spec.grid ?? {}).map(([axis, values]) => [axis, values === '$variants' ? variantKeys(doc) : Array.isArray(values) ? [...values] : []]),
  );
  const fit = spec.context_fit;
  if (fit && fit.axis in grid) {
    const limit = (doc.model as Record<string, unknown>)[fit.limit ?? 'max_context'];
    if (!Number.isInteger(limit)) return null;
    const used = Number(spec.fixed?.prompt_tokens ?? 0) + Number(spec.fixed?.output_tokens ?? 0);
    const align = Math.max(1, Math.trunc(fit.align ?? 1));
    // Grid values whose turn fits the context, then the deepest aligned value that still fits
    // (never past the grid's last value). A depth fits with its tolerance free: a prefix that
    // tokenizes that much longer than estimated still fits a server at the model's maximum.
    const fits = (v: number) => v + depthTolerance(v) + used <= (limit as number);
    const values = grid[fit.axis].filter((v) => fits(Number(v)));
    let ceiling = Math.floor(((limit as number) - used) / align) * align;
    while (ceiling > 0 && !fits(ceiling)) ceiling -= align;
    const axisValues = grid[fit.axis].map(Number);
    ceiling = Math.min(ceiling, axisValues.length ? Math.max(...axisValues) : 0);
    grid[fit.axis] = [...values, ...(ceiling >= 0 && !values.includes(ceiling) ? [ceiling] : [])];
  }
  if (!Object.keys(grid).length) return [];
  let cells: Record<string, ParamValue>[] = [{}];
  for (const [axis, values] of Object.entries(grid)) cells = cells.flatMap((cell) => values.map((value) => ({ ...cell, [axis]: value })));
  return cells;
}

/**
 * Canonical cells the site leaves out: Gufo does not run its canonical suites
 * at depth 0, so the profile's depth grid starts at the first depth past it on
 * every axis, card and comparison. Results a suite did record there stay in its
 * table and chart, unless only the reference has them.
 */
const SKIPPED_CELLS: Record<string, ParamValue[]> = { depth: [0] };
const skipped = (cell: Record<string, ParamValue>) => Object.entries(SKIPPED_CELLS).some(([axis, values]) => axis in cell && values.includes(cell[axis]));

/** The canonical cells the site shows: `canonicalCells` without the skipped ones. */
function shownCells(doc: BenchDoc, spec: ProfileSuite) {
  return canonicalCells(doc, spec)?.filter((cell) => !skipped(cell)) ?? null;
}

/** The subject engines; `gufo` for a document that names none. */
function subjectEngines(doc: BenchDoc) {
  const ids = Object.keys(doc.engines).filter((e) => doc.engines[e].role === 'subject');
  return new Set(ids.length ? ids : ['gufo']);
}

/** The subject's measured result at a cell on the model's default platform (other suite axes free). */
function cellResult(doc: BenchDoc, s: BenchSuite, cell: Record<string, ParamValue>, platform = defaultPlatform(doc)) {
  const subjects = subjectEngines(doc);
  return s.results.find((r) => subjects.has(r.engine) && r.status === 'measured' && Object.entries(cell).every(([k, v]) => r.params[k] === v) && resultPlatform(doc, r) === platform);
}

/**
 * The suite id a highlight shows and the suite, if the model has it: `id`,
 * else its `variant` suite. Every highlight of a model shows one variant: a
 * per-variant suite of another variant never stands in.
 */
function highlightSuite(doc: BenchDoc, id: string, variant: string | null): { id: string; suite?: BenchSuite } {
  const suites = matchingSuites(doc, id);
  const exact = suites.find((s) => s.id === id);
  if (exact) return { id, suite: exact };
  if (!suites.length || variant === null) return { id };
  const wanted = `${id}-${variant}`;
  return { id: wanted, suite: suites.find((s) => s.id === wanted) };
}

export interface DerivedHighlight {
  suite: string;
  /** The profile suite the highlight reads (the suite, or the one `suite` is a variant of). */
  canonical: string;
  metric: string;
  label: string;
  params: Record<string, ParamValue>;
  over?: string;
  platform: string;
  points: { params: Record<string, ParamValue>; result: BenchResult | null }[];
}

/**
 * The model's headline numbers, derived from its category profile's
 * `highlights` as core.py's `highlights`: each with the cells shown (one, or
 * one per canonical value of its `over` axis) and the subject's measured
 * result there, or null (not measured yet). All show the default variant
 * (`defaultVariant`), which "$variant" stands for. A highlight of a suite the
 * model neither has nor requires is left out; a required one, or one it has
 * for other variants only, shows no results. When the model serves a drafter, a
 * highlight's `drafted` suite and params replace its own. Without `model.max_context`, a curve runs over the grid
 * values the suite measured.
 */
export function profileHighlights(doc: BenchDoc, registry: BenchRegistry, variant: string | null = defaultVariant(doc), platform = defaultPlatform(doc)): DerivedHighlight[] {
  const profile = profileOf(doc, registry);
  const required = requiredIds(doc, profile);
  const served = doc.model.drafter;
  const shown: DerivedHighlight[] = [];
  for (const highlight of profile?.highlights ?? []) {
    const item = served && highlight.drafted ? { ...highlight, ...highlight.drafted } : highlight;
    const found = highlightSuite(doc, item.suite, variant);
    let suite = found.suite;
    if (!matchingSuites(doc, item.suite).length && !required.includes(item.suite)) continue;
    // Another drafter's numbers never stand for the served one.
    if (suite && served && (profile?.drafter ?? []).includes(item.suite) && suite.fixed.drafter !== served) suite = undefined;
    const params = Object.fromEntries(Object.entries(item.params ?? {}).map(([k, v]) => [k, v === '$variant' ? (variant ?? 'default') : v]));
    let cells = [params];
    if (item.over) {
      const over = item.over;
      const hint = profile?.suites?.[item.suite] ?? {};
      let all = canonicalCells(doc, hint);
      if (all === null) {
        // No model.max_context: the grid values the suite measured.
        const values = hint.grid?.[over];
        const grid = values === '$variants' ? variantKeys(doc) : Array.isArray(values) ? values : [];
        all = grid.map((value) => ({ ...params, [over]: value })).filter((cell) => suite && cellResult(doc, suite, cell, platform));
      }
      const values = [...new Set(all.filter((c) => over in c && Object.entries(params).every(([k, v]) => (k in c ? c[k] : v) === v)).map((c) => c[over]))];
      cells = values.map((value) => ({ ...params, [over]: value }));
    }
    shown.push({
      suite: found.id, canonical: item.suite, metric: item.metric, label: item.label, params, ...(item.over ? { over: item.over } : {}), platform,
      points: cells.map((cell) => ({ params: cell, result: (suite && cellResult(doc, suite, cell, platform)) || null })),
    });
  }
  return shown;
}

/**
 * A suite with a not-measured result at every canonical cell its subject has
 * none for, so tables and charts show the gap instead of leaving the row out.
 * Cells the suite's fixed settings rule out, or that do not name every axis,
 * stay out.
 */
function withCanonicalCells(ctx: Context, s: BenchSuite, spec: ProfileSuite | undefined): BenchSuite {
  if (!spec || s.retired) return s;
  const cells = shownCells(ctx.doc, spec) ?? [];
  const results = [...s.results];
  for (const cell of cells) {
    if (Object.entries(cell).some(([k, v]) => !s.axes.includes(k) && s.fixed[k] !== v)) continue;
    const params = Object.fromEntries(Object.entries(cell).filter(([k]) => s.axes.includes(k)));
    if (!s.axes.every((a) => a in params)) continue;
    const has = results.some((r) => r.engine === ctx.subject && sameParams(r.params, params, s.axes) && resultPlatform(ctx.doc, r) === defaultPlatform(ctx.doc));
    if (!has) results.push({ engine: ctx.subject, params, status: 'todo' });
  }
  return results.length === s.results.length ? s : { ...s, results };
}

/** An axis value, short: 131,072 tokens read 128K. */
function shortValue(registry: BenchRegistry, axis: string, v: ParamValue) {
  if (registry.parameters[axis]?.unit === 'tokens' && typeof v === 'number' && v >= 1024 && v % 1024 === 0) {
    return v % 2 ** 20 === 0 ? `${v / 2 ** 20}M` : `${v / 1024}K`;
  }
  // A round decimal million (the 1,000,000-token depth) reads 1M.
  if (registry.parameters[axis]?.unit === 'tokens' && typeof v === 'number' && v >= 1e6 && v % 1e6 === 0) return `${v / 1e6}M`;
  return paramText(registry, axis, v);
}

/** One highlight as a card: a value, or a curve with its first value as the headline. */
function formatHighlight(ctx: Context, h: DerivedHighlight): BenchHighlight {
  const { doc, registry } = ctx;
  const profile = profileOf(doc, registry);
  // The suite the card reads; absent when the model has not recorded it (or not for the default variant).
  const suite = doc.suites.find((x) => x.id === h.suite);
  const s = suite && onPlatform(doc, suite, h.platform);
  const info = registry.metrics[h.metric];
  const scale = scaleFor(info, suite?.display?.units?.[h.metric]);
  const axes = suite?.axes ?? profile?.suites?.[h.canonical]?.axes ?? [];
  const variant = suite?.variant ?? (h.suite !== h.canonical ? h.suite.slice(h.canonical.length + 1) : undefined);
  // A drafter card shows the served drafter, never another one the suite may measure.
  const drafter = ((profile?.drafter ?? []).includes(h.canonical) && doc.model.drafter) || (typeof suite?.fixed.drafter === 'string' ? suite.fixed.drafter : undefined);
  const text = (r: BenchResult) => withUnit(grouped(r.metrics![h.metric].value! / scale.factor, r.metrics?.[h.metric]?.digits ?? info?.digits), scale.unit);
  const shownOf = (r: BenchResult | null) => (r && r.metrics?.[h.metric]?.value != null ? r.metrics[h.metric].value! / scale.factor : null);
  // What the card measures beyond its label: the variant, the drafter and fixed cell values.
  const context = [
    variant && doc.model.variants?.[variant]?.label.replace(/`/g, ''),
    drafter,
    ...Object.entries(h.params).filter(([k]) => k !== h.over && axes.length > 1).map(([k, v]) => paramText(registry, k, v)),
  ].filter(Boolean) as string[];
  const better = info?.better ?? 'higher';
  // The compared reference, on the same platform; never another subject.
  const compare = s?.compare && !subjectEngines(doc).has(s.compare) ? s.compare : undefined;
  const refAt = (params: Record<string, ParamValue>) => (compare && s ? find(s, compare, params) : undefined);

  if (h.over) {
    const over = h.over;
    const shown = h.points.filter((p) => !skipped(p.params));
    const points = shown.map((p) => {
      const value = shownOf(p.result);
      const at = `${registry.parameters[over]?.label ?? over} ${paramText(registry, over, p.params[over])}`;
      return {
        label: shortValue(registry, over, p.params[over]), value, tip: `${at}: ${p.result && value !== null ? text(p.result) : NOT_MEASURED.toLowerCase()}`,
        raw: value === null ? null : numeric(p.result!, h.metric),
        ...(compare ? { refRaw: numeric(refAt(p.params), h.metric) } : {}),
      };
    });
    const measured = shown.filter((p) => shownOf(p.result) !== null);
    const first = measured[0];
    const last = measured[measured.length - 1];
    const missing = points.length - measured.length;
    const notes = [
      ...context,
      last && last !== first ? `${shortValue(registry, over, last.params[over])}: ${text(last.result!)}` : '',
      missing ? `${missing} of ${points.length} not measured yet` : '',
    ];
    return {
      label: h.label,
      value: first ? text(first.result!) : NOT_MEASURED,
      raw: first ? numeric(first.result!, h.metric) : null,
      better,
      ...(first ? { at: `at ${(registry.parameters[over]?.label ?? over).toLowerCase()} ${shortValue(registry, over, first.params[over])}` } : {}),
      note: notes.filter(Boolean).join(' · '),
      pending: !first,
      curve: { axis: registry.parameters[over]?.label ?? over, points },
    };
  }

  const result = h.points[0]?.result ?? null;
  if (!result || shownOf(result) === null) return { label: h.label, value: NOT_MEASURED, raw: null, better, note: context.join(' · '), pending: true };
  const parts = [...context];
  if (h.platform !== defaultPlatform(doc)) parts.push(h.platform);
  const ref = refAt(h.points[0].params);
  const mine = numeric(result, h.metric);
  const theirs = numeric(ref, h.metric);
  if (ref && compare && theirs !== null && mine !== null && info) parts.push(`${doc.engines[compare].name} ${text(ref)}`, gain(mine, theirs, info.better) ?? '');
  else if (compare && ref && theirs === null && ref.status !== 'todo') parts.push(`${doc.engines[compare].name} N/A`);
  const reference = compare && ref && ref.status !== 'todo'
    ? { reference: { engine: doc.engines[compare]?.name ?? compare, raw: theirs, text: theirs === null ? 'N/A' : text(ref) } }
    : {};
  return { label: h.label, value: text(result), raw: mine, better, ...reference, note: parts.filter(Boolean).join(' · '), pending: false };
}

/**
 * The cards of the model's category, in the profile's order: one per profile
 * highlight, so models of one category show the same cards. A highlight whose
 * suite the model lacks reads as not measured yet (or, for a drafter suite of
 * a model that serves none, as such).
 */
function deriveHighlights(ctx: Context, variant: string | null = defaultVariant(ctx.doc), platform = defaultPlatform(ctx.doc)): BenchHighlight[] {
  const profile = profileOf(ctx.doc, ctx.registry);
  const derived = profileHighlights(ctx.doc, ctx.registry, variant, platform);
  const served = ctx.doc.model.drafter ?? null;
  return (profile?.highlights ?? []).map((item) => {
    const h = derived.find((d) => d.label === item.label && d.metric === item.metric);
    if (h) return { ...formatHighlight(ctx, h), ...(item.drafted ? { drafter: served && (DRAFTER_NAMES[served] ?? served) } : {}) };
    const applies = !(profile?.drafter ?? []).includes(item.suite) || Boolean(served);
    return { label: item.label, value: applies ? NOT_MEASURED : 'No drafter served', raw: null, better: ctx.registry.metrics[item.metric]?.better ?? 'higher', note: '', pending: true };
  });
}

/**
 * The model's suites as the category orders them: each canonical suite (its
 * per-variant suites in variant order, or a placeholder when the model has
 * none), then the model's other suites, then retired ones.
 */
function deriveViews(ctx: Context): BenchView[] {
  const { doc } = ctx;
  const profile = profileOf(doc, ctx.registry);
  const canonical = profile?.suites ?? {};
  // Variant suites in the model's order, its default variant first, so the page opens on what the highlights show.
  const preferred = defaultVariant(doc);
  const order = Object.keys(doc.model.variants ?? {}).sort((a, b) => Number(b === preferred) - Number(a === preferred));
  const at = (s: BenchSuite) => (s.variant && order.includes(s.variant) ? order.indexOf(s.variant) : -1);
  const used = new Set<string>();
  const views: BenchView[] = [];
  for (const [id, spec] of Object.entries(canonical)) {
    const suites = matchingSuites(doc, id).sort((a, b) => at(a) - at(b));
    const served = !(profile?.drafter ?? []).includes(id) || Boolean(doc.model.drafter);
    if (!suites.length) views.push(placeholderView(ctx, id, served));
    for (const s of suites) {
      used.add(s.id);
      views.push(deriveSuite(ctx, withCanonicalCells(ctx, s, spec), 'canonical'));
    }
  }
  const grouped = Object.keys(canonical).length > 0;
  for (const s of doc.suites) if (!used.has(s.id) && !s.retired) views.push(deriveSuite(ctx, s, grouped ? 'other' : 'canonical'));
  for (const s of doc.suites) if (s.retired) views.push(deriveSuite(ctx, s, 'retired'));
  return views;
}

/** A model's page slug: its id, lower case, with dots and other characters outside [a-z0-9-] as dashes. */
export const modelSlug = (id: string) => id.toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '');

/**
 * Turn one validated benchmarks.json into what the pages draw.
 * `docUrl` overrides the link to the model's report, e.g. an extension's file.
 */
/** A model's class from the registry; null when the file names none or the registry predates classes. */
function modelClassOf(doc: BenchDoc, registry: BenchRegistry): BenchModel['modelClass'] {
  const id = doc.model.class;
  const info = id && registry.classes && Object.hasOwn(registry.classes, id) ? registry.classes[id] : undefined;
  return id && info ? { id, label: info.label, description: info.description } : null;
}

/**
 * A model of several variants (quantizations, flavors) shows its default
 * variant's highlights; these are its other variants', each with a measured
 * value, so the leaderboard can list them under the model.
 */
function variantHighlights(ctx: Context, platform = defaultPlatform(ctx.doc)): Pick<BenchModel, 'variantLabel' | 'variants'> {
  const variants = ctx.doc.model.variants ?? {};
  const keys = Object.keys(variants);
  if (keys.length < 2) return { variants: [] };
  const preferred = defaultVariant(ctx.doc);
  const label = (key: string) => variants[key].label.replace(/`/g, '');
  return {
    ...(preferred ? { variantLabel: label(preferred) } : {}),
    variants: keys
      .filter((key) => key !== preferred)
      .map((key) => ({ key, label: label(key), highlights: deriveHighlights(ctx, key, platform) }))
      .filter((v) => v.highlights.some((h) => !h.pending)),
  };
}

export function deriveModel(
  doc: BenchDoc,
  registry: BenchRegistry,
  options: { gufoRef?: string | null; docUrl?: string; extensionSource?: string } = {},
): BenchModel {
  // Gufo files name one subject; fall back to the first engine for any other.
  const subject = Object.keys(doc.engines).find((e) => doc.engines[e].role === 'subject') ?? Object.keys(doc.engines)[0];
  const ctx: Context = { doc, registry, subject, extensionSource: options.extensionSource };

  // Reference engines with their builds, in the order they appear.
  // A reference counts once a suite lists it, even when it could not run at all.
  const refRuns = Object.values(doc.runs).filter((r) => doc.engines[r.engine]?.role === 'reference');
  const refEngines = Object.keys(doc.engines).filter(
    (e) => doc.engines[e].role === 'reference' && doc.suites.some((s) => s.compare === e || s.results.some((r) => r.engine === e)),
  );
  const reference = refEngines.length
    ? refEngines
        .map((e) => [doc.engines[e].name, [...new Set(refRuns.filter((r) => r.engine === e).map((r) => r.version))].join(', ') || '(not runnable)'].join(' '))
        .join('; ')
    : null;
  // The header dates the default platform's runs; every run only when it has none.
  const subjectRuns = Object.values(doc.runs).filter((r) => r.engine === subject);
  const onDefault = subjectRuns.filter((r) => runPlatform(doc, r) === defaultPlatform(doc));
  const subjectDates = (onDefault.length ? onDefault : subjectRuns).map((r) => r.date).sort();
  const latest = subjectDates[subjectDates.length - 1];
  const ref = options.gufoRef && COMMIT.test(options.gufoRef) ? options.gufoRef : 'main';
  const views = deriveViews(ctx);
  const measuredOn = new Set(views.flatMap((v) => [v, ...v.others]).filter((v) => !v.pending).map((v) => v.platform));
  const platforms = [...measuredOn].sort((a, b) => Number(b === defaultPlatform(doc)) - Number(a === defaultPlatform(doc)) || a.localeCompare(b));

  return {
    id: doc.model.id,
    slug: modelSlug(doc.model.id),
    name: doc.model.name,
    short: doc.model.short ?? doc.model.name,
    categoryId: doc.model.category,
    category: registry.profiles[doc.model.category]?.label ?? doc.model.category,
    modelClass: modelClassOf(doc, registry),
    maxNodes: doc.model.max_nodes ?? 1,
    summary: doc.model.summary,
    ...(doc.model.format ? { format: doc.model.format } : {}),
    platforms: platforms.length ? platforms : [defaultPlatform(doc)],
    reference,
    versus: refEngines.length ? refEngines.map((e) => doc.engines[e].name).join(', ') : null,
    measured: latest ? longDate(latest) : '',
    ...(options.docUrl
      ? { docUrl: options.docUrl }
      : doc.doc
        ? { docPath: doc.doc, docUrl: `${GUFO_REPO}/blob/${ref}/${doc.doc}` }
        : {}),
    highlights: deriveHighlights(ctx),
    ...variantHighlights(ctx),
    onPlatform: Object.fromEntries(
      (platforms.length ? platforms : [defaultPlatform(doc)]).map((p) => [p, { highlights: deriveHighlights(ctx, defaultVariant(doc), p), ...variantHighlights(ctx, p) }]),
    ),
    views,
    notes: doc.model.notes ?? [],
    samples: (doc.samples ?? []).map(spokenInput),
  };
}

const token = (word: string) => word.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');

/**
 * Generated speech shows the text it was asked to say, each word at the time
 * the live transcription heard it. The transcription can mishear a rare word
 * (Qwen3-ASR hears "Gufo" as "Guppo"); a word it did not match takes the time
 * of the next matched one, or the last heard time.
 */
export function alignWords(input: string, heard: { text: string; t: number }[]): { text: string; t: number }[] {
  const words = input.split(/\s+/).filter(Boolean);
  const a = words.map(token);
  const b = heard.map((w) => token(w.text));
  // Longest common subsequence of the two token lists.
  const lcs = Array.from({ length: a.length + 1 }, () => new Array<number>(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i--) for (let j = b.length - 1; j >= 0; j--) lcs[i][j] = a[i] && a[i] === b[j] ? lcs[i + 1][j + 1] + 1 : Math.max(lcs[i + 1][j], lcs[i][j + 1]);
  const pairs: [number, number][] = [];
  for (let i = 0, j = 0; i < a.length && j < b.length; ) {
    if (a[i] && a[i] === b[j]) pairs.push([i++, j++]);
    else if (lcs[i + 1][j] >= lcs[i][j + 1]) i++;
    else j++;
  }
  // Between two matches, unmatched input words take the unmatched heard words' times in order.
  const times = new Array<number>(a.length);
  const last = heard.length ? heard[heard.length - 1].t : 0;
  let [pi, pj] = [-1, -1];
  for (const [mi, mj] of [...pairs, [a.length, heard.length] as [number, number]]) {
    const gap = heard.slice(pj + 1, mj);
    const fallback = mj < heard.length ? heard[mj].t : last;
    for (let i = pi + 1, k = 0; i < mi; i++, k++) times[i] = gap.length ? gap[Math.min(k, gap.length - 1)].t : fallback;
    if (mi < a.length) times[mi] = heard[mj].t;
    [pi, pj] = [mi, mj];
  }
  return words.map((text, i) => ({ text, t: times[i] }));
}

function spokenInput(sample: BenchSample): BenchSample {
  if (sample.kind !== 'speech' || !sample.input || !sample.words?.length) return sample;
  return {
    ...sample,
    words: alignWords(sample.input, sample.words),
    captions: 'The input text, each word shown when the live transcription of the generated speech heard it, streamed at its own pace over /v1/realtime.',
  };
}

// --- Comparing the models of one category -------------------------------------
//
// Models of one category share the profile's canonical suites and cells, so
// their subject results line up: one chart per metric, one series per model.
// Each model shows its default variant and, in drafter suites, the drafter it
// serves, on its default platform, as its highlights do.

/** Colors by model, in a category's order: a validated categorical order, never cycled past its end. */
export const MODEL_COLORS = ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#008a17', '#6a4ce2', '#ec4647'];

/** Node counts a comparison offers: hosts serving one model with tensor parallelism (`tp_ranks`). */
export const NODE_COUNTS = [1, 2, 3, 4, 5, 6, 7, 8];

/** One canonical suite drawn across the models of a category. */
export interface CompareSet {
  /** The profile suite id. */
  id: string;
  title: string;
  /** What the suite measures, its title's first part ("Single user"). */
  base: string;
  /** How, the rest of its title ("Autoregressive", "Drafter"); empty when there is nothing more. */
  option: string;
  /** The axes beyond the chart's, one choice each ("Workload"); none when the suite has no such axis. */
  axes: { id: string; label: string; values: string[] }[];
  /**
   * One chart group per cell of those axes and node count: `cell` names the
   * axis values by axis id, `nodes` the hosts serving each model (1 for the
   * canonical suites, more for their tensor-parallel counterparts).
   */
  facets: { label: string; cell: Record<string, string>; nodes: number; charts: BenchChart[] }[];
}

interface CompareEntry {
  doc: BenchDoc;
  /** The suite the model shows for the profile suite, on its default platform. */
  suite: BenchSuite;
  variant: string | null;
  label: string;
  color: string;
}

/**
 * The suite a model shows for profile suite `id` on `nodes` hosts: the
 * canonical suite on one, else a tensor-parallel counterpart
 * (`<id>[-…]-tp<n>`, with a `tp_ranks` axis) that recorded that many ranks.
 * A drafter suite holds the served drafter only, as the highlights do.
 */
function nodeSuite(doc: BenchDoc, id: string, nodes: number, isDrafter: boolean): { suite: BenchSuite; variant: string | null } | undefined {
  const served = (s: BenchSuite | undefined) => (!isDrafter || (doc.model.drafter && s?.fixed.drafter === doc.model.drafter) ? s : undefined);
  if (nodes === 1) {
    const variant = defaultVariant(doc);
    const suite = served(highlightSuite(doc, id, variant).suite);
    return suite && { suite, variant };
  }
  const pattern = new RegExp(`^${id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(-.+)?-tp\\d+$`);
  const suite = doc.suites.find((s) => !s.retired && pattern.test(s.id) && s.axes.includes('tp_ranks') && served(s) && s.results.some((r) => r.params.tp_ranks === nodes && r.status === 'measured'));
  return suite && { suite, variant: suite.variant ?? defaultVariant(doc) };
}

/**
 * The canonical suites of a category drawn across its models: each metric
 * along the suite's numeric axis (a line per model), or, without one, as bars
 * per cell; on one node, and on each node count the models' tensor-parallel
 * suites recorded. A chart needs two models with values; a suite without any
 * such chart is left out. Every value is in the metric's registry display
 * unit, so models compare on one scale whatever unit their own tables use.
 */
export function compareSets(docs: BenchDoc[], registry: BenchRegistry, category: string, extensions: Set<string> = new Set(), platform?: string): CompareSet[] {
  const profile = Object.hasOwn(registry.profiles, category) ? registry.profiles[category] : undefined;
  if (!profile?.suites) return [];
  const members = docs.filter((d) => d.model.category === category);
  const sets: CompareSet[] = [];
  for (const [id, spec] of Object.entries(profile.suites)) {
    const isDrafter = (profile.drafter ?? []).includes(id);
    const metrics = spec.metrics ?? [];
    const facets: CompareSet['facets'] = [];
    const choices = new Map<string, Set<string>>();
    let titled: CompareEntry | undefined;

    for (const nodes of NODE_COUNTS) {
      const entries: CompareEntry[] = [];
      members.forEach((doc, i) => {
        const found = nodeSuite(doc, id, nodes, isDrafter);
        if (!found) return;
        const many = Object.keys(doc.model.variants ?? {}).length > 1;
        const variantLabel = found.variant && many ? doc.model.variants?.[found.variant]?.label.replace(/`/g, '') : undefined;
        entries.push({
          doc, variant: found.variant, suite: onPlatform(doc, found.suite, platform ?? defaultPlatform(doc)),
          // An extension's results say so wherever they are drawn.
          label: [doc.model.short ?? doc.model.name, variantLabel, extensions.has(doc.model.id) && '(extension)'].filter(Boolean).join(' '),
          color: MODEL_COLORS[i % MODEL_COLORS.length],
        });
      });
      // One model still draws its charts: a category of one shows its curves until a second model arrives.
      const fewest = members.length > 1 ? 2 : 1;
      if (entries.length < fewest) continue;
      if (nodes === 1) titled = entries[0];

      // The cells: the profile's canonical cells, across the models (depths stop at each model's context).
      const axes = (spec.axes ?? entries[0].suite.axes).filter((a) => a !== 'model_variant');
      const cells: Record<string, ParamValue>[] = [];
      const seen = new Set<string>();
      // A drafter suite's autoregressive cells are its baseline: the autoregressive suite compares those.
      const baseline = (cell: Record<string, ParamValue>) => isDrafter && cell.mode === 'ar';
      for (const e of entries) {
        for (const cell of (shownCells(e.doc, spec) ?? []).filter((c) => !baseline(c))) {
          const key = JSON.stringify(axes.map((a) => cell[a]));
          if (!seen.has(key)) (seen.add(key), cells.push(Object.fromEntries(axes.map((a) => [a, cell[a]]))));
        }
      }
      const values = (axis: string) => [...new Set(cells.map((c) => c[axis]))].filter((v) => v !== undefined);
      // An output size (width and height) reads "W × H" on one bar each, never a line across one side.
      const sized = axes.includes('width') && axes.includes('height');
      const x = sized ? undefined : axes.find((a) => isNumericAxis(registry, a) && values(a).length > 1);
      const valueText = (a: string, v: ParamValue) => paramText(registry, a, v);
      // Axes with one value left are fixed, not a choice.
      const others = axes.filter((a) => a !== x && values(a).length > 1);
      // Each chart group's cell: every axis but the chart's, fixed ones included, so results match on all of them.
      const rest = axes.filter((a) => a !== x);
      const combos = [...new Map(cells.map((c) => [JSON.stringify(rest.map((a) => c[a])), Object.fromEntries(rest.map((a) => [a, c[a]]))])).values()];
      const comboText = (c: Record<string, ParamValue>) => {
        if (!sized) return others.map((a) => valueText(a, c[a])).join(', ');
        // The size first; another axis only where it differs from the first cell's ("1024 × 1024, edit, one reference").
        const parts = others.filter((a) => a !== 'width' && a !== 'height' && c[a] !== cells[0][a]).map((a) => valueText(a, c[a]).toLowerCase());
        return [`${c.width} × ${c.height}`, ...parts].join(', ');
      };

      // A model's value at a cell: its subject's measured result, at its own variant and rank count.
      const at = (e: CompareEntry, cell: Record<string, ParamValue>, metric: string, factor: number) => {
        const full = {
          ...cell,
          ...((spec.axes ?? []).includes('model_variant') ? { model_variant: e.variant ?? 'default' } : {}),
          ...(e.suite.axes.includes('tp_ranks') ? { tp_ranks: nodes } : {}),
        };
        const v = numeric(cellResult(e.doc, e.suite, full, platform ?? defaultPlatform(e.doc)), metric);
        return v === null ? null : v / factor;
      };
      const chartFor = (idSuffix: string, title: string, type: 'line' | 'bar', labels: string[], points: Record<string, ParamValue>[], metric: string, xTitle?: string): BenchChart | null => {
        const info = registry.metrics[metric] ?? { label: metric, better: 'higher' as const };
        const scale = scaleFor(registry.metrics[metric]);
        const series = entries
          .map((e) => {
            // Cells of the union no canonical cell of this model names, such as depths past its context.
            const own = new Set((shownCells(e.doc, spec) ?? []).map((c) => JSON.stringify(axes.map((a) => c[a]))));
            const skip = points.map((p) => !own.has(JSON.stringify(axes.map((a) => p[a]))));
            return { key: e.doc.model.id, label: e.label, color: e.color, data: points.map((p) => at(e, p, metric, scale.factor)), ...(skip.some(Boolean) ? { skip } : {}) };
          })
          .filter((s) => s.data.some((v) => v !== null));
        if (series.length < fewest) return null;
        // Alone, a model's chart needs a curve or a row of bars: one value is already in the table.
        if (fewest === 1 && series[0].data.filter((v) => v !== null).length < 2) return null;
        return {
          id: `compare-${category}-${platform ? `${platformSlug(platform)}-` : ''}${id}-n${nodes}-${idSuffix}-${metric}`, title, type, labels, series,
          ...(xTitle ? { xTitle } : {}), yTitle: `${info.label}${unitSuffix(scale.unit)}`,
        };
      };

      const shown = metrics.length ? metrics : entries[0].suite.metrics;
      if (x) {
        const xs = values(x).sort((a, b) => Number(a) - Number(b));
        const xLabel = registry.parameters[x]?.label ?? x;
        combos.forEach((combo, k) => {
          const charts = shown
            .map((m) => chartFor(String(k), `${registry.metrics[m]?.label ?? m} across ${xLabel.toLowerCase()}`, 'line', xs.map((v) => valueText(x, v)), xs.map((v) => ({ ...combo, [x]: v })), m, paramLabel(registry, x)))
            .filter((c): c is BenchChart => c !== null);
          if (!charts.length) return;
          const cell = Object.fromEntries(others.map((a) => [a, capitalized(valueText(a, combo[a]))]));
          for (const [a, v] of Object.entries(cell)) (choices.get(a) ?? choices.set(a, new Set()).get(a)!).add(v);
          facets.push({ label: comboText(combo), cell, nodes, charts });
        });
      } else {
        const labels = others.length ? combos.map(comboText) : [titleOf(id)];
        const charts = shown
          .map((m) => chartFor('all', registry.metrics[m]?.label ?? m, 'bar', labels, others.length ? combos : [{}], m))
          .filter((c): c is BenchChart => c !== null);
        if (charts.length) facets.push({ label: '', cell: {}, nodes, charts });
      }
    }
    if (!facets.length) continue;

    // The suite's title as the first model titles it, without its variant or drafter name.
    let title = titleOf(id);
    if (titled) {
      const named = drafterTitle({ doc: titled.doc, registry, subject: '' }, titled.suite);
      const variantLabels = Object.values(titled.doc.model.variants ?? {}).map((v) => v.label.replace(/`/g, ''));
      title = named.title.split(', ').filter((p) => !variantLabels.includes(p)).join(', ') || title;
    }
    const [base, ...how] = title.split(', ');
    const axes = [...choices].map(([a, values]) => ({ id: a, label: registry.parameters[a]?.label ?? a, values: [...values] }));
    sets.push({ id, title, base, option: capitalized(how.join(', ')), axes, facets });
  }
  return sets;
}

// --- Gufo's own models --------------------------------------------------------

interface SyncedBenchmarks {
  gufo: { repository: string; ref: string | null; date: string | null };
  schema: string;
  registry: BenchRegistry;
  models: BenchDoc[];
}

const synced = data as unknown as SyncedBenchmarks;

/**
 * The Gufo revision the page shows: a commit as its short hash with a link,
 * or the label a local sync gave it, with the commit date when known.
 */
export const benchmarksSource = {
  ...synced.gufo,
  label: synced.gufo.ref && COMMIT.test(synced.gufo.ref) ? synced.gufo.ref.slice(0, 7) : synced.gufo.ref,
  url: synced.gufo.ref && COMMIT.test(synced.gufo.ref) ? `${GUFO_REPO}/commit/${synced.gufo.ref}` : undefined,
};

// Models open in this order; others follow by category, then name.
const featured = ['qwen3.8-flash-next', 'qwen3.8-27b'];
const profileOrder = Object.keys(synced.registry.profiles);
const rank = (d: BenchDoc) => {
  const f = featured.indexOf(d.model.id);
  return f === -1 ? featured.length + profileOrder.indexOf(d.model.category) : f;
};

// Loom is a runtime that runs Loom packages in Gufo, not a model: its file
// measures one package, so the benchmarks pages leave it out.
const RUNTIMES = new Set(['loom']);
const shownModels = synced.models.filter((d) => !RUNTIMES.has(d.model.id));

/**
 * The model (its id, for its /benchmarks page) of the Gufo code under `dir`, e.g.
 * `src/models/qwen`: the model whose `sources` globs lie in that directory.
 */
export function benchmarkFor(dir: string): string | undefined {
  const prefix = `${dir.replace(/\/+$/, '')}/`;
  // A Loom package's file runs on the loom extension's code but measures one package, not the extension.
  return shownModels.find((d) => !d.model.package && d.model.sources?.some((glob) => glob.startsWith(prefix)))?.model.id;
}

/** The file measuring a Loom package (docs/internal/loom), by its Hugging Face repository. */
export function benchmarkForPackage(repo: string): BenchDoc | undefined {
  return shownModels.find((d) => d.model.package?.repo === repo);
}

/** Gufo's own benchmark files, in page order, and the registry they validate against. */
export const benchmarkDocs: BenchDoc[] = [...shownModels].sort((a, b) => rank(a) - rank(b) || a.model.name.localeCompare(b.model.name));
export const benchmarkRegistry: BenchRegistry = synced.registry;

/**
 * An extension's registry with the site's choice of headline numbers, so every
 * model of a category shows the same columns. An extension's own copy dates
 * from its release; a category whose suites it does not define keeps its own.
 */
export function withHeadlines(registry: BenchRegistry, current: BenchRegistry = benchmarkRegistry): BenchRegistry {
  const profiles = Object.fromEntries(Object.entries(registry.profiles).map(([id, profile]) => {
    const highlights = Object.hasOwn(current.profiles, id) ? current.profiles[id].highlights : undefined;
    const known = highlights?.every((h) => [h.suite, h.drafted?.suite ?? h.suite].every((s) => profile.suites?.[s]?.metrics?.includes(h.metric)));
    return [id, highlights && known ? { ...profile, highlights } : profile];
  }));
  return { ...registry, profiles };
}

export const benchmarks: BenchModel[] = benchmarkDocs.map((d) => deriveModel(d, synced.registry, { gufoRef: synced.gufo.ref }));

/** The page of a Gufo model's benchmarks, by model id. */
export const benchmarkPath = (id: string) => `/benchmarks/${modelSlug(id)}`;

// --- Modalities ---------------------------------------------------------------
//
// The benchmarks page groups categories by modality, as the extensions page
// groups capabilities, so a reader focuses on one; models compare only within
// their category, which each modality lists in profile order. A model's class
// (frontier, large MoE, ...) is a property of the model, from the registry.

/** Modalities of the benchmarks page, as the extension catalog's capability tabs. */
const MODALITIES: { id: string; label: string; categories: string[] }[] = [
  { id: 'text', label: 'Text', categories: ['llm'] },
  // Speech, audio and visual categories each have a tab: their suites share little.
  { id: 'asr', label: 'Speech recognition', categories: ['asr'] },
  { id: 'tts', label: 'Speech synthesis', categories: ['tts'] },
  { id: 'music', label: 'Music', categories: ['music'] },
  { id: 'image', label: 'Image', categories: ['image'] },
  { id: 'video', label: 'Video', categories: ['video'] },
  { id: '3d', label: '3D', categories: ['3d'] },
  // Embedding and reranking suites measure different requests: a tab each.
  { id: 'embedding', label: 'Embeddings', categories: ['embedding'] },
  { id: 'reranking', label: 'Reranking', categories: ['reranker'] },
  { id: 'decision', label: 'Decisions', categories: ['decision'] },
];

/** A canonical suite of a category, in a line: what it measures, along what, and what stays fixed. */
export interface SuiteSummary {
  title: string;
  /** Metric labels, e.g. "Prefill, Decode". */
  measures: string;
  /** What varies, e.g. "Depth 4K to 1M", "Workload: mixed, repetitive"; empty when nothing does. */
  over: string[];
  /** Fixed settings, e.g. "Prompt tokens 2,048". */
  fixed: string[];
  /** Run only by models that serve a drafter. */
  drafter: boolean;
}

export interface BenchCategory {
  id: string;
  label: string;
  description?: string;
  /** The category's canonical suites, as a short list instead of the profile's prose. */
  suites: SuiteSummary[];
  models: BenchModel[];
  compare: CompareSet[];
  /**
   * The category on each platform any of its models has results on, in
   * `PLATFORMS` order: those models, with that platform's highlights, and
   * their charts there.
   */
  platforms: { platform: string; models: BenchModel[]; compare: CompareSet[] }[];
}

/** Hardware the benchmarks page offers, in the homepage's machine order; a platform not listed sorts after. */
export const PLATFORMS = ['Strix Halo', 'Gorgon Halo', 'Strix Point', 'Gorgon Point', 'Krackan Point'];
const platformRank = (p: string) => (PLATFORMS.includes(p) ? PLATFORMS.indexOf(p) : PLATFORMS.length);

export interface BenchModality {
  id: string;
  label: string;
  categories: BenchCategory[];
  /** Models in the modality. */
  count: number;
}

/**
 * The canonical suites of a category in a line each, titled as its first
 * model titles them: the metrics, the axes with the values the site shows
 * (skipped cells left out, a numeric axis as its range) and the fixed settings.
 */
function suiteSummaries(registry: BenchRegistry, profile: ProfileInfo | undefined, docs: BenchDoc[], models: BenchModel[]): SuiteSummary[] {
  return Object.entries(profile?.suites ?? {}).map(([id, spec]) => {
    const view = models.flatMap((m) => m.views).find((v) => v.group === 'canonical' && !v.pending && (v.id === id || v.id.startsWith(`${id}-`)));
    // The mode reads in the title's case ("autoregressive"), a drafter generically: models serve different ones.
    const mode = view?.facet.option.replace(/^\S+ drafter$/, 'drafter') ?? '';
    const lower = /^[A-Z][a-z]/.test(mode) ? `${mode.charAt(0).toLowerCase()}${mode.slice(1)}` : mode;
    const title = view ? [view.facet.base, lower].filter(Boolean).join(', ') : titleOf(id);
    const cells = docs.flatMap((d) => shownCells(d, spec) ?? []);
    const over = (spec.axes ?? []).flatMap((a) => {
      const label = (registry.parameters[a]?.label ?? a).toLowerCase();
      if (a === 'model_variant') return [`each ${label}`];
      const values = [...new Set(cells.map((c) => c[a]).filter((v) => v !== undefined))];
      if (values.length < 2) return [];
      if (isNumericAxis(registry, a)) {
        const sorted = values.map(Number).sort((x, y) => x - y);
        return [`${label} ${shortValue(registry, a, sorted[0])} to ${shortValue(registry, a, sorted[sorted.length - 1])}`];
      }
      return [`${label}: ${values.map((v) => paramText(registry, a, v)).join(', ')}`];
    });
    const fixed = Object.entries(spec.fixed ?? {})
      .filter(([k]) => k !== 'mode')
      .map(([k, v]) => {
        const unit = registry.parameters[k]?.unit;
        return `${registry.parameters[k]?.label ?? k} ${shortValue(registry, k, v)}${unit && unit !== 'tokens' ? ` ${unit}` : ''}`;
      });
    return {
      title, measures: (spec.metrics ?? []).map((m) => registry.metrics[m]?.label ?? m).join(', '),
      over, fixed, drafter: (profile?.drafter ?? []).includes(id),
    };
  });
}

/** Modalities with models, in page order; a category no modality names falls in "Other". */
export function modalitiesOf(models: BenchModel[], docs: BenchDoc[], registry: BenchRegistry): BenchModality[] {
  const extensions = new Set(models.filter((m) => m.extension).map((m) => m.id));
  const named = new Set(MODALITIES.flatMap((c) => c.categories));
  const rest = [...new Set(models.map((m) => m.categoryId))].filter((c) => !named.has(c));
  const all = [...MODALITIES, ...(rest.length ? [{ id: 'other', label: 'Other', categories: rest }] : [])];
  return all
    .map((c) => {
      const categories = c.categories
        .map((id) => {
          const list = models.filter((m) => m.categoryId === id);
          const ordered = list.map((m) => docs.find((d) => d.model.id === m.id)!);
          const profile = Object.hasOwn(registry.profiles, id) ? registry.profiles[id] : undefined;
          return {
            id, label: profile?.label ?? id, ...(profile?.description ? { description: profile.description } : {}),
            models: list, compare: compareSets(ordered, registry, id, extensions), suites: suiteSummaries(registry, profile, ordered, list),
            platforms: [...new Set(list.flatMap((m) => m.platforms))]
              .sort((a, b) => platformRank(a) - platformRank(b) || a.localeCompare(b))
              .map((platform) => {
                const here = list.filter((m) => m.platforms.includes(platform)).map((m) => ({ ...m, ...m.onPlatform[platform] }));
                const hereDocs = here.map((m) => docs.find((d) => d.model.id === m.id)!);
                return { platform, models: here, compare: compareSets(hereDocs, registry, id, extensions, platform) };
              }),
          };
        })
        .filter((cat) => cat.models.length > 0);
      return { id: c.id, label: c.label, categories, count: categories.reduce((n, cat) => n + cat.models.length, 0) };
    })
    .filter((c) => c.count > 0);
}

