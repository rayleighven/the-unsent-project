"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createReport, getLetterStatusForReport } from "@/lib/db/queries/reports";
import { getHashedClientIp } from "@/lib/privacy/request";
import { rateLimit } from "@/lib/rate-limit";
import { reportLetterSchema, readForm } from "@/lib/validation/letter";

/**
 * Report a letter.
 *
 * Reports are de-duplicated per hashed reporter, and the third distinct report
 * atomically pulls an approved letter back to `pending` (see
 * `createReport`). The reporter is redirected by outcome so the UI can respond
 * without any client JavaScript.
 */
export async function reportLetterAction(formData: FormData): Promise<void> {
  const parsed = reportLetterSchema.safeParse(
    readForm(formData, ["letterId", "reason", "note"]),
  );

  if (!parsed.success) {
    const letterId = String(formData.get("letterId") ?? "");
    redirect(
      /^[0-9a-f-]{36}$/i.test(letterId)
        ? `/letters/${letterId}?report=invalid`
        : "/?notice=empty",
    );
  }

  const { letterId, reason, note } = parsed.data;

  const reporterHash = await getHashedClientIp("reporter");
  const rateKey = await getHashedClientIp();

  const limited = await rateLimit(`report:${rateKey}`, "report");
  if (!limited.success) redirect(`/letters/${letterId}?report=rate-limited`);

  const status = await getLetterStatusForReport(letterId);
  if (status !== "approved") redirect(`/letters/${letterId}?report=unavailable`);

  const result = await createReport({ letterId, reason, note, reporterHash });

  revalidatePath("/");
  revalidatePath(`/letters/${letterId}`);

  if (result.pulled) redirect("/?notice=under-review");
  redirect(`/letters/${letterId}?report=${result.inserted ? "received" : "duplicate"}`);
}
