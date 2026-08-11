import type { APIRoute } from "astro";
import { getCollection } from "astro:content";

import { latest, urlSet } from "../lib/sitemap";

export const GET: APIRoute = async () => {
  const [pages, services] = await Promise.all([
    getCollection("pages"),
    getCollection("services"),
  ]);

  const entries = [
    { url: "/", lastmod: latest(services.map((s) => s.data.updatedAt)) ?? null },
    ...pages.map((p) => ({ url: p.data.url, lastmod: p.data.updatedAt })),
    ...services.map((s) => ({ url: s.data.url, lastmod: s.data.updatedAt })),
  ];

  return urlSet(entries);
};
