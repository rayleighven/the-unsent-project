import type { NextConfig } from "next";

/**
 * Baseline security headers.
 *
 * The strict, nonce-based Content-Security-Policy for HTML documents is emitted
 * by `src/middleware.ts`: a nonce can only be minted per request, and Next.js
 * needs it at render time so it can stamp its own inline bootstrap scripts.
 * Static config headers cannot do that, so `next.config.ts` owns every header
 * that does not need a per-request value and enforces a locked-down CSP for the
 * JSON/API surface (which never renders HTML).
 */
const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()",
  },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  { key: "Cross-Origin-Resource-Policy", value: "same-origin" },
  { key: "X-DNS-Prefetch-Control", value: "off" },
  {
    key: "Strict-Transport-Security",
    value: "max-age=63072000; includeSubDomains; preload",
  },
];

const apiCsp = [
  "default-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
  "frame-ancestors 'none'",
  "sandbox",
].join("; ");

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // Keeps local previews on 127.0.0.1 from tripping the dev cross-origin warning.
  allowedDevOrigins: ["127.0.0.1", "localhost"],
  async headers() {
    return [
      {
        source: "/:path*",
        headers: securityHeaders,
      },
      {
        // API routes only: no HTML, so a maximal CSP is safe here.
        source: "/api/:path*",
        headers: [{ key: "Content-Security-Policy", value: apiCsp }],
      },
    ];
  },
};

export default nextConfig;
