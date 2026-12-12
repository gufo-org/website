import type { APIRoute } from 'astro';
import { getPosts } from '../lib/posts';

// Hand-rolled like the sitemap. Items carry the post summary rather than the full
// text: posts are MDX with interactive figures that don't survive a feed reader.
const escape = (text: string) =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export const GET: APIRoute = async ({ site }) => {
  const posts = await getPosts();
  const url = (path: string) => new URL(path, site).href;
  const items = posts
    .map((post) => {
      const link = url(`/blog/${post.id}`);
      return `    <item>
      <title>${escape(post.data.title)}</title>
      <link>${link}</link>
      <guid isPermaLink="true">${link}</guid>
      <pubDate>${post.data.date.toUTCString()}</pubDate>
      <description>${escape(post.data.summary)}</description>
${[post.data.kind, ...post.data.tags].map((tag) => `      <category>${escape(tag)}</category>`).join('\n')}
    </item>`;
    })
    .join('\n');

  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>Behind Gufo</title>
    <link>${url('/blog')}</link>
    <description>How Gufo works and why it works that way: engineering posts, measurements and design decisions.</description>
    <language>en</language>
    <atom:link href="${url('/rss.xml')}" rel="self" type="application/rss+xml" />
${posts.length ? `    <lastBuildDate>${posts[0].data.date.toUTCString()}</lastBuildDate>\n` : ''}${items}
  </channel>
</rss>
`,
    { headers: { 'Content-Type': 'application/rss+xml; charset=utf-8' } },
  );
};
