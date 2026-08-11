/**
 * Screenshots a set of routes at desktop and mobile widths and reports any
 * horizontal overflow, naming the widest offending elements.
 *
 * Usage: node scripts/shoot.mjs [baseUrl]
 */
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import puppeteer from "puppeteer-core";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT = path.join(ROOT, ".screenshots");
const BASE = process.argv[2] ?? "http://localhost:4321";
const CHROME =
  process.env.CHROME_PATH ??
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";

const ROUTES = [
  { path: "/", name: "home" },
  { path: "/dich-vu/boc-rang-su", name: "service" },
  { path: "/tru-implant-straumann-danh-gia-chi-tiet.html", name: "post" },
  { path: "/category/kien-thuc-nha-khoa", name: "category" },
  { path: "/dat-lich-kham", name: "booking" },
  { path: "/lien-he-nha-khoa-saigon", name: "contact" },
];

const VIEWPORTS = [
  { name: "desktop", width: 1440, height: 900, mobile: false },
  { name: "mobile", width: 390, height: 844, mobile: true },
];

/**
 * Walks down from <body>, hiding one child at a time, to find the deepest
 * element whose removal stops the page overflowing. Comparing bounding boxes
 * is not enough: overflow is often caused by unbreakable text inside a
 * correctly sized box.
 */
const findOverflow = () => {
  const clientWidth = document.documentElement.clientWidth;
  const scrollWidth = document.documentElement.scrollWidth;
  const trail = [];

  if (scrollWidth > clientWidth + 1) {
    let node = document.body;
    for (let depth = 0; depth < 25; depth++) {
      let culprit = null;
      for (const child of Array.from(node.children)) {
        const previous = child.style.display;
        child.style.display = "none";
        const fixed = document.documentElement.scrollWidth <= clientWidth + 1;
        child.style.display = previous;
        if (fixed) {
          culprit = child;
          break;
        }
      }
      if (!culprit) break;
      trail.push({
        tag: culprit.tagName.toLowerCase(),
        cls: (culprit.getAttribute("class") ?? "").slice(0, 70),
        text: (culprit.textContent ?? "").replace(/\s+/g, " ").trim().slice(0, 60),
      });
      node = culprit;
      if (!culprit.children.length) break;
    }
  }

  return { scrollWidth, clientWidth, trail };
};

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: "new",
  args: ["--hide-scrollbars", "--disable-gpu"],
  protocolTimeout: 120000,
});

await fs.mkdir(OUT, { recursive: true });
let problems = 0;

for (const viewport of VIEWPORTS) {
  const page = await browser.newPage();
  await page.setViewport({
    width: viewport.width,
    height: viewport.height,
    deviceScaleFactor: 1,
    isMobile: viewport.mobile,
    hasTouch: viewport.mobile,
  });

  for (const route of ROUTES) {
    await page.goto(BASE + route.path, { waitUntil: "networkidle0", timeout: 45000 });
    // Keep Astro's dev toolbar out of the screenshots.
    await page.evaluate(() => document.querySelector("astro-dev-toolbar")?.remove());
    // Load lazy images so the full-page capture is not full of empty boxes.
    await page.evaluate(async () => {
      for (const img of document.querySelectorAll('img[loading="lazy"]')) {
        img.loading = "eager";
      }
      const pending = [...document.images]
        .filter((img) => !img.complete)
        .map(
          (img) =>
            new Promise((resolve) => {
              img.addEventListener("load", resolve, { once: true });
              img.addEventListener("error", resolve, { once: true });
            }),
        );
      await Promise.race([
        Promise.all(pending),
        new Promise((resolve) => setTimeout(resolve, 8000)),
      ]);
    });
    await page.screenshot({
      path: path.join(OUT, `${route.name}-${viewport.name}.png`),
      fullPage: true,
    });
    // Above-the-fold crop, readable without scaling a whole tall page down.
    await page.screenshot({
      path: path.join(OUT, `${route.name}-${viewport.name}-fold.png`),
      fullPage: false,
    });

    const report = await page.evaluate(findOverflow);
    const overflow = report.scrollWidth - report.clientWidth;
    const flag = overflow > 1 ? "OVERFLOW" : "ok      ";
    console.log(
      `${flag} ${viewport.name.padEnd(7)} ${route.path.padEnd(46)} ` +
        `scroll=${report.scrollWidth} client=${report.clientWidth}`,
    );
    if (overflow > 1) {
      problems++;
      const culprit = report.trail.at(-1);
      for (const step of report.trail) {
        const marker = step === culprit ? "  >>" : "    ";
        console.log(`${marker} <${step.tag} class="${step.cls}">  ${step.text}`);
      }
    }
  }
  await page.close();
}

await browser.close();
console.log(problems ? `\n${problems} view(s) overflow horizontally` : "\nno horizontal overflow");
process.exitCode = problems ? 1 : 0;
