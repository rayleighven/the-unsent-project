import "server-only";
import { getServerEnv } from "@/lib/env";

const TURNSTILE_VERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";

export type TurnstileOutcome =
  | { ok: true; skipped: boolean }
  | { ok: false; reason: "missing_token" | "rejected" | "unavailable" };

interface SiteverifyResponse {
  success?: boolean;
  "error-codes"?: string[];
}

/**
 * Server-side Turnstile verification.
 *
 * Without a secret key the check is skipped in development only; production
 * refuses to boot without Turnstile configured (see `lib/env.ts`). We do not
 * forward the visitor IP to Cloudflare: the extra signal is not worth sharing
 * an address we promised not to keep.
 */
export async function verifyTurnstileToken(
  token: string | undefined,
  options: { remoteIp?: string } = {},
): Promise<TurnstileOutcome> {
  const env = getServerEnv();

  if (!env.TURNSTILE_SECRET_KEY) {
    if (env.NODE_ENV === "production") {
      return { ok: false, reason: "unavailable" };
    }
    return { ok: true, skipped: true };
  }

  if (!token) return { ok: false, reason: "missing_token" };

  const body = new URLSearchParams({
    secret: env.TURNSTILE_SECRET_KEY,
    response: token,
  });
  // Sending remoteip is optional; omitting it avoids sharing raw addresses.
  void options.remoteIp;

  try {
    const response = await fetch(TURNSTILE_VERIFY_URL, {
      method: "POST",
      body,
      cache: "no-store",
      signal: AbortSignal.timeout(5_000),
      headers: { "content-type": "application/x-www-form-urlencoded" },
    });

    if (!response.ok) {
      console.warn("[turnstile] verification endpoint returned", response.status);
      return { ok: false, reason: "unavailable" };
    }

    const payload = (await response.json()) as SiteverifyResponse;
    if (payload.success === true) return { ok: true, skipped: false };

    // Error codes are safe to log; the token itself is never logged.
    console.warn("[turnstile] rejected", payload["error-codes"] ?? []);
    return { ok: false, reason: "rejected" };
  } catch (error) {
    console.warn(
      "[turnstile] verification failed:",
      error instanceof Error ? error.name : "unknown",
    );
    return { ok: false, reason: "unavailable" };
  }
}
