// One share-preview PNG per page in src/lib/og.ts, drawn from an SVG with sharp
// at build time: the site's paper background, the owl, the page's section and title.
import type { APIRoute, GetStaticPaths } from 'astro';
import sharp from 'sharp';
// Vite inlines the owl as a data: URL, so the SVG carries it.
import logo from '../../../public/images/gufo-logo-512.jpg?inline';
import { ogImagePath, ogPages, SITE_TAGLINE, type OgPage } from '../../lib/og';

export const getStaticPaths: GetStaticPaths = async () =>
  (await ogPages()).map((page) => ({ params: { path: ogImagePath(page.path).slice('/og/'.length, -'.png'.length) }, props: { page } }));

const W = 1200;
const H = 630;
const escape = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** Greedy word wrap by character count; the last kept line ends in an ellipsis when text is left over. */
function wrap(text: string, width: number, lines: number): string[] {
  const out: string[] = [];
  let line = '';
  for (const word of text.split(/\s+/)) {
    if (line && `${line} ${word}`.length > width) {
      out.push(line);
      line = word;
    } else line = line ? `${line} ${word}` : word;
  }
  if (line) out.push(line);
  if (out.length > lines) {
    out.length = lines;
    out[lines - 1] = `${out[lines - 1].replace(/\s+\S*$/, '')}…`;
  }
  return out;
}

function svg(page: OgPage): string {
  // Long titles step down a size so they keep to three lines.
  const size = page.title.length > 60 ? 60 : 72;
  const title = wrap(page.title, size === 72 ? 26 : 32, 3);
  // The section sits at a fixed height and the title hangs below it.
  const kicker = 250;
  const top = kicker + 30 + size;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <rect width="${W}" height="${H}" fill="#f7f8f3"/>
  <rect x="0" y="${H - 10}" width="${W}" height="10" fill="#2f5d3a"/>
  <clipPath id="owl"><rect x="80" y="72" width="88" height="88" rx="18"/></clipPath>
  <image href="${logo}" x="80" y="72" width="88" height="88" clip-path="url(#owl)"/>
  <text x="192" y="130" font-family="Source Serif 4, DejaVu Serif, serif" font-size="52" fill="#141714">Gufo</text>
  ${page.kicker ? `<text x="80" y="${kicker}" font-family="DejaVu Sans Mono, monospace" font-size="26" letter-spacing="3" fill="#737a72">${escape(page.kicker.toUpperCase())}</text>` : ''}
  ${title.map((l, i) => `<text x="80" y="${(top + i * size * 1.15).toFixed(0)}" font-family="Source Serif 4, DejaVu Serif, serif" font-size="${size}" fill="#141714">${escape(l)}</text>`).join('\n  ')}
  <text x="80" y="${H - 64}" font-family="DejaVu Sans, sans-serif" font-size="26" fill="#545a54">${escape(SITE_TAGLINE)} · gufo.blog</text>
</svg>`;
}

export const GET: APIRoute = async ({ props }) => {
  const png = await sharp(new TextEncoder().encode(svg((props as { page: OgPage }).page))).png().toBuffer();
  return new Response(new Uint8Array(png), { headers: { 'Content-Type': 'image/png' } });
};
