import type { APIRoute } from "astro";
import { getCollection } from "astro:content";

import { urlSet } from "../lib/sitemap";

export const GET: APIRoute = async () => {
  const posts = await getCollection("posts");
  return urlSet(
    posts
      .sort((a, b) => (b.data.updatedAt ?? "").localeCompare(a.data.updatedAt ?? ""))
      .map((post) => ({ url: post.data.url, lastmod: post.data.updatedAt })),
  );
};
