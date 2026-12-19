import type { APIRoute } from 'astro';
import { benchmarkClasses } from '../data/benchmark-catalog';
import { docsUrl, getDocs, latest } from '../lib/docs';

export const GET: APIRoute = async () => {
  // Every page of the latest docs version, in the order of its navigation.
  const entries = new Map((await getDocs()).map((entry) => [entry.id, entry]));
  const line = (item: { title: string; slug: string }, indent = '') => {
    const entry = entries.get(`${latest.version}/${item.slug}`) ?? entries.get(`${latest.version}/${item.slug}/index`);
    return `${indent}- [${item.title}](https://gufo.blog${docsUrl(latest.version, item.slug)}): ${entry?.data.summary ?? ''}`;
  };
  // One line per model page, by category; an extension's results say whose they are.
  const models = benchmarkClasses
    .flatMap((c) => c.categories)
    .flatMap((cat) =>
      cat.models.map((m) => {
        const what = m.extension
          ? `${cat.label.toLowerCase()}, results reported by the ${m.extension.title} extension's maintainers on their own hosts, not measured by Gufo's maintainers`
          : `${cat.label.toLowerCase()}, measured by Gufo's maintainers${m.versus ? `, compared with ${m.versus}` : ''}`;
        return `  - [${m.name}](https://gufo.blog/benchmarks/${m.slug}): ${what}`;
      }),
    )
    .join('\n');
  const docs = latest.nav
    .flatMap((group) => group.items)
    .flatMap((item) => [line(item), ...(item.children ?? []).map((child) => line(child, '  '))])
    .join('\n');

  return new Response(
    `# Gufo

> Gufo is the open source AI engine for AMD Strix Halo (Ryzen AI MAX+ 395, Radeon 8060S \`gfx1151\`, up to 128 GiB of unified memory). It runs text, vision and speech models locally as a single C++ binary with an OpenAI-compatible server; image and video generation are in progress.

Gufo targets one machine only and supports only the best model in each class, so every kernel is tuned for \`gfx1151\`. Each model has a quality report, and speed optimizations must not change output quality.

## Docs

- [Documentation](https://gufo.blog/docs): install, models, command line, server API, cache, troubleshooting and extensions
${docs}
- [Benchmarks](https://gufo.blog/benchmarks): results by class (${benchmarkClasses.map((c) => c.label).join('; ')}); models of one category run the same canonical suites, compared side by side and with reference engines, one page per model
${models}
- [Extensions](https://gufo.blog/extensions): catalogue of core and community model extensions, with their capabilities, artifact keys, options and build commands

## Source

- [GitHub repository](https://github.com/gufo-org/gufo): source code, model guides, benchmark and quality reports
- [Container images](https://github.com/gufo-org/toolboxes): prebuilt runtime and development images

## Optional

- [Blog](https://gufo.blog/blog): engineering notes and design decisions
`,
    { headers: { 'Content-Type': 'text/plain; charset=utf-8' } },
  );
};
