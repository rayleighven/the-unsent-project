/**
 * Seed script — clearly fictional sample letters + one admin account.
 *
 * Usage:
 *   pnpm seed
 *
 * It is idempotent: the sample letters use fixed UUIDs and are replaced on
 * every run. The admin account is upserted from ADMIN_EMAIL/ADMIN_PASSWORD.
 *
 * Never run this against a production database unless you mean to:
 *   NODE_ENV=production ALLOW_PRODUCTION_SEED=1 pnpm seed
 */
import { loadEnvConfig } from "@next/env";

loadEnvConfig(process.cwd());

import { randomUUID } from "node:crypto";
import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import { hash } from "bcryptjs";
import { eq, inArray } from "drizzle-orm";
import {
  letters,
  moderationActions,
  reports,
  users,
  type NewLetter,
} from "../src/lib/db/schema";
import { hashDeleteToken } from "../src/lib/crypto";
import type { Mood } from "../src/lib/letters/constants";
import type { LetterFlag } from "../src/lib/moderation/flags";

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) {
  console.error("DATABASE_URL is not set. Copy .env.example to .env.local first.");
  process.exit(1);
}

if (process.env.NODE_ENV === "production" && process.env.ALLOW_PRODUCTION_SEED !== "1") {
  console.error(
    "Refusing to seed a production database. Re-run with ALLOW_PRODUCTION_SEED=1 if that is really what you want.",
  );
  process.exit(1);
}

const db = drizzle(neon(databaseUrl));

const ADMIN_EMAIL = (process.env.ADMIN_EMAIL ?? "admin@example.com").trim().toLowerCase();
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD ?? "";
const ADMIN_NAME = process.env.ADMIN_NAME ?? "Site admin";

if (ADMIN_PASSWORD.length < 12) {
  console.error(
    "ADMIN_PASSWORD must be at least 12 characters. Set it in .env.local before seeding.",
  );
  process.exit(1);
}

const now = Date.now();
const day = 86_400_000;
const daysAgo = (days: number) => new Date(now - days * day);

const SEED_ADMIN_ID = "00000000-0000-4000-8000-00000000ad01";

const LETTER_IDS = {
  approvedGrief: "aaaaaaaa-0000-4000-8000-000000000001",
  approvedLove: "aaaaaaaa-0000-4000-8000-000000000002",
  approvedHope: "aaaaaaaa-0000-4000-8000-000000000003",
  approvedRegret: "aaaaaaaa-0000-4000-8000-000000000004",
  approvedGratitude: "aaaaaaaa-0000-4000-8000-000000000005",
  approvedAnger: "aaaaaaaa-0000-4000-8000-000000000006",
  pendingFlagged: "aaaaaaaa-0000-4000-8000-000000000007",
  pendingClean: "aaaaaaaa-0000-4000-8000-000000000008",
  rejected: "aaaaaaaa-0000-4000-8000-000000000009",
  removed: "aaaaaaaa-0000-4000-8000-000000000010",
  reported: "aaaaaaaa-0000-4000-8000-000000000011",
  pulledByReports: "aaaaaaaa-0000-4000-8000-000000000012",
} as const;

const sampleFlags: Record<string, LetterFlag[]> = {
  pendingFlagged: [
    {
      code: "self_harm",
      label: "Possible self-harm — review first",
      severity: "high",
      source: "self_harm",
      count: 2,
    },
    {
      code: "pii_phone",
      label: "Possible phone number",
      severity: "medium",
      source: "pii",
      count: 1,
    },
  ],
  pendingClean: [],
  rejected: [
    { code: "openai_hate", label: "Hate", severity: "high", source: "openai" },
  ],
  pulledByReports: [
    {
      code: "reports_threshold",
      label: "Pulled from the feed after 3 reports",
      severity: "high",
      source: "reports",
    },
  ],
};

function sampleLetter(
  id: string,
  recipientLabel: string,
  body: string,
  moodTags: Mood[],
  status: NewLetter["status"],
  createdAt: Date,
  flags: LetterFlag[] = [],
): NewLetter {
  return {
    id,
    recipientLabel,
    body,
    moodTags,
    status,
    flags,
    deleteTokenHash: hashDeleteToken(randomUUID()),
    createdAt,
    approvedAt: status === "approved" ? createdAt : null,
  };
}

