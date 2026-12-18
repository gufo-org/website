// Benchmarks as Gufo records them: docs/internal/models/<model>/benchmarks.json
// in gufo-org/gufo, validated and copied into benchmarks.json by
// scripts/sync-benchmarks.mjs. Extensions publish the same file beside their
// manifest, and sync-extensions.mjs copies it into registry.json. This module
// holds no numbers: it turns any category's suites into the tables, charts and
// highlights the pages draw. Pending cells read TODO and comparisons a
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
  description?: string;
}

export interface ProfileInfo {
  label: string;
  required: string[];
  description?: string;
}

export interface BenchRegistry {
  metrics: Record<string, MetricInfo>;
  parameters: Record<string, ParameterInfo>;
  profiles: Record<string, ProfileInfo>;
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
    highlights: { suite: string; params: Record<string, ParamValue>; metric: string; label: string; engine?: string; platform?: string }[];
  };
  hosts: Record<string, Record<string, string | number | boolean>>;
  engines: Record<string, { name: string; role: 'subject' | 'reference'; homepage?: string }>;
  runs: Record<string, BenchRun>;
  suites: BenchSuite[];
  /** Path of the model's BENCHMARKS.md in Gufo, when it has one. */
  doc?: string | null;
}

// --- What the pages draw ------------------------------------------------------

export interface BenchSeries {
  label: string;
  data: (number | null)[];
  color: string;
  dashed?: boolean;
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
  /** Why cells read N/A or TODO, one entry per distinct reason. */
  reasons: { engine: string; text: string }[];
}

export interface BenchHighlight {
  label: string;
  value: string;
  note: string;
}

export interface BenchModel {
  id: string;
  name: string;
  short: string;
  category: string;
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
  highlights: BenchHighlight[];
  views: BenchView[];
  notes: string[];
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

function valueCell(r: BenchResult | undefined, metric: string, factor: number, subject: boolean, digits?: number): BenchCell {
  if (!r) return { text: '—', kind: 'missing' };
  if (r.status === 'todo') return { text: 'TODO', kind: 'missing', title: r.reason ?? 'Not measured yet' };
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
  if (mine.status === 'todo' || theirs.status === 'todo') return { text: 'TODO', kind: 'missing' };
  const a = numeric(mine, metric);
  const b = numeric(theirs, metric);
  if (a === null || b === null) return { text: 'N/A', kind: 'missing' };
  // As Gufo's render.py: a zero or negative value has no meaningful gain.
  if (a <= 0 || b <= 0) return { text: 'TODO', kind: 'missing' };
  const text = gain(a, b, better) ?? 'N/A';
  return mine.status === 'inconclusive' || theirs.status === 'inconclusive'
    ? { text, kind: 'inconclusive', title: 'Inconclusive measurement' }
    : { text, kind: 'gain' };
}

/** A suite as one view per platform: the default (or first) platform, then the others. */
function deriveSuite(ctx: Context, s: BenchSuite): BenchView {
  const [first, ...others] = suitePlatforms(ctx.doc, s).map((p) => derivePlatform(ctx, onPlatform(ctx.doc, s, p), p));
  // The sidebar describes the suite by its first measured platform.
  const kicker = [first, ...others].find((v) => !v.pending)?.kicker ?? first.kicker;
  return { ...first, kicker, others };
}

function derivePlatform(ctx: Context, s: BenchSuite, platform: string): BenchView {
  const { doc, registry, subject } = ctx;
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
    label: s.title,
    heading: variant ? `${s.title}, ${variant}` : s.title,
    ...(s.description ? { description: s.description } : {}),
    fixed,
    reasons,
  };

