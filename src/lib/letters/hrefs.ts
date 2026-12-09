export interface FeedHrefParams {
  q?: string | null;
  mood?: string | null;
  cursor?: string | null;
}

/** Build a feed URL, omitting empty params so links stay clean and shareable. */
export function feedHref({ q, mood, cursor }: FeedHrefParams = {}): string {
  const params = new URLSearchParams();
  if (q) params.set("q", q);
  if (mood) params.set("mood", mood);
  if (cursor) params.set("cursor", cursor);
  const query = params.toString();
  return query ? `/?${query}` : "/";
}
