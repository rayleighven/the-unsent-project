import { requireAdminPage } from "@/lib/auth/admin";
import { getAuditLog } from "@/lib/db/queries/moderation";
import { ACTION_LABELS } from "@/lib/letters/status";
import { formatLetterDate } from "@/lib/letters/text";

export const dynamic = "force-dynamic";

export default async function AdminAuditPage() {
  await requireAdminPage();
  const entries = await getAuditLog();

  return (
    <section aria-labelledby="audit-heading" className="space-y-4">
      <div>
        <h2 id="audit-heading" className="font-serif text-xl">
          Audit log
        </h2>
        <p className="prose-note mt-1">
          Every moderation decision, newest first. Entries are written in the same
          statement that changes a letter, so no decision can go unlogged.
        </p>
      </div>

      {entries.length === 0 ? (
        <div className="rounded-sm border border-dashed border-line-strong bg-sheet/60 p-8 text-center">
          <p className="font-serif text-lg">No decisions yet.</p>
          <p className="prose-note mt-1">Approvals, rejections and removals will appear here.</p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-sm border border-line bg-sheet">
          <table className="w-full min-w-[40rem] border-collapse text-left text-sm">
            <caption className="sr-only">Moderation actions, most recent first</caption>
            <thead>
              <tr className="border-b border-line text-xs uppercase tracking-wide text-ink-soft">
                <th scope="col" className="px-4 py-3 font-semibold">
                  When
                </th>
                <th scope="col" className="px-4 py-3 font-semibold">
                  Action
                </th>
                <th scope="col" className="px-4 py-3 font-semibold">
                  Letter
                </th>
                <th scope="col" className="px-4 py-3 font-semibold">
                  Moderator
                </th>
                <th scope="col" className="px-4 py-3 font-semibold">
                  Note
                </th>
              </tr>
            </thead>
            <tbody>
              {entries.map((entry) => (
                <tr key={entry.id} className="border-b border-line/60 last:border-b-0">
                  <td className="whitespace-nowrap px-4 py-2.5 text-ink-soft">
                    <time dateTime={entry.createdAt.toISOString()}>
                      {formatLetterDate(entry.createdAt)}
                    </time>
                  </td>
                  <td className="whitespace-nowrap px-4 py-2.5 font-medium">
                    {ACTION_LABELS[entry.action]}
                  </td>
                  <td className="max-w-[14rem] px-4 py-2.5">
                    <span className="line-clamp-1">To {entry.recipientLabel}</span>
                  </td>
                  <td className="whitespace-nowrap px-4 py-2.5 text-ink-soft">
                    {entry.adminName ?? entry.adminEmail ?? "unknown"}
                  </td>
                  <td className="max-w-[18rem] px-4 py-2.5 text-ink-soft">
                    {entry.note ?? "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
