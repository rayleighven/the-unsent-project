"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getAdminUser } from "@/lib/auth/admin";
import {
  applyModerationAction,
  getLetterStatus,
} from "@/lib/db/queries/moderation";
import { canTransition, targetStatusForAction } from "@/lib/letters/status";
import { adminModerationSchema, readForm } from "@/lib/validation/letter";

const ALLOWED_RETURN_PATHS = new Set(["/admin", "/admin/reports"]);

/** Only known admin paths are accepted as redirect targets (no open redirect). */
function safeReturnPath(raw: unknown): string {
  return typeof raw === "string" && ALLOWED_RETURN_PATHS.has(raw) ? raw : "/admin";
}

/**
 * Approve / reject / remove a letter.
 *
 * Authorisation is re-checked here — never inherited from the layout or the UI.
 * Optimistic concurrency: the client sends the status it rendered, and the
 * database update only applies while the letter still has that status, so two
 * moderators cannot silently overwrite each other.
 */
export async function moderateLetterAction(formData: FormData): Promise<void> {
  const admin = await getAdminUser();
  if (!admin) redirect("/admin/login?error=forbidden");

  const returnTo = safeReturnPath(formData.get("returnTo"));
  const parsed = adminModerationSchema.safeParse(
    readForm(formData, ["letterId", "action", "note", "returnTo"]),
  );

  if (!parsed.success) redirect(`${returnTo}?notice=invalid`);
  const { letterId, action, note } = parsed.data;

  const currentStatus = await getLetterStatus(letterId);
  if (!currentStatus) redirect(`${returnTo}?notice=missing`);

  const targetStatus = targetStatusForAction(action);
  if (!canTransition(currentStatus, targetStatus)) {
    redirect(`${returnTo}?notice=stale`);
  }

  const result = await applyModerationAction({
    letterId,
    adminId: admin.id,
    action,
    fromStatus: currentStatus,
    note,
  });

  if (!result.applied) redirect(`${returnTo}?notice=stale`);

  revalidatePath("/");
  revalidatePath("/admin");
  revalidatePath("/admin/reports");
  revalidatePath("/admin/audit");
  revalidatePath(`/letters/${letterId}`);

  redirect(`${returnTo}?notice=${action}`);
}
