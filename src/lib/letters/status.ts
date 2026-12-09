import {
  MODERATION_ACTIONS,
  type LetterStatus,
  type ModerationActionType,
} from "./constants";

/**
 * Status machine for a letter.
 *
 * pending   -> approved | rejected | removed
 * approved  -> pending (report threshold or manual re-review) | rejected | removed
 * rejected  -> approved | removed
 * removed   -> approved (restored after review)
 *
 * `removed` is terminal for writers: the delete token stops working once a
 * letter is removed or rejected, so a leaked token cannot resurrect content.
 */
export const STATUS_TRANSITIONS: Record<LetterStatus, readonly LetterStatus[]> = {
  pending: ["approved", "rejected", "removed"],
  approved: ["pending", "rejected", "removed"],
  rejected: ["approved", "removed"],
  removed: ["approved"],
};

export const ACTION_TARGET_STATUS: Record<ModerationActionType, LetterStatus> = {
  approve: "approved",
  reject: "rejected",
  remove: "removed",
};

export const ACTION_LABELS: Record<ModerationActionType, string> = {
  approve: "Approved",
  reject: "Rejected",
  remove: "Removed",
};

export function isLetterStatus(value: unknown): value is LetterStatus {
  return (
    value === "pending" ||
    value === "approved" ||
    value === "rejected" ||
    value === "removed"
  );
}

export function isModerationAction(value: unknown): value is ModerationActionType {
  return (
    typeof value === "string" &&
    (MODERATION_ACTIONS as readonly string[]).includes(value)
  );
}

export function targetStatusForAction(action: ModerationActionType): LetterStatus {
  return ACTION_TARGET_STATUS[action];
}

export function canTransition(from: LetterStatus, to: LetterStatus): boolean {
  return STATUS_TRANSITIONS[from].includes(to);
}

export class InvalidStatusTransitionError extends Error {
  constructor(
    readonly from: LetterStatus,
    readonly to: LetterStatus,
  ) {
    super(`Cannot move a letter from "${from}" to "${to}".`);
    this.name = "InvalidStatusTransitionError";
  }
}

export function assertTransition(from: LetterStatus, to: LetterStatus): void {
  if (!canTransition(from, to)) throw new InvalidStatusTransitionError(from, to);
}

/** Statuses that are publicly readable. */
export function isPubliclyVisible(status: LetterStatus): boolean {
  return status === "approved";
}

/** A writer's token stops working once the letter is no longer in review/feed. */
export function isWritableByToken(status: LetterStatus): boolean {
  return status === "pending" || status === "approved";
}
