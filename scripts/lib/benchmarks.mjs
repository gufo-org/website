// Validation of Gufo benchmark results (`gufo-benchmarks/<major>`) against the
// metric registry (`gufo-benchmark-metrics/<major>`), shared by
// sync-benchmarks.mjs (Gufo's own models) and sync-extensions.mjs (results an
// extension publishes beside its manifest).
//
// The rules are those of Gufo's tools/gufo/benchmarks/core.py, which also
// checks every file against schemas/benchmarks.schema.json; they are written
// out here so the sync needs no JSON Schema package. Unknown fields are ignored
// and left out of the output, as are the free-form `evidence` blobs (in-tree
// files keep them in artifacts/evidence/<run-id>.json, which the sync does not
// read) and the run commands and notes, so the site only carries what it
// renders. Every problem in a file is reported at once; one invalid file fails
// the whole sync.

// The schema major the site renders, and the migrations that bring the previous
// major up to it. A new major adds a migration from the old one here, so files
// not yet rewritten keep publishing.
export const CURRENT_MAJOR = 1;
const MIGRATIONS = {
  // [CURRENT_MAJOR - 1]: (doc) => upgradedDoc,
};
const REGISTRY_MAJOR = 1;

const STATUSES = new Set(['measured', 'todo', 'unsupported', 'inconclusive']);
const PARAMETER_TYPES = new Set(['integer', 'number', 'string', 'boolean']);
const ROLES = new Set(['subject', 'reference']);
const KEY = /^[A-Za-z0-9][A-Za-z0-9._+-]*$/;
const MODEL_ID = /^[a-z0-9][a-z0-9._-]*$/;
const PATCH_ID = /^[0-9a-f]{40}$/;
const RATIO_STYLES = new Set(['percent', 'times']);
// Units a metric can be shown in, by dimension, as Gufo's render.py converts them.
const UNIT_DIMENSIONS = { s: 'time', ms: 'time', us: 'time', B: 'bytes', KiB: 'bytes', MiB: 'bytes', GiB: 'bytes', 'tok/s': 'token rate', 'ktok/s': 'token rate' };
const converts = (from, to) => from === to || (UNIT_DIMENSIONS[from] !== undefined && UNIT_DIMENSIONS[from] === UNIT_DIMENSIONS[to]);
const isCount = (v) => Number.isInteger(v) && v >= 0;
const isScalar = (v) => typeof v === 'string' || typeof v === 'boolean' || isNumber(v);

// Platforms, as core.py's PLATFORM_RULES derive them from a host fingerprint
// (the first match wins). Results are compared only within one platform; a
// result's platform is its run's host's, else the model's default.
export const DEFAULT_PLATFORM = 'Strix Halo';
const PLATFORM_RULES = [
  ['cpuModel', /\bRyzen AI Max\+? (?:PRO )?3\d\d\b/i, 'Strix Halo'],
  ['cpuModel', /\bRyzen AI Max\+? (?:PRO )?4\d\d\b/i, 'Gorgon Halo'],
  ['cpuModel', /\bRyzen AI 9 (?:HX )?[34][67]\d\b/i, 'Strix Point'],
  ['gpuName', /\bRadeon 80[56]0S\b/i, 'Strix Halo'],
  ['gpuName', /\bRadeon 8065S\b/i, 'Gorgon Halo'],
  ['gpuName', /\bRadeon 8[89]0M\b/i, 'Strix Point'],
  // Python's `$` also matches before a final newline.
  ['gpuArchitecture', /^gfx1150\n?$/i, 'Strix Point'],
];
export const PLATFORMS = [...new Set(PLATFORM_RULES.map(([, , p]) => p))];
/** The platform of a host fingerprint, or null for hardware no rule names. */
export function platformFor(host) {
  for (const [field, pattern, platform] of PLATFORM_RULES) if (typeof host?.[field] === 'string' && pattern.test(host[field])) return platform;
  return null;
}
/** A platform as Gufo's marker suffix: `Strix Halo` -> `strix-halo`. */
export const platformSlug = (platform) => platform.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
const own = (object, key) => isObject(object) && typeof key === 'string' && Object.hasOwn(object, key) ? object[key] : undefined;
const defaultPlatform = (doc) => (isText(doc?.model?.platform) ? doc.model.platform : DEFAULT_PLATFORM);
// A stored host's platform: its field, else derived; null when neither is known.
const hostPlatform = (host) => (!isObject(host) ? null : isText(host.platform) ? host.platform : platformFor(host));
// The platform a raw result was measured on: its run's host's, else the model's default.
const resultPlatform = (doc, r) => {
  const run = own(doc.runs, r?.run);
  return hostPlatform(own(doc.hosts, isObject(run) ? run.host : undefined)) ?? defaultPlatform(doc);
};

