import type { APIRoute } from "astro";
import { getCollection } from "astro:content";

import { latest, urlSet } from "../lib/sitemap";

export const GET: APIRoute = async () => {
  const [categories, posts] = await Promise.all([
    getCollection("categories"),
    getCollection("posts"),
  ]);

  return urlSet(
    categories.map((category) => ({
      url: category.data.url,
      lastmod: latest(
        posts
          .filter((p) => p.data.categories.includes(category.data.slug))
          .map((p) => p.data.updatedAt),
      ),
    })),
  );
};
