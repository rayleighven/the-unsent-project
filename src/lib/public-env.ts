/**
 * Client-safe environment values. Only `NEXT_PUBLIC_*` variables are allowed
 * here — Next.js inlines them at build time, so nothing secret can leak.
 */
export const turnstileSiteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || null;

export const isTurnstileConfigured = Boolean(turnstileSiteKey);
