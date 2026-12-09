import "server-only";
import { desc, eq, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { letters, moderationActions, reports, users } from "@/lib/db/schema";
import type { Letter } from "@/lib/db/schema";
import type { LetterStatus, ModerationActionType, ReportReason } from "@/lib/letters/constants";
import { ACTION_TARGET_STATUS } from "@/lib/letters/status";

export interface PendingLetter extends Letter {
  reportCount: number;
}

export interface ReportedLetter {
  letter: Letter;
  reportCount: number;
  records: Array<{
    id: string;
    reason: ReportReason;
    note: string | null;
    createdAt: Date;
  }>;
}

/**
 * Oldest first, with high-severity flags surfaced ahead of everything else — a
 * self-harm or sexual-content report should not wait behind a week of backlog.
 */
export async function getPendingLetters(limit = 100): Promise<PendingLetter[]> {
  const rows = await db
    .select({
      letter: letters,
      reportCount: sql<number>`(
        SELECT count(*) FROM ${reports} WHERE ${reports.letterId} = ${letters.id}
      )::int`,
    })
    .from(letters)
    .where(eq(letters.status, "pending"))
    .orderBy(desc(sql`jsonb_array_length(${letters.flags})`), letters.createdAt)
    .limit(limit);

  return rows
    .map(({ letter, reportCount }) => ({ ...letter, reportCount: Number(reportCount ?? 0) }))
    .sort((a, b) => {
      const aPriority = a.flags.some((flag) => flag.severity === "high") ? 0 : 1;
      const bPriority = b.flags.some((flag) => flag.severity === "high") ? 0 : 1;
      if (aPriority !== bPriority) return aPriority - bPriority;
      return a.createdAt.getTime() - b.createdAt.getTime();
    });
}

/** Reports grouped by letter, newest activity first. */
export async function getReportedLetters(limit = 200): Promise<ReportedLetter[]> {
  const rows = await db
    .select({ report: reports, letter: letters })
    .from(reports)
    .innerJoin(letters, eq(reports.letterId, letters.id))
    .orderBy(desc(reports.createdAt))
    .limit(limit);

  const grouped = new Map<string, ReportedLetter>();

  for (const row of rows) {
    const existing = grouped.get(row.letter.id);
    const record = {
      id: row.report.id,
      reason: row.report.reason,
      note: row.report.note,
      createdAt: row.report.createdAt,
    };

    if (existing) {
      existing.records.push(record);
      existing.reportCount += 1;
      continue;
    }

    grouped.set(row.letter.id, {
      letter: row.letter,
      reportCount: 1,
      records: [record],
    });
  }

  return [...grouped.values()];
}

export interface AuditEntry {
  id: string;
  action: ModerationActionType;
  note: string | null;
  createdAt: Date;
  letterId: string;
  recipientLabel: string;
  adminEmail: string | null;
  adminName: string | null;
}

export async function getAuditLog(limit = 100): Promise<AuditEntry[]> {
  const rows = await db
    .select({
      id: moderationActions.id,
      action: moderationActions.action,
      note: moderationActions.note,
      createdAt: moderationActions.createdAt,
      letterId: moderationActions.letterId,
      recipientLabel: letters.recipientLabel,
      adminEmail: users.email,
      adminName: users.name,
    })
    .from(moderationActions)
    .innerJoin(letters, eq(moderationActions.letterId, letters.id))
    .innerJoin(users, eq(moderationActions.adminId, users.id))
    .orderBy(desc(moderationActions.createdAt))
    .limit(limit);

  return rows.map((row) => ({
    ...row,
    adminEmail: row.adminEmail ?? null,
    adminName: row.adminName ?? null,
  }));
}

export interface AdminStats {
  pending: number;
  approved: number;
  rejected: number;
  removed: number;
  reports: number;
}

export async function getAdminStats(): Promise<AdminStats> {
  const [statusRows, reportRow] = await Promise.all([
    db
      .select({ status: letters.status, count: sql<number>`count(*)::int` })
      .from(letters)
      .groupBy(letters.status),
    db.execute<Record<string, unknown>>(sql`SELECT count(*)::int AS count FROM ${reports}`),
  ]);

  const stats: AdminStats = {
    pending: 0,
    approved: 0,
    rejected: 0,
    removed: 0,
    reports: Number(reportRow.rows[0]?.count ?? 0),
  };

  for (const row of statusRows) {
    stats[row.status] = Number(row.count ?? 0);
  }

  return stats;
}

export async function getLetterStatus(letterId: string): Promise<LetterStatus | null> {
  const rows = await db
    .select({ status: letters.status })
    .from(letters)
    .where(eq(letters.id, letterId))
    .limit(1);
  return rows[0]?.status ?? null;
}

export interface ApplyModerationActionInput {
  letterId: string;
  adminId: string;
  action: ModerationActionType;
  /** Status the moderator saw when they decided; guards against stale forms. */
  fromStatus: LetterStatus;
  note?: string;
}

export interface ApplyModerationActionResult {
  applied: boolean;
  status: LetterStatus;
}

/**
 * Apply a moderation action and write its audit entry atomically.
 *
 * The `WHERE status = fromStatus` guard is the optimistic-concurrency check:
 * two moderators clicking at once produce exactly one transition and exactly
 * one audit row. The audit insert is part of the same statement, so a decision
 * can never be applied without being logged.
 */
export async function applyModerationAction(
  input: ApplyModerationActionInput,
): Promise<ApplyModerationActionResult> {
  const target = ACTION_TARGET_STATUS[input.action];

  const result = await db.execute<{ id: string }>(sql`
    WITH updated AS (
      UPDATE letters
      SET status = ${target}::letter_status,
          approved_at = CASE
            WHEN ${target} = 'approved' THEN now()
            ELSE approved_at
          END
      WHERE id = ${input.letterId}::uuid
        AND status = ${input.fromStatus}::letter_status
      RETURNING id
    )
    INSERT INTO moderation_actions (letter_id, admin_id, action, note)
    SELECT id, ${input.adminId}::uuid, ${input.action}::moderation_action_type, ${input.note ?? null}
    FROM updated
    RETURNING id
  `);

  return { applied: result.rows.length > 0, status: target };
}
