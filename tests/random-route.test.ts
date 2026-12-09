import { describe, expect, it, vi } from "vitest";

const { pickMock } = vi.hoisted(() => ({ pickMock: vi.fn() }));

vi.mock("@/lib/letters/random", () => ({ pickRandomApprovedLetter: pickMock }));

import { GET } from "@/app/random/route";

const BASE = "http://localhost:3000";

describe("GET /random", () => {
  it("redirects to a random approved letter", async () => {
    pickMock.mockResolvedValue({
      id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
      recipientLabel: "someone",
      body: "A body long enough to be a real letter.",
      moodTags: ["hope"],
      createdAt: new Date(),
    });

    const response = await GET(new Request(`${BASE}/random`));

    expect(response.status).toBe(302);
    const location = response.headers.get("location");
    expect(location).not.toBeNull();
    expect(new URL(location!).pathname).toBe(
      "/letters/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
    );
    expect(response.headers.get("cache-control")).toBe("no-store");
  });

  it("sends an empty archive back to the feed with a notice instead of a 404", async () => {
    pickMock.mockResolvedValue(null);

    const response = await GET(new Request(`${BASE}/random`));

    expect(response.status).toBe(302);
    const location = new URL(response.headers.get("location")!);
    expect(location.pathname).toBe("/");
    expect(location.searchParams.get("notice")).toBe("empty");
  });
});
