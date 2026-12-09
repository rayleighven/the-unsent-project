import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  createLetter: vi.fn(),
  getHashedClientIp: vi.fn(),
  rateLimit: vi.fn(),
  verifyTurnstileToken: vi.fn(),
  reviewLetter: vi.fn(),
  revalidatePath: vi.fn(),
}));

vi.mock("@/lib/db/queries/letters", () => ({ createLetter: mocks.createLetter }));
vi.mock("@/lib/privacy/request", () => ({ getHashedClientIp: mocks.getHashedClientIp }));
vi.mock("@/lib/rate-limit", () => ({ rateLimit: mocks.rateLimit }));
vi.mock("@/lib/turnstile", () => ({ verifyTurnstileToken: mocks.verifyTurnstileToken }));
vi.mock("@/lib/moderation", () => ({ reviewLetter: mocks.reviewLetter }));
vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidatePath }));

import { submitLetterAction, type SubmitLetterState } from "@/lib/actions/submit-letter";

const INITIAL: SubmitLetterState = { status: "idle" };
const BODY =
  "I wanted to tell you that the garden survived the winter, and so did I.";

function letterForm(overrides: Record<string, string> = {}): FormData {
  const data = new FormData();
  data.set("recipientLabel", "Mom");
  data.set("body", BODY);
  data.append("moodTags", "love");
  data.append("moodTags", "hope");
  data.set("turnstileToken", "turnstile-token");
  for (const [key, value] of Object.entries(overrides)) data.set(key, value);
  return data;
}

beforeEach(() => {
  mocks.createLetter.mockReset();
  mocks.getHashedClientIp.mockReset();
  mocks.rateLimit.mockReset();
  mocks.verifyTurnstileToken.mockReset();
  mocks.reviewLetter.mockReset();
  mocks.revalidatePath.mockReset();

  mocks.getHashedClientIp.mockResolvedValue("hashed-ip");
  mocks.rateLimit.mockResolvedValue({
    success: true,
    limit: 5,
    remaining: 4,
    resetAt: Date.now() + 60_000,
    backend: "memory",
  });
  mocks.verifyTurnstileToken.mockResolvedValue({ ok: true, skipped: false });
  mocks.reviewLetter.mockResolvedValue({ flags: [], selfHarm: false });
  mocks.createLetter.mockResolvedValue({
    id: "11111111-1111-4111-8111-111111111111",
    createdAt: new Date(),
  });
});

describe("submitLetterAction", () => {
  it("shows field errors and never touches the database for invalid input", async () => {
    const result = await submitLetterAction(INITIAL, letterForm({ body: "too short" }));

    expect(result.status).toBe("error");
    if (result.status === "error") {
      expect(result.fieldErrors?.body).toBeTruthy();
    }
    expect(mocks.verifyTurnstileToken).not.toHaveBeenCalled();
    expect(mocks.createLetter).not.toHaveBeenCalled();
  });

  it("requires at least one mood", async () => {
    const data = letterForm();
    data.delete("moodTags");
    const result = await submitLetterAction(INITIAL, data);
    expect(result.status).toBe("error");
    expect(mocks.createLetter).not.toHaveBeenCalled();
  });

  it("stops at the rate limit before verifying the bot check", async () => {
    mocks.rateLimit.mockResolvedValue({
      success: false,
      limit: 5,
      remaining: 0,
      resetAt: Date.now() + 60_000,
      backend: "memory",
    });

    const result = await submitLetterAction(INITIAL, letterForm());

    expect(result.status).toBe("error");
    expect(mocks.verifyTurnstileToken).not.toHaveBeenCalled();
    expect(mocks.createLetter).not.toHaveBeenCalled();
  });

  it("forwards the Turnstile token from the form and blocks when verification fails", async () => {
    mocks.verifyTurnstileToken.mockResolvedValue({ ok: false, reason: "rejected" });

    const result = await submitLetterAction(INITIAL, letterForm());

    expect(mocks.verifyTurnstileToken).toHaveBeenCalledWith("turnstile-token");
    expect(result.status).toBe("error");
    expect(mocks.createLetter).not.toHaveBeenCalled();
  });

  it("persists a pending letter with a hashed delete token and moderation flags", async () => {
    mocks.reviewLetter.mockResolvedValue({
      flags: [
        { code: "pii_email", label: "Possible email address", severity: "medium", source: "pii", count: 1 },
      ],
      selfHarm: false,
    });

    const result = await submitLetterAction(INITIAL, letterForm());

    expect(result.status).toBe("success");
    expect(mocks.createLetter).toHaveBeenCalledTimes(1);

    const input = mocks.createLetter.mock.calls[0]?.[0];
    expect(input).toMatchObject({
      recipientLabel: "Mom",
      moodTags: ["love", "hope"],
    });
    expect(input.flags).toHaveLength(1);

    // The raw token is returned once; only its 64-char SHA-256 digest is stored.
    if (result.status === "success") {
      expect(result.token.length).toBeGreaterThan(30);
      expect(input.deleteTokenHash).toMatch(/^[0-9a-f]{64}$/);
      expect(input.deleteTokenHash).not.toBe(result.token);
    }

    expect(mocks.revalidatePath).toHaveBeenCalledWith("/");
  });

  it("returns crisis resources in the result when self-harm indicators matched", async () => {
    mocks.reviewLetter.mockResolvedValue({
      flags: [{ code: "self_harm", label: "Possible self-harm", severity: "high", source: "self_harm" }],
      selfHarm: true,
    });

    const result = await submitLetterAction(INITIAL, letterForm());
    expect(result.status).toBe("success");
    if (result.status === "success") {
      expect(result.selfHarmResources).toBe(true);
    }
  });

  it("rejects a filled honeypot without saving anything", async () => {
    const result = await submitLetterAction(
      INITIAL,
      letterForm({ website: "https://spam.example" }),
    );

    expect(result.status).toBe("error");
    expect(mocks.createLetter).not.toHaveBeenCalled();
  });

  it("surfaces a friendly error when the insert fails", async () => {
    mocks.createLetter.mockRejectedValue(new Error("connection reset"));

    const result = await submitLetterAction(INITIAL, letterForm());

    expect(result.status).toBe("error");
    if (result.status === "error") {
      expect(result.message).toContain("couldn't save");
    }
  });

  it("trims the recipient and body before storing", async () => {
    const result = await submitLetterAction(
      INITIAL,
      letterForm({ recipientLabel: "  Mom  ", body: `   ${BODY}   ` }),
    );

    expect(result.status).toBe("success");
    const input = mocks.createLetter.mock.calls[0]?.[0];
    expect(input.recipientLabel).toBe("Mom");
    expect(input.body).toBe(BODY);
  });
});