/**
 * A whole number written with a fraction or exponent (`2048.0`, `2e3`) in a
 * parameter value. JSON.parse reads it as an integer, Python as a float, and
 * Gufo rejects it for an integer parameter; parseJson keeps the difference.
 */
class FloatLiteral {
  constructor(value) {
    this.value = value;
  }
  toJSON() {
    return this.value;
  }
}

/**
 * Parse a benchmarks file like Python's json module types its numbers: a
 * whole number written as `2048.0` directly under `params` or `fixed` stays
 * distinguishable from `2048`, so an integer parameter can reject it.
 * Everywhere else it is an ordinary number.
 */
export function parseJson(text) {
  return JSON.parse(text, function revive(key, value, context) {
    if (typeof value === 'number') {
      return Number.isInteger(value) && /[.eE]/.test(context?.source ?? '') ? new FloatLiteral(value) : value;
    }
    if (typeof value === 'object' && value !== null && key !== 'params' && key !== 'fixed') {
      for (const [k, v] of Object.entries(value)) if (v instanceof FloatLiteral) value[k] = v.value;
    }
    return value;
  });
}

export class BenchmarkError extends Error {
  constructor(file, problems) {
    super(`${file} is invalid:\n${problems.map((p) => `  - ${p}`).join('\n')}`);
    this.problems = problems;
  }
}

