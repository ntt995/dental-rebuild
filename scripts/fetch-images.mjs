/**
 * Downloads every image referenced by the extracted content and re-encodes it
 * to webp under `public/images`, using the paths recorded in
 * `src/data/image-manifest.json` so the HTML needs no rewriting.
 *
 * Re-running is cheap: files already present are skipped unless FORCE=1.
 */
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const MANIFEST = path.join(ROOT, "src/data/image-manifest.json");
const OUT_DIR = path.join(ROOT, "public/images");
const MAX_WIDTH = 1600;
const CONCURRENCY = 6;
const FORCE = process.env.FORCE === "1";
const UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36";

async function fetchWithRetry(url, attempts = 3) {
  let lastError;
  for (let i = 0; i < attempts; i++) {
    try {
      const res = await fetch(url, { headers: { "User-Agent": UA } });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return Buffer.from(await res.arrayBuffer());
    } catch (err) {
      lastError = err;
      await new Promise((r) => setTimeout(r, 400 * (i + 1)));
    }
  }
  throw lastError;
}

/** Tries the canonical URL, then the original name if it was de-sized. */
async function fetchImage(remoteUrl) {
  try {
    return await fetchWithRetry(remoteUrl, 2);
  } catch (err) {
    const scaled = remoteUrl.replace(/(\.[a-z]+)$/i, "-scaled$1");
    if (scaled !== remoteUrl) return await fetchWithRetry(scaled, 1);
    throw err;
  }
}

async function processOne(remoteUrl, localPath) {
  const outPath = path.join(ROOT, "public", localPath.replace(/^\//, ""));
  if (!FORCE) {
    try {
      const { size } = await fs.stat(outPath);
      return { skipped: true, bytes: size, outPath };
    } catch {
      /* not cached yet */
    }
  }

  const input = await fetchImage(remoteUrl);
  await fs.mkdir(path.dirname(outPath), { recursive: true });

  // SVG and GIF pass through: sharp would rasterize the first and drop
  // animation from the second.
  if (/\.(svg|gif)$/i.test(outPath)) {
    await fs.writeFile(outPath, input);
    return { bytes: input.length, sourceBytes: input.length, outPath };
  }

  const image = sharp(input, { failOn: "none" }).rotate();
  const meta = await image.metadata();
  const pipeline =
    meta.width && meta.width > MAX_WIDTH
      ? image.resize({ width: MAX_WIDTH, withoutEnlargement: true })
      : image;
  const output = await pipeline.webp({ quality: 78, effort: 5 }).toBuffer();
  await fs.writeFile(outPath, output);

  const finalMeta = await sharp(output).metadata();
  return {
    bytes: output.length,
    sourceBytes: input.length,
    width: finalMeta.width,
    height: finalMeta.height,
    outPath,
  };
}

async function run() {
  const manifest = JSON.parse(await fs.readFile(MANIFEST, "utf8"));
  const entries = Object.entries(manifest);
  await fs.mkdir(OUT_DIR, { recursive: true });

  const results = [];
  const failures = [];
  const dimensions = {};
  let cursor = 0;

  async function worker() {
    while (cursor < entries.length) {
      const [remoteUrl, localPath] = entries[cursor++];
      try {
        const r = await processOne(remoteUrl, localPath);
        results.push(r);
        if (r.width && r.height) {
          dimensions[localPath] = { width: r.width, height: r.height };
        }
      } catch (err) {
        failures.push({ remoteUrl, localPath, error: String(err.message || err) });
      }
    }
  }

  await Promise.all(Array.from({ length: CONCURRENCY }, worker));

  const converted = results.filter((r) => !r.skipped);
  const outBytes = results.reduce((s, r) => s + (r.bytes || 0), 0);
  const srcBytes = converted.reduce((s, r) => s + (r.sourceBytes || 0), 0);
  const convBytes = converted.reduce((s, r) => s + (r.bytes || 0), 0);
  const mb = (n) => (n / 1048576).toFixed(1) + " MB";

  console.log(
    `images: ${results.length}/${entries.length} ok ` +
      `(${converted.length} downloaded, ${results.length - converted.length} cached)`,
  );
  if (srcBytes) {
    console.log(
      `payload: ${mb(srcBytes)} original -> ${mb(convBytes)} webp ` +
        `(${(100 - (convBytes / srcBytes) * 100).toFixed(0)}% smaller)`,
    );
  }
  console.log(`on disk: ${mb(outBytes)} across ${results.length} files`);

  if (Object.keys(dimensions).length) {
    const existing = await fs
      .readFile(path.join(ROOT, "src/data/image-dimensions.json"), "utf8")
      .then(JSON.parse)
      .catch(() => ({}));
    await fs.writeFile(
      path.join(ROOT, "src/data/image-dimensions.json"),
      JSON.stringify({ ...existing, ...dimensions }, null, 1),
      "utf8",
    );
  }

  if (failures.length) {
    console.log(`\nfailed (${failures.length}):`);
    for (const f of failures) console.log(`  ${f.error}  ${f.remoteUrl}`);
    process.exitCode = 1;
  }
}

run().catch((e) => {
  console.error(e);
  process.exit(1);
});
