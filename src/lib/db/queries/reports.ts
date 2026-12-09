import "server-only";
import { sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { REPORT_PULL_THRESHOLD, type ReportReason } from "@/lib/letters/constants";
import type { LetterFlag } from "@/lib/moderation/flags";

export interface CreateReportInput {
  letterId: string;
  reason: ReportReason;
  note: string | undefined;
  reporterHash: string;
}

export interface CreateReportResult {
  /** False when this reporter already reported this letter. */
  inserted: boolean;
  /** Total distinct reports on the letter after this attempt. */
  total: number;
  /** True when this attempt moved the letter from approved back to pending. */
  pulled: boolean;
}

interface ReportRow extends Record<string, unknown> {
  inserted: number;
  total: number;
  pulled: number;
}

/**
 * Record a report and pull the letter from the feed at the threshold — in ONE
 * statement.
 *
 * The pooled Neon HTTP driver has no interactive transactions, so an
 * insert-then-count-then-update sequence could interleave with a concurrent
 * approval. A data-modifying CTE keeps the whole decision atomic:
 *
 *  - `inserted` dedupes via the unique (letter_id, reporter_hash) index.
 *  - `totals` sums the pre-statement count (invisible to the CTE snapshot)
 *    plus the row inserted by this statement.
 *  - `pulled` only updates when the letter is still approved and the threshold
 *    is met, and appends a flag so moderators can see why it disappeared.
 */
export async function createReport(
  input: CreateReportInput,
): Promise<CreateReportResult> {
  const thresholdFlag: LetterFlag = {
    code: "reports_threshold",
    label: `Pulled from the feed after ${REPORT_PULL_THRESHOLD} reports`,
    severity: "high",
    source: "reports",
  };

  const result = await db.execute<ReportRow>(sql`
    WITH inserted AS (
      INSERT INTO reports (letter_id, reason, note, reporter_hash)
      VALUES (
        ${input.letterId}::uuid,
        ${input.reason}::report_reason,
        ${input.note ?? null},
        ${input.reporterHash}
      )
      ON CONFLICT (letter_id, reporter_hash) DO NOTHING
      RETURNING id
    ),
    totals AS (
      SELECT (
        (SELECT count(*) FROM reports WHERE letter_id = ${input.letterId}::uuid)
        + (SELECT count(*) FROM inserted)
      )::int AS total
    ),
    pulled AS (
      UPDATE letters
      SET status = 'pending',
          flags = flags || ${JSON.stringify([thresholdFlag])}::jsonb
      WHERE id = ${input.letterId}::uuid
        AND status = 'approved'
        AND (SELECT total FROM totals) >= ${REPORT_PULL_THRESHOLD}
      RETURNING id
    )
    SELECT
      (SELECT count(*) FROM inserted)::int AS inserted,
      (SELECT total FROM totals)::int AS total,
      (SELECT count(*) FROM pulled)::int AS pulled
  `);

  const row = result.rows[0];
  return {
    inserted: Number(row?.inserted ?? 0) > 0,
    total: Number(row?.total ?? 0),
    pulled: Number(row?.pulled ?? 0) > 0,
  };
}

/** Whether a report can be accepted for this letter at all. */
export async function getLetterStatusForReport(
  letterId: string,
): Promise<"pending" | "approved" | "rejected" | "removed" | null> {
  const result = await db.execute<{ status: string }>(
    sql`SELECT status FROM letters WHERE id = ${letterId}::uuid LIMIT 1`,
  );
  const status = result.rows[0]?.status;
  if (status === "pending" || status === "approved" || status === "rejected" || status === "removed") {
    return status;
  }
  return null;
}
