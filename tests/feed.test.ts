import { beforeEach, describe, expect, it, vi } from "vitest";
import type { LetterCardData } from "@/lib/letters/feed";

const { selectMock } = vi.hoisted(() => ({ selectMock: vi.fn() }));

vi.mock("@/lib/db", () => ({ db: { select: selectMock } }));

import {
  buildFeedConditions,
  FEED_PAGE_SIZE,
  getApprovedLetterById,
  getFeedPage,
  normalizeSearchQuery,
  parseFeedParams,
} from "@/lib/letters/feed";
import { decodeFeedCursor, encodeFeedCursor } from "@/lib/letters/cursor";

type FakeChain = {
  from: ReturnType<typeof vi.fn>;
  where: ReturnType<typeof vi.fn>;
  orderBy: ReturnType<typeof vi.fn>;
  limit: ReturnType<typeof vi.fn>;
};

function chainFor(rows: unknown[]): FakeChain {
  const chain = {
    from: vi.fn(),
    where: vi.fn(),
    orderBy: vi.fn(),
    limit: vi.fn().mockResolvedValue(rows),
  } as unknown as FakeChain;
  chain.from.mockReturnValue(chain);
  chain.where.mockReturnValue(chain);
  chain.orderBy.mockReturnValue(chain);
  return chain;
}

function letter(overrides: Partial<LetterCardData> = {}): LetterCardData {
  return {
    id: "11111111-1111-4111-8111-111111111111",
    recipientLabel: "Mom",
    body: "A letter body that is definitely long enough to be real.",
    moodTags: ["love"],
    createdAt: new Date("2026-01-02T03:04:05.000Z"),
    ...overrides,
  };
}

/** Render a drizzle SQL object to text so assertions can look at the SQL shape. */
function sqlText(value: unknown, depth = 0): string {
  if (depth > 12 || value == null) return "";
  if (typeof value === "string") return value;
  if (Array.isArray(value)) return value.map((item) => sqlText(item, depth + 1)).join(" ");
  if (typeof value === "object") {
    const record = value as Record<string, unknown>;
    if (Array.isArray(record.queryChunks)) {
      return record.queryChunks.map((chunk) => sqlText(chunk, depth + 1)).join(" ");
    }
    if ("value" in record) return String(record.value);
    if ("name" in record) return String(record.name);
  }
  return "";
}

/** Literal SQL fragments only: drizzle keeps bound params as separate chunks. */
function sqlStaticText(value: unknown): string {
  const chunks = (value as { queryChunks?: unknown[] }).queryChunks ?? [];
  return chunks
    .filter((chunk) => typeof chunk !== "string")
    .map((chunk) => {
      const record = chunk as { value?: unknown };
      return Array.isArray(record.value) ? record.value.join("") : "";
    })
    .join(" ");
}

beforeEach(() => {
  selectMock.mockReset();
});

describe("parseFeedParams", () => {
  it("defaults to an unfiltered feed", () => {
    expect(parseFeedParams({})).toEqual({ search: null, mood: null, cursor: null });
  });

  it("keeps a supported mood and drops an unknown one", () => {
    expect(parseFeedParams({ mood: "grief" }).mood).toBe("grief");
    expect(parseFeedParams({ mood: "spite" }).mood).toBeNull();
  });

  it("normalises and truncates the search term", () => {
    expect(parseFeedParams({ q: "   my   mother  " }).search).toBe("my mother");
    expect(normalizeSearchQuery("x".repeat(400))?.length).toBe(120);
    expect(normalizeSearchQuery("   ")).toBeNull();
  });

  it("takes the first value when a param is repeated", () => {
    expect(parseFeedParams({ mood: ["hope", "anger"], q: ["first", "second"] })).toEqual(
      expect.objectContaining({ mood: "hope", search: "first" }),
    );
  });

  it("drops a malformed cursor instead of failing the page", () => {
    expect(parseFeedParams({ cursor: "not-a-cursor" }).cursor).toBeNull();
  });

  it("round-trips a valid cursor", () => {
    const cursor = { createdAt: new Date("2026-02-03T04:05:06.000Z"), id: letter().id };
    const encoded = encodeFeedCursor(cursor);
    expect(decodeFeedCursor(encoded)).toEqual(cursor);
  });
});

describe("buildFeedConditions", () => {
  it("always restricts to approved letters", () => {
    const conditions = buildFeedConditions({ search: null, mood: null, cursor: null });
    expect(conditions).toHaveLength(1);
    expect(sqlText(conditions[0])).toContain("approved");
  });

  it("combines full-text search with the mood filter", () => {
    const conditions = buildFeedConditions({
      search: "sister",
      mood: "grief",
      cursor: null,
    });

    expect(conditions).toHaveLength(3);
    const text = conditions.map(sqlText).join(" | ");
    expect(text).toContain("websearch_to_tsquery");
    expect(text).toContain("mood_tags");
    // The search term is a bound parameter, never part of the SQL string.
    const staticSql = conditions.map(sqlStaticText).join(" | ");
    expect(staticSql).not.toContain("sister");
    expect(staticSql).toContain("websearch_to_tsquery");
  });

  it("uses a keyset comparison rather than OFFSET", () => {
    const conditions = buildFeedConditions({
      search: null,
      mood: null,
      cursor: { createdAt: new Date("2026-01-01T00:00:00.000Z"), id: letter().id },
    });
    const text = conditions.map(sqlText).join(" | ");
    expect(text).toContain("created_at");
    expect(text).not.toContain("offset");
  });
});

describe("getFeedPage", () => {
  it("fetches one extra row to decide whether a next page exists", async () => {
    const rows = Array.from({ length: FEED_PAGE_SIZE + 1 }, (_, index) =>
      letter({
        id: `00000000-0000-4000-8000-${String(index).padStart(12, "0")}`,
        createdAt: new Date(Date.UTC(2026, 0, 20 - index)),
      }),
    );
    const chain = chainFor(rows);
    selectMock.mockReturnValue(chain);

    const page = await getFeedPage({ search: null, mood: null, cursor: null });

    expect(chain.limit).toHaveBeenCalledWith(FEED_PAGE_SIZE + 1);
    expect(page.letters).toHaveLength(FEED_PAGE_SIZE);
    expect(page.nextCursor).not.toBeNull();

    const last = page.letters[page.letters.length - 1]!;
    expect(decodeFeedCursor(page.nextCursor)).toEqual({
      createdAt: last.createdAt,
      id: last.id,
    });
  });

  it("reports no next page when the result set is short", async () => {
    selectMock.mockReturnValue(chainFor([letter()]));

    const page = await getFeedPage({ search: null, mood: null, cursor: null });
    expect(page.letters).toHaveLength(1);
    expect(page.nextCursor).toBeNull();
  });

  it("applies search and mood to the WHERE clause it sends to the database", async () => {
    const chain = chainFor([]);
    selectMock.mockReturnValue(chain);

    await getFeedPage({ search: "mango tree", mood: "grief", cursor: null });

    const whereArg = chain.where.mock.calls[0]?.[0];
    const text = sqlText(whereArg);
    expect(text).toContain("websearch_to_tsquery");
    expect(text).toContain("mood_tags");
  });

  it("only returns approved letters on a detail lookup", async () => {
    const chain = chainFor([letter()]);
    selectMock.mockReturnValue(chain);

    const found = await getApprovedLetterById(letter().id);

    expect(found?.id).toBe(letter().id);
    expect(sqlText(chain.where.mock.calls[0]?.[0])).toContain("approved");
  });
});
