// Every model the benchmarks pages show: Gufo's own, measured by Gufo's
// maintainers in their controlled runs, then the models of community
// extensions that publish results with a release. An extension's results are
// its maintainers' own, on their own hosts: every page that shows one says so.
// A module of its own, since extensions.ts derives from benchmarks.ts.
import { benchmarkDocs, benchmarkRegistry, benchmarks, modalitiesOf, deriveModel, type BenchModality, type BenchDoc, type BenchModel } from './benchmarks';
import { extensions } from './extensions';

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
