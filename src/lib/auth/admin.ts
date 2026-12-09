import "server-only";
import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { users } from "@/lib/db/schema";

export interface AdminUser {
  id: string;
  email: string;
  name: string | null;
  role: "admin" | "moderator";
}

/**
 * Server-side authorisation for admins.
 *
 * Deliberately does not trust the JWT's `role` claim: it re-reads the user row
 * so a demoted, deleted or non-admin account is rejected even if it holds a
 * validly signed session cookie. This is the single gate used by every admin
 * page, layout and server action.
 */
export async function getAdminUser(): Promise<AdminUser | null> {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return null;

  const rows = await db
    .select({ id: users.id, email: users.email, name: users.name, role: users.role })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);

  const user = rows[0];
  if (!user || user.role !== "admin") return null;

  return {
    id: user.id,
    email: user.email ?? "",
    name: user.name,
    role: user.role,
  };
}

/** Page/layout guard: redirects anonymous or non-admin visitors to login. */
export async function requireAdminPage(): Promise<AdminUser> {
  const user = await getAdminUser();
  if (!user) redirect("/admin/login?error=forbidden");
  return user;
}

export class AdminAuthorizationError extends Error {
  constructor(message = "Not authorized") {
    super(message);
    this.name = "AdminAuthorizationError";
  }
}

/** Server-action guard: throws so the action aborts before touching data. */
export async function requireAdminAction(): Promise<AdminUser> {
  const user = await getAdminUser();
  if (!user) throw new AdminAuthorizationError();
  return user;
}
