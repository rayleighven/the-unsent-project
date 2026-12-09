"use client";

import Link from "next/link";
import { useEffect } from "react";

/**
 * Route-level error boundary. Deliberately shows no error details — a database
 * failure must not leak query fragments or letter content to the visitor.
 */
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // Digests are safe; messages can contain server internals.
    console.error("[page] render failed", error.digest ?? "no-digest");
  }, [error]);

  return (
    <div className="mx-auto max-w-xl px-4 pb-16 pt-16 text-center sm:px-6 sm:pt-24">
      <p className="eyebrow">Something interrupted</p>
      <h1 className="mt-3 font-serif text-3xl leading-tight sm:text-4xl">
        This page didn&apos;t open.
      </h1>
      <p className="prose-note mx-auto mt-3 max-w-md">
        Nothing you wrote was lost. Try again in a moment.
      </p>
      <div className="mt-7 flex flex-wrap justify-center gap-3">
        <button type="button" onClick={reset} className="btn btn-primary">
          Try again
        </button>
        <Link href="/" className="btn btn-secondary">
          Back to the letters
        </Link>
      </div>
    </div>
  );
}
