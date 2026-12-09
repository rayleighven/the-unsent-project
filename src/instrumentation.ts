/**
 * Next.js instrumentation hook: runs once per server boot.
 * Validating env here turns a missing secret into a startup failure instead of
 * a confusing 500 on the first request.
 */
export async function register(): Promise<void> {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;

  const { assertServerEnv } = await import("@/lib/env");
  assertServerEnv();
}
