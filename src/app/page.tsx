import Link from "next/link";

export default function HomePage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
      <p className="eyebrow">The reading room</p>
      <h1 className="mt-3 font-serif text-3xl leading-tight sm:text-4xl">
        Letters that were never sent
      </h1>
      <p className="mt-4 max-w-prose text-ink-soft">
        A quiet place for the things we wrote and kept to ourselves.
      </p>
      <Link href="/submit" className="btn btn-primary mt-8">
        Write a letter
      </Link>
    </div>
  );
}
