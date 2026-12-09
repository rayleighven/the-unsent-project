import { z } from "zod";

/**
 * Automated moderation flags attached to a letter.
 *
 * A flag records the *category* and the number of matches. It never stores the
 * matched text: a flagged email or phone number must not be duplicated into the
 * database or the admin queue.
 */
export const FLAG_SEVERITIES = ["low", "medium", "high"] as const;
export type FlagSeverity = (typeof FLAG_SEVERITIES)[number];

export const FLAG_SOURCES = ["pii", "self_harm", "openai", "reports", "system"] as const;
export type FlagSource = (typeof FLAG_SOURCES)[number];

export const letterFlagSchema = z.object({
  code: z.string().min(1).max(64),
  label: z.string().min(1).max(120),
  severity: z.enum(FLAG_SEVERITIES),
  source: z.enum(FLAG_SOURCES),
  count: z.number().int().min(1).max(1000).optional(),
});

export type LetterFlag = z.infer<typeof letterFlagSchema>;

export const letterFlagsSchema = z.array(letterFlagSchema).max(40);

const SEVERITY_WEIGHT: Record<FlagSeverity, number> = { low: 1, medium: 2, high: 3 };

export function isPriorityFlag(flag: LetterFlag): boolean {
  return flag.severity === "high";
}

/** True when a human moderator should review this before anything else. */
export function hasPriorityFlag(flags: readonly LetterFlag[]): boolean {
  return flags.some(isPriorityFlag);
}

export function highestSeverity(flags: readonly LetterFlag[]): FlagSeverity | null {
  let highest: FlagSeverity | null = null;
  for (const flag of flags) {
    if (!highest || SEVERITY_WEIGHT[flag.severity] > SEVERITY_WEIGHT[highest]) {
      highest = flag.severity;
    }
  }
  return highest;
}

/** Dedupe by code, keeping the most severe variant and summing match counts. */
export function mergeFlags(...groups: readonly LetterFlag[][]): LetterFlag[] {
  const merged = new Map<string, LetterFlag>();

  for (const group of groups) {
    for (const flag of group) {
      const existing = merged.get(flag.code);
      if (!existing) {
        merged.set(flag.code, { ...flag });
        continue;
      }
      merged.set(flag.code, {
        ...existing,
        severity:
          SEVERITY_WEIGHT[flag.severity] > SEVERITY_WEIGHT[existing.severity]
            ? flag.severity
            : existing.severity,
        count: (existing.count ?? 1) + (flag.count ?? 1),
      });
    }
  }

  return [...merged.values()];
}
