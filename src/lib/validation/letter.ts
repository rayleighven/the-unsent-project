import { z } from "zod";
import {
  MOOD_VALUES,
  REPORT_REASON_VALUES,
  type Mood,
  type ReportReason,
} from "@/lib/letters/constants";

export const RECIPIENT_MAX = 100;
export const BODY_MIN = 20;
export const BODY_MAX = 3000;
export const REPORT_NOTE_MAX = 500;
export const ADMIN_NOTE_MAX = 1000;

/**
 * Character limits are enforced in three places on purpose: the client
 * counter, Zod here, and a CHECK constraint in Postgres. Zod's `.max()` counts
 * UTF-16 units, which is never *more* permissive than Postgres `char_length`,
 * so a payload that passes Zod can not trip the database constraint.
 */
export const recipientLabelSchema = z
  .string({ error: "Add a short 'To…' line." })
  .trim()
  .min(1, "Add a short 'To…' line.")
  .max(RECIPIENT_MAX, `Keep the 'To…' line under ${RECIPIENT_MAX} characters.`);

export const letterBodySchema = z
  .string({ error: "Write a little of what you never sent." })
  .trim()
  .min(BODY_MIN, `A letter needs at least ${BODY_MIN} characters.`)
  .max(BODY_MAX, `A letter can be at most ${BODY_MAX} characters.`);

export const moodTagsSchema = z
  .array(z.enum(MOOD_VALUES), { error: "Choose one or two moods." })
  .min(1, "Choose at least one mood.")
  .max(2, "Choose at most two moods.")
  .refine((moods) => new Set(moods).size === moods.length, {
    message: "Each mood can only be chosen once.",
  });

export const submitLetterSchema = z.object({
  recipientLabel: recipientLabelSchema,
  body: letterBodySchema,
  moodTags: moodTagsSchema,
  turnstileToken: z.string().max(4096).optional(),
  // Hidden field; only bots fill it in.
  website: z.string().max(0).optional(),
});

export type SubmitLetterInput = z.infer<typeof submitLetterSchema>;

export const reportLetterSchema = z.object({
  letterId: z.uuid({ error: "That letter does not exist." }),
  reason: z.enum(REPORT_REASON_VALUES, { error: "Choose a reason." }),
  note: z
    .string()
    .trim()
    .max(REPORT_NOTE_MAX, `Keep the note under ${REPORT_NOTE_MAX} characters.`)
    .optional()
    .transform((value) => (value ? value : undefined)),
});

export type ReportLetterInput = z.infer<typeof reportLetterSchema>;

export const deleteLetterSchema = z.object({
  token: z
    .string({ error: "Paste your delete token." })
    .trim()
    .min(20, "That token does not look right.")
    .max(200, "That token does not look right.")
    .regex(/^[A-Za-z0-9_-]+$/, "That token does not look right."),
});

export const adminModerationSchema = z.object({
  letterId: z.uuid({ error: "That letter does not exist." }),
  action: z.enum(["approve", "reject", "remove"] as const, {
    error: "Choose an action.",
  }),
  note: z
    .string()
    .trim()
    .max(ADMIN_NOTE_MAX, `Keep the note under ${ADMIN_NOTE_MAX} characters.`)
    .optional()
    .transform((value) => (value ? value : undefined)),
  returnTo: z.string().max(200).optional(),
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().max(320).pipe(z.email("Enter a valid email.")),
  password: z.string().min(1, "Enter your password.").max(200),
});

/** Extract fields from FormData with a shape Zod can report on. */
export function readForm(formData: FormData, keys: readonly string[]): Record<string, unknown> {
  const values: Record<string, unknown> = {};
  for (const key of keys) {
    const all = formData.getAll(key);
    if (all.length === 0) continue;
    values[key] = all.length > 1 ? all.map(String) : String(all[0]);
  }
  return values;
}

/** Turn a ZodError into `{ field: message }` for the form UI. */
export function fieldErrorsFrom(error: z.ZodError): Record<string, string> {
  const errors: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.map(String).join(".") || "form";
    if (!(key in errors)) errors[key] = issue.message;
  }
  return errors;
}

export type MoodPair = [Mood, Mood] | [Mood];

export function parseMoods(raw: unknown): Mood[] {
  if (Array.isArray(raw)) return raw as Mood[];
  if (typeof raw === "string" && raw.length > 0) return [raw as Mood];
  return [];
}

export function parseReportReason(raw: unknown): ReportReason | null {
  return typeof raw === "string" &&
    (REPORT_REASON_VALUES as readonly string[]).includes(raw)
    ? (raw as ReportReason)
    : null;
}
