import "server-only";
import { randomUUID } from "node:crypto";
import { and, asc, eq, gte } from "drizzle-orm";
import { db } from "@/lib/db";
import { letters } from "@/lib/db/schema";
import type { LetterCardData } from "./feed";

const randomLetterColumns = {
  id: letters.id,
  recipientLabel: letters.recipientLabel,
  body: letters.body,
  moodTags: letters.moodTags,
  createdAt: letters.createdAt,
};

/**
 * Efficient random approved letter.
 *
 * `ORDER BY random()` sorts the whole table. Instead we generate a random UUID
 * pivot and take the first approved letter at or after it on the primary-key
 * index (`id >= pivot ORDER BY id LIMIT 1`), wrapping to the lowest id when the
 * pivot lands past the end. That is two index lookups regardless of table size.
 *
 * UUIDv4 pivots are uniform over the id space, so the pick is unbiased over
 * *gaps between ids*, which is a good approximation of uniform over rows and is
 * the standard trade-off for O(log n) sampling. Empty archive returns null; the
 * caller turns that into a friendly redirect rather than an error page.
 */
export async function pickRandomApprovedLetter(): Promise<LetterCardData | null> {
  const pivot = randomUUID();

  const ahead = await db
    .select(randomLetterColumns)
    .from(letters)
    .where(and(eq(letters.status, "approved"), gte(letters.id, pivot)))
    .orderBy(asc(letters.id))
    .limit(1);

  if (ahead[0]) return ahead[0] as LetterCardData;

  const wrapped = await db
    .select(randomLetterColumns)
    .from(letters)
    .where(eq(letters.status, "approved"))
    .orderBy(asc(letters.id))
    .limit(1);

  return (wrapped[0] as LetterCardData | undefined) ?? null;
}
