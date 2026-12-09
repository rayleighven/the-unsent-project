import Link from "next/link";
import { EnvelopeIcon } from "@/components/icons";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-line/80 bg-paper/85 backdrop-blur-sm">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <Link
          href="/"
          className="group flex items-baseline gap-2 rounded-sm text-ink no-underline"
        >
          <span className="font-serif text-lg leading-none tracking-tight sm:text-xl">
            The Unsent Project
          </span>
        </Link>

        <nav aria-label="Primary" className="flex items-center gap-1 sm:gap-2">
          <Link
            href="/"
            className="hidden rounded-sm px-3 py-2 text-sm text-ink-soft no-underline transition-colors hover:text-ink sm:inline-flex"
          >
            Letters
          </Link>
          <Link
            href="/delete"
            className="hidden rounded-sm px-3 py-2 text-sm text-ink-soft no-underline transition-colors hover:text-ink sm:inline-flex"
          >
            Delete a letter
          </Link>
          <Link href="/submit" className="btn btn-primary text-sm">
            <EnvelopeIcon className="h-4 w-4" />
            Write a letter
          </Link>
        </nav>
      </div>
    </header>
  );
}
