import { defineConfig } from "tinacms";

/**
 * Local editing (`npm run cms`) runs Tina's own local GraphQL server and
 * writes straight to the files below — no clientId/token needed. Those two
 * are only required for the hosted Tina Cloud editor used against the
 * deployed site: set TINA_CLIENT_ID / TINA_TOKEN once the project is
 * connected in the Tina Cloud dashboard (see README).
 */
const branch = process.env.HEAD || process.env.VERCEL_GIT_COMMIT_REF || "main";

/**
 * All four content collections share this frontmatter shape — see the
 * `base` schema in src/content.config.ts, which every entry here must keep
 * matching. `slug`/`url` drive real Astro routes (src/pages/[slug].astro,
 * dich-vu/[slug].astro, category/[slug].astro): changing them moves the
 * page, so they're flagged for editors rather than hidden.
 */
const baseFields = [
  {
    type: "string" as const,
    name: "title",
    label: "Title",
    isTitle: true,
    required: true,
  },
  {
    type: "string" as const,
    name: "seoTitle",
    label: "SEO title",
    required: true,
  },
  {
    type: "string" as const,
    name: "description",
    label: "Meta description",
    ui: { component: "textarea" as const },
  },
  {
    type: "string" as const,
    name: "excerpt",
    label: "Excerpt",
    ui: { component: "textarea" as const },
  },
  {
    type: "image" as const,
    name: "heroImage",
    label: "Hero image",
  },
  {
    type: "string" as const,
    name: "categories",
    label: "Categories",
    list: true,
  },
  {
    type: "datetime" as const,
    name: "publishedAt",
    label: "Published at",
  },
  {
    type: "datetime" as const,
    name: "updatedAt",
    label: "Updated at",
  },
  {
    type: "string" as const,
    name: "slug",
    label: "Slug",
    required: true,
    ui: { description: "Changes the page's URL — edit with care." },
  },
  {
    type: "string" as const,
    name: "url",
    label: "Canonical URL",
    required: true,
    ui: { description: "Must stay in sync with the slug above." },
  },
  {
    type: "rich-text" as const,
    name: "body",
    label: "Body",
    isBody: true,
  },
];

const contentCollection = (name: string, label: string) => ({
  name,
  label,
  path: `src/content/${name}`,
  format: "md" as const,
  fields: baseFields,
});

export default defineConfig({
  branch,
  clientId: process.env.TINA_CLIENT_ID || null,
  token: process.env.TINA_TOKEN || null,
  build: {
    outputFolder: "admin",
    publicFolder: "public",
  },
  media: {
    tina: {
      mediaRoot: "images",
      publicFolder: "public",
    },
  },
  schema: {
    collections: [
      contentCollection("posts", "Bài viết"),
      contentCollection("services", "Dịch vụ"),
      contentCollection("pages", "Trang"),
      contentCollection("categories", "Chuyên mục"),
    ],
  },
});
