import { z } from "zod";

/**
 * Opaque keyset cursor for the public feed: base64url("<createdAt ISO>|<uuid>").
 * Keyset pagination keeps the query index-friendly and stable while new letters
 * are approved, unlike OFFSET paging.
 */
export interface FeedCursor {
  createdAt: Date;
  id: string;
}

const cursorPayloadSchema = z.object({
  createdAt: z.date(),
  id: z.uuid(),
});

export function encodeFeedCursor(cursor: FeedCursor): string {
  return Buffer.from(`${cursor.createdAt.toISOString()}|${cursor.id}`, "utf8").toString(
    "base64url",
  );
}

export function decodeFeedCursor(raw: string | null | undefined): FeedCursor | null {
  if (!raw) return null;

  let decoded: string;
  try {
    decoded = Buffer.from(raw, "base64url").toString("utf8");
  } catch {
    return null;
  }

  const separator = decoded.indexOf("|");
  if (separator <= 0) return null;

  const isoPart = decoded.slice(0, separator);
  const idPart = decoded.slice(separator + 1);

  const parsed = cursorPayloadSchema.safeParse({
    createdAt: new Date(isoPart),
    id: idPart,
  });

  if (!parsed.success) return null;
  if (Number.isNaN(parsed.data.createdAt.getTime())) return null;

  return parsed.data;
}
