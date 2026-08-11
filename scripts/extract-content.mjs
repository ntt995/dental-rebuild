/**
 * Turns the WordPress/Spectra HTML snapshot in `_source/pages` into clean
 * content-collection entries under `src/content` plus an image manifest.
 *
 * The source markup nests every block in `wp-block-uagb-*` wrapper divs that
 * carry only presentational classes, so the bulk of the work is unwrapping
 * those and dropping attributes that no longer mean anything once the styling
 * comes from Tailwind.
 */
import { load } from "cheerio";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  BRAND,
  rebrandMixed,
  rebrandSlug,
  rebrandSocialHref,
  rebrandText,
} from "./rebrand.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SRC_PAGES = path.join(ROOT, "_source/pages");
const OUT_CONTENT = path.join(ROOT, "src/content");
const OUT_DATA = path.join(ROOT, "src/data");
const ORIGIN = "https://famidental.vn";

/** Attributes worth keeping; everything else is Spectra/Astra bookkeeping. */
const KEEP_ATTRS = {
  a: ["href"],
  img: ["src", "alt", "width", "height"],
  th: ["colspan", "rowspan"],
  td: ["colspan", "rowspan"],
  iframe: ["src", "title", "width", "height"],
};

/** Structural tags we keep in the body HTML. */
const ALLOWED = new Set([
  "h2", "h3", "h4", "h5", "p", "ul", "ol", "li", "strong", "em", "b", "i",
  "a", "img", "figure", "figcaption", "table", "thead", "tbody", "tr", "th",
  "td", "blockquote", "br", "hr", "sup", "sub",
]);

/** Wrapper elements to unwrap (keep children, drop the element). */
const UNWRAP_SELECTORS = [
  ".wp-block-uagb-container",
  ".uagb-container-inner-blocks-wrap",
  ".wp-block-uagb-advanced-heading",
  ".wp-block-uagb-info-box",
  ".uagb-ifb-content",
  ".wp-block-uagb-image",
  ".uagb-image__figure > a",
  ".wp-block-columns",
  ".wp-block-column",
  ".wp-block-group",
  ".wp-block-group__inner-container",
  ".entry-content > div",
  "span",
  "section",
  "article",
  "header",
  // Source markup mis-nests some <form> tags so they swallow real copy;
  // unwrap them and let the control selectors below remove the actual widgets.
  "form",
  "div",
];

/** Elements removed outright, with their subtree. */
const DROP_SELECTORS = [
  "script", "style", "noscript", "svg", "button", "input", "select",
  "textarea", "label",
  ".wpcf7",
  ".uagb-buttons",
  ".uagb-separator",
  ".uagb-google-map__wrap",
  ".wp-block-uagb-buttons",
  ".ast-oembed-container",
  "[class*='boomdevs']",
  ".top-table-of-contents",
  "#toc_container",
  ".gt_switcher",
  ".uagb-post__inner-wrap",
  ".wp-block-uagb-post-grid",
  ".wp-block-uagb-slider",
  ".uagb-slider",
  ".screen-reader-text",
  ".sr-only",
];

const slugify = (s) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .slice(0, 80);

