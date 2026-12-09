import { cache } from "react";
import { getApprovedLetterById, type LetterCardData } from "./feed";

/**
 * Per-request memoised loaders. `generateMetadata` and the page component both
 * need the same letter; React's cache keeps that to one database round trip.
 */
export const loadApprovedLetter = cache(
  async (id: string): Promise<LetterCardData | null> => getApprovedLetterById(id),
);
