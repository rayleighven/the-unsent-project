import { beforeEach, describe, expect, it, vi } from "vitest";

const { executeMock } = vi.hoisted(() => ({ executeMock: vi.fn() }));

vi.mock("@/lib/db", () => ({ db: { execute: executeMock } }));

import { createReport, getLetterStatusForReport } from "@/lib/db/queries/reports";
import { REPORT_PULL_THRESHOLD } from "@/lib/letters/constants";

const LETTER_ID = "11111111-1111-4111-8111-111111111111";

/** Reconstruct the literal SQL fragments (bound parameters excluded). */
function literalText(query: unknown, depth = 0): string {
  if (depth > 15 || query == null) return "";
  if (typeof query === "string") return "";
  if (Array.isArray(query)) return query.map((item) => literalText(item, depth + 1)).join(" ");
  const record = query as { queryChunks?: unknown[]; value?: unknown };
  if (Array.isArray(record.queryChunks)) {
    return record.queryChunks.map((item) => literalText(item, depth + 1)).join(" ");
  }
  if (Array.isArray(record.value)) return record.value.join("");
  return "";
}

/** Collect the bound parameter values. */
function paramsOf(query: unknown, depth = 0): unknown[] {
  if (depth > 15 || query == null) return [];
  if (typeof query !== "object") return [query];
  const record = query as { queryChunks?: unknown[] };
  const chunks = record.queryChunks ?? [];
  return chunks.flatMap((item) => paramsOf(item, depth + 1));
}

beforeEach(() => {
  executeMock.mockReset();
});

describe("createReport", () => {
  it("inserts a report, counts distinct reports and applies the threshold in one statement", async () => {
    executeMock.mockResolvedValue({ rows: [{ inserted: 1, total: 2, pulled: 0 }] });

    const result = await createReport({
      letterId: LETTER_ID,
      reason: "harassment",
      note: undefined,
      reporterHash: "hashed-reporter",
    });

    expect(result).toEqual({ inserted: true, total: 2, pulled: false });

    const query = executeMock.mock.calls[0]?.[0];
    const text = literalText(query);

    expect(text).toContain("INSERT INTO reports");
    expect(text).toContain("ON CONFLICT");
    expect(text).toContain("UPDATE letters");
    expect(text).toContain("status = 'approved'");
    expect(REPORT_PULL_THRESHOLD).toBe(3);
    // The threshold is a bound parameter, not string-interpolated.
    expect(paramsOf(query)).toContain(REPORT_PULL_THRESHOLD);
  });

  it("reports when the threshold pulled the letter back to review", async () => {
    executeMock.mockResolvedValue({ rows: [{ inserted: 1, total: 3, pulled: 1 }] });

    await expect(
      createReport({
        letterId: LETTER_ID,
        reason: "personal_information",
        note: "Shares an address",
        reporterHash: "reporter-3",
      }),
    ).resolves.toEqual({ inserted: true, total: 3, pulled: true });
  });

  it("deduplicates the same reporter", async () => {
    executeMock.mockResolvedValue({ rows: [{ inserted: 0, total: 1, pulled: 0 }] });

    await expect(
      createReport({
        letterId: LETTER_ID,
        reason: "spam",
        note: undefined,
        reporterHash: "same-reporter",
      }),
    ).resolves.toEqual({ inserted: false, total: 1, pulled: false });
  });

  it("tolerates a driver that returns no row", async () => {
    executeMock.mockResolvedValue({ rows: [] });

    await expect(
      createReport({
        letterId: LETTER_ID,
        reason: "other",
        note: undefined,
        reporterHash: "x",
      }),
    ).resolves.toEqual({ inserted: false, total: 0, pulled: false });
  });
});

describe("getLetterStatusForReport", () => {
  it("returns the status for a known letter", async () => {
    executeMock.mockResolvedValue({ rows: [{ status: "approved" }] });
    await expect(getLetterStatusForReport(LETTER_ID)).resolves.toBe("approved");
  });

  it("returns null when the letter is gone", async () => {
    executeMock.mockResolvedValue({ rows: [] });
    await expect(getLetterStatusForReport(LETTER_ID)).resolves.toBeNull();
  });
});
