/**
 * Text helpers for plain-text letters. Nothing here ever produces HTML: the UI
 * renders strings as React text nodes, so `dangerouslySetInnerHTML` is never
 * needed.
 */

export function excerpt(text: string, maxLength: number): string {
  const normalized = text.replace(/\s+/g, " ").trim();
  if (normalized.length <= maxLength) return normalized;

  const clipped = normalized.slice(0, maxLength);
  const lastSpace = clipped.lastIndexOf(" ");
  const cut = lastSpace > maxLength * 0.6 ? clipped.slice(0, lastSpace) : clipped;
  return `${cut.trimEnd()}…`;
}

export function countCharacters(text: string): number {
  return text.trim().length;
}

const dateFormatter = new Intl.DateTimeFormat("en", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

export function formatLetterDate(date: Date): string {
  return dateFormatter.format(date);
}

/** Small, non-identifying summary for lists ("12 February 2026"). */
export function formatShortDate(date: Date): string {
  return formatLetterDate(date);
}
