import { glob } from "astro/loaders";
import { defineCollection, z } from "astro:content";

/** Shape produced by `scripts/extract-content.mjs`. */
const base = z.object({
  slug: z.string(),
  url: z.string(),
  title: z.string(),
  seoTitle: z.string(),
  description: z.string().nullable(),
  excerpt: z.string().nullable(),
  heroImage: z.string().nullable(),
  categories: z.array(z.string()).default([]),
  publishedAt: z.string().nullable(),
  updatedAt: z.string().nullable(),
  wordCount: z.number(),
  toc: z
    .array(z.object({ id: z.string(), text: z.string(), level: z.number() }))
    .default([]),
  html: z.string(),
});

const collection = (dir: string) =>
  defineCollection({
    loader: glob({ pattern: "*.json", base: `./src/content/${dir}` }),
    schema: base,
  });

export const collections = {
  services: collection("services"),
  posts: collection("posts"),
  pages: collection("pages"),
  categories: collection("categories"),
};
