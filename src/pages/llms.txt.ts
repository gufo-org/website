import type { APIRoute } from 'astro';
import { benchmarkModalities } from '../data/benchmark-catalog';
import { docsUrl, getDocs, latest } from '../lib/docs';

export const GET: APIRoute = async () => {
  // Every page of the latest docs version, in the order of its navigation.
  const entries = new Map((await getDocs()).map((entry) => [entry.id, entry]));
  const line = (item: { title: string; slug: string }, indent = '') => {
    const entry = entries.get(`${latest.version}/${item.slug}`) ?? entries.get(`${latest.version}/${item.slug}/index`);
    return `${indent}- [${item.title}](https://gufo.blog${docsUrl(latest.version, item.slug)}): ${entry?.data.summary ?? ''}`;
  };
  // One line per model page, by category; an extension's results say whose they are.
  const models = benchmarkModalities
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

> Gufo is the open source AI engine for AMD Ryzen AI machines with unified memory: Strix Halo and Gorgon Halo (\`gfx1151\`), Strix Point and Gorgon Point (\`gfx1150\`), from 32 to 192 GiB; Krackan Point (\`gfx1152\`) is in progress. It runs text, vision and speech models locally as a single C++ binary with an OpenAI-compatible server; image and video generation are in progress.

Gufo supports at most two models per slot of each class (frontier, large MoE, medium dense, medium MoE, small dense, small MoE; companion and studio have a slot per task, such as speech to text, decision, image or 3D), and the class says how much memory a model takes and what fits beside it. Kernels are tuned on Strix Halo. Each model has a quality report, and speed optimizations must not change output quality.

## Docs

- [Documentation](https://gufo.blog/docs): install, models, command line, server API, cache, troubleshooting and extensions
${docs}
- [Benchmarks](https://gufo.blog/benchmarks): results by modality (${benchmarkModalities.map((c) => c.label).join('; ')}); models of one category run the same canonical suites, compared side by side and with reference engines, one page per model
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
