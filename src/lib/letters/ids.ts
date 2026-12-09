import { z } from "zod";

const uuidSchema = z.uuid();

/** Untrusted route params are checked before they reach a `::uuid` cast. */
export function isUuid(value: string | undefined | null): value is string {
  return typeof value === "string" && uuidSchema.safeParse(value).success;
}
