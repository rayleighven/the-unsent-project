# The Unsent Project

An anonymous archive of letters that were written but never sent. People leave a
letter without an account; a human moderator reads it before it appears; readers
can wander the feed, filter by feeling, search the text, or open a random letter.

**MVP scope only.** Private future-unlock letters, payments, keepsakes, letter
walls, user accounts and sponsored campaigns are deliberately out of scope — the
schema is shaped so they can be added later without a rewrite.

---

## Stack

| Concern | Choice |
| --- | --- |
| Framework | Next.js 15 (App Router) + TypeScript, React 19 |
| Styling | Tailwind CSS v4 (CSS-first tokens) |
| Database | PostgreSQL on Neon, pooled `@neondatabase/serverless` HTTP driver |
| ORM / migrations | Drizzle ORM + drizzle-kit SQL migrations |
| Validation | Zod, server-side, on every input |
| Auth | Auth.js v5 (Credentials), admin accounts only |
| Bot protection | Cloudflare Turnstile (server-verified) |
| Rate limiting | Upstash Ratelimit, in-memory fallback for local dev |
| Moderation | Pluggable provider: OpenAI Moderation when configured, no-op otherwise |
| Hosting | Vercel + Neon free tiers (no long-running processes) |

No separate backend: reads happen in Server Components, writes in Server Actions
and one Route Handler (`/random`). Every database call is server-only.

---

## Features

**Public**

- Submit a letter: `To…` line (≤100), body (20–3000), one or two moods.
- Turnstile + per-hashed-IP rate limiting; letters are saved as `pending`.
- One-time delete token (only its SHA-256 hash is stored) and a `/delete` page.
- Feed of approved letters, cursor-paginated, mood-filterable.
- Postgres full-text search over the `To…` line and body, combinable with moods.
- Random letter button (`/random`) using an efficient UUID-pivot sample.
- Report button with a reason and an optional note; 3 reports auto-pull a letter.
- Letter pages with per-letter metadata and Open Graph tags.

**Moderation (`/admin`)**

- Server-protected queue of pending letters, oldest first, high-severity flags
  first.
- Reports view grouped by letter.
- Approve / reject / remove with an optional note; every decision is written to
  an audit log in the same SQL statement that changes the status.
- Automated flags on submission: PII regexes, self-harm indicators, and optional
  OpenAI Moderation categories. Flags never auto-approve or auto-reject.

---

## Project structure

```
src/
  app/
    (admin)/admin/…            protected moderation area (layout + pages)
    (admin-auth)/admin/login/  public sign-in route (outside the protected layout)
    api/auth/[...nextauth]/    Auth.js handlers
    letters/[id]/              public letter page + metadata
    random/                    random-letter route handler
    submit/, delete/           writer-facing pages
  components/                  UI primitives + admin components
  config/crisis-resources.ts   EDITABLE crisis resources (placeholders!)
  lib/
    actions/                   public server actions (submit, report, delete)
    admin/                     admin server action (approve/reject/remove)
    auth/                      Auth.js config helpers + admin guard
    db/                        Drizzle schema, client, queries
    letters/                   domain constants, cursors, feed query, text
    moderation/                provider interface, PII, self-harm, flags
    privacy/                   salted IP hashing (no raw IPs anywhere)
    validation/                Zod schemas for every input
  middleware.ts                strict nonce-based CSP for documents
  auth.ts                      Auth.js configuration
drizzle/                       generated SQL migrations (committed)
scripts/seed.ts                fictional sample data + admin provisioning
tests/                         Vitest unit tests (no live database required)
```

---

## Setup

### 1. Prerequisites

- Node.js 20.9+ (built and tested on Node 24)
- pnpm 10+ (`corepack enable`)
- A Neon account, a Cloudflare account (Turnstile), optionally Upstash + OpenAI

### 2. Install

```bash
pnpm install
cp .env.example .env.local
```

> If pnpm reports "Ignored build scripts: esbuild", allow it once with
> `pnpm approve-builds`, or keep `esbuild` in `onlyBuiltDependencies` in
> `pnpm-workspace.yaml` (already present).

### 3. Neon

