import Link from "next/link";
import { ModerationForm } from "@/components/admin/moderation-form";
import { FlagList, PriorityNote } from "@/components/admin/flag-badge";
import { MoodBadgeList } from "@/components/mood-chips";
import type { PendingLetter } from "@/lib/db/queries/moderation";
import { formatLetterDate } from "@/lib/letters/text";

export function QueueCard({ letter }: { letter: PendingLetter }) {
  return (
    <article className="paper p-5 sm:p-6">
      <header className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b border-line/70 pb-3">
        <h2 className="letter-to text-lg">
          To {letter.recipientLabel}
          {/[.!?]$/.test(letter.recipientLabel) ? "" : ","}
        </h2>
        <div className="flex items-center gap-3 text-xs text-ink-soft">
          {letter.reportCount > 0 ? (
            <span className="font-semibold text-accent-deep">
              {letter.reportCount} report{letter.reportCount === 1 ? "" : "s"}
            </span>
          ) : null}
          <time dateTime={letter.createdAt.toISOString()}>{formatLetterDate(letter.createdAt)}</time>
        </div>
      </header>

      <div className="letter-body mt-3 max-h-80 overflow-y-auto pr-1 text-[0.9375rem]">
        {letter.body}
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-3">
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

      <div className="mt-3 rounded-sm border border-line/80 bg-paper/60 p-3">
        <PriorityNote flags={letter.flags} />
        <FlagList flags={letter.flags} />
      </div>

      <ModerationForm letterId={letter.id} returnTo="/admin" />
    </article>
  );
}
