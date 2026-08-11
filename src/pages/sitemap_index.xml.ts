import type { APIRoute } from "astro";
import { getCollection } from "astro:content";

import { latest, sitemapIndex } from "../lib/sitemap";

/** Mirrors the Rank Math layout the original site publishes. */
export const GET: APIRoute = async () => {
  const [posts, pages, services, categories] = await Promise.all([
    getCollection("posts"),
    getCollection("pages"),
    getCollection("services"),
    getCollection("categories"),
  ]);

  return sitemapIndex([
    {
      url: "/post-sitemap.xml",
      lastmod: latest(posts.map((p) => p.data.updatedAt)),
    },
    {
      url: "/page-sitemap.xml",
      lastmod: latest([...pages, ...services].map((p) => p.data.updatedAt)),
    },
    {
      url: "/category-sitemap.xml",
      lastmod: latest(categories.map((c) => c.data.updatedAt)),
    },
  ]);
};
