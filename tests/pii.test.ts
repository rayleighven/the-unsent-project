import { describe, expect, it } from "vitest";
import { detectPii, hasPii } from "@/lib/moderation/pii";

function codes(text: string): string[] {
  return detectPii(text).map((flag) => flag.code);
}

function flagFor(text: string, code: string) {
  return detectPii(text).find((flag) => flag.code === code);
}

describe("PII detection", () => {
  it("detects email addresses", () => {
    expect(codes("Write to me at jane.doe+letters@example.com please")).toContain(
      "pii_email",
    );
  });

  it("detects Philippine mobile formats", () => {
    for (const number of [
      "+63 917 123 4567",
      "+639171234567",
      "0917 123 4567",
      "09171234567",
      "0998-123-4567",
    ]) {
      expect(codes(`You can text me on ${number} anytime`), number).toContain("pii_phone");
    }
  });

  it("detects international phone numbers", () => {
    for (const number of ["+1 (555) 123-4567", "+44 20 7946 0958", "555-123-4567"]) {
      expect(codes(`Call ${number}`), number).toContain("pii_phone");
    }
  });

  it("detects links and social profile URLs", () => {
    for (const link of [
      "https://example.com/letter",
      "www.example.org",
      "instagram.com/janedoe",
      "t.me/someone",
    ]) {
      expect(codes(`Look at ${link}`), link).toContain("pii_url");
    }
  });

  it("detects social media handles without mistaking emails for handles", () => {
    expect(codes("Find me @janedoe_99 if you want")).toContain("pii_handle");
    expect(codes("Write to jane@example.com")).not.toContain("pii_handle");
  });

  it("counts repeated matches of the same category", () => {
    const flag = flagFor("a@b.co and c@d.co and e@f.co", "pii_email");
    expect(flag?.count).toBe(3);
  });

  it("never stores the matched text in the flag payload", () => {
    const flags = detectPii("Email jane.doe@example.com or call +63 917 123 4567");
    const serialized = JSON.stringify(flags);
    expect(serialized).not.toContain("jane.doe@example.com");
    expect(serialized).not.toContain("917 123 4567");
    expect(serialized).not.toContain("example.com");
  });

  it("leaves ordinary emotional prose alone", () => {
    const text =
      "I was 9 years old in 2026. We met at 9:30 pm and I said it maybe 20 times. " +
      "100,000 people could have been there. It was 3 days before March, and I still " +
      "remember the way the light looked at 4 in the afternoon.";
    expect(detectPii(text)).toEqual([]);
    expect(hasPii(text)).toBe(false);
  });

  it("reports severity and source for the admin queue", () => {
    for (const flag of detectPii("mail me at a@b.co")) {
      expect(flag.source).toBe("pii");
      expect(["low", "medium", "high"]).toContain(flag.severity);
    }
  });
});
