import { createHash, randomBytes } from "node:crypto";

/**
 * Delete tokens are 256 bits of randomness, shown to the writer exactly once.
 * Only their SHA-256 digest is stored, so a database leak does not grant
 * deletion rights over anyone's letter.
 */
const DELETE_TOKEN_BYTES = 32;

export function createDeleteToken(): string {
  return randomBytes(DELETE_TOKEN_BYTES).toString("base64url");
}

export function hashDeleteToken(token: string): string {
  return createHash("sha256").update(token, "utf8").digest("hex");
}

/** A constant, non-secret digest used for dummy comparisons in auth flows. */
export function hashConstant(value: string): string {
  return createHash("sha256").update(value, "utf8").digest("hex");
}
