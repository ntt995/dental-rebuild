import { getCollection, render } from "astro:content";
import type { CollectionEntry } from "astro:content";

/**
 * Services ranked by their (build-time-computed) word count, used as a
 * "most substantial service" proxy for 404 suggestions and the related-
 * services list on each service page. See src/lib/remark-content-meta.ts
 * for why wordCount isn't stored as static frontmatter anymore.
 */
export async function servicesRankedByWordCount(): Promise<
  { entry: CollectionEntry<"services">; wordCount: number }[]
> {
  const services = await getCollection("services");
  const ranked = await Promise.all(
    services.map(async (entry) => {
      const { remarkPluginFrontmatter } = await render(entry);
      return { entry, wordCount: remarkPluginFrontmatter.wordCount as number };
    }),
  );
  return ranked.sort((a, b) => b.wordCount - a.wordCount);
}
