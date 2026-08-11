const MONTHS = [
  "Tháng 1", "Tháng 2", "Tháng 3", "Tháng 4", "Tháng 5", "Tháng 6",
  "Tháng 7", "Tháng 8", "Tháng 9", "Tháng 10", "Tháng 11", "Tháng 12",
];

/** Renders an ISO date the way the original site does: `23 Tháng 9, 2025`. */
export function formatDate(iso?: string | null): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return `${date.getDate()} ${MONTHS[date.getMonth()]}, ${date.getFullYear()}`;
}

/** Vietnamese reading speed is roughly 200 words per minute. */
export function readingTime(wordCount: number): string {
  return `${Math.max(1, Math.round(wordCount / 200))} phút đọc`;
}

/** Sorts newest first, tolerating missing dates. */
export function byNewest<T extends { data: { publishedAt: string | null } }>(a: T, b: T) {
  return (b.data.publishedAt ?? "").localeCompare(a.data.publishedAt ?? "");
}
