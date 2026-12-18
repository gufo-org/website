import type { APIRoute } from 'astro';
import { benchmarks } from '../data/benchmarks';
import { docsUrl, getDocs, latest } from '../lib/docs';

export const GET: APIRoute = async () => {
  // Every page of the latest docs version, in the order of its navigation.
  const entries = new Map((await getDocs()).map((entry) => [entry.id, entry]));
  const line = (item: { title: string; slug: string }, indent = '') => {
    const entry = entries.get(`${latest.version}/${item.slug}`) ?? entries.get(`${latest.version}/${item.slug}/index`);
    return `${indent}- [${item.title}](https://gufo.blog${docsUrl(latest.version, item.slug)}): ${entry?.data.summary ?? ''}`;
  };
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
- [Benchmarks](https://gufo.blog/benchmarks): measured results for ${benchmarks.map((m) => m.name).join(', ')}, compared with reference engines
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
