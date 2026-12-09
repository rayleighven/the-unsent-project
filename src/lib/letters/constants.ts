/**
 * Single source of truth for domain vocabularies.
 *
 * The Drizzle pgEnums are built from these tuples, the form options are built
 * from them, and the Zod schemas validate against them — so a value can never
 * drift between the database, the server and the UI.
 */

export const MOODS = [
  { value: "regret", label: "Regret", color: "var(--color-mood-regret)" },
  { value: "love", label: "Love", color: "var(--color-mood-love)" },
  { value: "grief", label: "Grief", color: "var(--color-mood-grief)" },
  { value: "gratitude", label: "Gratitude", color: "var(--color-mood-gratitude)" },
  { value: "anger", label: "Anger", color: "var(--color-mood-anger)" },
  { value: "longing", label: "Longing", color: "var(--color-mood-longing)" },
  { value: "forgiveness", label: "Forgiveness", color: "var(--color-mood-forgiveness)" },
  { value: "hope", label: "Hope", color: "var(--color-mood-hope)" },
] as const;

export type Mood = (typeof MOODS)[number]["value"];

export const MOOD_VALUES = MOODS.map((mood) => mood.value) as [Mood, ...Mood[]];

export const MOOD_LABELS: Record<Mood, string> = Object.fromEntries(
  MOODS.map((mood) => [mood.value, mood.label]),
) as Record<Mood, string>;

export const MOOD_COLORS: Record<Mood, string> = Object.fromEntries(
  MOODS.map((mood) => [mood.value, mood.color]),
) as Record<Mood, string>;

export function isMood(value: unknown): value is Mood {
  return typeof value === "string" && (MOOD_VALUES as readonly string[]).includes(value);
}

export const LETTER_STATUSES = ["pending", "approved", "rejected", "removed"] as const;
export type LetterStatus = (typeof LETTER_STATUSES)[number];

export const MODERATION_ACTIONS = ["approve", "reject", "remove"] as const;
export type ModerationActionType = (typeof MODERATION_ACTIONS)[number];

export const REPORT_REASONS = [
  {
    value: "harassment",
    label: "Harassment or cruelty",
    description: "Targets or degrades a real person.",
  },
  {
    value: "hate_speech",
    label: "Hate speech",
    description: "Attacks people for who they are.",
  },
  {
    value: "self_harm",
    label: "Encourages self-harm",
    description: "Promotes or instructs self-harm or suicide.",
  },
  {
    value: "personal_information",
    label: "Shares personal information",
    description: "Names, contact details or addresses that could identify someone.",
  },
  {
    value: "spam",
    label: "Spam or advertising",
    description: "Selling something, or copied and repeated text.",
  },
  {
    value: "other",
    label: "Something else",
    description: "Tell us briefly what feels wrong.",
  },
] as const;

export type ReportReason = (typeof REPORT_REASONS)[number]["value"];

export const REPORT_REASON_VALUES = REPORT_REASONS.map(
  (reason) => reason.value,
) as [ReportReason, ...ReportReason[]];

export const REPORT_REASON_LABELS: Record<ReportReason, string> = Object.fromEntries(
  REPORT_REASONS.map((reason) => [reason.value, reason.label]),
) as Record<ReportReason, string>;

/** Reports from distinct reporters needed before a letter leaves the feed. */
export const REPORT_PULL_THRESHOLD = 3;
