import { describe, expect, it } from "vitest";
import {
  ACTION_TARGET_STATUS,
  canTransition,
  InvalidStatusTransitionError,
  assertTransition,
  isPubliclyVisible,
  isWritableByToken,
  STATUS_TRANSITIONS,
  targetStatusForAction,
} from "@/lib/letters/status";
import { LETTER_STATUSES, MODERATION_ACTIONS } from "@/lib/letters/constants";

describe("letter status transitions", () => {
  it("covers every status in the transition table", () => {
    expect(Object.keys(STATUS_TRANSITIONS).sort()).toEqual([...LETTER_STATUSES].sort());
  });

  it("only ever points at known statuses", () => {
    for (const targets of Object.values(STATUS_TRANSITIONS)) {
      for (const target of targets) {
        expect(LETTER_STATUSES).toContain(target);
      }
    }
  });

  it("lets a pending letter be published, rejected or removed", () => {
    expect(canTransition("pending", "approved")).toBe(true);
    expect(canTransition("pending", "rejected")).toBe(true);
    expect(canTransition("pending", "removed")).toBe(true);
  });

  it("lets reports pull an approved letter back to pending", () => {
    expect(canTransition("approved", "pending")).toBe(true);
  });

  it("blocks nonsensical moves", () => {
    expect(canTransition("pending", "pending")).toBe(false);
    expect(canTransition("rejected", "pending")).toBe(false);
    expect(canTransition("removed", "pending")).toBe(false);
    expect(canTransition("removed", "rejected")).toBe(false);
    expect(canTransition("approved", "approved")).toBe(false);
  });

  it("maps every moderation action to its target status", () => {
    for (const action of MODERATION_ACTIONS) {
      expect(LETTER_STATUSES).toContain(ACTION_TARGET_STATUS[action]);
      expect(targetStatusForAction(action)).toBe(ACTION_TARGET_STATUS[action]);
    }
  });

  it("throws a typed error instead of silently applying an invalid move", () => {
    expect(() => assertTransition("removed", "rejected")).toThrowError(
      InvalidStatusTransitionError,
    );
    expect(() => assertTransition("pending", "approved")).not.toThrow();
  });

  it("only treats approved letters as publicly visible", () => {
    expect(isPubliclyVisible("approved")).toBe(true);
    for (const status of ["pending", "rejected", "removed"] as const) {
      expect(isPubliclyVisible(status)).toBe(false);
    }
  });

  it("stops the delete token working once moderation is final", () => {
    expect(isWritableByToken("pending")).toBe(true);
    expect(isWritableByToken("approved")).toBe(true);
    expect(isWritableByToken("rejected")).toBe(false);
    expect(isWritableByToken("removed")).toBe(false);
  });
});
