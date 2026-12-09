import { REPORT_REASONS } from "@/lib/letters/constants";
import { reportLetterAction } from "@/lib/actions/report-letter";
import { REPORT_NOTE_MAX } from "@/lib/validation/letter";

/**
 * Report form. Inside a <details> so it is out of the reading path until
 * needed, and native form controls so it works without JavaScript.
 */
export function ReportForm({ letterId }: { letterId: string }) {
  return (
    <details className="group mt-8 border-t border-line pt-5">
      <summary className="flex cursor-pointer list-none items-center gap-2 rounded-sm text-sm font-medium text-ink-soft transition-colors hover:text-ink">
        <span
          aria-hidden="true"
          className="inline-block transition-transform group-open:rotate-90"
        >
          ›
        </span>
        Something wrong with this letter?
      </summary>

      <form action={reportLetterAction} className="mt-5 space-y-4">
        <input type="hidden" name="letterId" value={letterId} />

        <div>
          <label htmlFor="report-reason" className="field-label">
            Reason
          </label>
          <select
            id="report-reason"
            name="reason"
            required
            className="field-input"
            defaultValue=""
          >
            <option value="" disabled>
              Choose a reason
            </option>
            {REPORT_REASONS.map((reason) => (
              <option key={reason.value} value={reason.value}>
                {reason.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="report-note" className="field-label">
            Anything to add? <span className="font-normal normal-case tracking-normal">(optional)</span>
          </label>
          <textarea
            id="report-note"
            name="note"
            rows={3}
            maxLength={REPORT_NOTE_MAX}
            className="field-input resize-y"
            aria-describedby="report-note-help"
          />
          <p id="report-note-help" className="field-help">
            Your report is anonymous. Three reports take a letter back to human review
            automatically.
          </p>
        </div>

        <button type="submit" className="btn btn-secondary">
          Send report
        </button>
      </form>
    </details>
  );
}
