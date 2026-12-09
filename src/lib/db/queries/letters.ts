import "server-only";
import { and, eq, inArray } from "drizzle-orm";
import { db } from "@/lib/db";
import { letters, type Letter } from "@/lib/db/schema";
import type { Mood } from "@/lib/letters/constants";
import { isWritableByToken } from "@/lib/letters/status";
import type { LetterFlag } from "@/lib/moderation/flags";
import { LETTER_STATUSES } from "@/lib/letters/constants";

export interface CreateLetterInput {
  recipientLabel: string;
  body: string;
  moodTags: Mood[];
  flags: LetterFlag[];
  deleteTokenHash: string;
}

/** Letters enter the world as `pending`: automated moderation flags, humans decide. */
export async function createLetter(input: CreateLetterInput): Promise<{ id: string; createdAt: Date }> {
  const rows = await db
    .insert(letters)
    .values({
      recipientLabel: input.recipientLabel,
      body: input.body,
      moodTags: input.moodTags,
      flags: input.flags,
      deleteTokenHash: input.deleteTokenHash,
      status: "pending",
    })
    .returning({ id: letters.id, createdAt: letters.createdAt });

  const row = rows[0];
  if (!row) throw new Error("Letter insert returned no row");
  return row;
}

export async function getLetterById(id: string): Promise<Letter | null> {
  const rows = await db.select().from(letters).where(eq(letters.id, id)).limit(1);
  return rows[0] ?? null;
}

/**
 * Removes a letter on behalf of its writer.
 *
 * The row is retained in `removed` state for the moderation audit trail (which
 * is why the token hash stays put); the status check makes the token single-use
 * and a replayed token can not affect an approved or removed letter again.
 */
export async function removeLetterByDeleteTokenHash(tokenHash: string): Promise<boolean> {
  const writableStatuses = LETTER_STATUSES.filter(isWritableByToken);
  const rows = await db
    .update(letters)
    .set({ status: "removed" })
    .where(
      and(
        eq(letters.deleteTokenHash, tokenHash),
        inArray(letters.status, writableStatuses),
      ),
    )
    .returning({ id: letters.id });

  return rows.length > 0;
}