const SAMPLE_LETTERS: NewLetter[] = [
  sampleLetter(
    LETTER_IDS.approvedGrief,
    "my best friend, who died in March",
    "The mango tree is fruiting again. I didn't know it did that. You would have made a joke about how I never noticed anything that wasn't on fire.\n\nI still set out two cups sometimes. I know. I keep doing it.\n\nThank you for the eleven years. I would do them again, even knowing the ending.",
    ["grief", "gratitude"],
    "approved",
    daysAgo(2),
  ),
  sampleLetter(
    LETTER_IDS.approvedLove,
    "the version of me who stayed",
    "I keep thinking about the afternoon you asked me to stay and I said I had somewhere to be. I didn't. I just didn't know how to be loved without feeling like I owed something back.\n\nI have a life now that would look small to you. I like it. I make coffee, I water the plant you gave me, I answer the phone when my sister calls. None of it is the life we planned, and I am not sorry anymore.",
    ["regret", "forgiveness"],
    "approved",
    daysAgo(4),
  ),
  sampleLetter(
    LETTER_IDS.approvedHope,
    "whoever I become",
    "If you are reading this years from now and things are good: please don't forget how hard it was to believe they could be. If things are not good: remember that this letter exists, which means you have been hopeful before.",
    ["hope"],
    "approved",
    daysAgo(7),
  ),
  sampleLetter(
    LETTER_IDS.approvedRegret,
    "the girl at the bus stop",
    "You were reading a book I loved and I wanted to tell you, and then the bus came, and then it was four years later. I hope you're well. I hope you finished it.",
    ["longing", "regret"],
    "approved",
    daysAgo(10),
  ),
  sampleLetter(
    LETTER_IDS.approvedGratitude,
    "my mother, before the diagnosis",
    "You taught me how to fold a fitted sheet and how to leave a room without apologising for taking up space. I used both today. I wanted you to know that the small things took.",
    ["gratitude", "love"],
    "approved",
    daysAgo(13),
  ),
  sampleLetter(
    LETTER_IDS.approvedAnger,
    "the manager who said I was too much",
    "You were wrong, and I spent two years believing you. I'm writing this to put the anger somewhere other than my body. It is not mine to carry anymore. It's yours now, and I'm leaving it here.",
    ["anger", "forgiveness"],
    "approved",
    daysAgo(18),
  ),
  sampleLetter(
    LETTER_IDS.pendingFlagged,
    "someone I hurt",
    "I keep thinking about that night and I want to die every time it comes back. I don't know how to say sorry in a way that lands. Call me on 0917 555 0123 if you ever want to talk.",
    ["regret"],
    "pending",
    daysAgo(1),
    sampleFlags.pendingFlagged,
  ),
  sampleLetter(
    LETTER_IDS.pendingClean,
    "you",
    "I wrote this in the parking lot with the engine running. I'm not going to send it, but I needed it to exist somewhere outside my head.",
    ["longing"],
    "pending",
    daysAgo(0),
    sampleFlags.pendingClean,
  ),
  sampleLetter(
    LETTER_IDS.rejected,
    "the group chat",
    "This sample letter exists to demonstrate the rejected state in the moderation queue. It is deliberately flagged and deliberately not published.",
    ["anger"],
    "rejected",
    daysAgo(6),
    sampleFlags.rejected,
  ),
  sampleLetter(
    LETTER_IDS.removed,
    "my old landlord",
    "This sample letter demonstrates the removed state: a writer deleted it with their token, or a moderator removed it. It never appears in the public feed.",
    ["anger"],
    "removed",
    daysAgo(11),
  ),
  sampleLetter(
    LETTER_IDS.reported,
    "the person who cut me off in traffic",
    "This sample letter exists so the reports view has something to show. It carries two reports and stays approved: the threshold is three.",
    ["anger", "regret"],
    "approved",
    daysAgo(3),
  ),
  sampleLetter(
    LETTER_IDS.pulledByReports,
    "a stranger on the internet",
    "This sample letter was approved, then pulled back to review automatically by three reports. It shows what the queue looks like after the threshold is reached.",
    ["anger"],
    "pending",
    daysAgo(5),
    sampleFlags.pulledByReports,
  ),
];

