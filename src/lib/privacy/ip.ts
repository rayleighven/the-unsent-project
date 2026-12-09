import "server-only";
import { createHmac } from "node:crypto";
import { getServerEnv } from "@/lib/env";

/**
 * IP privacy.
 *
 * Raw addresses are never written to the database, never logged, and never
 * included in reports. They are converted into a salted HMAC and the salt is
 * derived from the UTC day, so hashes cannot be correlated across days. The
 * day is embedded in the result only because rate-limit keys are namespaced
 * per day — it reveals nothing about the address.
 */
export const IP_HASH_PURPOSES = ["rate_limit", "reporter"] as const;
export type IpHashPurpose = (typeof IP_HASH_PURPOSES)[number];

export function utcDayKey(date: Date = new Date()): string {
  return date.toISOString().slice(0, 10);
}

export function hashIp(
  ip: string,
  options: { purpose?: IpHashPurpose; now?: Date; secret?: string } = {},
): string {
  const secret = options.secret ?? getServerEnv().IP_HASH_SECRET;
  const day = utcDayKey(options.now);
  const purpose = options.purpose ?? "rate_limit";
  const dailySalt = createHmac("sha256", secret).update(`ip-salt:v1:${day}`).digest();
  const digest = createHmac("sha256", dailySalt)
    .update(`${purpose}:${ip.trim().toLowerCase()}`)
    .digest("base64url");
  return `${day}.${digest}`;
}

/**
 * Best-effort client IP from proxy headers. Falls back to a constant, which
 * means unknown clients share a rate-limit bucket instead of bypassing it.
 */
export function getClientIp(headers: Headers): string {
  const forwarded = headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first.slice(0, 100);
  }
  const realIp = headers.get("x-real-ip")?.trim();
  if (realIp) return realIp.slice(0, 100);
  return "unknown";
}
