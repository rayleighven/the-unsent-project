/**
 * Canonical site identity for metadata, Open Graph tags and canonical URLs.
 * Server-only by usage (layout / metadata), no secrets involved.
 */

const explicitUrl = process.env.NEXT_PUBLIC_SITE_URL?.trim();
const vercelUrl =
  process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim() ?? process.env.VERCEL_URL?.trim();

export const siteUrl = (() => {
  const raw = explicitUrl || (vercelUrl ? `https://${vercelUrl}` : "http://localhost:3000");
  try {
    return new URL(raw);
  } catch {
    return new URL("http://localhost:3000");
  }
})();

export const siteName = "The Unsent Project";

export const siteDescription =
  "An anonymous archive of letters that were written but never sent. Read them, add one of your own, and let a feeling finally arrive somewhere.";
