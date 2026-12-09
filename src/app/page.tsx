import type { Metadata } from "next";
import Link from "next/link";
import { ContentNote } from "@/components/content-note";
import { FeedToolbar } from "@/components/feed-toolbar";
import { ArrowLeftIcon, EnvelopeIcon } from "@/components/icons";
import { LetterCard } from "@/components/letter-card";
import { PageNotice } from "@/components/page-notice";
import { MOOD_LABELS } from "@/lib/letters/constants";
import { getFeedPage, parseFeedParams, type RawFeedParams } from "@/lib/letters/feed";
import { feedHref } from "@/lib/letters/hrefs";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Letters that were never sent",
  description:
    "Read anonymous letters that were written but never sent. Filter by feeling, search by topic, or open a random letter.",
  alternates: { canonical: "/" },
};

interface HomePageProps {
  searchParams: Promise<RawFeedParams & { notice?: string }>;
}

export default async function HomePage({ searchParams }: HomePageProps) {
  const params = await searchParams;
  const filters = parseFeedParams(params);
  const { letters, nextCursor } = await getFeedPage(filters);

  const hasFilters = Boolean(filters.search || filters.mood);
  const notice = typeof params.notice === "string" ? params.notice : undefined;

  return (
    <div className="mx-auto max-w-3xl px-4 pb-16 pt-10 sm:px-6 sm:pt-14">
      <header className="max-w-2xl">
        <p className="eyebrow">The reading room</p>
        <h1 className="mt-3 text-[2.1rem] leading-[1.08] sm:text-[3.25rem]">
          Letters that were never sent.
        </h1>
        <p className="mt-4 max-w-xl text-[0.9875rem] leading-relaxed text-ink-soft">
          Some things are easier to write than to say. These are anonymous notes from
          people who wrote them down anyway — a way of letting a feeling arrive somewhere,
          even if not at the person it was meant for.
        </p>
      </header>

      <div className="mt-7">
        <ContentNote />
      </div>

      <div className="mt-8">
        <FeedToolbar filters={filters} />
      </div>

      {notice === "empty" ? (
        <div className="mt-6">
          <PageNotice
            action={{ label: "Write the first one", href: "/submit" }}
          >
            The archive is quiet right now — there are no letters to open yet.
          </PageNotice>
        </div>
      ) : null}

      {notice === "under-review" ? (
        <div className="mt-6">
          <PageNotice tone="warning">
            Thank you for flagging that. The letter has been taken back to human review
            and is no longer on the feed.
          </PageNotice>
        </div>
      ) : null}

      {filters.search && letters.length > 0 ? (
        <div className="mt-7 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg text-ink">
            Letters mentioning <span className="italic">“{filters.search}”</span>
            {filters.mood ? <span className="text-ink-soft"> · </span> : null}
            {filters.mood ? (
              <span className="text-ink-soft">{MOOD_LABELS[filters.mood]}</span>
            ) : null}
          </h2>
          <Link href={feedHref()} className="text-sm font-medium text-accent hover:text-accent-deep">
            Clear search
          </Link>
        </div>
      ) : null}

      <section aria-label="Letters" className="mt-6">
        {letters.length === 0 ? (
          <div className="paper p-8 text-center sm:p-12">
            {hasFilters ? (
              <>
                <p className="font-serif text-xl text-ink">
                  {filters.search
                    ? `Nothing matches “${filters.search}”.`
                    : "Nothing here matches that feeling yet."}
                </p>
                <p className="prose-note mx-auto mt-2 max-w-sm">
                  Try a different feeling, or a single word you&apos;d expect to find
                  inside the letter.
                </p>
                <Link href={feedHref()} className="btn btn-secondary mt-5">
                  <ArrowLeftIcon className="h-4 w-4" />
                  Clear filters
                </Link>
              </>
            ) : (
              <>
                <p className="font-serif text-xl text-ink">The archive is quiet.</p>
                <p className="prose-note mx-auto mt-2 max-w-sm">
                  Every letter here was written by someone who decided not to send it.
                  You could be the first.
                </p>
                <Link href="/submit" className="btn btn-primary mt-5">
                  <EnvelopeIcon className="h-4 w-4" />
                  Write a letter
                </Link>
              </>
            )}
          </div>
        ) : (
          <ul className="space-y-4">
            {letters.map((letter, index) => (
              <li key={letter.id}>
                <LetterCard letter={letter} featured={index === 0 && !hasFilters} />
              </li>
            ))}
          </ul>
        )}
      </section>

      {nextCursor ? (
        <div className="mt-9 flex justify-center">
          <Link
            href={feedHref({
              q: filters.search,
              mood: filters.mood,
              cursor: nextCursor,
            })}
            className="btn btn-secondary"
          >
            Older letters
            <span aria-hidden="true">→</span>
          </Link>
        </div>
      ) : letters.length > 0 ? (
        <p className="prose-note mt-9 text-center">
          You&apos;ve reached the beginning of the archive.
        </p>
      ) : null}
    </div>
  );
}
