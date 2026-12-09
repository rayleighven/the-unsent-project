import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeftIcon } from "@/components/icons";
import { MoodBadgeList } from "@/components/mood-chips";
import { PageNotice } from "@/components/page-notice";
import { ReportForm } from "@/components/report-form";
import { loadApprovedLetter } from "@/lib/letters/load";
import { isUuid } from "@/lib/letters/ids";
import { excerpt, formatLetterDate } from "@/lib/letters/text";
import { siteName } from "@/lib/site";

export const dynamic = "force-dynamic";

interface LetterPageProps {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ report?: string }>;
}

const REPORT_MESSAGES: Record<string, { tone: "info" | "warning"; text: string }> = {
  received: {
    tone: "info",
    text: "Thank you — your report is with the moderators now.",
  },
  duplicate: {
    tone: "info",
    text: "You've already reported this letter. It is with the moderators.",
  },
  invalid: {
    tone: "warning",
    text: "That report couldn't be sent. Choose a reason and try again.",
  },
  "rate-limited": {
    tone: "warning",
    text: "Too many reports in a short time. Please try again later.",
  },
  unavailable: {
    tone: "warning",
    text: "This letter isn't open for reports right now.",
  },
};

export async function generateMetadata({ params }: LetterPageProps): Promise<Metadata> {
  const { id } = await params;
  if (!isUuid(id)) return { title: "Letter not found", robots: { index: false, follow: false } };

  const letter = await loadApprovedLetter(id);
  if (!letter) return { title: "Letter not found", robots: { index: false, follow: false } };

  const title = `To ${letter.recipientLabel}`;
  const description = excerpt(letter.body, 155);

  return {
    title,
    description,
    alternates: { canonical: `/letters/${letter.id}` },
    openGraph: {
      type: "article",
      title: `${title} — ${siteName}`,
      description,
      url: `/letters/${letter.id}`,
      publishedTime: letter.createdAt.toISOString(),
      siteName,
    },
    twitter: {
      card: "summary_large_image",
      title: `${title} — ${siteName}`,
      description,
    },
  };
}

export default async function LetterPage({ params, searchParams }: LetterPageProps) {
  const { id } = await params;
  if (!isUuid(id)) notFound();

  const letter = await loadApprovedLetter(id);
  if (!letter) notFound();

  const { report } = await searchParams;
  const reportMessage = report ? REPORT_MESSAGES[report] : undefined;

  return (
    <div className="mx-auto max-w-2xl px-4 pb-16 pt-8 sm:px-6 sm:pt-12">
      <Link
        href="/"
        className="inline-flex items-center gap-1.5 rounded-sm text-sm font-medium text-ink-soft no-underline transition-colors hover:text-ink"
      >
        <ArrowLeftIcon className="h-4 w-4" />
        All letters
      </Link>

      {reportMessage ? (
        <div className="mt-5">
          <PageNotice tone={reportMessage.tone}>{reportMessage.text}</PageNotice>
        </div>
      ) : null}

      <article className="paper mt-5 p-6 sm:p-10">
        <header className="border-b border-line/80 pb-5">
          <p className="eyebrow">An unsent letter</p>
          <h1 className="letter-to mt-3 text-2xl sm:text-[1.75rem]">
            To {letter.recipientLabel}
            {/[.!?]$/.test(letter.recipientLabel) ? "" : ","}
          </h1>
        </header>

        <div className="letter-body mt-6 text-[1.0625rem] sm:text-lg">{letter.body}</div>

        <footer className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-line/80 pt-4">
          <MoodBadgeList moods={letter.moodTags} />
          <time
            dateTime={letter.createdAt.toISOString()}
            className="text-xs text-ink-soft"
          >
            Left here on {formatLetterDate(letter.createdAt)}
          </time>
        </footer>
      </article>

      <ReportForm letterId={letter.id} />

      <p className="prose-note mt-8">
        If this letter brought something up for you, you don&apos;t have to sit with it
        alone.{" "}
        <a
          href="https://findahelpline.com"
          className="link-underline"
          target="_blank"
          rel="noopener noreferrer nofollow"
        >
          Find a helpline in your country
        </a>
        .
      </p>
    </div>
  );
}
