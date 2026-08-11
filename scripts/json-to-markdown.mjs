import fs from "node:fs/promises";
import path from "node:path";
import TurndownService from "turndown";
import { gfm } from "turndown-plugin-gfm";
import * as yaml from "js-yaml";

/**
 * One-time conversion of src/content/*\/*.json (raw WordPress HTML in a
 * `html` field) to src/content/*\/*.md (frontmatter + Markdown body), so
 * TinaCMS's rich-text editor has Markdown to work with instead of an opaque
 * HTML string. `toc` and `wordCount` are dropped: both are recomputed from
 * the Markdown body at build time (see src/lib/remark-content-meta.mjs) so
 * they can't drift once an editor changes the body in Tina.
 *
 * Tables that already have a <th> header row (comparison tables) convert to
 * real GFM tables. Header-less price-list tables have no unambiguous column
 * labels to synthesize, so turndown-plugin-gfm leaves those as a raw <table>
 * HTML block embedded in the Markdown — Astro renders it fine, but it isn't
 * a visual, editable table field inside Tina.
 */

const CONTENT_ROOT = path.join(process.cwd(), "src/content");
const DIRS = ["services", "posts", "pages", "categories"];

const turndown = new TurndownService({
  headingStyle: "atx",
  bulletListMarker: "-",
  codeBlockStyle: "fenced",
});
turndown.use(gfm);

function toFrontmatter(fields) {
  return yaml.dump(fields, { lineWidth: -1, noRefs: true });
}

async function convertDir(dir) {
  const srcDir = path.join(CONTENT_ROOT, dir);
  const files = (await fs.readdir(srcDir)).filter((f) => f.endsWith(".json"));

  for (const file of files) {
    const raw = await fs.readFile(path.join(srcDir, file), "utf8");
    const entry = JSON.parse(raw);
    const { html, toc, wordCount, ...frontmatterFields } = entry;

    const body = turndown.turndown(html ?? "").trim();
    const frontmatter = toFrontmatter(frontmatterFields);
    const output = `---\n${frontmatter}---\n\n${body}\n`;

    const outPath = path.join(srcDir, file.replace(/\.json$/, ".md"));
    await fs.writeFile(outPath, output, "utf8");
    await fs.unlink(path.join(srcDir, file));
  }

  console.log(`${dir}: converted ${files.length} file(s)`);
}

for (const dir of DIRS) {
  await convertDir(dir);
}
