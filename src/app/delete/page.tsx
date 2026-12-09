import type { Metadata } from "next";
import Link from "next/link";
import { PageNotice } from "@/components/page-notice";
import { deleteLetterAction } from "@/lib/actions/delete-letter";

export const metadata: Metadata = {
  title: "Delete a letter",
  description: "Remove a letter you submitted, using the delete token you saved.",
  robots: { index: false, follow: false },
};

const STATUS_MESSAGES: Record<string, { tone: "info" | "warning"; text: string }> = {
  removed: {
    tone: "info",
    text: "Your letter has been removed from the site. Thank you for trusting us with it.",
  },
  invalid: {
    tone: "warning",
    text: "We couldn't match that token to a letter that can still be removed. Check that you pasted the whole token.",
  },
  "rate-limited": {
    tone: "warning",
    text: "Too many attempts in a short time. Please try again later.",
  },
};

interface DeletePageProps {
  searchParams: Promise<{ status?: string }>;
}

export default async function DeletePage({ searchParams }: DeletePageProps) {
  const { status } = await searchParams;
  const message = status ? STATUS_MESSAGES[status] : undefined;

  return (
    <div className="mx-auto max-w-xl px-4 pb-16 pt-10 sm:px-6 sm:pt-14">
      <header>
        <p className="eyebrow">Remove</p>
        <h1 className="mt-3 text-[2rem] leading-[1.1] sm:text-[2.5rem]">
          Take a letter back.
        </h1>
        <p className="mt-4 text-[0.9875rem] leading-relaxed text-ink-soft">
          When you sent your letter, you were given a delete token. Paste it here and the
          letter will be removed from the site. We only store a hash of the token, so we
          cannot look it up for you.
        </p>
      </header>

      {message ? (
        <div className="mt-6">
          <PageNotice tone={message.tone}>{message.text}</PageNotice>
        </div>
      ) : null}

      <form action={deleteLetterAction} className="paper mt-8 space-y-5 p-6 sm:p-8">
        <div>
          <label htmlFor="token" className="field-label">
            Delete token
          </label>
          <input
            id="token"
            name="token"
            type="text"
            required
            autoComplete="off"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            placeholder="Paste the token you saved"
            className="field-input font-mono text-sm"
            aria-describedby="token-help"
          />
          <p id="token-help" className="field-help">
            It looks like a long mix of letters, numbers, dashes and underscores.
          </p>
        </div>
        <button type="submit" className="btn btn-primary">
          Remove my letter
        </button>
      </form>

      <p className="prose-note mt-6">
        Didn&apos;t save the token? We can&apos;t remove the letter on your behalf. You can
        still{" "}
        <Link href="/" className="link-underline">
          read the archive
        </Link>{" "}
        or{" "}
        <Link href="/submit" className="link-underline">
          write something new
        </Link>
        .
      </p>
    </div>
  );
}
