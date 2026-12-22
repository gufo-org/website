// Every model the benchmarks pages show: Gufo's own, measured by Gufo's
// maintainers in their controlled runs, then the models of community
// extensions that publish results with a release. An extension's results are
// its maintainers' own, on their own hosts: every page that shows one says so.
// A module of its own, since extensions.ts derives from benchmarks.ts.
import { benchmarkDocs, benchmarkRegistry, benchmarks, modalitiesOf, deriveModel, type BenchModality, type BenchDoc, type BenchModel } from './benchmarks';
import { extensions, modelClasses, type ModelClass } from './extensions';

/**
 * An extension's model id on the benchmarks pages, apart from Gufo's own ids:
 * its file's model id, prefixed by the extension's name unless it starts with it.
 */
const extensionId = (name: string, model: string) => `${model === name || model.startsWith(`${name}-`) ? model : `${name}-${model}`}-extension`;

const reported = extensions
  .filter((e) => e.tier === 'community')
  .flatMap((e) => (e.reportedBenchmarks ?? []).map((r) => ({ e, r })));

const extensionDocs: BenchDoc[] = reported.map(({ e, r }) => ({ ...r.doc, model: { ...r.doc.model, id: extensionId(e.name, r.doc.model.id) } }));

const extensionModels: BenchModel[] = reported.map(({ e, r }, i) => {
  const model = deriveModel(extensionDocs[i], r.registry, { docUrl: r.url, extensionSource: r.source });
  return { ...model, extension: { name: e.name, title: e.title, key: e.key, version: r.release, maintainers: e.maintainers ?? [] } };
});

/** Gufo's models, then extensions', each in its category. */
export const catalog: BenchModel[] = [...benchmarks, ...extensionModels];
const docs = [...benchmarkDocs, ...extensionDocs];

export const benchmarkModalities: BenchModality[] = modalitiesOf(catalog, docs, benchmarkRegistry);

// Model families, as the extension catalogue's: an extension and every variant
// of it. A Gufo model belongs to the core extension whose code it measures, an
// extension's model to that extension; a variant of a variant joins its root's.
const byKey = new Map(extensions.map((e) => [e.key, e]));
const rootOf = (e: (typeof extensions)[number]): (typeof extensions)[number] => {
  const parent = e.variantOf ? byKey.get(e.variantOf) : undefined;
  return parent && parent !== e ? rootOf(parent) : e;
};

/** The model family a benchmarked model belongs to; a model of no extension is a family of its own. */
export function familyOf(model: BenchModel): { id: string; label: string } {
  const e = model.extension ? byKey.get(model.extension.key) : extensions.find((x) => x.benchmarks === model.id);
  const root = e && rootOf(e);
  return root ? { id: root.key, label: root.baseModel } : { id: `model:${model.id}`, label: model.name };
}

const COMPANION_CATEGORIES = new Set(['embedding', 'reranker', 'asr', 'tts', 'decision']);

/**
 * A benchmarked model's class: the one its file declares, else its catalogue
 * entry's (from its family, its task or an estimate from its name).
 */
export function classOf(model: BenchModel): ModelClass | undefined {
  if (model.modelClass) return { id: model.modelClass.id, label: model.modelClass.label, source: 'declared' };
  // Results outside text generation are a companion's or a studio model's, whatever else the extension serves.
  if (model.categoryId !== 'llm') {
    const id = COMPANION_CATEGORIES.has(model.categoryId) ? 'companion' : 'studio';
    return { id, label: modelClasses.find((c) => c.id === id)?.label ?? id, source: 'task' };
  }
  const e = model.extension ? byKey.get(model.extension.key) : extensions.find((x) => x.benchmarks === model.id);
  return e?.modelClass;
}
/** The classes, in the homepage's order, for selectors. */
export { modelClasses };

/** The class a model belongs to. */
export const modalityOf = (model: BenchModel) => benchmarkModalities.find((c) => c.categories.some((cat) => cat.id === model.categoryId))!;

/** The benchmarks page of an extension's first published model, by extension name. */
export const extensionBenchmarkPath = (name: string) => {
  const first = extensionModels.find((m) => m.extension?.name === name);
  return first ? `/benchmarks/${first.slug}` : undefined;
};

// Two ids that slug alike would share a page.
const slugs = new Map<string, string>();
for (const m of catalog) {
  const other = slugs.get(m.slug);
  if (other) throw new Error(`Benchmark models ${other} and ${m.id} share the page slug ${m.slug}`);
  slugs.set(m.slug, m.id);
}
