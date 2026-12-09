"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { hashDeleteToken } from "@/lib/crypto";
import { removeLetterByDeleteTokenHash } from "@/lib/db/queries/letters";
import { getHashedClientIp } from "@/lib/privacy/request";
import { rateLimit } from "@/lib/rate-limit";
import { deleteLetterSchema, readForm } from "@/lib/validation/letter";

/**
 * Remove a letter with the writer's token.
 *
 * The response is intentionally uniform: the page says the same thing whether
 * the token was wrong, already used, or belongs to a letter that has since been
 * moderated. Tokens are compared by hash only.
 */
export async function deleteLetterAction(formData: FormData): Promise<void> {
  const ipHash = await getHashedClientIp();
  const limited = await rateLimit(`delete:${ipHash}`, "delete");
  if (!limited.success) redirect("/delete?status=rate-limited");

  const parsed = deleteLetterSchema.safeParse(readForm(formData, ["token"]));
  if (!parsed.success) redirect("/delete?status=invalid");

  const removed = await removeLetterByDeleteTokenHash(hashDeleteToken(parsed.data.token));
  revalidatePath("/");
  redirect(removed ? "/delete?status=removed" : "/delete?status=invalid");
}