function sampleReportId(index: number): string {
  return `bbbbbbbb-0000-4000-8000-${String(index).padStart(12, "0")}`;
}

async function main(): Promise<void> {
  console.info("Seeding The Unsent Project…");

  const passwordHash = await hash(ADMIN_PASSWORD, 12);

  const existingAdmin = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, ADMIN_EMAIL))
    .limit(1);

  const adminId = existingAdmin[0]?.id ?? SEED_ADMIN_ID;

  if (existingAdmin[0]) {
    await db
      .update(users)
      .set({ name: ADMIN_NAME, role: "admin", passwordHash })
      .where(eq(users.id, adminId));
  } else {
    await db.insert(users).values({
      id: adminId,
      name: ADMIN_NAME,
      email: ADMIN_EMAIL,
      role: "admin",
      passwordHash,
    });
  }

  const allIds = Object.values(LETTER_IDS);

  // Remove previous seed data (cascades reports/actions) so the script is
  // idempotent without touching letters real people wrote.
  await db.delete(moderationActions).where(inArray(moderationActions.letterId, allIds));
  await db.delete(reports).where(inArray(reports.letterId, allIds));
  await db.delete(letters).where(inArray(letters.id, allIds));

  await db.insert(letters).values(SAMPLE_LETTERS);

  await db.insert(reports).values([
    {
      id: sampleReportId(1),
      letterId: LETTER_IDS.reported,
      reason: "harassment",
      note: "Sample report: reads as targeted at a real person.",
      reporterHash: "seed-reporter-1",
      createdAt: daysAgo(2),
    },
    {
      id: sampleReportId(2),
      letterId: LETTER_IDS.reported,
      reason: "other",
      note: "Sample report: second distinct reporter.",
      reporterHash: "seed-reporter-2",
      createdAt: daysAgo(1),
    },
    {
      id: sampleReportId(3),
      letterId: LETTER_IDS.pulledByReports,
      reason: "hate_speech",
      note: "Sample report for the auto-pull demonstration.",
      reporterHash: "seed-reporter-1",
      createdAt: daysAgo(4),
    },
    {
      id: sampleReportId(4),
      letterId: LETTER_IDS.pulledByReports,
      reason: "harassment",
      note: "Sample report for the auto-pull demonstration.",
      reporterHash: "seed-reporter-2",
      createdAt: daysAgo(4),
    },
    {
      id: sampleReportId(5),
      letterId: LETTER_IDS.pulledByReports,
      reason: "personal_information",
      note: "Sample report for the auto-pull demonstration.",
      reporterHash: "seed-reporter-3",
      createdAt: daysAgo(3),
    },
  ]);

  await db.insert(moderationActions).values([
    {
      letterId: LETTER_IDS.rejected,
      adminId,
      action: "reject",
      note: "Sample audit entry: rejected because it targets a named person.",
      createdAt: daysAgo(5),
    },
    {
      letterId: LETTER_IDS.approvedGrief,
      adminId,
      action: "approve",
      note: "Sample audit entry: approved.",
      createdAt: daysAgo(2),
    },
  ]);

  const counts = await db
    .select({ status: letters.status, id: letters.id })
    .from(letters)
    .where(inArray(letters.id, allIds));

  const byStatus = counts.reduce<Record<string, number>>((acc, row) => {
    acc[row.status] = (acc[row.status] ?? 0) + 1;
    return acc;
  }, {});

  console.info("Seed complete.");
  console.info(`  admin: ${ADMIN_EMAIL} (role admin)`);
  console.info(`  letters: ${Object.entries(byStatus).map(([k, v]) => `${v} ${k}`).join(", ")}`);
  console.info("  Log in at /admin/login with ADMIN_EMAIL / ADMIN_PASSWORD.");
  console.info("  Reminder: fill in src/config/crisis-resources.ts before launch.");
}

main().catch((error: unknown) => {
  console.error("Seed failed:", error instanceof Error ? error.message : error);
  process.exit(1);
});
