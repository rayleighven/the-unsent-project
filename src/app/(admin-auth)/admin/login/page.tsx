import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { loginAction } from "@/lib/auth/actions";

export const metadata: Metadata = {
  title: "Moderator sign in",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

const ERROR_MESSAGES: Record<string, string> = {
  invalid: "That email and password don't match an admin account.",
  "rate-limited": "Too many attempts. Wait a few minutes and try again.",
  unavailable: "Sign-in is temporarily unavailable. Please try again.",
  forbidden: "Sign in with an admin account to open moderation.",
};

interface LoginPageProps {
  searchParams: Promise<{ error?: string }>;
}

export default async function AdminLoginPage({ searchParams }: LoginPageProps) {
  const session = await auth();
  if (session?.user) redirect("/admin");

  const { error } = await searchParams;
  const errorMessage = error ? ERROR_MESSAGES[error] : undefined;

  return (
    <div className="mx-auto flex max-w-md flex-col px-4 pb-16 pt-12 sm:px-6 sm:pt-20">
      <header>
        <p className="eyebrow">Private entrance</p>
        <h1 className="mt-3 font-serif text-3xl leading-tight">Moderator sign in</h1>
        <p className="prose-note mt-3">
          This area is for the people who read letters before they are published.
        </p>
      </header>

      {errorMessage ? (
        <div className="notice notice-warn mt-6" role="alert">
          {errorMessage}
        </div>
      ) : null}

      <form action={loginAction} className="mt-7 space-y-5 rounded-sm border border-line bg-sheet p-6 sm:p-7">
        <div>
          <label htmlFor="email" className="field-label">
            Email
          </label>
          <input
            id="email"
            name="email"
            type="email"
            autoComplete="username"
            required
            className="field-input"
          />
        </div>

        <div>
          <label htmlFor="password" className="field-label">
            Password
          </label>
          <input
            id="password"
            name="password"
            type="password"
            autoComplete="current-password"
            required
            className="field-input"
          />
        </div>

        <button type="submit" className="btn btn-primary w-full">
          Sign in
        </button>
      </form>

      <p className="prose-note mt-6">
        Not a moderator?{" "}
        <Link href="/" className="link-underline">
          Return to the letters
        </Link>
        .
      </p>
    </div>
  );
}
