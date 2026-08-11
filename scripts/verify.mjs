/**
 * Post-build checks against `dist/`:
 *
 *   1. every URL of the source site has a counterpart here (after rebranding);
 *   2. every internal link points at a file that exists;
 *   3. every referenced image exists;
 *   4. no page still mentions the old brand.
 *
 * Usage: npm run build && npm run verify
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { rebrandSlug } from "./rebrand.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DIST = path.join(ROOT, "dist");
const PUBLIC = path.join(ROOT, "public");
const SOURCE_ORIGIN = "https://famidental.vn";

const walk = (dir) =>
  fs
    .readdirSync(dir, { withFileTypes: true })
    .flatMap((e) =>
      e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)],
    );

const pageFor = (url) =>
  url === "/"
    ? path.join(DIST, "index.html")
    : path.join(DIST, url.endsWith(".html") ? url : `${url}.html`);

let failures = 0;
const report = (label, bad, detail = (x) => x) => {
  if (bad.length) {
    failures += bad.length;
    console.log(`FAIL ${label}: ${bad.length}`);
    for (const item of bad.slice(0, 12)) console.log(`     ${detail(item)}`);
  } else {
    console.log(`ok   ${label}`);
  }
};

if (!fs.existsSync(DIST)) {
  console.error("dist/ not found — run `npm run build` first.");
  process.exit(1);
}

const htmlFiles = walk(DIST).filter((f) => f.endsWith(".html"));

// 1. URL parity with the source site, allowing for rebranded slugs.
const urlsFile = path.join(ROOT, "_source/urls.txt");
if (fs.existsSync(urlsFile)) {
  const urls = fs
    .readFileSync(urlsFile, "utf8")
    .trim()
    .split("\n")
    .map((u) => u.replace(SOURCE_ORIGIN, "") || "/")
    .map((u) => (u === "/" ? u : rebrandSlug(u)));
  const missing = urls.filter((u) => !fs.existsSync(pageFor(u)));
  console.log(`     ${urls.length} source URLs, ${urls.length - missing.length} present`);
  report("url parity", missing);
} else {
  console.log("skip url parity (_source/urls.txt not present)");
}

// 2. Internal links resolve to a built page.
const brokenLinks = new Map();
let linkCount = 0;
for (const file of htmlFiles) {
  const html = fs.readFileSync(file, "utf8");
  for (const m of html.matchAll(/href="(\/[^"#?]*)"/g)) {
    const href = m[1];
    linkCount++;
    if (href.startsWith("/images/") || href.startsWith("/_astro/")) continue;
    const target = pageFor(href);
    if (!fs.existsSync(target) && !fs.existsSync(path.join(DIST, href))) {
      brokenLinks.set(href, (brokenLinks.get(href) ?? 0) + 1);
    }
  }
}
console.log(`     ${linkCount} internal links`);
report(
  "internal links",
  [...brokenLinks.entries()],
  ([href, n]) => `${n}x  ${href}`,
);

// 3. Referenced images exist on disk.
const missingImages = new Set();
let imageRefs = 0;
for (const file of htmlFiles) {
  const html = fs.readFileSync(file, "utf8");
  for (const m of html.matchAll(/(?:src|content)="(\/images\/[^"]+)"/g)) {
    imageRefs++;
    if (!fs.existsSync(path.join(PUBLIC, m[1]))) missingImages.add(m[1]);
  }
}
console.log(`     ${imageRefs} image references`);
report("images", [...missingImages]);

// 4. No leftovers of the old brand in user-visible output.
const leftovers = [];
for (const file of [...htmlFiles, ...walk(DIST).filter((f) => /\.(xml|txt)$/.test(f))]) {
  const text = fs.readFileSync(file, "utf8");
  const hits = text.match(/.{0,40}fami.{0,40}/gi) ?? [];
  // "font-family" contains the brand as a substring.
  const real = hits.filter((h) => !/font-fami|-family/i.test(h));
  if (real.length) leftovers.push(`${path.relative(DIST, file)}  ${real[0].trim()}`);
}
report("no old-brand leftovers", leftovers);

console.log(failures ? `\n${failures} problem(s)` : "\nall checks passed");
process.exitCode = failures ? 1 : 0;
