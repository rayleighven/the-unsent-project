import Link from "next/link";
import { ArrowRightIcon } from "@/components/icons";
import { MoodBadgeList } from "@/components/mood-chips";
import type { LetterCardData } from "@/lib/letters/feed";
import { excerpt, formatLetterDate } from "@/lib/letters/text";

interface LetterCardProps {
  letter: LetterCardData;
  /** First card may show more of the body to invite reading. */
  featured?: boolean;
}

/**
 * A letter rendered as a sheet of paper. The whole card is one link: a single
 * tab stop, a large touch target, and no nested interactive elements.
 * Letter content is rendered as plain text.
 */
export function LetterCard({ letter, featured = false }: LetterCardProps) {
  const preview = excerpt(letter.body, featured ? 420 : 260);

  return (
    <Link
      href={`/letters/${letter.id}`}
      className="paper group block p-5 no-underline transition-[transform,box-shadow] duration-150 hover:-translate-y-0.5 hover:shadow-[var(--shadow-lift)] sm:p-6"
    >
      <article>
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <h2 className="letter-to">
            To {letter.recipientLabel}
            {/[.!?]$/.test(letter.recipientLabel) ? "" : ","}
          </h2>
          <time dateTime={letter.createdAt.toISOString()} className="eyebrow shrink-0">
            {formatLetterDate(letter.createdAt)}
          </time>
        </div>

        <p
          className={`letter-body mt-3 ${
            featured ? "" : "line-clamp-6"
          }`}
        >
          {preview}
        </p>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-line/80 pt-3.5">
          <MoodBadgeList moods={letter.moodTags} />
          <span className="inline-flex items-center gap-1.5 text-sm font-medium text-accent transition-colors group-hover:text-accent-deep">
            Read the letter
            <ArrowRightIcon className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-0.5" />
          </span>
        </div>
      </article>
    </Link>
  );
}
