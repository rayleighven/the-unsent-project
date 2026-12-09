import { beforeEach, describe, expect, it, vi } from "vitest";

const { providerMock } = vi.hoisted(() => ({
  providerMock: {
    name: "test",
    review: vi.fn(),
  },
}));

vi.mock("@/lib/moderation/provider", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/moderation/provider")>();
  return {
    ...actual,
    getModerationProvider: () => providerMock,
  };
});

import { reviewLetter } from "@/lib/moderation";
import { flagsFromModerationResponse } from "@/lib/moderation/provider";
import { mergeFlags } from "@/lib/moderation/flags";

beforeEach(() => {
  providerMock.review.mockReset();
});

describe("reviewLetter orchestration", () => {
  it("returns no flags for clean text with a no-op provider", async () => {
    providerMock.review.mockResolvedValue({ flags: [] });

    const outcome = await reviewLetter({
      recipientLabel: "Mom",
      body: "I forgave you last spring, quietly, on a Tuesday.",
    });

    expect(outcome.flags).toEqual([]);
    expect(outcome.selfHarm).toBe(false);
  });

  it("combines PII flags with the provider result", async () => {
    providerMock.review.mockResolvedValue({ flags: [] });

    const outcome = await reviewLetter({
      recipientLabel: "an old friend",
      body: "Email me at someone@example.com and we can talk about it properly.",
    });

    expect(outcome.flags.map((flag) => flag.code)).toContain("pii_email");
    expect(outcome.selfHarm).toBe(false);
  });

  it("marks the writer for crisis resources on self-harm indicators", async () => {
    providerMock.review.mockResolvedValue({ flags: [] });

    const outcome = await reviewLetter({
      recipientLabel: "anyone",
      body: "I keep thinking I want to die and I don't know how to say it out loud.",
    });

    expect(outcome.selfHarm).toBe(true);
    expect(outcome.flags).toContainEqual(
      expect.objectContaining({ code: "self_harm", severity: "high" }),
    );
  });

  it("honours a self-harm category from the provider", async () => {
    providerMock.review.mockResolvedValue({
      flags: [
        { code: "openai_self_harm", label: "Self-harm", severity: "high", source: "openai" },
      ],
    });

    const outcome = await reviewLetter({ recipientLabel: "x", body: "a letter" });
    expect(outcome.selfHarm).toBe(true);
  });

  it("fails open with a visible flag when the provider is unavailable", async () => {
    providerMock.review.mockRejectedValue(new Error("OpenAI moderation request failed (status 503)"));

    const outcome = await reviewLetter({
      recipientLabel: "Mom",
      body: "A perfectly ordinary letter about the garden and the weather.",
    });

    expect(outcome.flags).toContainEqual(
      expect.objectContaining({ code: "moderation_unavailable", source: "system" }),
    );
    expect(outcome.selfHarm).toBe(false);
  });

  it("never lets a provider outage block submission", async () => {
    providerMock.review.mockRejectedValue(new Error("network down"));
    await expect(
      reviewLetter({ recipientLabel: "x", body: "A letter that should still be queued." }),
    ).resolves.toBeDefined();
  });
});

describe("OpenAI response mapping", () => {
  it("maps active categories to internal flag codes", () => {
    const flags = flagsFromModerationResponse({
      results: [
        {
          flagged: true,
          categories: {
            harassment: false,
            hate: true,
            "self-harm/intent": true,
            "some-new-category": true,
          },
        },
      ],
    });

    const codes = flags.map((flag) => flag.code);
    expect(codes).toEqual(
      expect.arrayContaining(["openai_hate", "openai_self_harm_intent", "openai_other"]),
    );
    expect(codes).not.toContain("openai_harassment");
  });

  it("ignores a malformed provider response instead of throwing", () => {
    expect(flagsFromModerationResponse({ nope: true })).toEqual([]);
    expect(flagsFromModerationResponse(null)).toEqual([]);
  });
});

describe("mergeFlags", () => {
  it("keeps the most severe version and sums counts", () => {
    const merged = mergeFlags(
      [{ code: "pii_phone", label: "Phone", severity: "low", source: "pii", count: 1 }],
      [{ code: "pii_phone", label: "Phone", severity: "high", source: "pii", count: 2 }],
    );

    expect(merged).toHaveLength(1);
    expect(merged[0]).toMatchObject({ severity: "high", count: 3 });
  });
});
