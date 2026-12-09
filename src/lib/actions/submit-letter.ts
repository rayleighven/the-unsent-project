"use server";

import { revalidatePath } from "next/cache";
import { createDeleteToken, hashDeleteToken } from "@/lib/crypto";
import { createLetter } from "@/lib/db/queries/letters";
import { reviewLetter } from "@/lib/moderation";
import { getHashedClientIp } from "@/lib/privacy/request";
import { rateLimit } from "@/lib/rate-limit";
import { verifyTurnstileToken } from "@/lib/turnstile";
import {
  fieldErrorsFrom,
  parseMoods,
  readForm,
  submitLetterSchema,
} from "@/lib/validation/letter";

export type SubmitLetterState =
  | { status: "idle" }
  | { status: "error"; message: string; fieldErrors?: Record<string, string> }
  | { status: "success"; token: string; selfHarmResources: boolean };

const GENERIC_ERROR =
  "We couldn't save your letter just now. Nothing was lost on your end — please try again in a moment.";

/**
 * Submit a letter.
 *
 * Order matters: validate → rate limit → bot check → moderate → persist.
 * The order keeps expensive or privacy-relevant work away from obvious junk,
 * and no letter content is ever logged.
 */
export async function submitLetterAction(
  _previousState: SubmitLetterState,
  formData: FormData,
): Promise<SubmitLetterState> {
  const values = readForm(formData, ["recipientLabel", "body", "turnstileToken", "website"]);
  const parsed = submitLetterSchema.safeParse({
    ...values,
    moodTags: parseMoods(formData.getAll("moodTags")),
  });

  if (!parsed.success) {
    return {
      status: "error",
      message: "Please check the highlighted fields.",
      fieldErrors: fieldErrorsFrom(parsed.error),
    };
  }

  if (parsed.data.website) {
    // Honeypot: a real person never sees or fills this field.
    return { status: "error", message: "Something went wrong. Please try again." };
  }

  const ipHash = await getHashedClientIp();
  const limited = await rateLimit(`submit:${ipHash}`, "submit");
  if (!limited.success) {
    return {
      status: "error",
      message:
        "You've sent several letters in a short time. Please take a breath and try again a little later.",
    };
  }

  const turnstile = await verifyTurnstileToken(parsed.data.turnstileToken);
  if (!turnstile.ok) {
    return {
      status: "error",
      message:
        turnstile.reason === "unavailable"
          ? "The bot check couldn't be completed. Please refresh the page and try again."
          : "Please finish the bot check before sending.",
    };
  }

  const moderation = await reviewLetter({
    recipientLabel: parsed.data.recipientLabel,
    body: parsed.data.body,
  });

  const token = createDeleteToken();

  try {
    const letter = await createLetter({
      recipientLabel: parsed.data.recipientLabel,
      body: parsed.data.body,
      moodTags: parsed.data.moodTags,
      flags: moderation.flags,
      deleteTokenHash: hashDeleteToken(token),
    });

    revalidatePath("/");
    console.info(
      `[letters] submitted ${letter.id} (flags: ${moderation.flags.map((flag) => flag.code).join(", ") || "none"})`,
    );

    return {
      status: "success",
      token,
      selfHarmResources: moderation.selfHarm,
    };
  } catch (error) {
    // Message/stack only — never the letter body.
    console.error(
      "[letters] submission failed:",
      error instanceof Error ? error.name : "unknown",
    );
    return { status: "error", message: GENERIC_ERROR };
  }
}
