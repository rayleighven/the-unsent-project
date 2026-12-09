import type { LetterFlag } from "./flags";

/**
 * Self-harm indicators.
 *
 * This is a prioritisation signal for a human moderator, never an automatic
 * rejection. Matches are also used to show the writer crisis resources — the
 * text that matched is not stored or logged.
 */
const SELF_HARM_PATTERNS: RegExp[] = [
  /\bsuicid(?:e|al)\b/i,
  /\bkill(?:ing)?\s+(?:my|your)self\b/i,
  /\bself[-\s]?harm(?:ing|ed)?\b/i,
  /\bcut(?:ting)?\s+myself\b/i,
  /\bwant(?:ed|ing)?\s+to\s+die\b/i,
  /\bwish\s+i\s+(?:was|were)\s+dead\b/i,
  /\bbetter\s+off\s+(?:dead|without\s+me)\b/i,
  /\bno\s+(?:reason|point)\s+(?:to|in)\s+(?:live|living|being\s+here)\b/i,
  /\bdon'?t\s+want\s+to\s+(?:be\s+here|live|exist)\b/i,
  /\bend\s+(?:it\s+all|my\s+life)\b/i,
  /\boverdos(?:e|ed|ing)\b/i,
  /\bunaliv(?:e|ing)\s+myself\b/i,
  /\bkms\b/i,
];

export interface SelfHarmSignal {
  flagged: boolean;
  /** Number of distinct patterns that matched. */
  matchCount: number;
}

export function detectSelfHarm(text: string): SelfHarmSignal {
  let matchCount = 0;
  for (const pattern of SELF_HARM_PATTERNS) {
    if (pattern.test(text)) matchCount += 1;
  }
  return { flagged: matchCount > 0, matchCount };
}

export function selfHarmFlag(signal: SelfHarmSignal): LetterFlag | null {
  if (!signal.flagged) return null;
  return {
    code: "self_harm",
    label: "Possible self-harm — review first",
    severity: "high",
    source: "self_harm",
    count: Math.max(1, signal.matchCount),
  };
}
