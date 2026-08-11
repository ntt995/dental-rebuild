/**
 * Single source of truth for renaming the source brand to the new one.
 *
 * The migration scripts apply this while extracting, so re-running
 * `npm run migrate` never restores the old name. Only visible text, alt text,
 * slugs and local file names are rewritten — remote URLs still point at the
 * original site, which is where the snapshot and images come from.
 */

export const BRAND = {
  /** Displayed brand, e.g. "Nha Khoa Saigon". */
  name: "Nha Khoa Saigon",
  short: "Saigon",
  legalName: "NHA KHOA SAIGON DENTAL CARE",
  domain: "saigondental.vn",
  origin: "https://saigondental.vn",
  email: "contact@saigondental.vn",
};

const SOURCE_DOMAIN = "famidental.vn";

/** Mirrors the casing of the text being replaced. */
function matchCase(source, upper, title, lower) {
  if (source === source.toUpperCase()) return upper;
  if (source[0] === source[0].toUpperCase()) return title;
  return lower;
}

/**
 * Rewrites brand words in a plain string.
 *
 * Never call this on a URL or file path: use `rebrandSlug` instead, which
 * knows not to introduce spaces.
 */
export function rebrandText(input) {
  if (!input) return input;
  return input
    .replaceAll(SOURCE_DOMAIN, BRAND.domain)
    .replace(/famidental/gi, (m) => matchCase(m, "SAIGON DENTAL", "Saigon Dental", "saigondental"))
    // No word boundary: handles run-together forms such as NHAKHOAFAMI.
    .replace(/fami/gi, (m) => matchCase(m, "SAIGON", "Saigon", "saigon"));
}

/**
 * Rewrites brand words inside a slug, path, handle or file name: same words as
 * `rebrandText` but never introducing a space.
 */
export function rebrandSlug(input) {
  if (!input) return input;
  return input
    .replaceAll(SOURCE_DOMAIN, BRAND.domain)
    .replace(/famidental/gi, (m) => matchCase(m, "SAIGONDENTAL", "Saigondental", "saigondental"))
    .replace(/fami/gi, (m) => matchCase(m, "SAIGON", "Saigon", "saigon"));
}

/**
 * Social accounts belong to the original clinic, so links to them are swapped
 * for the new brand's. Fill these in once the real accounts exist.
 */
export const SOCIAL = {
  facebook: "https://www.facebook.com/NHAKHOASAIGON.SAIGONDENTAL",
  zalo: "https://zalo.me/0789334848",
  messenger: "https://m.me/NHAKHOASAIGON.SAIGONDENTAL",
};

const SOCIAL_HOSTS = /^https?:\/\/(www\.)?(facebook\.com|m\.me|zalo\.me|fb\.com)/i;

/** Maps a link to the original clinic's social profile onto the new one. */
export function rebrandSocialHref(href) {
  if (!SOCIAL_HOSTS.test(href)) return null;
  if (/zalo\.me/i.test(href)) return SOCIAL.zalo;
  if (/m\.me/i.test(href)) return SOCIAL.messenger;
  return SOCIAL.facebook;
}

/**
 * Rewrites a string that mixes prose with bare URLs, such as a link whose
 * label is the URL itself. Prose gets spaces ("Saigon Dental"), URLs do not.
 */
export function rebrandMixed(input) {
  if (!input) return input;
  return input
    .split(/(https?:\/\/[^\s<>"']+)/g)
    .map((part, i) => (i % 2 ? rebrandSlug(part) : rebrandText(part)))
    .join("");
}

/** True when a path must keep its original name (remote assets). */
export const isRemote = (value) => /^https?:\/\//i.test(value);
