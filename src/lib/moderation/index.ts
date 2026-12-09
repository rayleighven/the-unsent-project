import { mergeFlags, type LetterFlag } from "./flags";
import { detectPii } from "./pii";
import { detectSelfHarm, selfHarmFlag } from "./self-harm";
import { getModerationProvider, type ModerationInput } from "./provider";

export interface ModerationOutcome {
  flags: LetterFlag[];
  /** True when the writer should be shown supportive crisis resources. */
  selfHarm: boolean;
}

const SELF_HARM_CODES = new Set([
  "self_harm",
  "openai_self_harm",
  "openai_self_harm_intent",
  "openai_self_harm_instructions",
]);

/**
 * Run every automated check for a submission.
 *
 * Never throws: a provider outage must not stop someone from leaving a letter.
 * The failure is recorded as a flag so a moderator knows the automated pass did
 * not complete for that letter.
 */
export async function reviewLetter(input: ModerationInput): Promise<ModerationOutcome> {
  const text = `${input.recipientLabel}\n\n${input.body}`;

  const piiFlags = detectPii(text);
  const selfHarmSignal = detectSelfHarm(text);
  const localSelfHarmFlag = selfHarmFlag(selfHarmSignal);

  let providerFlags: LetterFlag[] = [];
  try {
    const result = await getModerationProvider().review(input);
    providerFlags = result.flags;
  } catch (error) {
    console.warn(
      "[moderation] provider failed:",
      error instanceof Error ? error.name : "unknown",
    );
    providerFlags = [
      {
        code: "moderation_unavailable",
        label: "Automated review did not complete",
        severity: "low",
        source: "system",
      },
    ];
  }

  const flags = mergeFlags(
    providerFlags,
    localSelfHarmFlag ? [localSelfHarmFlag] : [],
    piiFlags,
  );

  return {
    flags,
    selfHarm: flags.some((flag) => SELF_HARM_CODES.has(flag.code)),
  };
}
