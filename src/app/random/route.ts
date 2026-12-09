import { NextResponse } from "next/server";
import { pickRandomApprovedLetter } from "@/lib/letters/random";

export const dynamic = "force-dynamic";

/**
 * Random letter redirector. A 302 to the letter page keeps the URL shareable
 * and needs no client JavaScript; an empty archive redirects to the feed with a
 * friendly notice instead of a 404.
 */
export async function GET(request: Request) {
  const letter = await pickRandomApprovedLetter();
  const target = letter
    ? new URL(`/letters/${letter.id}`, request.url)
    : new URL("/?notice=empty", request.url);

  return NextResponse.redirect(target, {
    status: 302,
    headers: { "cache-control": "no-store" },
  });
}