/** `foo-300x200.webp` and `foo-scaled.jpg` both map to `foo.webp` / `foo.jpg`. */
function canonicalImageUrl(raw) {
  if (!raw) return null;
  // Some blocks embed JSON, so the attribute can arrive as \"https://…\".
  let u = raw.replace(/\\/g, "").replace(/^["'\s]+|["'\s]+$/g, "").split("?")[0];
  if (u.startsWith("//")) u = "https:" + u;
  if (u.startsWith("/")) u = ORIGIN + u;
  if (!u.includes("/wp-content/uploads/")) return null;
  u = u
    .replace(/-\d+x\d+(?=\.(jpe?g|png|webp|gif|avif)$)/i, "")
    .replace(/-scaled(?=\.(jpe?g|png|webp|gif|avif)$)/i, "");
  try {
    const parsed = new URL(u);
    // The source contains a few leftover localhost URLs from the WordPress
    // staging environment; those files do not exist publicly.
    if (!/(^|\.)famidental\.vn$/.test(parsed.hostname)) return null;
    return /\.(jpe?g|png|webp|gif|avif)$/i.test(parsed.pathname) ? parsed.href : null;
  } catch {
    return null;
  }
}

const imageManifest = new Map();

/**
 * Registers an image and returns the site-relative path it will live at.
 * Raster formats are re-encoded to webp by `fetch-images.mjs`, so the path
 * carries the final extension.
 */
function localImagePath(canonical) {
  const base = path.basename(new URL(canonical).pathname);
  const monthDir = canonical.match(/uploads\/(\d{4})\/(\d{2})\//);
  const prefix = monthDir ? `${monthDir[1]}${monthDir[2]}-` : "";
  const name = base.replace(/\.(jpe?g|png|webp)$/i, ".webp");
  // The remote name keeps the old brand; the copy we serve does not.
  const local = rebrandSlug(`/images/${prefix}${name}`);
  if (!imageManifest.has(canonical)) imageManifest.set(canonical, local);
  return imageManifest.get(canonical);
}

/** Slugs are rebranded too, so no public URL carries the old name. */
function classify(file) {
  const name = rebrandSlug(file.replace(/^\d{3}_/, "").replace(/\.html$/, ""));
  if (name === "home") return { type: "home", slug: "home", url: "/" };
  if (name.startsWith("dich-vu_")) {
    const slug = name.slice("dich-vu_".length);
    return { type: "services", slug, url: `/dich-vu/${slug}` };
  }
  if (name.startsWith("category_")) {
    const slug = name.slice("category_".length);
    return { type: "categories", slug, url: `/category/${slug}` };
  }
  if (name.endsWith(".html")) {
    const slug = name.replace(/\.html$/, "");
    return { type: "posts", slug, url: `/${slug}.html` };
  }
  return { type: "pages", slug: name, url: `/${name}` };
}

function readMeta($, html) {
  const metaProp = (sel) => $(sel).attr("content")?.trim() || null;
  // Astra does not emit `category-*` body classes here, so the category comes
  // from the Open Graph section name, slugified back to its archive slug.
  const bodyClass = $("body").attr("class") || "";
  const categories = [
    ...new Set(
      [
        ...$('meta[property="article:section"]')
          .map((_i, el) => $(el).attr("content"))
          .get()
          .map((name) => slugify(name || "")),
        ...[...bodyClass.matchAll(/\bcategory-([a-z0-9-]+)\b/g)].map((m) => m[1]),
      ].filter((c) => c && c !== "category"),
    ),
  ];

  let published = metaProp('meta[property="article:published_time"]');
  let modified = metaProp('meta[property="article:modified_time"]');
  if (!published || !modified) {
    for (const m of html.matchAll(
      /"(datePublished|dateModified)"\s*:\s*"([^"]+)"/g,
    )) {
      if (m[1] === "datePublished") published ||= m[2];
      else modified ||= m[2];
    }
  }

  const ogImage = canonicalImageUrl(metaProp('meta[property="og:image"]'));

  return {
    seoTitle: $("head title").first().text().replace(/\s+/g, " ").trim(),
    description: metaProp('meta[name="description"]'),
    canonical: $('link[rel="canonical"]').attr("href") || null,
    ogImage: ogImage ? localImagePath(ogImage) : null,
    categories,
    publishedAt: published || null,
    updatedAt: modified || published || null,
  };
}

/**
 * The booking CTA is a Spectra container holding the CF7 form. Remove the whole
 * container so its heading and bullet copy go with it — the rebuild renders a
 * `<BookingForm>` component instead.
 */
function dropBookingSection($, root) {
  root.find(".wpcf7").each((_, el) => {
    let node = $(el);
    for (let i = 0; i < 6; i++) {
      const parent = node.parent();
      if (!parent.length || parent.is(root)) break;
      if (
        parent.hasClass("uagb-is-root-container") ||
        parent.is(".entry-content")
      )
        break;
      node = parent;
    }
    node.remove();
  });
}

function cleanBody($, root) {
  DROP_SELECTORS.forEach((sel) => root.find(sel).remove());

  // Spectra icon lists carry real copy (and internal links) inside a label
  // span, so keep the inner HTML rather than flattening to text.
  root.find(".uagb-icon-list__wrap").each((_, el) => {
    const $el = $(el);
    const items = $el
      .find(".wp-block-uagb-icon-list-child, .uagb-icon-list-child")
      .map((_i, li) => {
        const $li = $(li);
        const label = $li.find(".uagb-icon-list__label");
        const inner = (label.length ? label.html() : $li.html()) || "";
        return inner.replace(/\s+/g, " ").trim();
      })
      .get()
      .filter((s) => s && s.replace(/<[^>]+>/g, "").trim());
    if (items.length) {
      $el.replaceWith(`<ul>${items.map((t) => `<li>${t}</li>`).join("")}</ul>`);
    } else {
      $el.replaceWith($el.contents());
    }
  });

  // Rewrite images before attributes are stripped (srcset carries the sizes).
  root.find("img").each((_, el) => {
    const $img = $(el);
    const canonical = canonicalImageUrl(
      $img.attr("src") || $img.attr("data-src"),
    );
    if (!canonical) {
      $img.remove();
      return;
    }
    const local = localImagePath(canonical);
    const alt = ($img.attr("alt") || "").replace(/\s+/g, " ").trim();
    const w = $img.attr("width");
    const h = $img.attr("height");
    const attrs = [`src="${local}"`, `alt="${alt}"`];
    if (w && h && Number(w) > 0) attrs.push(`width="${w}"`, `height="${h}"`);
    attrs.push('loading="lazy"', 'decoding="async"');
    $img.replaceWith(`<img ${attrs.join(" ")}>`);
  });

  // Unwrap presentational containers repeatedly — they nest several levels deep.
  for (let pass = 0; pass < 8; pass++) {
    let unwrapped = 0;
    for (const sel of UNWRAP_SELECTORS) {
      root.find(sel).each((_, el) => {
        const $el = $(el);
        if (!$el.parent().length) return;
        if ($el.find("table, img, li, h2, h3, h4, p").length || $el.children().length) {
          $el.replaceWith($el.contents());
          unwrapped++;
        } else if (!$el.text().trim()) {
          $el.remove();
          unwrapped++;
        } else {
          $el.replaceWith($el.text());
          unwrapped++;
        }
      });
    }
    if (!unwrapped) break;
  }

  // Strip leftover attributes and disallowed tags.
  root.find("*").each((_, el) => {
    const tag = el.tagName?.toLowerCase();
    if (!tag) return;
    const $el = $(el);
    if (!ALLOWED.has(tag)) {
      if ($el.contents().length) $el.replaceWith($el.contents());
      else $el.remove();
      return;
    }
    const keep = KEEP_ATTRS[tag] || [];
    for (const attr of Object.keys(el.attribs || {})) {
      if (!keep.includes(attr)) $el.removeAttr(attr);
    }
  });

  // Internal links keep working: slugs change only through rebrandSlug, which
  // is the same transform classify() applies when naming the entries.
  root.find("a").each((_, el) => {
    const $a = $(el);
    const raw = $a.attr("href");
    if (!raw) return $a.replaceWith($a.contents());
    // Part of the source markup double-escapes hrefs as \"https://...\".
    const href = raw.replace(/\\/g, "").replace(/^["'\s]+|["'\s]+$/g, "");

    // Cloudflare rewrites mailto links to an obfuscation endpoint that only
    // works on the original host.
    if (href.includes("/cdn-cgi/l/email-protection")) {
      $a.attr("href", `mailto:${BRAND.email}`);
      $a.text(BRAND.email);
      return;
    }
    // WordPress attachment pages (`/post.html/image-name`) are not rebuilt.
    if (/\.html\/[^/]+$/.test(href)) {
      $a.replaceWith($a.contents());
      return;
    }

    if (href.startsWith("#")) {
      // WordPress anchors keep Vietnamese diacritics; heading ids here are
      // slugified, so put the fragment through the same transform.
      const fragment = decodeURIComponent(href.slice(1));
      $a.attr("href", `#${slugify(rebrandSlug(fragment))}`);
      return;
    }
    if (!href.startsWith(ORIGIN)) {
      const social = rebrandSocialHref(href);
      $a.attr("href", social ?? href);
      // A link whose label is the old profile URL should show the new one.
      if (social && $a.text().trim().startsWith("http")) $a.text(social);
      return;
    }
    const local = href.slice(ORIGIN.length) || "/";
    $a.attr("href", local.startsWith("/images/") ? local : rebrandSlug(local));
  });

  root.find("p, li, td, th").each((_, el) => {
    const $el = $(el);
    if (!$el.text().trim() && !$el.find("img").length) $el.remove();
  });

  rebrandDom($, root);

  return root;
}

/**
 * Renames the brand in visible copy only. Walking text nodes rather than the
 * serialised HTML keeps image `src` and other attributes untouched.
 */
function rebrandDom($, root) {
  const walk = (node) => {
    for (const child of node.children ?? []) {
      if (child.type === "text") {
        const renamed = rebrandMixed(child.data);
        if (renamed !== child.data) child.data = renamed;
      } else {
        if (child.attribs?.alt) child.attribs.alt = rebrandText(child.attribs.alt);
        if (child.attribs?.title) child.attribs.title = rebrandText(child.attribs.title);
        walk(child);
      }
    }
  };
  root.each((_, el) => walk(el));
}

/** Adds stable ids to headings and returns a table of contents. */
function buildToc($, root) {
  const toc = [];
  const seen = new Map();
  root.find("h2, h3").each((_, el) => {
    const $h = $(el);
    const text = $h.text().replace(/\s+/g, " ").trim();
    if (!text) return;
    let id = slugify(text) || `muc-${toc.length + 1}`;
    const n = (seen.get(id) || 0) + 1;
    seen.set(id, n);
    if (n > 1) id = `${id}-${n}`;
    $h.attr("id", id);
    toc.push({ id, text, level: el.tagName.toLowerCase() === "h2" ? 2 : 3 });
  });
  return toc;
}

async function run() {
  const files = (await fs.readdir(SRC_PAGES)).filter((f) => f.endsWith(".html")).sort();
  const buckets = { services: [], posts: [], pages: [], categories: [] };
  const homeRaw = {};
  const report = [];

  for (const file of files) {
    const html = await fs.readFile(path.join(SRC_PAGES, file), "utf8");
    const $ = load(html);
    const meta = readMeta($, html);
    const { type, slug, url } = classify(file);

    const root = $(".entry-content").first();
    if (!root.length) {
      report.push({ file, type, slug, skipped: "no .entry-content" });
      continue;
    }

    dropBookingSection($, root);

    // The in-content <h1> is the real page title; hoist it out of the body.
    const $h1 = root.find("h1").first();
    const h1 = $h1.text().replace(/\s+/g, " ").trim() || null;
    $h1.remove();
    const lead = root.find("p").first();
    const leadText = lead.text().replace(/\s+/g, " ").trim();

    // Baseline for the coverage check below: how much copy the source block
    // tree held before any unwrapping or stripping happened.
    const sourceWords = root
      .clone()
      .find("script, style, noscript")
      .remove()
      .end()
      .text()
      .split(/\s+/)
      .filter(Boolean).length;

    cleanBody($, root);
    const toc = buildToc($, root);
    const bodyHtml = (root.html() || "")
      .replace(/\s+/g, " ")
      .replace(/>\s+</g, "><")
      .trim();
    const words = root.text().split(/\s+/).filter(Boolean).length;

    const entry = {
      slug,
      url,
      title: rebrandText(h1 || meta.seoTitle.split("-")[0].trim()),
      seoTitle: rebrandText(meta.seoTitle),
      description: rebrandText(meta.description || leadText.slice(0, 160)) || null,
      excerpt: rebrandText(leadText.slice(0, 220)) || null,
      heroImage: meta.ogImage,
      categories: meta.categories,
      publishedAt: meta.publishedAt,
      updatedAt: meta.updatedAt,
      wordCount: words,
      toc,
      html: bodyHtml,
    };

    if (type === "home") {
      homeRaw.title = meta.seoTitle;
      homeRaw.description = meta.description;
      homeRaw.wordCount = words;
    } else {
      buckets[type].push(entry);
    }
    report.push({
      file,
      type,
      slug,
      words,
      sourceWords,
      coverage: sourceWords ? words / sourceWords : 1,
      imgs: (bodyHtml.match(/<img/g) || []).length,
      toc: toc.length,
    });
  }

  for (const [type, entries] of Object.entries(buckets)) {
    const dir = path.join(OUT_CONTENT, type);
    await fs.rm(dir, { recursive: true, force: true });
    await fs.mkdir(dir, { recursive: true });
    for (const e of entries) {
      await fs.writeFile(
        path.join(dir, `${e.slug}.json`),
        JSON.stringify(e, null, 1),
        "utf8",
      );
    }
  }

  await fs.mkdir(OUT_DATA, { recursive: true });
  await fs.writeFile(
    path.join(OUT_DATA, "image-manifest.json"),
    JSON.stringify(Object.fromEntries(imageManifest), null, 1),
    "utf8",
  );

  const totals = Object.entries(buckets).map(
    ([t, e]) => `${t}=${e.length} (${e.reduce((s, x) => s + x.wordCount, 0).toLocaleString("en-US")}w)`,
  );
  console.log("extracted:", totals.join("  "));
  console.log("images referenced:", imageManifest.size);

  // Coverage guards against silently dropping copy while unwrapping blocks.
  const withBody = report.filter((r) => r.sourceWords > 50);
  const lossy = withBody.filter((r) => r.coverage < 0.97).sort((a, b) => a.coverage - b.coverage);
  const totalSrc = withBody.reduce((s, r) => s + r.sourceWords, 0);
  const totalOut = withBody.reduce((s, r) => s + r.words, 0);
  console.log(
    `coverage: ${((totalOut / totalSrc) * 100).toFixed(1)}% of source copy kept ` +
      `(${totalOut.toLocaleString("en-US")}/${totalSrc.toLocaleString("en-US")} words)`,
  );
  if (lossy.length) {
    console.log(`\npages losing >3% of copy (${lossy.length}):`);
    for (const r of lossy.slice(0, 15)) {
      console.log(
        `  ${(r.coverage * 100).toFixed(0).padStart(3)}%  ${r.words}/${r.sourceWords}w  ${r.type}/${r.slug}`,
      );
    }
  } else {
    console.log("no page lost more than 3% of its copy");
  }
  const thin = report.filter((r) => r.words !== undefined && r.words < 120);
  if (thin.length) {
    console.log("\nthin pages (<120 words) — rebuilt as components, not prose:");
    for (const r of thin) console.log(`  ${r.words ?? "-"}w  ${r.type}/${r.slug}`);
  }
  const noToc = report.filter((r) => r.type === "services" && r.toc === 0);
  if (noToc.length) console.log("services without headings:", noToc.map((r) => r.slug).join(", "));
  await fs.writeFile(
    path.join(OUT_DATA, "extraction-report.json"),
    JSON.stringify(report, null, 1),
    "utf8",
  );
}

run().catch((e) => {
  console.error(e);
  process.exit(1);
});
