import { moderateLetterAction } from "@/lib/admin/actions";

interface ModerationFormProps {
  letterId: string;
  returnTo: string;
  /** Hide "approve" when the letter is already public. */
  showApprove?: boolean;
}

/**
 * One note, three decisions. Buttons carry `name="action"` so the form works
 * with plain HTML and no client JavaScript — and every decision writes an audit
 * entry server-side.
 */
export function ModerationForm({ letterId, returnTo, showApprove = true }: ModerationFormProps) {
  return (
    <form action={moderateLetterAction} className="mt-4 space-y-3">
      <input type="hidden" name="letterId" value={letterId} />
      <input type="hidden" name="returnTo" value={returnTo} />

      <div>
        <label
          htmlFor={`note-${letterId}`}
          className="block text-xs font-semibold uppercase tracking-wide text-ink-soft"
        >
          Note for the log (optional)
        </label>
        <textarea
          id={`note-${letterId}`}
          name="note"
          rows={2}
          maxLength={1000}
          className="field-input mt-1 resize-y text-sm"
          placeholder="Why this decision?"
        />
      </div>

      <div className="flex flex-wrap gap-2">
        {showApprove ? (
          <button type="submit" name="action" value="approve" className="btn btn-primary text-sm">
            Approve
          </button>
        ) : null}
        <button type="submit" name="action" value="reject" className="btn btn-secondary text-sm">
          Reject
        </button>
        <button
          type="submit"
          name="action"
          value="remove"
          className="btn btn-secondary text-sm text-accent-deep"
        >
          Remove
        </button>
      </div>
    </form>
  );
}