const isObject = (v) => typeof v === 'object' && v !== null && !Array.isArray(v);
const isText = (v) => typeof v === 'string' && v.length > 0;
const isNumber = (v) => typeof v === 'number' && Number.isFinite(v);
const isStrings = (v) => Array.isArray(v) && v.every((s) => typeof s === 'string');
const isDate = (v) => {
  if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const date = new Date(`${v}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(v);
};
const typed = (value, type) =>
  value instanceof FloatLiteral ? type === 'number' : type === 'integer' ? Number.isInteger(value) : type === 'number' ? isNumber(value) : type === 'string' ? typeof value === 'string' : typeof value === 'boolean';
const majorOf = (schema, kind) => {
  const match = typeof schema === 'string' && schema.match(new RegExp(`^${kind}/(\\d+)$`));
  return match ? Number(match[1]) : null;
};
// Copy the optional fields that are present; absent and null ones stay absent.
const pick = (from, keys) => Object.fromEntries(keys.filter((k) => from[k] !== undefined && from[k] !== null).map((k) => [k, from[k]]));
const same = (a, b) => JSON.stringify(Object.entries(a).sort()) === JSON.stringify(Object.entries(b).sort());

/** Majors of `gufo-benchmarks` the site accepts: the current one and the previous one when a migration exists. */
export const acceptedMajors = () => [CURRENT_MAJOR, ...(MIGRATIONS[CURRENT_MAJOR - 1] ? [CURRENT_MAJOR - 1] : [])];

/**
 * Check that Gufo's JSON Schema still describes a major this site renders. Its
 * `schema` property names the accepted value as a `const` or an `enum`.
 */
export function checkSchemaFile(schema, file = 'schemas/benchmarks.schema.json') {
  if (!isObject(schema)) throw new BenchmarkError(file, ['is not a JSON object']);
  const property = schema.properties?.schema;
  const declared = property ? [property.const, ...(property.enum ?? [])].filter((v) => v !== undefined) : [];
  if (!declared.length) {
    throw new BenchmarkError(file, ['declares no `schema` const or enum, so the site cannot tell which major it describes']);
  }
  if (!declared.some((v) => acceptedMajors().includes(majorOf(v, 'gufo-benchmarks')))) {
    throw new BenchmarkError(file, [
      `describes ${declared.join(', ')}; this site renders gufo-benchmarks/${acceptedMajors().join(' and /')}. Teach scripts/lib/benchmarks.mjs the new major first.`,
    ]);
  }
  return declared;
}

// Entries of a keyed section; reports bad keys and non-object values.
function keyed(section, name, problems) {
  if (section === undefined) return {};
  if (!isObject(section)) {
    problems.push(`${name}: must be an object`);
    return {};
  }
  for (const [key, value] of Object.entries(section)) {
    if (!KEY.test(key)) problems.push(`${name}: invalid key ${JSON.stringify(key)}`);
    if (!isObject(value)) problems.push(`${name}.${key}: must be an object`);
  }
  return Object.fromEntries(Object.entries(section).filter(([, v]) => isObject(v)));
}

/** Validate benchmark-metrics.json and return the fields the site uses. */
export function readRegistry(registry, file = 'schemas/benchmark-metrics.json') {
  if (!isObject(registry) || majorOf(registry.schema, 'gufo-benchmark-metrics') !== REGISTRY_MAJOR) {
    throw new BenchmarkError(file, [`schema must be gufo-benchmark-metrics/${REGISTRY_MAJOR}`]);
  }
  const problems = [];
  for (const section of ['metrics', 'parameters', 'profiles']) {
    if (!isObject(registry[section]) || !Object.keys(registry[section]).length) problems.push(`${section}: must be a non-empty object`);
  }
  if (problems.length) throw new BenchmarkError(file, problems);
  const out = { metrics: {}, parameters: {}, profiles: {} };
  for (const [id, m] of Object.entries(registry.metrics)) {
    const at = `metrics.${id}`;
    if (!KEY.test(id) || !isObject(m)) { problems.push(`${at}: invalid id or entry`); continue; }
    for (const field of ['label', 'unit']) if (!isText(m[field])) problems.push(`${at}.${field}: must be a non-empty string`);
    if (m.better !== 'higher' && m.better !== 'lower') problems.push(`${at}.better: must be higher or lower`);
    if ('digits' in m && !isCount(m.digits)) problems.push(`${at}.digits: must be a non-negative integer`);
    if ('display_unit' in m && !(typeof m.display_unit === 'string' && UNIT_DIMENSIONS[m.display_unit] && converts(m.unit, m.display_unit))) {
      problems.push(`${at}.display_unit: must be a unit ${JSON.stringify(m.unit)} converts to (${Object.keys(UNIT_DIMENSIONS).join(', ')})`);
    }
    out.metrics[id] = pick(m, ['label', 'unit', 'display_unit', 'better', 'digits', 'description']);
  }
  for (const [id, p] of Object.entries(registry.parameters)) {
    const at = `parameters.${id}`;
    if (!KEY.test(id) || !isObject(p)) { problems.push(`${at}: invalid id or entry`); continue; }
    if (!isText(p.label)) problems.push(`${at}.label: must be a non-empty string`);
    if (!PARAMETER_TYPES.has(p.type)) problems.push(`${at}.type: must be one of ${[...PARAMETER_TYPES].join(', ')}`);
    if ('digits' in p && !(isCount(p.digits) && (p.type === 'integer' || p.type === 'number'))) problems.push(`${at}.digits: must be a non-negative integer, on a numeric parameter`);
    out.parameters[id] = pick(p, ['label', 'unit', 'type', 'digits', 'description']);
  }
  for (const [id, p] of Object.entries(registry.profiles)) {
    const at = `profiles.${id}`;
    if (!isObject(p)) { problems.push(`${at}: must be an object`); continue; }
    for (const field of ['label', 'description']) if (!isText(p[field])) problems.push(`${at}.${field}: must be a non-empty string`);
    if (!Array.isArray(p.required) || !p.required.every(isText)) problems.push(`${at}.required: must be a list of suite ids`);
    for (const [suite, hint] of Object.entries(isObject(p.suites) ? p.suites : {})) {
      for (const axis of hint?.axes ?? []) if (!registry.parameters[axis]) problems.push(`${at}.suites.${suite}: unknown parameter ${JSON.stringify(axis)}`);
      for (const metric of hint?.metrics ?? []) if (!registry.metrics[metric]) problems.push(`${at}.suites.${suite}: unknown metric ${JSON.stringify(metric)}`);
    }
    out.profiles[id] = { label: p.label, required: Array.isArray(p.required) ? p.required : [], ...pick(p, ['description']) };
  }
  if (problems.length) throw new BenchmarkError(file, problems);
  return out;
}

/**
 * Suites meeting each required id of the model's profile: the suite `R`, or
 * per-variant suites `R-<variant>` whose `variant` is that variant.
 */
export function requiredSuites(doc, registry) {
  const profile = registry.profiles[doc.model?.category];
  return Object.fromEntries(
    (profile?.required ?? []).map((r) => [r, (doc.suites ?? []).filter((s) => s?.id === r || (s?.variant && s.id === `${r}-${s.variant}`))]),
  );
}

function checkValue(value, where) {
  if (!isObject(value) || !('value' in value)) return [`${where}: must be an object with a value`];
  const problems = [];
  if (value.value === null) {
    if (value.status !== 'unsupported') problems.push(`${where}: a null value needs "status": "unsupported"`);
  } else if (!isNumber(value.value)) problems.push(`${where}.value: must be a finite number or null`);
  if ('status' in value && value.status !== 'unsupported') problems.push(`${where}.status: only "unsupported" is allowed`);
  if (value.sd !== undefined && value.sd !== null && !(isNumber(value.sd) && value.sd >= 0)) problems.push(`${where}.sd: must be a non-negative number or null`);
  if ('n' in value && !(Number.isInteger(value.n) && value.n >= 1)) problems.push(`${where}.n: must be a positive integer`);
  if ('digits' in value && !isCount(value.digits)) problems.push(`${where}.digits: must be a non-negative integer`);
  return problems;
}

function checkSuite(s, where, registry, engines, runs, variants, problems, platformOf) {
  const { parameters } = registry;
  if (!isText(s.title)) problems.push(`${where}.title: required non-empty string`);
  if ('description' in s && typeof s.description !== 'string') problems.push(`${where}.description: must be a string`);
  if ('variant' in s && !variants[s.variant]) problems.push(`${where}.variant: unknown variant ${JSON.stringify(s.variant)}`);
  if ('compare' in s && !engines[s.compare]) problems.push(`${where}.compare: unknown engine ${JSON.stringify(s.compare)}`);
  let fixed = s.fixed;
  if (!isObject(fixed)) {
    problems.push(`${where}.fixed: required object`);
    fixed = {};
  }
  for (const [key, value] of Object.entries(fixed)) {
    if (!parameters[key]) problems.push(`${where}.fixed.${key}: unknown parameter`);
    else if (!typed(value, parameters[key].type)) problems.push(`${where}.fixed.${key}: must be a ${parameters[key].type}`);
  }
  let axes = s.axes;
  if (!isStrings(axes) || new Set(axes).size !== axes.length) {
    problems.push(`${where}.axes: required list of unique parameter ids`);
    axes = [];
  }
  for (const axis of axes) {
    if (!parameters[axis]) problems.push(`${where}.axes: unknown parameter ${JSON.stringify(axis)}`);
    if (axis in fixed) problems.push(`${where}.axes: ${JSON.stringify(axis)} is also fixed`);
  }
  let metrics = s.metrics;
  if (!isStrings(metrics) || !metrics.length || new Set(metrics).size !== metrics.length) {
    problems.push(`${where}.metrics: required non-empty list of unique metric ids`);
    metrics = [];
  }
  for (const m of metrics) if (!registry.metrics[m]) problems.push(`${where}.metrics: unknown metric ${JSON.stringify(m)}`);

  const display = 'display' in s ? checkDisplay(s.display, `${where}.display`, axes, metrics, registry, problems) : undefined;

  const results = [];
  if (!Array.isArray(s.results)) {
    problems.push(`${where}.results: required list`);
    return { fixed, axes, metrics, results, ...(display ? { display } : {}) };
  }
  const seen = new Set();
  for (const [i, r] of s.results.entries()) {
    const at = `${where}.results[${i}]`;
    if (!isObject(r)) { problems.push(`${at}: must be an object`); continue; }
    if (!engines[r.engine]) problems.push(`${at}.engine: unknown engine ${JSON.stringify(r.engine)}`);
    let params = r.params;
    if (!isObject(params)) {
      problems.push(`${at}.params: required object`);
      params = {};
    }
    const keys = Object.keys(params).sort();
    if (JSON.stringify(keys) !== JSON.stringify([...axes].sort())) problems.push(`${at}.params: keys ${JSON.stringify(keys)} must equal the suite axes ${JSON.stringify([...axes].sort())}`);
    for (const [key, value] of Object.entries(params)) {
      if (parameters[key] && !typed(value, parameters[key].type)) problems.push(`${at}.params.${key}: must be a ${parameters[key].type}`);
    }
    // One engine may hold a result at the same params on each platform.
    const platform = platformOf(r);
    const identity = JSON.stringify([r.engine, Object.entries(params).sort(), platform]);
    if (seen.has(identity)) problems.push(`${at}: duplicate result for engine ${JSON.stringify(r.engine)} and params ${JSON.stringify(params)} on ${platform}`);
    seen.add(identity);
    if (!STATUSES.has(r.status)) problems.push(`${at}.status: must be one of ${[...STATUSES].join(', ')}`);
    // An unsupported result may name the run that found it unmeasurable.
    if (r.status === 'measured' || r.status === 'inconclusive' || (r.status === 'unsupported' && 'run' in r)) {
      if (!runs[r.run]) problems.push(`${at}.run: ${r.status} results need a known run, got ${JSON.stringify(r.run)}`);
      else if (runs[r.run].engine !== r.engine) problems.push(`${at}.run: run ${r.run} measured engine ${JSON.stringify(runs[r.run].engine)}`);
    } else if ('run' in r) problems.push(`${at}.run: ${r.status} results carry no run`);
    if ('reason' in r && typeof r.reason !== 'string') problems.push(`${at}.reason: must be a string`);
    // A reference cell declared unmeasurable by hand (`model-bench declare`).
    if ('declared' in r && (r.declared !== true || r.status !== 'unsupported' || 'run' in r)) problems.push(`${at}.declared: only true, on an unsupported result without a run`);
    if ('evidence' in r && !isObject(r.evidence)) problems.push(`${at}.evidence: must be an object`);
    let values = r.metrics ?? {};
    if (!isObject(values)) {
      problems.push(`${at}.metrics: must be an object`);
      values = {};
    }
    for (const [m, v] of Object.entries(values)) {
      if (!metrics.includes(m)) problems.push(`${at}.metrics.${m}: not a metric of the suite`);
      problems.push(...checkValue(v, `${at}.metrics.${m}`));
    }
    if (r.status === 'measured') {
      for (const m of metrics) if (!isObject(values[m]) || !('value' in values[m])) problems.push(`${at}.metrics.${m}: measured results need every suite metric`);
    }
    const kept = Object.fromEntries(
      Object.entries(values)
        .filter(([m, v]) => metrics.includes(m) && isObject(v))
        .map(([m, v]) => [m, v.value === null ? { value: null, status: 'unsupported' } : { value: v.value, ...pick(v, ['sd', 'n', 'digits']) }]),
    );
    results.push({
      engine: r.engine,
      params: Object.fromEntries(axes.map((a) => [a, params[a]])),
      status: r.status,
      ...pick(r, ['run', 'reason']),
      ...(r.declared === true ? { declared: true } : {}),
      ...(Object.keys(kept).length ? { metrics: kept } : {}),
    });
  }
  checkComparePlatforms(s, where, engines, platformOf, problems);
  return { fixed, axes, metrics, results, ...(display ? { display } : {}) };
}

// A subject result and its `compare` reference at the same params share a platform.
function checkComparePlatforms(s, where, engines, platformOf, problems) {
  const reference = s.compare;
  if (typeof reference !== 'string' || !engines[reference]) return;
  const measured = new Map();
  for (const r of s.results) {
    if (!isObject(r) || !isObject(r.params) || (r.status !== 'measured' && r.status !== 'inconclusive')) continue;
    const side = r.engine === reference ? 'reference' : typeof r.engine === 'string' && engines[r.engine]?.role === 'subject' ? 'subject' : null;
    if (!side) continue;
    const key = JSON.stringify(Object.entries(r.params).sort());
    if (!measured.has(key)) measured.set(key, { subject: new Set(), reference: new Set() });
    measured.get(key)[side].add(platformOf(r));
  }
  for (const [key, sides] of measured) {
    if (sides.subject.size && sides.reference.size && ![...sides.subject].some((p) => sides.reference.has(p))) {
      problems.push(`${where}: params ${JSON.stringify(Object.fromEntries(JSON.parse(key)))}: the subject ran on ${[...sides.subject].sort().join(', ')} and ${JSON.stringify(reference)} on ${[...sides.reference].sort().join(', ')}; compare within one platform`);
    }
  }
}

// Presentation of a suite: an axis as column groups, a ratio between two of its
// values, header labels for axes, and units to show metrics in.
function checkDisplay(display, where, axes, metrics, registry, problems) {
  if (!isObject(display)) {
    problems.push(`${where}: must be an object`);
    return undefined;
  }
  const out = {};
  if (display.columns !== undefined) {
    if (!axes.includes(display.columns)) problems.push(`${where}.columns: ${JSON.stringify(display.columns)} is not an axis of the suite`);
    out.columns = display.columns;
  }
  const ratio = display.ratio;
  if (ratio !== undefined) {
    if (display.columns === undefined) problems.push(`${where}.ratio: needs columns`);
    if (!isObject(ratio) || !isText(ratio.label) || !isScalar(ratio.of) || !isScalar(ratio.to)) problems.push(`${where}.ratio: needs label, of and to`);
    else if (!RATIO_STYLES.has(ratio.style ?? 'percent')) problems.push(`${where}.ratio.style: must be one of ${[...RATIO_STYLES].join(', ')}`);
    else if ('digits' in ratio && !isCount(ratio.digits)) problems.push(`${where}.ratio.digits: must be a non-negative integer`);
    else out.ratio = pick(ratio, ['label', 'of', 'to', 'style', 'digits']);
  }
  const labels = display.labels ?? {};
  if (!isObject(labels)) problems.push(`${where}.labels: must be an object`);
  else {
    for (const [axis, text] of Object.entries(labels)) {
      if (!axes.includes(axis) || !isText(text)) problems.push(`${where}.labels.${axis}: must label an axis of the suite with a non-empty string`);
    }
    if (Object.keys(labels).length) out.labels = labels;
  }
  const units = display.units ?? {};
  if (!isObject(units)) problems.push(`${where}.units: must be an object`);
  else {
    for (const [metric, unit] of Object.entries(units)) {
      if (!metrics.includes(metric)) problems.push(`${where}.units.${metric}: not a metric of the suite`);
      else if (registry.metrics[metric] && !(typeof unit === 'string' && converts(registry.metrics[metric].unit, unit))) {
        problems.push(`${where}.units.${metric}: cannot show ${registry.metrics[metric].unit} as ${JSON.stringify(unit)}`);
      }
    }
    if (Object.keys(units).length) out.units = units;
  }
  return Object.keys(out).length ? out : undefined;
}

/**
 * Validate one benchmarks.json, like core.py's validate(), and return it
 * without unknown fields, commands and evidence, plus warnings that do not
 * block publication.
 *
 * - `id`: the directory name the file was read from, which must equal model.id.
 * - `extension`: results an extension publishes, checked like core.py's
 *   `require_sources=False` (and not `in_tree`): model.sources is optional,
 *   hosts may leave `platform` to their fingerprint, and every run of the
 *   subject engine names the extension build. Otherwise the file is checked
 *   as Gufo's repository check does (`in_tree=True`).
 */
export function validateBenchmarks(input, registry, { file = 'benchmarks.json', id, extension = false } = {}) {
  if (!isObject(input)) throw new BenchmarkError(file, ['must be an object']);
  const major = majorOf(input.schema, 'gufo-benchmarks');
  if (!acceptedMajors().includes(major)) {
    throw new BenchmarkError(file, [`schema is ${JSON.stringify(input.schema)}; this site renders gufo-benchmarks/${acceptedMajors().join(' and /')}`]);
  }
  // Bring an accepted previous major up to the current one.
  let doc = input;
  for (let m = major; m < CURRENT_MAJOR; m += 1) doc = MIGRATIONS[m](doc);

  const problems = [];
  const warnings = [];
  for (const field of ['model', 'hosts', 'engines', 'runs', 'suites']) if (!(field in doc)) problems.push(`${field}: required`);
  if (problems.length) throw new BenchmarkError(file, problems);

  // Model.
  const model = doc.model;
  if (!isObject(model)) throw new BenchmarkError(file, ['model: must be an object']);
  for (const field of ['name', 'summary']) if (!isText(model[field])) problems.push(`model.${field}: required non-empty string`);
  if (!extension && isText(model.summary) && model.summary.trimStart().toUpperCase().startsWith('TODO')) problems.push('model.summary: still the TODO placeholder; describe the model and the measured build');
  for (const field of ['short', 'format']) if (field in model && !isText(model[field])) problems.push(`model.${field}: must be a non-empty string`);
  if ('notes' in model && !isStrings(model.notes)) problems.push('model.notes: must be a list of Markdown strings');
  if ('platform' in model && !isText(model.platform)) problems.push('model.platform: must be a non-empty platform name');
  if (typeof model.id !== 'string' || !MODEL_ID.test(model.id)) problems.push("model.id: required, lower-case letters, digits, '.', '_' and '-'");
  else if (id !== undefined && model.id !== id) problems.push(`model.id: ${JSON.stringify(model.id)} must equal its directory ${JSON.stringify(id)}`);
  if (!registry.profiles[model.category]) problems.push(`model.category: unknown profile ${JSON.stringify(model.category)}`);
  if (model.sources === undefined || model.sources === null) {
    if (!extension) problems.push('model.sources: required for models in this repository');
  } else if (!Array.isArray(model.sources) || !model.sources.every(isText) || new Set(model.sources).size !== model.sources.length) {
    problems.push('model.sources: must be a list of unique path globs');
  } else if (!extension && !model.sources.length) {
    problems.push('model.sources: list the path globs of the code the model runs on');
  }
  const variants = {};
  for (const [key, v] of Object.entries(keyed(model.variants, 'model.variants', problems))) {
    if (!isText(v.label)) problems.push(`model.variants.${key}.label: required non-empty string`);
    if ('description' in v && typeof v.description !== 'string') problems.push(`model.variants.${key}.description: must be a string`);
    variants[key] = pick(v, ['label', 'description']);
  }

  // Hosts: the scalar fingerprint fields are copied; the site summarizes the ones it knows.
  const hosts = {};
  for (const [key, h] of Object.entries(keyed(doc.hosts, 'hosts', problems))) {
    if (!isText(h.gpuArchitecture)) problems.push(`hosts.${key}.gpuArchitecture: required non-empty string`);
    if ('memoryTotalBytes' in h && !(Number.isInteger(h.memoryTotalBytes) && h.memoryTotalBytes >= 0)) problems.push(`hosts.${key}.memoryTotalBytes: must be a non-negative integer`);
    for (const field of ['gpuName', 'cpuModel', 'kernelRelease', 'rocmVersion', 'osName']) if (field in h && typeof h[field] !== 'string') problems.push(`hosts.${key}.${field}: must be a string`);
    if ('platform' in h) {
      if (!isText(h.platform)) problems.push(`hosts.${key}.platform: must be a non-empty platform name`);
      else if (platformFor(h) !== null && platformFor(h) !== h.platform) problems.push(`hosts.${key}.platform: ${JSON.stringify(h.platform)}, but the fingerprint is ${JSON.stringify(platformFor(h))}`);
    } else if (!extension) problems.push(`hosts.${key}.platform: required (Strix Halo, Gorgon Halo, Strix Point, ...)`);
    hosts[key] = Object.fromEntries(Object.entries(h).filter(([, v]) => ['string', 'number', 'boolean'].includes(typeof v)));
    // The site reads every host's platform from this field; an extension's may come from the fingerprint.
    const platform = hostPlatform(h);
    if (platform) hosts[key].platform = platform;
    else delete hosts[key].platform;
  }

  // Engines.
  const engines = {};
  const engineEntries = keyed(doc.engines, 'engines', problems);
  if (!Object.keys(engineEntries).length) problems.push('engines: at least one engine');
  for (const [key, e] of Object.entries(engineEntries)) {
    if (!isText(e.name)) problems.push(`engines.${key}.name: required non-empty string`);
    if (!ROLES.has(e.role)) problems.push(`engines.${key}.role: must be one of ${[...ROLES].join(', ')}`);
    if ('homepage' in e && !(typeof e.homepage === 'string' && e.homepage.startsWith('https://'))) problems.push(`engines.${key}.homepage: must be an https URL`);
    engines[key] = pick(e, ['name', 'role', 'homepage']);
  }

  // Runs: commands and evidence stay in Gufo.
  const runs = {};
  for (const [key, r] of Object.entries(keyed(doc.runs, 'runs', problems))) {
    const at = `runs.${key}`;
    if (!engines[r.engine]) problems.push(`${at}.engine: unknown engine ${JSON.stringify(r.engine)}`);
    if (!isText(r.version)) problems.push(`${at}.version: required non-empty string`);
    if (!isDate(r.date)) problems.push(`${at}.date: required ISO date YYYY-MM-DD`);
    if (!hosts[r.host]) problems.push(`${at}.host: unknown host ${JSON.stringify(r.host)}`);
    if ('dirty' in r && typeof r.dirty !== 'boolean') problems.push(`${at}.dirty: must be a boolean`);
    if ('patch_id' in r && !(typeof r.patch_id === 'string' && PATCH_ID.test(r.patch_id))) problems.push(`${at}.patch_id: must be a 40-digit lower-case hex string`);
    if ('build' in r && !isText(r.build)) problems.push(`${at}.build: must be a non-empty string`);
    for (const field of ['command', 'notes']) if (field in r && !isStrings(r[field])) problems.push(`${at}.${field}: must be a list of strings`);
    let ext;
    if ('extension' in r) {
      if (!isObject(r.extension) || !['name', 'version', 'revision'].every((k) => isText(r.extension[k]))) problems.push(`${at}.extension: needs name, version and revision`);
      else ext = pick(r.extension, ['name', 'version', 'revision']);
    }
    if ('evidence' in r && !isObject(r.evidence)) problems.push(`${at}.evidence: must be an object`);
    // The website's own rule: an extension's results say which build they measured.
    if (extension && engines[r.engine]?.role === 'subject' && !ext) problems.push(`${at}: a run of the extension needs its extension build`);
    // Run notes are measurement bookkeeping (commands, tolerances); Gufo's tables keep them.
    runs[key] = { ...pick(r, ['engine', 'version', 'dirty', 'build', 'date', 'host']), ...(ext ? { extension: ext } : {}) };
  }

  // Suites.
  const suites = [];
  if (!Array.isArray(doc.suites)) throw new BenchmarkError(file, [...problems, 'suites: must be a list']);
  const seen = new Set();
  for (const [i, s] of doc.suites.entries()) {
    if (!isObject(s)) { problems.push(`suites[${i}]: must be an object`); continue; }
    const where = `suites[${typeof s.id === 'string' ? s.id : i}]`;
    if (typeof s.id !== 'string' || !KEY.test(s.id)) problems.push(`${where}.id: required key`);
    else if (seen.has(s.id)) problems.push(`${where}: duplicate suite id`);
    seen.add(s.id);
    const checked = checkSuite(s, where, registry, engines, runs, variants, problems, (r) => resultPlatform(doc, r));
    suites.push({ id: s.id, title: s.title, ...pick(s, ['description', 'variant']), ...checked, ...pick(s, ['compare']) });
  }

  // Highlights point at one result, of `engine` when given.
  const highlights = [];
  if (model.highlights !== undefined && !Array.isArray(model.highlights)) problems.push('model.highlights: must be a list');
  for (const [i, h] of (Array.isArray(model.highlights) ? model.highlights : []).entries()) {
    const where = `model.highlights[${i}]`;
    if (!isObject(h) || !isText(h.label)) { problems.push(`${where}: needs suite, params, metric and label`); continue; }
    const suite = suites.find((s) => s.id === h.suite);
    if (!suite) { problems.push(`${where}.suite: unknown suite ${JSON.stringify(h.suite)}`); continue; }
    if (!suite.metrics.includes(h.metric)) problems.push(`${where}.metric: ${JSON.stringify(h.metric)} is not a metric of ${JSON.stringify(suite.id)}`);
    if ('platform' in h && !isText(h.platform)) { problems.push(`${where}.platform: must be a non-empty platform name`); continue; }
    // A highlight shows one platform: its own, else the model's default.
    const platform = h.platform ?? defaultPlatform(doc);
    // Like core.py, a null engine matches any result; a non-list `results` was reported above.
    const raw = doc.suites.find((s) => s?.id === h.suite);
    const rawResults = Array.isArray(raw.results) ? raw.results : [];
    if (!isObject(h.params) || !rawResults.some((r) => isObject(r?.params) && same(r.params, h.params) && (h.engine == null || r.engine === h.engine) && resultPlatform(doc, r) === platform)) {
      problems.push(`${where}.params: no result of ${JSON.stringify(suite.id)} has params ${JSON.stringify(h.params)} on ${platform}`);
      continue;
    }
    highlights.push({ suite: h.suite, params: h.params, metric: h.metric, label: h.label, ...pick(h, ['engine']), platform });
  }

  // Every run and host is referenced, as Gufo's prune() leaves them.
  const referenced = new Set(doc.suites.flatMap((s) => (Array.isArray(s?.results) ? s.results : []).map((r) => r?.run)));
  for (const key of Object.keys(runs)) if (!referenced.has(key)) problems.push(`runs.${key}: no result references it`);
  const usedHosts = new Set(Object.values(runs).map((r) => r.host));
  for (const key of Object.keys(isObject(doc.hosts) ? doc.hosts : {})) if (!usedHosts.has(key)) problems.push(`hosts.${key}: no run references it`);

  if (registry.profiles[model.category]) {
    for (const [required, matches] of Object.entries(requiredSuites(doc, registry))) {
      if (!matches.length) problems.push(`suites: profile ${JSON.stringify(model.category)} requires suite ${JSON.stringify(required)}`);
      for (const m of matches) if (!(Array.isArray(m.results) && m.results.some((r) => r?.status === 'measured'))) warnings.push(`${file}: required suite ${m.id} has no measured result yet`);
    }
  }
  if (problems.length) throw new BenchmarkError(file, problems);

  return {
    doc: {
      schema: `gufo-benchmarks/${CURRENT_MAJOR}`,
      model: {
        id: model.id,
        name: model.name,
        ...pick(model, ['short']),
        category: model.category,
        summary: model.summary,
        platform: defaultPlatform(doc),
        ...pick(model, ['format']),
        ...(Object.keys(variants).length ? { variants } : {}),
        ...(isStrings(model.notes) && model.notes.length ? { notes: model.notes } : {}),
        // The code paths the model runs on, which link core extensions to their panel.
        ...(!extension && Array.isArray(model.sources) && model.sources.length ? { sources: model.sources } : {}),
        highlights,
      },
      hosts,
      engines,
      runs,
      suites,
    },
    warnings,
  };
}

/** The part of the registry one validated file uses, so it can travel on its own. */
export function registryFor(doc, registry) {
  const metrics = new Set(doc.suites.flatMap((s) => s.metrics));
  const parameters = new Set(doc.suites.flatMap((s) => [...s.axes, ...Object.keys(s.fixed)]));
  const only = (all, keep) => Object.fromEntries(Object.entries(all).filter(([k]) => keep.has(k)));
  return {
    metrics: only(registry.metrics, metrics),
    parameters: only(registry.parameters, parameters),
    profiles: only(registry.profiles, new Set([doc.model.category])),
  };
}
