import { NextResponse, type NextRequest } from "next/server";

/**
 * Strict, nonce-based Content Security Policy for HTML documents.
 *
 * Why middleware rather than `next.config.ts`: Next.js can only nonce its own
 * inline bootstrap scripts if it sees a CSP with a nonce on the request, and a
 * nonce has to be minted per request. `next.config.ts` still owns every static
 * security header (and the locked-down CSP for `/api/*`). "Strict" means no
 * `unsafe-inline` for scripts; inline styles are allowed because the design uses
 * a handful of inline CSS custom properties for mood colours.
 *
 * API routes are excluded from this matcher so they only receive the static
 * sandbox CSP from next.config.
 */
const isDev = process.env.NODE_ENV !== "production";

function createNonce(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function buildCsp(nonce: string): string {
  const directives = [
    "default-src 'self'",
    // `strict-dynamic` lets a nonced script load the Turnstile widget chunk.
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${
      isDev ? " 'unsafe-eval'" : ""
    } https://challenges.cloudflare.com`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self' data:",
    "connect-src 'self' https://challenges.cloudflare.com",
    "frame-src https://challenges.cloudflare.com",
    "media-src 'none'",
    "object-src 'none'",
    "worker-src 'self' blob:",
    "manifest-src 'self'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ];

  if (!isDev) directives.push("upgrade-insecure-requests");
  return directives.join("; ");
}

export function middleware(request: NextRequest): NextResponse {
  const nonce = createNonce();
  const csp = buildCsp(nonce);

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  // Next.js reads this header to stamp the nonce onto its own scripts.
  requestHeaders.set("content-security-policy", csp);

  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set("content-security-policy", csp);
  return response;
}

export const config = {
  matcher: [
    /*
     * Everything except static assets and API routes.
     * API responses never render HTML, and their CSP is set statically in
     * next.config.ts.
     */
    {
      source: "/((?!api|_next/static|_next/image|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|txt|xml)$).*)",
      missing: [{ type: "header", key: "next-router-prefetch" }],
    },
  ],
};
