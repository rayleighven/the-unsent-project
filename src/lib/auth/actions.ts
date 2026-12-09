"use server";

import { AuthError } from "next-auth";
import { redirect } from "next/navigation";
import { signIn, signOut } from "@/auth";
import { getHashedClientIp } from "@/lib/privacy/request";
import { rateLimit } from "@/lib/rate-limit";
import { loginSchema, readForm } from "@/lib/validation/letter";

/**
 * Admin sign-in. Progressive-enhancement friendly: a plain form POST works.
 * Rate limited per hashed IP before credentials are compared.
 */
export async function loginAction(formData: FormData): Promise<void> {
  const parsed = loginSchema.safeParse(readForm(formData, ["email", "password"]));
  if (!parsed.success) redirect("/admin/login?error=invalid");

  const ipHash = await getHashedClientIp();
  const limited = await rateLimit(`login:${ipHash}`, "adminLogin");
  if (!limited.success) redirect("/admin/login?error=rate-limited");

  try {
    await signIn("credentials", {
      email: parsed.data.email,
      password: parsed.data.password,
      redirectTo: "/admin",
    });
  } catch (error) {
    if (error instanceof AuthError) {
      redirect(
        `/admin/login?error=${error.type === "CredentialsSignin" ? "invalid" : "unavailable"}`,
      );
    }
    throw error;
  }
}

export async function logoutAction(): Promise<void> {
  await signOut({ redirectTo: "/" });
}
