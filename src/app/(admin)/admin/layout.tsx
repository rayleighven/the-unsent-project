import type { Metadata } from "next";
import Link from "next/link";
import { AdminNav } from "@/components/admin/admin-nav";
import { logoutAction } from "@/lib/auth/actions";
import { requireAdminPage } from "@/lib/auth/admin";

export const metadata: Metadata = {
  title: "Moderation",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

/**
 * Protected admin shell. `requireAdminPage` runs on the server for every admin
 * route below it — a missing/expired session or a non-admin role redirects to
 * the login page before any data is fetched.
 */
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const admin = await requireAdminPage();

  return (
    <div className="mx-auto max-w-5xl px-4 pb-16 pt-8 sm:px-6">
      <header className="flex flex-wrap items-start justify-between gap-4 border-b border-line pb-4">
        <div>
          <p className="eyebrow">The Unsent Project</p>
          <h1 className="font-serif text-2xl leading-tight">Moderation</h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm text-ink-soft">{admin.email}</span>
          <Link href="/" className="btn btn-quiet text-sm">
            View site
          </Link>
          <form action={logoutAction}>
            <button type="submit" className="btn btn-secondary text-sm">
              Sign out
            </button>
          </form>
        </div>
      </header>

      <div className="mt-4">
        <AdminNav />
      </div>

      <div className="mt-6">{children}</div>
    </div>
  );
}
