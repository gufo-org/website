// Every model the benchmarks pages show: Gufo's own, measured by Gufo's
// maintainers in their controlled runs, then the models of community
// extensions that publish results with a release. An extension's results are
// its maintainers' own, on their own hosts: every page that shows one says so.
// A module of its own, since extensions.ts derives from benchmarks.ts.
import { benchmarkDocs, benchmarkRegistry, benchmarks, modalitiesOf, modelSlug, deriveModel, type BenchModality, type BenchDoc, type BenchModel } from './benchmarks';
import { extensions } from './extensions';

/** An extension's model id on the benchmarks pages, apart from Gufo's own ids. */
const extensionId = (name: string) => `${name}-extension`;

const reported = extensions.filter((e) => e.tier === 'community' && e.reportedBenchmarks);

const extensionDocs: BenchDoc[] = reported.map((e) => {
  const doc = e.reportedBenchmarks!.doc;
  return { ...doc, model: { ...doc.model, id: extensionId(e.name) } };
});

const extensionModels: BenchModel[] = reported.map((e, i) => {
  const r = e.reportedBenchmarks!;
  const model = deriveModel(extensionDocs[i], r.registry, { docUrl: r.url, extensionSource: r.source });
  return { ...model, extension: { name: e.name, title: e.title, key: e.key, version: r.release, maintainers: e.maintainers ?? [] } };
});

/** Gufo's models, then extensions', each in its category. */
export const catalog: BenchModel[] = [...benchmarks, ...extensionModels];
const docs = [...benchmarkDocs, ...extensionDocs];

export const benchmarkModalities: BenchModality[] = modalitiesOf(catalog, docs, benchmarkRegistry);

/** The class a model belongs to. */
export const modalityOf = (model: BenchModel) => benchmarkModalities.find((c) => c.categories.some((cat) => cat.id === model.categoryId))!;

/** The benchmarks page of an extension that publishes results, by extension name. */
export const extensionBenchmarkPath = (name: string) =>
  extensionModels.some((m) => m.extension?.name === name) ? `/benchmarks/${modelSlug(extensionId(name))}` : undefined;

// Two ids that slug alike would share a page.
const slugs = new Map<string, string>();
for (const m of catalog) {
  const other = slugs.get(m.slug);
  if (other) throw new Error(`Benchmark models ${other} and ${m.id} share the page slug ${m.slug}`);
  slugs.set(m.slug, m.id);
}
