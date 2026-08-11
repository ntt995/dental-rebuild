import { SITE } from "../consts";

export type SitemapEntry = { url: string; lastmod?: string | null };

const escape = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

const abs = (pathname: string) => new URL(pathname, SITE.origin).href;

export function urlSet(entries: SitemapEntry[]): Response {
  const body = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${entries
  .map(
    (e) =>
      `  <url>\n    <loc>${escape(abs(e.url))}</loc>` +
      (e.lastmod ? `\n    <lastmod>${new Date(e.lastmod).toISOString()}</lastmod>` : "") +
      `\n  </url>`,
  )
  .join("\n")}
</urlset>
`;
  return new Response(body, {
    headers: { "Content-Type": "application/xml; charset=utf-8" },
  });
}

export function sitemapIndex(children: SitemapEntry[]): Response {
  const body = `<?xml version="1.0" encoding="UTF-8"?>
<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${children
  .map(
    (c) =>
      `  <sitemap>\n    <loc>${escape(abs(c.url))}</loc>` +
      (c.lastmod ? `\n    <lastmod>${new Date(c.lastmod).toISOString()}</lastmod>` : "") +
      `\n  </sitemap>`,
  )
  .join("\n")}
</sitemapindex>
`;
  return new Response(body, {
    headers: { "Content-Type": "application/xml; charset=utf-8" },
  });
}

/** Most recent `updatedAt` in a set, used as a sitemap `lastmod`. */
export function latest(dates: (string | null | undefined)[]): string | undefined {
  const valid = dates.filter((d): d is string => Boolean(d)).sort();
  return valid.at(-1);
}
