# saigondental-rebuild

Static site for **Nha Khoa Saigon**, built with Astro 5 + Tailwind 4. The
structure and copy come from a rebuild of [famidental.vn](https://famidental.vn)
— a WordPress site (Astra + Spectra + Contact Form 7 + Rank Math) — with the
brand renamed during migration.

The content is migrated from an HTML snapshot of the source site rather than
retyped, so the pipeline is reproducible: re-run the scripts and the content
collections regenerate, already rebranded.

> The copy and photography originate from Nha Khoa Fami and are reproduced here
> to measure the rebuild effort. Replace them with original material before
> putting this online.

## Requirements

- Node.js 20.14+ (the toolchain is pinned to versions that run on it: Astro 5,
  Vite 6, Tailwind 4)
- Google Chrome, only for `npm run shoot`

## Getting started

```bash
npm install
npm run dev          # http://localhost:4321
npm run build        # static output in dist/
npm run preview      # serve dist/
```

The repository ships the extracted content (`src/content`) but not the HTML
snapshot or the images, both of which are regenerable:

```bash
npm run crawl            # refresh _source/pages from the live site (78 pages)
npm run migrate:content  # _source/pages -> src/content/*.json + image manifest
npm run migrate:images   # download and re-encode images into public/images
npm run migrate          # content + images
```

## How the migration works

### `scripts/crawl.mjs`

Seeds from the three Rank Math sitemaps, then follows the category archives and
their pagination. This matters: the sitemaps list 68 URLs, but the site serves
78. Nine `thanh-tich` posts are reachable only from their archive, and
`/bang-gia-nha-khoa` is only linked from the primary menu.

### `scripts/extract-content.mjs`

Turns each page into a JSON entry for an Astro content collection
(`services`, `posts`, `pages`, `categories`).

The source markup nests every block in `wp-block-uagb-*` wrappers that carry
only presentational classes, so most of the work is unwrapping those and
dropping attributes that mean nothing once styling comes from Tailwind. Along
the way it:

- hoists the in-content `<h1>` into a `title` field;
- builds a table of contents and gives every `h2`/`h3` a stable id;
- rewrites image URLs to their local `/images/...` path and records them in
  `src/data/image-manifest.json`;
- removes the Contact Form 7 booking block, which the rebuild renders as a
  `<BookingForm>` component;
- derives categories from `<meta property="article:section">`, since Astra does
  not emit `category-*` body classes on this theme;
- applies the rename in `scripts/rebrand.mjs` (see below).

It prints a coverage figure comparing word counts before and after cleaning.
Currently **99.3%** of the source copy survives; the shortfall is the booking
block that is intentionally replaced. Treat a drop as a regression.

### `scripts/rebrand.mjs`

The one place the brand is defined. Extraction runs everything through it, so
`npm run migrate` never reintroduces the old name:

| Context | Transform | Example |
| --- | --- | --- |
| Prose, headings, alt text | `rebrandText` | `Nha Khoa Fami` → `Nha Khoa Saigon` |
| Slugs, paths, file names, handles | `rebrandSlug` | `/lien-he-nha-khoa-fami` → `/lien-he-nha-khoa-saigon` |
| Text mixing prose and bare URLs | `rebrandMixed` | keeps URLs space-free |
| Links to the old clinic's social profiles | `rebrandSocialHref` | swapped for `SOCIAL` |

Casing is preserved, so `FAMI`, `Fami` and `fami` each map to the matching form.
Only the copy we serve is renamed: remote URLs still point at the source site,
which is where the snapshot and images are fetched from.

Presentation-side names live in `src/consts.ts` (`SITE`, `CONTACT`); components
read from it instead of hardcoding, so a future rename is a one-file change.

### `scripts/fetch-images.mjs`

Downloads every image in the manifest, caps it at 1600px and re-encodes to
webp: **232 images, 32.9 MB → 12.0 MB**. Re-running only fetches what is
missing (`FORCE=1` to re-encode everything).

### `scripts/shoot.mjs`

Screenshots six representative routes at 1440px and 390px into `.screenshots/`
and fails if any page scrolls horizontally. When it finds overflow it walks the
DOM hiding one element at a time and names the culprit, which catches the usual
cause — unbreakable text inside a correctly sized box — that comparing
bounding boxes misses.

## URL parity

`build.format: "file"` emits every route as `dist/<path>.html`, which serves
both the extensionless page URLs (`/dich-vu/nieng-rang`) and the post URLs that
literally end in `.html`. Posts and standalone pages therefore share
`src/pages/[slug].astro`; the canonical URL comes from the entry data, not the
route.

All 78 source URLs have a counterpart here. Six changed, because their slug
contained the old brand and `rebrandSlug` renamed it:

| Source | Here |
| --- | --- |
| `/gioi-thieu-nha-khoa-fami` | `/gioi-thieu-nha-khoa-saigon` |
| `/lien-he-nha-khoa-fami` | `/lien-he-nha-khoa-saigon` |
| `/nha-khoa-fami-*.html` (4 posts) | `/nha-khoa-saigon-*.html` |

Because canonical post URLs carry `.html`, `@astrojs/sitemap` cannot describe
them correctly. The sitemaps are generated by hand in `src/pages/*.xml.ts` and
mirror the Rank Math layout: `sitemap_index.xml` plus `post-`, `page-` and
`category-sitemap.xml`.

## Verifying a build

```bash
npm run build && npm run verify
```

`scripts/verify.mjs` checks URL parity against `_source/urls.txt` (applying the
same slug rename), that all 7,533 internal links resolve to a built page, that
all 487 image references exist on disk, and that no page still mentions the old
brand. It exits non-zero on any failure, so it can gate a deploy.

## Not done yet

- **The booking form has no backend.** It validates, traps bots with a honeypot
  and POSTs JSON to `PUBLIC_BOOKING_ENDPOINT`; without that variable it tells
  the visitor to call instead. A serverless function plus an email or CRM hook
  still has to be wired up.
- **Category archives are not paginated.** All posts render on one page, so
  inbound links to `/category/<slug>/page/2` would 404 and need redirects.
- Analytics, Google Maps embed and the Zalo/Messenger chat widgets are links
  rather than embedded SDKs.
- **The brand's own details are placeholders.** Phone number, address and the
  Facebook/Zalo/Messenger accounts still belong to the source clinic. Update
  `CONTACT` in `src/consts.ts` and `SOCIAL` in `scripts/rebrand.mjs`, then
  re-run `npm run migrate:content`.
- **Photography still shows the old brand.** File names were renamed, but logos
  and signage inside the images were not, and cannot be.
