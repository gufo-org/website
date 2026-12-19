import type { APIRoute } from 'astro';
import { getPosts } from '../lib/posts';
import { docsUrl, getDocs, latest, splitId } from '../lib/docs';
import { catalog } from '../data/benchmark-catalog';

// Hand-rolled rather than @astrojs/sitemap: the site has a handful of pages.
const pages = ['/', '/benchmarks', '/extensions', '/blog'];

export const GET: APIRoute = async ({ site }) => {
  const posts = await getPosts();
  const entries: { path: string; lastmod?: Date }[] = [
    ...pages.map((path) => ({ path })),
    ...catalog.map((m) => ({ path: `/benchmarks/${m.slug}` })),
    // Only the latest docs version is indexed; older ones point their canonical link at it.
    ...(await getDocs())
      .map((entry) => splitId(entry.id))
      .filter(({ version }) => version === latest.version)
      .map(({ version, slug }) => ({ path: docsUrl(version, slug) })),
    ...posts.map((post) => ({ path: `/blog/${post.id}`, lastmod: post.data.date })),
  ];
  const urls = entries
    .map(({ path, lastmod }) => {
      const loc = new URL(path, site).href;
      return `  <url><loc>${loc}</loc>${lastmod ? `<lastmod>${lastmod.toISOString().slice(0, 10)}</lastmod>` : ''}</url>`;
    })
    .join('\n');

  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`,
    { headers: { 'Content-Type': 'application/xml' } },
  );
};
