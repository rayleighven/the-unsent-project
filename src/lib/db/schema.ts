import { sql } from "drizzle-orm";
import {
  check,
  customType,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import type { LetterFlag } from "@/lib/moderation/flags";

/** Postgres `tsvector`, generated from the letter's text and GIN-indexed. */
const tsvector = customType<{ data: string; driverData: string }>({
  dataType() {
    return "tsvector";
  },
});

export const letterStatus = pgEnum("letter_status", [
  "pending",
  "approved",
  "rejected",
  "removed",
]);

export const moodTag = pgEnum("mood_tag", [
  "regret",
  "love",
  "grief",
  "gratitude",
  "anger",
  "longing",
  "forgiveness",
  "hope",
]);

export const reportReason = pgEnum("report_reason", [
  "harassment",
  "hate_speech",
  "self_harm",
  "personal_information",
  "spam",
  "other",
]);

export const moderationActionType = pgEnum("moderation_action_type", [
  "approve",
  "reject",
  "remove",
]);

export const userRole = pgEnum("user_role", ["admin", "moderator"]);

/**
 * Letters.
 *
 * `search_vector` is a stored generated column so Postgres keeps it in sync and
 * `websearch_to_tsquery` can use the GIN index. Mood is an enum array capped at
 * two entries by a CHECK constraint (the submission form enforces the same).
 */
export const letters = pgTable(
  "letters",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    recipientLabel: text("recipient_label").notNull(),
    body: text("body").notNull(),
    status: letterStatus("status").notNull().default("pending"),
    moodTags: moodTag("mood_tags").array().notNull(),
    flags: jsonb("flags").$type<LetterFlag[]>().notNull().default(sql`'[]'::jsonb`),
    searchVector: tsvector("search_vector").generatedAlwaysAs(
      sql`to_tsvector('english', coalesce(recipient_label, '') || ' ' || coalesce(body, ''))`,
    ),
    deleteTokenHash: text("delete_token_hash").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    approvedAt: timestamp("approved_at", { withTimezone: true }),
  },
  (table) => [
    check(
      "letters_recipient_label_length",
      sql`char_length(btrim(${table.recipientLabel})) between 1 and 100`,
    ),
    check(
      "letters_body_length",
      sql`char_length(${table.body}) between 20 and 3000`,
    ),
    check(
      "letters_mood_tags_count",
      sql`cardinality(${table.moodTags}) between 1 and 2`,
    ),
    uniqueIndex("letters_delete_token_hash_idx").on(table.deleteTokenHash),
    index("letters_status_created_at_idx").on(
      table.status,
      table.createdAt.desc(),
      table.id.desc(),
    ),
    index("letters_mood_tags_idx").using("gin", table.moodTags),
    index("letters_search_vector_idx").using("gin", table.searchVector),
  ],
);

export type Letter = typeof letters.$inferSelect;
export type NewLetter = typeof letters.$inferInsert;

/** One report per hashed reporter per letter keeps the 3-report threshold honest. */
export const reports = pgTable(
  "reports",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    letterId: uuid("letter_id")
      .notNull()
      .references(() => letters.id, { onDelete: "cascade" }),
    reason: reportReason("reason").notNull(),
    note: text("note"),
    reporterHash: text("reporter_hash").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("reports_letter_reporter_idx").on(table.letterId, table.reporterHash),
    index("reports_letter_created_at_idx").on(table.letterId, table.createdAt.desc()),
    check(
      "reports_note_length",
      sql`${table.note} is null or char_length(${table.note}) <= 500`,
    ),
  ],
);

export type Report = typeof reports.$inferSelect;

// ---------------------------------------------------------------------------
// Auth.js tables — admin users only. There is no public sign-up.
// ---------------------------------------------------------------------------
export const users = pgTable(
  "user",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: text("name"),
    email: text("email").unique(),
    emailVerified: timestamp("email_verified", { withTimezone: true }),
    image: text("image"),
    role: userRole("role").notNull().default("moderator"),
    passwordHash: text("password_hash"),
  },
  (table) => [index("user_email_idx").on(table.email)],
);

/** Append-only trail: every admin decision, with the note that justified it. */
export const moderationActions = pgTable(
  "moderation_actions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    letterId: uuid("letter_id")
      .notNull()
      .references(() => letters.id, { onDelete: "cascade" }),
    adminId: uuid("admin_id")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    action: moderationActionType("action").notNull(),
    note: text("note"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("moderation_actions_letter_idx").on(table.letterId, table.createdAt.desc()),
    index("moderation_actions_created_at_idx").on(table.createdAt.desc()),
    check(
      "moderation_actions_note_length",
      sql`${table.note} is null or char_length(${table.note}) <= 1000`,
    ),
  ],
);

export type ModerationAction = typeof moderationActions.$inferSelect;

export const accounts = pgTable(
  "account",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    type: text("type").notNull(),
    provider: text("provider").notNull(),
    providerAccountId: text("provider_account_id").notNull(),
    refresh_token: text("refresh_token"),
    access_token: text("access_token"),
    // Auth.js stores OAuth expiry as a Unix timestamp (seconds).
    expires_at: integer("expires_at"),
    token_type: text("token_type"),
    scope: text("scope"),
    id_token: text("id_token"),
    session_state: text("session_state"),
  },
  (table) => [
    primaryKey({ columns: [table.provider, table.providerAccountId] }),
    index("account_user_id_idx").on(table.userId),
  ],
);

export const sessions = pgTable(
  "session",
  {
    sessionToken: text("session_token").primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    expires: timestamp("expires", { withTimezone: true }).notNull(),
  },
  (table) => [index("session_user_id_idx").on(table.userId)],
);

export const verificationTokens = pgTable(
  "verification_token",
  {
    identifier: text("identifier").notNull(),
    token: text("token").notNull(),
    expires: timestamp("expires", { withTimezone: true }).notNull(),
  },
  (table) => [primaryKey({ columns: [table.identifier, table.token] })],
);
