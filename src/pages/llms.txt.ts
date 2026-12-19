import type { APIRoute } from 'astro';
import { benchmarkModalities } from '../data/benchmark-catalog';
import { docsUrl, getDocs, latest } from '../lib/docs';
import { groups, machines } from '../data/model-tree';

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
  // The built-in models by class and slot, as the homepage tree shows them.
  const absolute = (href: string) => (href.startsWith('/') ? `https://gufo.blog${href}` : href);
  const classes = groups
    .map((g) => [
      `- ${g.head} (${g.sub}):`,
      ...g.slots.map((slot) => `  - ${slot.label}: ${slot.models.length
        ? slot.models.map((m) => `[${m.name}](${absolute(m.href)})`).join(', ')
        : 'in progress'}${slot.note && !slot.pending ? `; ${slot.note.toLowerCase()}` : ''}`),
    ].join('\n'))
    .join('\n');
  const hardware = machines.map((m) => `${m.name} (\`${m.arch}\`${m.pending ? ', in progress' : m.memory ? `, ${m.memory}` : ''})`).join(', ');
  const docs = latest.nav
    .flatMap((group) => group.items)
    .flatMap((item) => item.slug
      ? [line({ title: item.title, slug: item.slug }), ...(item.children ?? []).map((child) => line(child, '  '))]
      // A model class has no page: its title, then its pages.
      : [`- ${item.title}:`, ...(item.children ?? []).map((child) => line(child, '  '))])
    .join('\n');

  return new Response(
    `# Gufo

> Gufo is the open-source AI engine for AMD Ryzen AI machines with unified memory, from 32 to 192 GiB: ${hardware}. It runs text, embedding, reranking, speech, image, video and music models locally from a single C++ binary, behind OpenAI-compatible APIs (plus Anthropic Messages and llama-server routes), with a cache built for coding agents and model extensions. It runs on Linux and Windows.

Each model has a class, its size and architecture, which says how much memory it takes and what fits beside it; each class has slots of at most two models: one per text class, one per task for companions (run beside a text model) and studio models (generation, usually run alone). Kernels are tuned on Strix Halo. Each model has a quality report against an independent reference, and speed optimizations must not change output quality. A large model can run across two machines joined by USB4.

## Models

${classes}

[Models](https://gufo.blog${docsUrl(latest.version, 'models')}) lists the memory each model needs. [Extensions](https://gufo.blog/extensions) add more models; [Loom packages](https://gufo.blog${docsUrl(latest.version, 'models/loom')}) run loom-fun text packages on AMD's Loom kernels.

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
