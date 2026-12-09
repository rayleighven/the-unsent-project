import type { Metadata } from "next";
import { SubmitLetterForm } from "@/components/submit-letter-form";
import { turnstileSiteKey } from "@/lib/public-env";

export const metadata: Metadata = {
  title: "Write a letter",
  description:
    "Write the letter you never sent. Anonymous, reviewed by a person, and deletable with a token you keep.",
  alternates: { canonical: "/submit" },
};

export default function SubmitPage() {
  return (
    <div className="mx-auto max-w-2xl px-4 pb-16 pt-10 sm:px-6 sm:pt-14">
      <header>
        <p className="eyebrow">Write</p>
        <h1 className="mt-3 text-[2rem] leading-[1.1] sm:text-[2.75rem]">
          Say the thing you didn&apos;t say.
        </h1>
        <p className="mt-4 text-[0.9875rem] leading-relaxed text-ink-soft">
          You don&apos;t need an account, and nobody will know it came from you. Write it
          once, honestly. It will be read by a person before it joins the archive.
        </p>
      </header>

      <div className="mt-8">
        <SubmitLetterForm turnstileSiteKey={turnstileSiteKey} />
      </div>
    </div>
  );
}
