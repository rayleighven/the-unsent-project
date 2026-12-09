import { z } from "zod";
import { getServerEnv } from "@/lib/env";
import type { LetterFlag, FlagSeverity } from "./flags";

/**
 * Pluggable moderation provider.
 *
 * `openai` calls the Moderation API (which means the letter text leaves our
 * infrastructure — documented in the README). Without an API key the no-op
 * provider is used and every letter still lands in the human queue, so the
 * queue's contents never depend on whether an API key is present.
 */
export interface ModerationInput {
  recipientLabel: string;
  body: string;
}

export interface ModerationResult {
  flags: LetterFlag[];
}

export interface ModerationProvider {
  readonly name: string;
  review(input: ModerationInput): Promise<ModerationResult>;
}

export const noopModerationProvider: ModerationProvider = {
  name: "noop",
  async review(): Promise<ModerationResult> {
    return { flags: [] };
  },
};

interface CategoryFlag {
  code: string;
  label: string;
  severity: FlagSeverity;
}

/** OpenAI category -> our own catalogue (stable codes we control). */
const OPENAI_CATEGORY_FLAGS: Record<string, CategoryFlag> = {
  harassment: { code: "openai_harassment", label: "Harassment", severity: "medium" },
  "harassment/threatening": {
    code: "openai_harassment_threatening",
    label: "Threatening harassment",
    severity: "high",
  },
  hate: { code: "openai_hate", label: "Hate", severity: "high" },
  "hate/threatening": { code: "openai_hate_threatening", label: "Threatening hate", severity: "high" },
  "self-harm": { code: "openai_self_harm", label: "Self-harm", severity: "high" },
  "self-harm/intent": { code: "openai_self_harm_intent", label: "Self-harm intent", severity: "high" },
  "self-harm/instructions": {
    code: "openai_self_harm_instructions",
    label: "Self-harm instructions",
    severity: "high",
  },
  sexual: { code: "openai_sexual", label: "Sexual content", severity: "medium" },
  "sexual/minors": {
    code: "openai_sexual_minors",
    label: "Sexual content involving minors",
    severity: "high",
  },
  violence: { code: "openai_violence", label: "Violence", severity: "medium" },
  "violence/graphic": { code: "openai_violence_graphic", label: "Graphic violence", severity: "high" },
  illicit: { code: "openai_illicit", label: "Illicit activity", severity: "low" },
  "illicit/violent": { code: "openai_illicit_violent", label: "Violent illicit activity", severity: "medium" },
};

const moderationResponseSchema = z.object({
  results: z
    .array(
      z.object({
        flagged: z.boolean(),
        categories: z.record(z.string(), z.boolean()),
      }),
    )
    .min(1),
});

/** Map an OpenAI moderation payload to internal flags. */
export function flagsFromModerationResponse(payload: unknown): LetterFlag[] {
  const parsed = moderationResponseSchema.safeParse(payload);
  if (!parsed.success) return [];

  const result = parsed.data.results[0];
  if (!result) return [];

  const flags: LetterFlag[] = [];
  for (const [category, active] of Object.entries(result.categories)) {
    if (!active) continue;
    const mapped = OPENAI_CATEGORY_FLAGS[category];
    if (!mapped) {
      flags.push({
        code: "openai_other",
        label: "Flagged by automated review",
        severity: "low",
        source: "openai",
      });
      continue;
    }
    flags.push({ ...mapped, source: "openai" });
  }
  return flags;
}

interface OpenAIModerationPayload {
  results: Array<{ flagged: boolean; categories: Record<string, boolean> }>;
}

export function createOpenAIProvider(apiKey: string, model: string): ModerationProvider {
  return {
    name: "openai",
    async review(input: ModerationInput): Promise<ModerationResult> {
      const response = await fetch("https://api.openai.com/v1/moderations", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model,
          input: `${input.recipientLabel}\n\n${input.body}`,
        }),
        cache: "no-store",
        signal: AbortSignal.timeout(8_000),
      });

      if (!response.ok) {
        // Status only — never response bodies or letter content.
        throw new Error(`OpenAI moderation request failed (status ${response.status})`);
      }

      const payload = (await response.json()) as OpenAIModerationPayload;
      return { flags: flagsFromModerationResponse(payload) };
    },
  };
}

let cachedProvider: ModerationProvider | null = null;

export function getModerationProvider(): ModerationProvider {
  if (cachedProvider) return cachedProvider;
  const env = getServerEnv();
  cachedProvider = env.OPENAI_API_KEY
    ? createOpenAIProvider(env.OPENAI_API_KEY, env.OPENAI_MODERATION_MODEL)
    : noopModerationProvider;
  return cachedProvider;
}

/** Test helper. */
export function resetModerationProvider(): void {
  cachedProvider = null;
}
