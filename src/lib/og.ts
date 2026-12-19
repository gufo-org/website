// The share preview of every page: the image a link shows on social sites and
// in chat apps. Each indexed page gets its own 1200x630 PNG with its title and
// section, drawn at build time by src/pages/og/[...path].png.ts; a page without
// one (an older docs version, the 404 page) shows the home page's image.
import { getDocs, docsUrl, latest, splitId } from './docs';
import { getPosts } from './posts';
import { catalog } from '../data/benchmark-catalog';

export interface OgPage {
  /** The page's public path, '/' for the home page. */
  path: string;
  /** The section, shown above the title ('' on the home page). */
  kicker: string;
  title: string;
}

export const SITE_TAGLINE = 'The open-source AI engine for AMD Ryzen AI';

let pages: Promise<OgPage[]> | undefined;

/** Every page with a preview of its own, in sitemap order. */
export function ogPages(): Promise<OgPage[]> {
  pages ??= (async () => [
    { path: '/', kicker: '', title: 'Run AI models locally on AMD Ryzen AI' },
    { path: '/benchmarks', kicker: 'Benchmarks', title: 'Measured results by model' },
    { path: '/extensions', kicker: 'Extensions', title: 'Model extensions for Gufo' },
    { path: '/blog', kicker: 'Blog', title: 'How Gufo works and why' },
    ...catalog.map((m) => ({ path: `/benchmarks/${m.slug}`, kicker: 'Benchmarks', title: m.name })),
    ...(await getDocs())
      .filter((entry) => splitId(entry.id).version === latest.version)
      .map((entry) => ({ path: docsUrl(latest.version, splitId(entry.id).slug), kicker: 'Docs', title: entry.data.title })),
    ...(await getPosts()).map((post) => ({ path: `/blog/${post.id}`, kicker: 'Blog', title: post.data.title })),
  ])();
  return pages;
}

/** The image path of a page's preview: /og/index.png for the home page. */
export const ogImagePath = (path: string) => `/og${path === '/' ? '/index' : path}.png`;

/** The preview image of a page, by its public path (or its canonical one). */
export async function ogImageFor(path: string): Promise<{ src: string; alt: string }> {
  const page = (await ogPages()).find((p) => p.path === (path || '/')) ?? (await ogPages())[0];
  const what = page.kicker ? `${page.kicker}: ${page.title}` : page.title;
  return { src: ogImagePath(page.path), alt: `The Gufo owl logo with the text: ${what}. ${SITE_TAGLINE}.` };
}
