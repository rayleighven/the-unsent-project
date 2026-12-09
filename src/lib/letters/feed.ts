import "server-only";
import { and, desc, eq, sql, type SQL } from "drizzle-orm";
import { db } from "@/lib/db";
import { letters } from "@/lib/db/schema";
import { isMood, type Mood } from "./constants";
import { decodeFeedCursor, encodeFeedCursor, type FeedCursor } from "./cursor";

export const FEED_PAGE_SIZE = 10;
export const MAX_SEARCH_LENGTH = 120;

export interface LetterCardData {
  id: string;
  recipientLabel: string;
  body: string;
  moodTags: Mood[];
  createdAt: Date;
}

export interface FeedFilters {
  search: string | null;
  mood: Mood | null;
  cursor: FeedCursor | null;
}

export interface FeedPage {
  letters: LetterCardData[];
  nextCursor: string | null;
}

export interface RawFeedParams {
  q?: string | string[];
  mood?: string | string[];
  cursor?: string | string[];
}

function firstValue(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

/** Normalise a search term: trim, collapse whitespace, cap length. */
export function normalizeSearchQuery(raw: string | undefined | null): string | null {
  if (!raw) return null;
  const normalized = raw.replace(/\s+/g, " ").trim();
  if (!normalized) return null;
  return normalized.slice(0, MAX_SEARCH_LENGTH);
}

/**
 * Parse untrusted URL search params into validated filters. Invalid moods or
 * cursors are dropped rather than returned as errors: a stale link should still
 * render a usable feed.
 */
export function parseFeedParams(params: RawFeedParams): FeedFilters {
  const moodRaw = firstValue(params.mood);
  return {
    search: normalizeSearchQuery(firstValue(params.q)),
    mood: isMood(moodRaw) ? moodRaw : null,
    cursor: decodeFeedCursor(firstValue(params.cursor)),
  };
}

/**
 * WHERE conditions for the public feed.
 *
 * Full-text search uses `websearch_to_tsquery`, which tolerates arbitrary user
 * input (quotes, operators, balanced or unbalanced punctuation) and can never
 * raise a syntax error the way `to_tsquery` can. It is backed by the generated
 * `search_vector` column and its GIN index.
 */
export function buildFeedConditions(filters: FeedFilters): SQL[] {
  const conditions: SQL[] = [eq(letters.status, "approved")];

  if (filters.mood) {
    conditions.push(sql`${letters.moodTags} @> ARRAY[${filters.mood}::mood_tag]`);
  }

  if (filters.search) {
    conditions.push(
      sql`${letters.searchVector} @@ websearch_to_tsquery('english', ${filters.search})`,
    );
  }

  if (filters.cursor) {
    conditions.push(
      sql`(${letters.createdAt}, ${letters.id}) < (${filters.cursor.createdAt}::timestamptz, ${filters.cursor.id}::uuid)`,
    );
  }

  return conditions;
}

const cardColumns = {
  id: letters.id,
  recipientLabel: letters.recipientLabel,
  body: letters.body,
  moodTags: letters.moodTags,
  createdAt: letters.createdAt,
};

/**
 * Cursor-paginated approved letters. Fetches one extra row to know whether a
 * next page exists without a second COUNT query.
 */
export async function getFeedPage(
  filters: FeedFilters,
  limit: number = FEED_PAGE_SIZE,
): Promise<FeedPage> {
  const rows = await db
    .select(cardColumns)
    .from(letters)
    .where(and(...buildFeedConditions(filters)))
    .orderBy(desc(letters.createdAt), desc(letters.id))
    .limit(limit + 1);

  const hasMore = rows.length > limit;
  const pageRows = hasMore ? rows.slice(0, limit) : rows;
  const last = pageRows[pageRows.length - 1];

  return {
    letters: pageRows as LetterCardData[],
    nextCursor: hasMore && last ? encodeFeedCursor({ createdAt: last.createdAt, id: last.id }) : null,
  };
}

export async function getApprovedLetterById(id: string): Promise<LetterCardData | null> {
  const rows = await db
    .select(cardColumns)
    .from(letters)
    .where(and(eq(letters.id, id), eq(letters.status, "approved")))
    .limit(1);

  return (rows[0] as LetterCardData | undefined) ?? null;
}
