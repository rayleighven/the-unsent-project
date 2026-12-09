import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { DrizzleAdapter } from "@auth/drizzle-adapter";
import { compare } from "bcryptjs";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { accounts, sessions, users, verificationTokens } from "@/lib/db/schema";
import { loginSchema } from "@/lib/validation/letter";

/**
 * Auth.js (v5) — admin sign-in only.
 *
 * There is no public registration: the only accounts that exist are the ones
 * the seed/provisioning script creates, and only `role = 'admin'` can
 * authenticate. Sessions are JWTs (8h) because the Neon HTTP driver has no
 * session-table-friendly transactions, and the role is re-checked against the
 * database on every admin request (see `lib/auth/admin.ts`) so a revoked
 * account cannot ride an old token.
 */
const DUMMY_HASH =
  "$2b$10$5upyMZI9JIBEW1W8Gj4xFOk/Cr4QOuwHd9nMJNcmnu25Uty47/6Uy";

export const { handlers, auth, signIn, signOut } = NextAuth({
  adapter: DrizzleAdapter(db, {
    usersTable: users,
    accountsTable: accounts,
    sessionsTable: sessions,
    verificationTokensTable: verificationTokens,
  }),
  session: {
    strategy: "jwt",
    maxAge: 60 * 60 * 8,
    updateAge: 60 * 30,
  },
  pages: {
    signIn: "/admin/login",
  },
  trustHost: true,
  providers: [
    Credentials({
      name: "Admin",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        const parsed = loginSchema.safeParse(credentials);
        if (!parsed.success) return null;

        const rows = await db
          .select({
            id: users.id,
            email: users.email,
            name: users.name,
            role: users.role,
            passwordHash: users.passwordHash,
          })
          .from(users)
          .where(eq(users.email, parsed.data.email))
          .limit(1);

        const user = rows[0];

        // Always run a bcrypt comparison, even for unknown accounts, so response
        // timing does not reveal which emails exist.
        const passwordMatches = await compare(
          parsed.data.password,
          user?.passwordHash ?? DUMMY_HASH,
        );

        if (!passwordMatches || !user?.passwordHash) return null;
        if (user.role !== "admin") return null;

        return {
          id: user.id,
          email: user.email,
          name: user.name,
          role: user.role,
        };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.sub = user.id;
        token.role = user.role ?? "moderator";
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        if (token.sub) session.user.id = token.sub;
        session.user.role = token.role ?? "moderator";
      }
      return session;
    },
  },
});
