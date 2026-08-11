/**
 * Refreshes the HTML snapshot in `_source/pages`.
 *
 * Seeds from the Rank Math sitemaps, then follows category archives and their
 * pagination, because the sitemaps omit part of the site (the `thanh-tich`
 * posts are linked from their archive but never listed).
 *
 * Usage: node scripts/crawl.mjs
 */
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { load } from "cheerio";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT_DIR = path.join(ROOT, "_source/pages");
const ORIGIN = "https://famidental.vn";
const UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36";

const SITEMAPS = [
  "/post-sitemap.xml",
  "/page-sitemap.xml",
  "/category-sitemap.xml",
];

/** Archive pagination, author archives and attachment pages are not content. */
const SKIP = [
  /^\/author\//,
  /\/page\/\d+$/,
  /^\/tag\//,
  /^\/wp-/,
  /\/feed\/?$/,
  /\.(jpe?g|png|webp|gif|pdf|xml|css|js)$/i,
  /\.html\/[^/]+$/, // attachment pages nested under a post
];

async function get(url, attempts = 3) {
  let lastError;
  for (let i = 0; i < attempts; i++) {
    try {
      const res = await fetch(url, { headers: { "User-Agent": UA } });
      if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
      return await res.text();
    } catch (err) {
      lastError = err;
      await new Promise((r) => setTimeout(r, 500 * (i + 1)));
    }
  }
  throw lastError;
}

const normalize = (href) => {
  if (!href?.startsWith(ORIGIN)) return null;
  const clean = href.replace(ORIGIN, "").split("#")[0].split("?")[0].replace(/\/$/, "");
  if (!clean) return "/";
  if (clean.includes("\\")) return null;
  if (SKIP.some((re) => re.test(clean))) return null;
  return clean;
};

/** `/dich-vu/nieng-rang` -> `dich-vu_nieng-rang`, matching the existing files. */
const fileNameFor = (url) =>
  url === "/" ? "home" : url.replace(/^\//, "").replace(/\//g, "_");

function classifyKind(url) {
  if (url === "/") return "home";
  if (url.startsWith("/dich-vu/")) return "service";
  if (url.startsWith("/category/")) return "category";
  if (url.endsWith(".html")) return "post";
  return "page";
}

async function run() {
  await fs.mkdir(OUT_DIR, { recursive: true });

  const seeds = new Set();
  for (const sitemap of SITEMAPS) {
    const xml = await get(ORIGIN + sitemap).catch(() => "");
    for (const m of xml.matchAll(/<loc>([^<]+)<\/loc>/g)) {
      const url = normalize(m[1].trim());
      if (url) seeds.add(url);
    }
  }
  seeds.add("/");
  console.log(`sitemap seeds: ${seeds.size}`);

  // The primary menu links pages the sitemap omits, such as /bang-gia-nha-khoa.
  const homeHtml = await get(ORIGIN + "/");
  const $home = load(homeHtml);
  const fromNav = new Set();
  $home(".main-header-menu a[href], footer a[href]").each((_i, a) => {
    const url = normalize($home(a).attr("href") ?? "");
    if (url && !seeds.has(url)) fromNav.add(url);
  });
  for (const url of fromNav) {
    seeds.add(url);
    console.log("   + linked from menu but not in sitemap:", url);
  }

  // Archives (plus their pagination) are crawled only to discover posts.
  const archives = [...seeds].filter((u) => u.startsWith("/category/"));
  const queue = [...archives];
  const discovered = new Set();
  const visitedArchives = new Set();

  while (queue.length) {
    const archive = queue.shift();
    if (visitedArchives.has(archive)) continue;
    visitedArchives.add(archive);

    const html = await get(ORIGIN + archive).catch(() => null);
    if (!html) continue;
    const $ = load(html);

    $("a[href]").each((_i, a) => {
      const href = $(a).attr("href") ?? "";
      if (!href.startsWith(ORIGIN)) return;
      const raw = href.replace(ORIGIN, "").split("#")[0].split("?")[0].replace(/\/$/, "");
      // Follow pagination of this archive, collect everything else as content.
      if (/^\/category\/[^/]+\/page\/\d+$/.test(raw)) {
        const base = raw.replace(/\/page\/\d+$/, "");
        if (base === archive.replace(/\/page\/\d+$/, "")) queue.push(raw);
        return;
      }
      const url = normalize(href);
      if (url && url.endsWith(".html")) discovered.add(url);
    });
  }

  const extra = [...discovered].filter((u) => !seeds.has(u));
  console.log(
    `archive pages crawled: ${visitedArchives.size}  ` +
      `posts found only via archives: ${extra.length}`,
  );
  for (const url of extra) console.log("   +", url);

  const all = [...new Set([...seeds, ...discovered])].sort((a, b) => {
    const order = { home: 0, service: 1, post: 2, category: 3, page: 4 };
    const d = order[classifyKind(a)] - order[classifyKind(b)];
    return d || a.localeCompare(b);
  });

  let index = 0;
  let downloaded = 0;
  for (const url of all) {
    index++;
    const name = `${String(index).padStart(3, "0")}_${fileNameFor(url)}.html`;
    const target = path.join(OUT_DIR, name);
    try {
      const html = await get(ORIGIN + url);
      await fs.writeFile(target, html, "utf8");
      downloaded++;
    } catch (err) {
      console.log(`  failed ${url}: ${err.message}`);
    }
  }

  await fs.writeFile(
    path.join(ROOT, "_source/urls.txt"),
    all.map((u) => ORIGIN + (u === "/" ? "/" : u)).join("\n") + "\n",
    "utf8",
  );

  console.log(`\nsnapshot: ${downloaded}/${all.length} pages saved to _source/pages`);
}

run().catch((e) => {
  console.error(e);
  process.exit(1);
});
