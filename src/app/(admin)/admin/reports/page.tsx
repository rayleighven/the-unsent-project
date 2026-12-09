import Link from "next/link";
import { FlagList } from "@/components/admin/flag-badge";
import { ModerationForm } from "@/components/admin/moderation-form";
import { MoodBadgeList } from "@/components/mood-chips";
import { requireAdminPage } from "@/lib/auth/admin";
import { REPORT_REASON_LABELS } from "@/lib/letters/constants";
import { getReportedLetters } from "@/lib/db/queries/moderation";
import { formatLetterDate } from "@/lib/letters/text";

export const dynamic = "force-dynamic";

const statusLabels: Record<string, string> = {
  pending: "Pending review",
  approved: "Approved",
  rejected: "Rejected",
  removed: "Removed",
};

export default async function AdminReportsPage() {
  await requireAdminPage();
  const reported = await getReportedLetters();

  return (
    <section aria-labelledby="reports-heading" className="space-y-4">
      <div>
        <h2 id="reports-heading" className="font-serif text-xl">
          Reports
        </h2>
        <p className="prose-note mt-1">
          Three distinct reports automatically pull an approved letter back to the queue.
          Reports are shown newest first, grouped by letter.
        </p>
      </div>

      {reported.length === 0 ? (
        <div className="rounded-sm border border-dashed border-line-strong bg-sheet/60 p-8 text-center">
          <p className="font-serif text-lg">No reports yet.</p>
          <p className="prose-note mt-1">That is a good sign.</p>
        </div>
      ) : (
        <ul className="space-y-4">
          {reported.map(({ letter, reportCount, records }) => (
            <li key={letter.id}>
              <article className="paper p-5 sm:p-6">
                <header className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b border-line/70 pb-3">
                  <h3 className="letter-to text-lg">
                    To {letter.recipientLabel}
                    {/[.!?]$/.test(letter.recipientLabel) ? "" : ","}
                  </h3>
                  <div className="flex items-center gap-3 text-xs">
                    <span className="rounded-sm border border-line-strong px-2 py-0.5 font-medium">
                      {statusLabels[letter.status] ?? letter.status}
                    </span>
                    <span className="font-semibold text-accent-deep">
                      {reportCount} report{reportCount === 1 ? "" : "s"}
                    </span>
                  </div>
                </header>

                <div className="letter-body mt-3 max-h-56 overflow-y-auto pr-1 text-[0.9375rem]">
                  {letter.body}
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-3">
                  <MoodBadgeList moods={letter.moodTags} />
                  {letter.status === "approved" ? (
                    <Link
                      href={`/letters/${letter.id}`}
                      className="text-xs font-medium text-ink-soft underline decoration-line-strong underline-offset-2 hover:text-ink"
                    >
                      Public page
                    </Link>
                  ) : null}
                </div>

                <ol className="mt-4 space-y-2 border-t border-line/70 pt-3">
                  {records.map((record) => (
                    <li key={record.id} className="text-sm">
                      <div className="flex flex-wrap items-baseline gap-2">
                        <span className="font-medium">{REPORT_REASON_LABELS[record.reason]}</span>
                        <time
                          dateTime={record.createdAt.toISOString()}
                          className="text-xs text-ink-soft"
                        >
                          {formatLetterDate(record.createdAt)}
                        </time>
                      </div>
                      {record.note ? (
                        <p className="mt-0.5 whitespace-pre-line text-ink-soft">{record.note}</p>
                      ) : null}
                    </li>
                  ))}
                </ol>

                <div className="mt-3 rounded-sm border border-line/80 bg-paper/60 p-3">
                  <FlagList flags={letter.flags} />
                </div>

                <ModerationForm
                  letterId={letter.id}
                  returnTo="/admin/reports"
                  showApprove={letter.status !== "approved"}
                />
              </article>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
