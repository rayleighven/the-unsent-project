import { beforeEach, describe, expect, it, vi } from "vitest";

const { authMock, selectMock, executeMock, redirectMock, revalidateMock } = vi.hoisted(
  () => ({
    authMock: vi.fn(),
    selectMock: vi.fn(),
    executeMock: vi.fn(),
    redirectMock: vi.fn(),
    revalidateMock: vi.fn(),
  }),
);

vi.mock("@/auth", () => ({ auth: authMock }));
vi.mock("@/lib/db", () => ({
  db: { select: selectMock, execute: executeMock },
}));
vi.mock("next/navigation", () => ({ redirect: redirectMock }));
vi.mock("next/cache", () => ({ revalidatePath: revalidateMock }));

import { moderateLetterAction } from "@/lib/admin/actions";
import { AdminAuthorizationError, getAdminUser } from "@/lib/auth/admin";

class RedirectSignal extends Error {
  constructor(readonly url: string) {
    super(`redirect:${url}`);
  }
}

const LETTER_ID = "11111111-1111-4111-8111-111111111111";
const ADMIN_ID = "22222222-2222-4222-8222-222222222222";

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

function formData(fields: Record<string, string>): FormData {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) data.set(key, value);
  return data;
}

function sessionFor(role: "admin" | "moderator") {
  return {
    user: { id: ADMIN_ID, email: "admin@example.com", role },
    expires: new Date(Date.now() + 60_000).toISOString(),
  };
}

beforeEach(() => {
  authMock.mockReset();
  selectMock.mockReset();
  executeMock.mockReset();
  redirectMock.mockReset();
  redirectMock.mockImplementation((url: string) => {
    throw new RedirectSignal(url);
  });
});

async function captureRedirect(promise: Promise<unknown>): Promise<string> {
  try {
    await promise;
    throw new Error("Expected a redirect, but the action completed.");
  } catch (error) {
    if (error instanceof RedirectSignal) return error.url;
    throw error;
  }
}

describe("admin authorization", () => {
  it("rejects an anonymous caller before any database access", async () => {
    authMock.mockResolvedValue(null);

    const url = await captureRedirect(
      moderateLetterAction(formData({ letterId: LETTER_ID, action: "approve" })),
    );

    expect(url).toBe("/admin/login?error=forbidden");
    expect(selectMock).not.toHaveBeenCalled();
    expect(executeMock).not.toHaveBeenCalled();
  });

  it("rejects a signed-in user whose database role is not admin (defense in depth)", async () => {
    authMock.mockResolvedValue(sessionFor("admin"));
    selectMock.mockReturnValue(
      chainFor([
        { id: ADMIN_ID, email: "mod@example.com", name: "Mod", role: "moderator" },
      ]),
    );

    const url = await captureRedirect(
      moderateLetterAction(formData({ letterId: LETTER_ID, action: "approve" })),
    );

    expect(url).toBe("/admin/login?error=forbidden");
    expect(executeMock).not.toHaveBeenCalled();
  });

  it("rejects a session claiming a moderator role", async () => {
    authMock.mockResolvedValue(sessionFor("moderator"));
    selectMock.mockReturnValue(
      chainFor([{ id: ADMIN_ID, email: "mod@example.com", name: "Mod", role: "moderator" }]),
    );

    const url = await captureRedirect(
      moderateLetterAction(formData({ letterId: LETTER_ID, action: "approve" })),
    );

    expect(url).toBe("/admin/login?error=forbidden");
    expect(executeMock).not.toHaveBeenCalled();
  });

  it("rejects an admin session whose user row has been deleted", async () => {
    authMock.mockResolvedValue(sessionFor("admin"));
    selectMock.mockReturnValue(chainFor([]));

    await expect(getAdminUser()).resolves.toBeNull();
  });

  it("exposes a throwable guard for server actions", async () => {
    authMock.mockResolvedValue(null);
    const { requireAdminAction } = await import("@/lib/auth/admin");
    await expect(requireAdminAction()).rejects.toBeInstanceOf(AdminAuthorizationError);
  });

  it("lets a real admin apply an action and write the audit entry", async () => {
    authMock.mockResolvedValue(sessionFor("admin"));
    selectMock
      .mockReturnValueOnce(
        chainFor([{ id: ADMIN_ID, email: "admin@example.com", name: "Admin", role: "admin" }]),
      )
      .mockReturnValueOnce(chainFor([{ status: "pending" }]));
    executeMock.mockResolvedValue({ rows: [{ id: "audit-entry-id" }] });

    const url = await captureRedirect(
      moderateLetterAction(
        formData({ letterId: LETTER_ID, action: "approve", note: "Kind and specific." }),
      ),
    );

    expect(url).toBe("/admin?notice=approve");
    expect(executeMock).toHaveBeenCalledTimes(1);
    expect(revalidateMock).toHaveBeenCalledWith("/");
  });

  it("refuses an invalid transition without touching the letter", async () => {
    authMock.mockResolvedValue(sessionFor("admin"));
    selectMock
      .mockReturnValueOnce(
        chainFor([{ id: ADMIN_ID, email: "admin@example.com", name: "Admin", role: "admin" }]),
      )
      .mockReturnValueOnce(chainFor([{ status: "rejected" }]));

    const url = await captureRedirect(
      moderateLetterAction(formData({ letterId: LETTER_ID, action: "reject" })),
    );

    expect(url).toBe("/admin?notice=stale");
    expect(executeMock).not.toHaveBeenCalled();
  });

  it("reports a stale decision when the guarded update matches no row", async () => {
    authMock.mockResolvedValue(sessionFor("admin"));
    selectMock
      .mockReturnValueOnce(
        chainFor([{ id: ADMIN_ID, email: "admin@example.com", name: "Admin", role: "admin" }]),
      )
      .mockReturnValueOnce(chainFor([{ status: "pending" }]));
    executeMock.mockResolvedValue({ rows: [] });

    const url = await captureRedirect(
      moderateLetterAction(formData({ letterId: LETTER_ID, action: "approve" })),
    );

    expect(url).toBe("/admin?notice=stale");
  });

  it("ignores an off-site returnTo target", async () => {
    authMock.mockResolvedValue(sessionFor("admin"));
    selectMock
      .mockReturnValueOnce(
        chainFor([{ id: ADMIN_ID, email: "admin@example.com", name: "Admin", role: "admin" }]),
      )
      .mockReturnValueOnce(chainFor([{ status: "pending" }]));
    executeMock.mockResolvedValue({ rows: [{ id: "audit-entry-id" }] });

    const url = await captureRedirect(
      moderateLetterAction(
        formData({
          letterId: LETTER_ID,
          action: "approve",
          returnTo: "https://evil.example/phish",
        }),
      ),
    );

    expect(url).toBe("/admin?notice=approve");
    expect(url).not.toContain("evil.example");
  });
});
