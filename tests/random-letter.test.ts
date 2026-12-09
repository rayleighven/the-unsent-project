import { beforeEach, describe, expect, it, vi } from "vitest";
import type { LetterCardData } from "@/lib/letters/feed";

const { selectMock } = vi.hoisted(() => ({ selectMock: vi.fn() }));

vi.mock("@/lib/db", () => ({ db: { select: selectMock } }));

import { pickRandomApprovedLetter } from "@/lib/letters/random";

function chainFor(rows: unknown[]) {
  const chain = {
    from: vi.fn(),
    where: vi.fn(),
    orderBy: vi.fn(),
    limit: vi.fn().mockResolvedValue(rows),
  };
  chain.from.mockReturnValue(chain);
  chain.where.mockReturnValue(chain);
  chain.orderBy.mockReturnValue(chain);
  return chain;
}

const sampleLetter: LetterCardData = {
  id: "99999999-9999-4999-8999-999999999999",
  recipientLabel: "the one who got away",
  body: "A twenty-character-plus body for the random letter test.",
  moodTags: ["longing"],
  createdAt: new Date("2026-03-04T05:06:07.000Z"),
};

beforeEach(() => {
  selectMock.mockReset();
});

describe("pickRandomApprovedLetter", () => {
  it("returns the first approved letter at or after the random pivot", async () => {
    selectMock.mockReturnValue(chainFor([sampleLetter]));

    const letter = await pickRandomApprovedLetter();

    expect(letter).toEqual(sampleLetter);
    expect(selectMock).toHaveBeenCalledTimes(1);
  });

  it("wraps to the first letter when the pivot lands past the end", async () => {
    selectMock
      .mockReturnValueOnce(chainFor([]))
      .mockReturnValueOnce(chainFor([sampleLetter]));

    const letter = await pickRandomApprovedLetter();

    expect(letter).toEqual(sampleLetter);
    expect(selectMock).toHaveBeenCalledTimes(2);
  });

  it("returns null for an empty archive after checking both directions", async () => {
    selectMock.mockReturnValueOnce(chainFor([])).mockReturnValueOnce(chainFor([]));

    await expect(pickRandomApprovedLetter()).resolves.toBeNull();
    expect(selectMock).toHaveBeenCalledTimes(2);
  });

  it("never asks Postgres to sort randomly", async () => {
    const chain = chainFor([sampleLetter]);
    selectMock.mockReturnValue(chain);

    await pickRandomApprovedLetter();

    expect(chain.orderBy).toHaveBeenCalledTimes(1);
    const orderArg = String(chain.orderBy.mock.calls[0]?.[0] ?? "");
    expect(orderArg.toLowerCase()).not.toContain("random");
  });
});
