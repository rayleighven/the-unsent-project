import "server-only";
import { z } from "zod";

/**
 * Server environment contract.
 *
 * Parsed once, at startup (`instrumentation.ts`) and on first import. Failures
 * list variable *names* only — never values — so nothing secret can land in
 * build logs or error output.
 */
const serverEnvSchema = z
  .object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),

    DATABASE_URL: z
      .string()
      .min(1, "DATABASE_URL is required")
      .regex(/^postgres(ql)?:\/\//, "DATABASE_URL must be a postgres connection string"),
    DATABASE_URL_UNPOOLED: z.string().min(1).optional(),

    AUTH_SECRET: z.string().min(32, "AUTH_SECRET must be at least 32 characters"),
    AUTH_URL: z.string().min(1).optional(),
    AUTH_TRUST_HOST: z.enum(["true", "false"]).optional(),

    IP_HASH_SECRET: z.string().min(32, "IP_HASH_SECRET must be at least 32 characters"),

    OPENAI_API_KEY: z.string().min(1).optional(),
    OPENAI_MODERATION_MODEL: z.string().min(1).default("omni-moderation-latest"),

    TURNSTILE_SECRET_KEY: z.string().min(1).optional(),
    NEXT_PUBLIC_TURNSTILE_SITE_KEY: z.string().min(1).optional(),

    UPSTASH_REDIS_REST_URL: z.string().min(1).optional(),
    UPSTASH_REDIS_REST_TOKEN: z.string().min(1).optional(),

    NEXT_PUBLIC_SITE_URL: z.string().min(1).optional(),
    VERCEL_PROJECT_PRODUCTION_URL: z.string().min(1).optional(),
    VERCEL_URL: z.string().min(1).optional(),
  })
  .superRefine((env, ctx) => {
    if (env.NODE_ENV !== "production") return;

    // Production must not silently degrade to the insecure local fallbacks.
    if (!env.TURNSTILE_SECRET_KEY) {
      ctx.addIssue({
        code: "custom",
        path: ["TURNSTILE_SECRET_KEY"],
        message: "required in production (bot protection cannot be disabled)",
      });
    }
    if (!env.NEXT_PUBLIC_TURNSTILE_SITE_KEY) {
      ctx.addIssue({
        code: "custom",
        path: ["NEXT_PUBLIC_TURNSTILE_SITE_KEY"],
        message: "required in production (thesubmit form renders the widget with it)",
      });
    }
    if (!env.UPSTASH_REDIS_REST_URL || !env.UPSTASH_REDIS_REST_TOKEN) {
      ctx.addIssue({
        code: "custom",
        path: ["UPSTASH_REDIS_REST_URL"],
        message:
          "Upstash credentials are required in production: the in-memory limiter is per-instance only",
      });
    }
  });

export type ServerEnv = z.infer<typeof serverEnvSchema>;

let cachedEnv: ServerEnv | null = null;

export function getServerEnv(): ServerEnv {
  if (cachedEnv) return cachedEnv;

  const parsed = serverEnvSchema.safeParse(process.env);
  if (!parsed.success) {
    const names = parsed.error.issues
      .map((issue) => `${issue.path.join(".") || "(env)"}: ${issue.message}`)
      .join("\n  ");
    throw new Error(
      `Invalid environment configuration. Check .env.example:\n  ${names}`,
    );
  }

  cachedEnv = parsed.data;
  return cachedEnv;
}

/** Called from `instrumentation.ts` so misconfiguration fails at boot. */
export function assertServerEnv(): void {
  const env = getServerEnv();
  // Availability summary only: safe to log, contains no secrets or content.
  console.info(
    "[env] ok",
    JSON.stringify({
      nodeEnv: env.NODE_ENV,
      turnstile: Boolean(env.TURNSTILE_SECRET_KEY),
      openaiModeration: Boolean(env.OPENAI_API_KEY),
      upstashRateLimit: Boolean(
        env.UPSTASH_REDIS_REST_URL && env.UPSTASH_REDIS_REST_TOKEN,
      ),
    }),
  );
}
