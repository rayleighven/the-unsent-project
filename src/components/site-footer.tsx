import Link from "next/link";

export function SiteFooter() {
  return (
    <footer className="mt-20 border-t border-line/80">
      <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
          <div className="max-w-md space-y-2">
            <p className="font-serif text-base text-ink">The Unsent Project</p>
            <p className="prose-note">
              Every letter is read by a person before it appears. No accounts, no names, no
              stored IP addresses — only the words you choose to leave.
            </p>
          </div>

          <nav aria-label="Footer" className="flex flex-col gap-2 text-sm">
            <Link href="/" className="link-underline w-fit">
              Read letters
            </Link>
            <Link href="/submit" className="link-underline w-fit">
              Write a letter
            </Link>
            <Link href="/delete" className="link-underline w-fit">
              Delete a letter
            </Link>
          </nav>
        </div>

        <p className="prose-note mt-8 max-w-xl">
          If a letter here brings up something heavy, you deserve support. Find a local
          helpline at{" "}
          <a
            href="https://findahelpline.com"
            className="link-underline"
            rel="noopener noreferrer nofollow"
            target="_blank"
          >
            findahelpline.com
          </a>
          .
        </p>
      </div>
    </footer>
  );
}
