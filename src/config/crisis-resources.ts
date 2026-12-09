/**
 * CRISIS RESOURCES — SINGLE EDITABLE CONFIG.
 *
 * ─────────────────────────────────────────────────────────────────────────────
 *  EDIT BEFORE LAUNCH. The entries marked `verified: false` are PLACEHOLDERS:
 *  they contain no real phone numbers because inventing or guessing a crisis
 *  line is dangerous. Fill in the verified number, set `verified: true`, and
 *  the entry starts rendering on the submit success screen and the public
 *  resources page.
 *
 *  Entries with `verified: false` are never shown to visitors.
 * ─────────────────────────────────────────────────────────────────────────────
 *
 * The `findAHelpline` entry is a directory (not a phone number) and is safe to
 * show: it routes people to the current, correct local line for their country.
 */
export interface CrisisResource {
  region: string;
  name: string;
  /** Human-readable contact: a phone number, a short code, or a website. */
  contact: string;
  availability?: string;
  url?: string;
  /** Only verified contacts are rendered to visitors. */
  verified: boolean;
}

export const crisisResources = {
  heading: "If this letter is where you are right now",
  message:
    "You don't have to carry it alone, and you don't have to send this letter for it to matter. Reaching out to one person — a friend, a family member, a professional — is enough for tonight. If you are in immediate danger, contact your local emergency services.",
  resources: [
    {
      region: "Philippines",
      name: "National Center for Mental Health Crisis Hotline",
      contact: "[PLACEHOLDER — add the verified NCMH crisis line before launch]",
      availability: "Add verified availability",
      url: "https://ncmh.gov.ph",
      verified: false,
    },
    {
      region: "Philippines",
      name: "Hopeline Philippines",
      contact: "[PLACEHOLDER — add the verified Hopeline number before launch]",
      availability: "Add verified availability",
      url: "https://hopeline.com.ph",
      verified: false,
    },
    {
      region: "United States",
      name: "988 Suicide & Crisis Lifeline",
      contact: "[PLACEHOLDER — confirm the current national dialing code before launch]",
      availability: "24/7",
      url: "https://988lifeline.org",
      verified: false,
    },
    {
      region: "International",
      name: "Find a helpline in your country",
      contact: "findahelpline.com",
      availability: "Directory of vetted local helplines",
      url: "https://findahelpline.com",
      verified: true,
    },
  ] satisfies CrisisResource[],
} as const;

/** Resources that are safe to render (verified only). */
export const verifiedCrisisResources: CrisisResource[] = crisisResources.resources.filter(
  (resource) => resource.verified,
);
