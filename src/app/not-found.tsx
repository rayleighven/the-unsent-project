import Link from "next/link";
import { EnvelopeIcon } from "@/components/icons";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-xl px-4 pb-16 pt-16 text-center sm:px-6 sm:pt-24">
      <p className="eyebrow">Nothing here</p>
      <h1 className="mt-3 font-serif text-3xl leading-tight sm:text-4xl">
        This letter isn&apos;t in the archive.
      </h1>
      <p className="prose-note mx-auto mt-3 max-w-md">
        It may still be waiting for review, or its writer may have taken it back.
      </p>
      <div className="mt-7 flex flex-wrap justify-center gap-3">
        <Link href="/" className="btn btn-secondary">
          Read other letters
        </Link>
        <Link href="/submit" className="btn btn-primary">
          <EnvelopeIcon className="h-4 w-4" />
          Write a letter
        </Link>
      </div>
    </div>
  );
}
