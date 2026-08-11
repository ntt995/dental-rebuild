import type { APIRoute } from "astro";

import { SITE } from "../consts";

export const GET: APIRoute = () =>
  new Response(
    `User-agent: *\nAllow: /\n\nSitemap: ${SITE.origin}/sitemap_index.xml\n`,
    { headers: { "Content-Type": "text/plain; charset=utf-8" } },
  );
