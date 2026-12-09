import { QueueCard } from "@/components/admin/queue-card";
import { PageNotice } from "@/components/page-notice";
import { requireAdminPage } from "@/lib/auth/admin";
import { getAdminStats, getPendingLetters } from "@/lib/db/queries/moderation";

export const dynamic = "force-dynamic";

const NOTICES: Record<string, string> = {
  approve: "Letter approved and published to the feed.",
  reject: "Letter rejected. It will not appear publicly.",
  remove: "Letter removed.",
  invalid: "That action was incomplete. Nothing changed.",
  missing: "That letter no longer exists.",
  stale:
    "Another moderator already changed this letter. Nothing was overwritten — reload to see the current state.",
};

interface AdminPageProps {
  searchParams: Promise<{ notice?: string }>;
}

export default async function AdminQueuePage({ searchParams }: AdminPageProps) {
  // Re-checked per route, not just in the layout: layouts and pages render in
  // parallel, so the page must refuse before it fetches anything.
  await requireAdminPage();

  const [{ notice }, pending, stats] = await Promise.all([
    searchParams,
    getPendingLetters(),
    getAdminStats(),
  ]);

  const noticeText = notice ? NOTICES[notice] : undefined;

  return (
    <div className="space-y-6">
      {noticeText ? (
        <PageNotice tone={notice === "stale" || notice === "invalid" ? "warning" : "info"}>
          {noticeText}
        </PageNotice>
      ) : null}

      <section aria-labelledby="stats-heading">
        <h2 id="stats-heading" className="sr-only">
          Overview
        </h2>
        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            { label: "Pending", value: stats.pending },
            { label: "Approved", value: stats.approved },
            { label: "Reports", value: stats.reports },
            { label: "Removed", value: stats.removed },
          ].map((item) => (
            <div key={item.label} className="rounded-sm border border-line bg-sheet px-4 py-3">
              <dt className="eyebrow">{item.label}</dt>
              <dd className="mt-1 font-serif text-2xl tabular-nums">{item.value}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section aria-labelledby="queue-heading">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="queue-heading" className="font-serif text-xl">
            Pending review
          </h2>
          <p className="text-sm text-ink-soft">
            Priority flags first · {pending.length} {pending.length === 1 ? "letter" : "letters"}
          </p>
        </div>

        <p className="prose-note mt-1">
          Automated checks only flag; every letter waits for a person. High-severity flags
          are listed first.
        </p>

        {pending.length === 0 ? (
          <div className="mt-4 rounded-sm border border-dashed border-line-strong bg-sheet/60 p-8 text-center">
            <p className="font-serif text-lg">The queue is empty.</p>
            <p className="prose-note mt-1">New letters will appear here for review.</p>
          </div>
        ) : (
          <ul className="mt-4 space-y-4">
            {pending.map((letter) => (
              <li key={letter.id}>
                <QueueCard letter={letter} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
