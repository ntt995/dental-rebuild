import { toString } from "mdast-util-to-string";
import { visit } from "unist-util-visit";
import type { Heading, Root } from "mdast";
import type { VFile } from "vfile";

export interface TocItem {
  id: string;
  text: string;
  level: 2 | 3;
}

/** Matches scripts/extract-content.mjs / scripts/json-to-markdown.mjs. */
function slugify(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .slice(0, 80);
}

/**
 * Computes `wordCount` and `toc` (h2/h3 with stable slugified ids) from each
 * entry's Markdown body and injects them into `remarkPluginFrontmatter`, so
 * they stay in sync with whatever an editor writes in Tina instead of going
 * stale like the old static frontmatter fields did. See src/content.config.ts.
 *
 * Setting `hProperties.id` here (rather than relying on Astro's automatic
 * github-slugger heading ids) guarantees the ids in `toc` are exactly the
 * ids that end up on the rendered heading elements, regardless of which
 * slug algorithm Astro's internal plugin would otherwise pick.
 */
export function remarkContentMeta() {
  return (tree: Root, file: VFile) => {
    const frontmatter = (file.data.astro as { frontmatter: Record<string, unknown> }).frontmatter;
    const words = toString(tree).split(/\s+/).filter(Boolean);

    const toc: TocItem[] = [];
    const seen = new Map<string, number>();
    visit(tree, "heading", (node: Heading) => {
      if (node.depth !== 2 && node.depth !== 3) return;
      const text = toString(node).trim();
      if (!text) return;

      let id = slugify(text) || `muc-${toc.length + 1}`;
      const n = (seen.get(id) ?? 0) + 1;
      seen.set(id, n);
      if (n > 1) id = `${id}-${n}`;

      node.data ??= {};
      node.data.hProperties = { ...(node.data.hProperties as object), id };
      toc.push({ id, text, level: node.depth as 2 | 3 });
    });

    frontmatter.wordCount = words.length;
    frontmatter.toc = toc;
  };
}
