import "server-only";
import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";
import { getServerEnv } from "@/lib/env";

export type RateLimitBucket = "submit" | "report" | "delete" | "adminLogin";

interface BucketConfig {
  limit: number;
  windowMs: number;
  label: string;
}

/**
 * Deliberately generous for a first submission, strict enough that one person
 * cannot flood the moderation queue.
 */
export const RATE_LIMITS: Record<RateLimitBucket, BucketConfig> = {
  submit: { limit: 5, windowMs: 10 * 60_000, label: "letters per 10 minutes" },
  report: { limit: 10, windowMs: 60 * 60_000, label: "reports per hour" },
  delete: { limit: 10, windowMs: 60 * 60_000, label: "delete attempts per hour" },
  adminLogin: { limit: 8, windowMs: 15 * 60_000, label: "login attempts per 15 minutes" },
};

export interface RateLimitResult {
  success: boolean;
  limit: number;
  remaining: number;
  /** Epoch milliseconds at which the window resets. */
  resetAt: number;
  backend: "upstash" | "memory";
}

interface MemoryEntry {
  count: number;
  resetAt: number;
}

const memoryBuckets = new Map<string, MemoryEntry>();
const MAX_MEMORY_KEYS = 10_000;

function pruneMemory(now: number): void {
  if (memoryBuckets.size <= MAX_MEMORY_KEYS) return;
  for (const [key, entry] of memoryBuckets) {
    if (entry.resetAt <= now) memoryBuckets.delete(key);
  }
}

function memoryLimit(key: string, config: BucketConfig): RateLimitResult {
  const now = Date.now();
  const existing = memoryBuckets.get(key);

  if (!existing || existing.resetAt <= now) {
    const resetAt = now + config.windowMs;
    memoryBuckets.set(key, { count: 1, resetAt });
    pruneMemory(now);
    return { success: true, limit: config.limit, remaining: config.limit - 1, resetAt, backend: "memory" };
  }

  existing.count += 1;
  const remaining = Math.max(0, config.limit - existing.count);
  return {
    success: existing.count <= config.limit,
    limit: config.limit,
    remaining,
    resetAt: existing.resetAt,
    backend: "memory",
  };
}

let redisLimiters: Map<RateLimitBucket, Ratelimit> | null = null;

function getUpstashLimiters(): Map<RateLimitBucket, Ratelimit> | null {
  const env = getServerEnv();
  if (!env.UPSTASH_REDIS_REST_URL || !env.UPSTASH_REDIS_REST_TOKEN) return null;
  if (redisLimiters) return redisLimiters;

  const redis = new Redis({
    url: env.UPSTASH_REDIS_REST_URL,
    token: env.UPSTASH_REDIS_REST_TOKEN,
  });

  redisLimiters = new Map<RateLimitBucket, Ratelimit>();
  for (const bucket of Object.keys(RATE_LIMITS) as RateLimitBucket[]) {
    const config = RATE_LIMITS[bucket];
    redisLimiters.set(
      bucket,
      new Ratelimit({
        redis,
        limiter: Ratelimit.slidingWindow(config.limit, `${Math.round(config.windowMs / 1000)} s`),
        prefix: `unsent:rl:${bucket}`,
        analytics: false,
      }),
    );
  }
  return redisLimiters;
}

/**
 * Rate limit keyed by a hashed IP (never a raw IP). Uses Upstash when
 * configured; otherwise falls back to per-instance memory. The memory limiter
 * is honest about its limits: `backend` is returned so callers/ops can see it.
 */
export async function rateLimit(
  identifier: string,
  bucket: RateLimitBucket,
): Promise<RateLimitResult> {
  const config = RATE_LIMITS[bucket];
  const limiters = getUpstashLimiters();

  if (!limiters) return memoryLimit(`${bucket}:${identifier}`, config);

  const limiter = limiters.get(bucket);
  if (!limiter) return memoryLimit(`${bucket}:${identifier}`, config);

  try {
    const result = await limiter.limit(identifier);
    return {
      success: result.success,
      limit: result.limit,
      remaining: result.remaining,
      resetAt: result.reset,
      backend: "upstash",
    };
  } catch (error) {
    // Never fail a write closed because the limiter is unreachable; log the
    // error type only (never the identifier, never letter content).
    console.warn(
      "[rate-limit] upstash unavailable, falling back to memory:",
      error instanceof Error ? error.name : "unknown",
    );
    return memoryLimit(`${bucket}:${identifier}`, config);
  }
}

/** Test helper: clears the in-memory fallback buckets. */
export function resetMemoryRateLimits(): void {
  memoryBuckets.clear();
}