  // Nothing measured yet: a short note, no empty table.
  if (!s.results.some(measured)) {
    return { ...base, kicker: 'Not yet measured', pending: true, charts: [], table: { columns: [], rows: [] }, inconclusive: false, runs: [], hosts: [] };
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
  let rowResults = rowAxes.length ? distinctBy(rowAxes) : [];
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
    if (value === null || of === null || value <= 0 || of <= 0) return { text: 'TODO', kind: 'missing' };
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
  const labels = rowParams.length ? rowParams.map(rowText) : [variant ?? s.title];
  const rowTitle = rowAxes.map((a) => registry.parameters[a]?.label.toLowerCase() ?? a).join(', ');
  const charts: BenchChart[] = [];
  if (rowAxes.length <= 1 && points.length <= 16) {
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
        title: line ? `${info.label} across ${rowTitle}` : rowAxes.length ? `${info.label} by ${rowTitle}` : info.label,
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
    kicker: variant ?? (s.axes.length ? s.axes.map((a) => display.labels?.[a] ?? registry.parameters[a]?.label ?? a).join(' · ') : 'Summary'),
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

function formatHighlight(ctx: Context, h: BenchDoc['model']['highlights'][number]): BenchHighlight | null {
  const { doc, registry, subject } = ctx;
  // A value in the suite's display unit, with its reported decimals.
  const display = (suite: BenchSuite, metric: string, v: number, digits?: number) => {
    const scale = scaleFor(registry.metrics[metric], suite.display?.units?.[metric]);
    return withUnit(grouped(v / scale.factor, digits), scale.unit);
  };
  const suite = doc.suites.find((x) => x.id === h.suite);
  if (!suite) return null;
  // A highlight shows one platform, and compares within it.
  const platform = h.platform ?? defaultPlatform(doc);
  const s = onPlatform(doc, suite, platform);
  const info = registry.metrics[h.metric];
  const engine = h.engine ?? subject;
  const result = find(s, engine, h.params);
  const mine = numeric(result, h.metric);
  if (mine === null) return null;
  const shown = display(s, h.metric, mine, result?.metrics?.[h.metric]?.digits ?? info?.digits);
  const value = shown;
  const parts: string[] = [];
  const ref = s.compare && s.compare !== engine ? find(s, s.compare, h.params) : undefined;
  const theirs = numeric(ref, h.metric);
  if (platform !== defaultPlatform(doc)) parts.push(platform);
  if (h.engine && h.engine !== subject) parts.push(doc.engines[engine]?.name ?? engine);
  if (ref && s.compare && theirs !== null && info) {
    parts.push(`${doc.engines[s.compare].name} ${display(s, h.metric, theirs, ref?.metrics?.[h.metric]?.digits ?? info.digits)}`, gain(mine, theirs, info.better) ?? '');
  } else if (s.compare && ref && (ref.status === 'unsupported' || numeric(ref, h.metric) === null)) {
    parts.push(`${doc.engines[s.compare].name} N/A`);
  }
  return { label: h.label, value, note: parts.filter(Boolean).join(' · ') };
}

/**
 * Turn one validated benchmarks.json into what the pages draw.
 * `docUrl` overrides the link to the model's report, e.g. an extension's file.
 */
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
  const views = doc.suites.map((s) => deriveSuite(ctx, s));
  const measuredOn = new Set(views.flatMap((v) => [v, ...v.others]).filter((v) => !v.pending).map((v) => v.platform));
  const platforms = [...measuredOn].sort((a, b) => Number(b === defaultPlatform(doc)) - Number(a === defaultPlatform(doc)) || a.localeCompare(b));

  return {
    id: doc.model.id,
    name: doc.model.name,
    short: doc.model.short ?? doc.model.name,
    category: registry.profiles[doc.model.category]?.label ?? doc.model.category,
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
    highlights: doc.model.highlights.map((h) => formatHighlight(ctx, h)).filter((h): h is BenchHighlight => h !== null),
    views,
    notes: doc.model.notes ?? [],
  };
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

/**
 * The /benchmarks panel (model id) of the Gufo code under `dir`, e.g.
 * `src/models/qwen`: the model whose `sources` globs lie in that directory.
 */
export function benchmarkFor(dir: string): string | undefined {
  const prefix = `${dir.replace(/\/+$/, '')}/`;
  return synced.models.find((d) => d.model.sources?.some((glob) => glob.startsWith(prefix)))?.model.id;
}

export const benchmarks: BenchModel[] = [...synced.models]
  .sort((a, b) => rank(a) - rank(b) || a.model.name.localeCompare(b.model.name))
  .map((d) => deriveModel(d, synced.registry, { gufoRef: synced.gufo.ref }));