1. Create a project at [neon.tech](https://neon.tech).
2. Open **Connection Details** and copy the **Pooled connection** string (its
   host contains `-pooler`). Put it in `DATABASE_URL`.
3. Optionally copy the **direct/unpooled** string into `DATABASE_URL_UNPOOLED`.
   drizzle-kit prefers it for migrations and falls back to `DATABASE_URL`.

### 4. Environment variables

| Variable | Required | Notes |
| --- | --- | --- |
| `DATABASE_URL` | yes | Pooled Neon URL (`-pooler` host) |
| `DATABASE_URL_UNPOOLED` | no | Used by drizzle-kit migrations only |
| `AUTH_SECRET` | yes | `openssl rand -base64 32` |
| `IP_HASH_SECRET` | yes | `openssl rand -base64 32`; salt for IP hashing |
| `AUTH_URL` | no | e.g. `http://localhost:3000`; auto on Vercel |
| `NEXT_PUBLIC_SITE_URL` | no | Canonical origin for metadata/OG |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | prod | Public Turnstile site key |
| `TURNSTILE_SECRET_KEY` | prod | Server-side Turnstile secret |
| `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN` | prod | Shared rate limiting |
| `OPENAI_API_KEY` | no | Enables the OpenAI moderation provider |
| `OPENAI_MODERATION_MODEL` | no | Defaults to `omni-moderation-latest` |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` / `ADMIN_NAME` | seed only | Never read by the app |

`src/lib/env.ts` validates the environment at server startup (via
`instrumentation.ts`). In production the server refuses to boot without
Turnstile and Upstash credentials. `next build` is allowed to run without them
so CI can build without secrets.

Empty strings in `.env` are treated as "not set".

### 5. Run migrations

```bash
pnpm db:generate   # after changing src/lib/db/schema.ts
pnpm db:migrate    # applies drizzle/*.sql to the database in DATABASE_URL
```

Migrations are plain SQL and are committed. Review them before applying to
production.

### 6. Seed (optional but recommended)

```bash
pnpm seed
```

Creates the admin account from `ADMIN_EMAIL` / `ADMIN_PASSWORD` and replaces the
fictional sample letters (they use fixed UUIDs, so the script is idempotent).
Seeding is refused when `NODE_ENV=production` unless `ALLOW_PRODUCTION_SEED=1`.

### 7. Develop

```bash
pnpm dev
```

Open <http://localhost:3000>. Without Turnstile keys, the widget is skipped in
development only. Without Upstash credentials, the in-memory rate limiter is used.

### 8. Quality gates

```bash
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

The test suite runs fully offline against mocked database seams; no Neon
instance is needed for CI.

---

## Admin access

- Sign in at `/admin/login` with the seeded admin email/password.
- There is no registration. Provision admins with the seed script or by inserting
  a `user` row with `role = 'admin'` and a bcrypt `password_hash`.
- Every admin page re-checks the session **and** the database role. Every admin
  server action does the same before touching data; the layout check is not
  trusted on its own.
- Sessions are JWTs (8 hours). Changing a user's role or deleting the user takes
  effect on the next request because the role is re-read from the database.

---

## Deploying to Vercel

1. Push the repository to GitHub and import it in Vercel.
2. Add the production environment variables from the table above. At minimum:
   `DATABASE_URL`, `AUTH_SECRET`, `IP_HASH_SECRET`, `TURNSTILE_SECRET_KEY`,
   `NEXT_PUBLIC_TURNSTILE_SITE_KEY`, `UPSTASH_REDIS_REST_URL`,
   `UPSTASH_REDIS_REST_TOKEN`, and `NEXT_PUBLIC_SITE_URL`.
3. Build command: `pnpm build`. Framework preset: Next.js. Runtime: Node.js.
4. Run `pnpm db:migrate` from your machine (or CI) against the production
   database before the first deploy. Migrations are not run at request time.
5. Add your Vercel domain to the Turnstile widget's allowed hostnames.
6. In Upstash, copy the REST URL/token from the Redis database (not the QStash
   credentials).
7. Seed the production admin once:
   `NODE_ENV=production ALLOW_PRODUCTION_SEED=1 pnpm seed`
   (or insert the admin row manually — never commit real credentials).

Notes:

- The Neon HTTP driver is stateless, so it is safe in serverless functions. There
  are no cron jobs, queues or long-running processes.
- `middleware.ts` is required for the CSP nonce; keep it in the repository.
- Neon free tier "+ Paused" projects need a request to wake up; the first request
  after a pause may be slow.

---

## Security and privacy

- **No raw IPs, no user agents.** The request IP is only ever used as an HMAC
  input. The salt is derived from `IP_HASH_SECRET` and rotates daily (UTC), so
  hashes cannot be linked across days and cannot be reversed.
- **Delete tokens** are 256 bits of randomness, displayed once. Only their
  SHA-256 hash is stored.
- **Plain text only.** Letter bodies are rendered as React text nodes. There is
  no `dangerouslySetInnerHTML` anywhere in the codebase.
- **All input validated server-side** with Zod. Length limits are enforced again
  by Postgres CHECK constraints.
- **Admin authorisation** is re-checked on the server for every page and action,
  including a database lookup of the role.
- **Security headers** (HSTS, `X-Frame-Options: DENY`, `nosniff`,
  Referrer-Policy, Permissions-Policy, COOP/CORP) live in `next.config.ts`,
  together with a sandboxed CSP for `/api/*`. The strict, nonce-based CSP for
  HTML documents is emitted per request by `middleware.ts` — a static header
  cannot carry a nonce, and without a nonce Next's inline bootstrap would need
  `unsafe-inline`.
- **Secrets stay server-side.** Only `NEXT_PUBLIC_*` values reach the browser.
  `server-only` guards the env and database modules.
- **Logging** emits letter IDs, flag codes and error names only — never letter
  content, credentials, tokens or raw IP addresses.
- **CSRF**: Server Actions are origin-checked by Next.js; Auth.js protects the
  sign-in flow.
- **Reports** are de-duplicated per hashed reporter, so three reports mean three
  distinct people.

### Data retention

A writer's delete token moves a letter to `status = 'removed'` and the token stops
working immediately. The row is retained so the moderation audit trail stays
intact; it is never served publicly again. If you need hard deletion for a legal
request, delete the row (reports and audit entries cascade) — see
`src/lib/db/queries/letters.ts`.

---

## Moderation

Submission runs three independent checks and stores the results as `flags` JSON:

1. **PII regexes** (`src/lib/moderation/pii.ts`): emails, phone numbers
   (including `+63` and `09xx` Philippine formats), URLs, social handles. Only
   the category and match count are stored — never the matched text.
2. **Self-harm indicators** (`src/lib/moderation/self-harm.ts`): phrase matching
   that marks the letter for priority review and shows the writer crisis
   resources after submission. It never blocks a letter and never auto-approves.
3. **Provider** (`src/lib/moderation/provider.ts`): the OpenAI Moderation API
   when `OPENAI_API_KEY` is set, otherwise a no-op. A provider failure is
   recorded as a `moderation_unavailable` flag and the letter is still queued —
   automated moderation must not be able to block someone from being heard.

All letters wait for human review. Approval publishes; rejection and removal keep
the letter out of the public feed. Every decision is written to
`moderation_actions` in the same statement as the status change.

### Crisis resources — edit before launch

`src/config/crisis-resources.ts` is the single editable file. It ships with
**clearly marked placeholders** and no invented phone numbers. Only entries with
`verified: true` are shown to visitors. Add your verified local hotlines, set
`verified: true`, and run the tests (`pnpm test`) — a test fails if a placeholder
ever becomes visible.

---

## Tests

```bash
pnpm test          # 78 tests, no database required
pnpm test:watch
```

Covered:

- Submission pipeline: validation, rate limiting before bot verification,
  Turnstile token forwarding, honeypot, hashed delete token, moderation flags
  stored, crisis flag surfaced.
- PII detection, including formats and non-matches.
- Self-harm detection and the review orchestration (fail-open behaviour).
- Status transitions and the action → status mapping.
- Random-letter selection (pivot, wrap-around, empty archive) and the `/random`
  route redirects.
- Feed search/filter conditions, keyset cursor encoding and pagination.
- Report threshold mapping and dedupe.
- Admin authorisation: anonymous, wrong role, deleted user, stale decisions and
  off-site redirects are all rejected before data is touched.
- Crisis resource config never exposes a placeholder.

---

## Assumptions and known limitations

- **Search ranks by recency, not relevance.** Filtering uses Postgres
  `websearch_to_tsquery` over a generated `tsvector` with a GIN index; results
  keep the feed's keyset order so pagination stays correct. Adding `ts_rank`
  ordering would require a rank-aware cursor.
- **Random sampling approximates uniform.** A random UUID pivot is matched to the
  first approved id at or after it, with wrap-around (`id >= pivot ORDER BY id
  LIMIT 1`), so no `ORDER BY random()` and no full sort. Letters that follow large
  id gaps are slightly more likely than tightly clustered ones.
- **In-memory rate limiting is per instance** and exists for local development.
  Production requires Upstash; the env validator enforces it.
- **Deletion is a soft remove** (see *Data retention*) to preserve the audit log.
- **The OpenAI provider sends letter text to OpenAI.** That is the trade-off of
  automated moderation; leave `OPENAI_API_KEY` unset to keep everything on your
  own infrastructure (letters are still human-reviewed).
- Open Graph images use one site-wide branded image; per-letter generated images
  are a post-MVP enhancement.

## Pre-launch checklist

- [ ] Replace crisis resource placeholders and flip `verified: true`.
- [ ] Run migrations against the production database.
- [ ] Configure Turnstile hostnames and secrets.
- [ ] Configure Upstash limits if traffic grows.
- [ ] Seed or provision at least one admin.
- [ ] Decide whether to enable OpenAI moderation (and update your privacy note).
