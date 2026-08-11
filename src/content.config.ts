import { glob } from "astro/loaders";
import { defineCollection, z } from "astro:content";

/**
 * Frontmatter shape produced by `scripts/json-to-markdown.mjs` (originally
 * `scripts/extract-content.mjs`). The body itself — previously the `html`
 * field — is now the Markdown content of each entry, rendered via
 * `render(entry)`. `wordCount` and `toc` are computed from that body at
 * build time by the remark plugin in `src/lib/remark-content-meta.mjs`
 * rather than stored here, so they can't drift once an editor changes the
 * body in Tina.
 */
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
});

const collection = (dir: string) =>
  defineCollection({
    loader: glob({ pattern: "*.md", base: `./src/content/${dir}` }),
    schema: base,
  });

export const collections = {
  services: collection("services"),
  posts: collection("posts"),
  pages: collection("pages"),
  categories: collection("categories"),
};
