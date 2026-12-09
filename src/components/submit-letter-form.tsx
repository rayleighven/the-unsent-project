"use client";

import Link from "next/link";
import { useActionState, useCallback, useEffect, useRef, useState } from "react";
import { CopyButton } from "@/components/copy-button";
import { CrisisResources } from "@/components/crisis-resources";
import { EnvelopeIcon } from "@/components/icons";
import { TurnstileWidget } from "@/components/turnstile-widget";
import { submitLetterAction, type SubmitLetterState } from "@/lib/actions/submit-letter";
import { MOODS, MOOD_LABELS, type Mood } from "@/lib/letters/constants";
import { BODY_MAX, BODY_MIN, RECIPIENT_MAX } from "@/lib/validation/letter";

const INITIAL_STATE: SubmitLetterState = { status: "idle" };

interface SubmitLetterFormProps {
  turnstileSiteKey: string | null;
}

export function SubmitLetterForm({ turnstileSiteKey }: SubmitLetterFormProps) {
  const [state, formAction, pending] = useActionState(submitLetterAction, INITIAL_STATE);
  const [selectedMoods, setSelectedMoods] = useState<Mood[]>([]);
  const [bodyLength, setBodyLength] = useState(0);
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);
  // Turnstile tokens are single-use: remount the widget after a failed send so
  // the next attempt carries a fresh token instead of a spent one.
  const [turnstileKey, setTurnstileKey] = useState(0);
  const lastHandledState = useRef<SubmitLetterState>(state);

  const handleToken = useCallback((token: string | null) => {
    setTurnstileToken(token);
  }, []);

  useEffect(() => {
    if (state === lastHandledState.current) return;
    lastHandledState.current = state;
    if (state.status !== "error") return;
    setTurnstileToken(null);
    setTurnstileKey((key) => key + 1);
  }, [state]);

  function toggleMood(mood: Mood) {
    setSelectedMoods((current) => {
      if (current.includes(mood)) return current.filter((item) => item !== mood);
      if (current.length >= 2) return current;
      return [...current, mood];
    });
  }

  if (state.status === "success") {
    return (
      <div className="space-y-6" role="status" aria-live="polite">
        <div className="paper p-6 sm:p-8">
          <p className="eyebrow">Sealed and sent</p>
          <h2 className="mt-2 font-serif text-2xl text-ink">Your letter is with us.</h2>
          <p className="mt-3 text-ink-soft">
            A person reads every letter before it appears in the archive. You don&apos;t
            need to do anything else — come back in a while and look for it.
          </p>

          <div className="mt-6">
            <p className="field-label">Your delete token</p>
            <div className="token-box mt-1 select-all" aria-label="Your delete token">
              {state.token}
            </div>
            <p className="field-help">
              Save this now — it is shown once. You&apos;ll need it to remove your letter
              later, and we only ever store a hash of it.
            </p>
            <div className="mt-3">
              <CopyButton value={state.token} />
            </div>
          </div>
        </div>

        {state.selfHarmResources ? <CrisisResources /> : null}

        <div className="flex flex-wrap gap-3">
          <Link href="/" className="btn btn-secondary">
            Read other letters
          </Link>
          <Link href="/submit" className="btn btn-quiet">
            Write another
          </Link>
        </div>
      </div>
    );
  }

  const fieldErrors = state.status === "error" ? (state.fieldErrors ?? {}) : {};
  const formError = state.status === "error" ? state.message : null;
  const waitingOnBotCheck = Boolean(turnstileSiteKey) && !turnstileToken;

  return (
    <form action={formAction} className="space-y-7" noValidate>
      {formError ? (
        <div className="notice notice-warn" role="alert">
          <p className="font-medium text-ink">Your letter wasn&apos;t sent.</p>
          <p className="mt-1 text-ink-soft">{formError}</p>
        </div>
      ) : null}

      <div>
        <label htmlFor="recipientLabel" className="field-label">
          To…
        </label>
        <input
          id="recipientLabel"
          name="recipientLabel"
          type="text"
          maxLength={RECIPIENT_MAX}
          placeholder="Mom, my old self, the person I almost was"
          autoComplete="off"
          required
          aria-invalid={fieldErrors.recipientLabel ? "true" : undefined}
          aria-describedby={
            fieldErrors.recipientLabel ? "recipientLabel-help recipientLabel-error" : "recipientLabel-help"
          }
          className="field-input font-serif text-lg"
        />
        {fieldErrors.recipientLabel ? (
          <span id="recipientLabel-error" className="field-error">
            {fieldErrors.recipientLabel}
          </span>
        ) : null}
        <p id="recipientLabel-help" className="field-help">
          A name, a role, or just a feeling. {RECIPIENT_MAX} characters.
        </p>
      </div>

      <div>
        <label htmlFor="body" className="field-label">
          The letter
        </label>
        <textarea
          id="body"
          name="body"
          rows={12}
          maxLength={BODY_MAX}
          required
          onChange={(event) => setBodyLength(event.target.value.length)}
          aria-invalid={fieldErrors.body ? "true" : undefined}
          aria-describedby={fieldErrors.body ? "body-help body-error" : "body-help"}
          placeholder="Write it the way you would have written it then. No one here knows who you are."
          className="field-input letter-body min-h-[18rem] resize-y p-4 text-base"
        />
        {fieldErrors.body ? (
          <span id="body-error" className="field-error">
            {fieldErrors.body}
          </span>
        ) : null}
        <div id="body-help" className="field-help flex flex-wrap justify-between gap-2">
          <span>
            {BODY_MIN}–{BODY_MAX} characters. Line breaks are kept.
          </span>
          <span className="tabular-nums" aria-hidden="true">
            {bodyLength}/{BODY_MAX}
          </span>
        </div>
      </div>

      <fieldset>
        <legend className="field-label">What does it feel like?</legend>
        <p id="mood-help" className="field-help mt-0 mb-3">
          Choose one or two. This is how readers will find your letter.
        </p>
        <div className="flex flex-wrap gap-2">
          {MOODS.map((mood) => {
            const checked = selectedMoods.includes(mood.value);
            const atLimit = selectedMoods.length >= 2 && !checked;
            return (
              <label key={mood.value} className="relative cursor-pointer">
                <input
                  type="checkbox"
                  name="moodTags"
                  value={mood.value}
                  checked={checked}
                  onChange={() => toggleMood(mood.value)}
                  disabled={atLimit}
                  aria-describedby="mood-help"
                  className="peer sr-only"
                />
                <span
                  className="chip transition-transform peer-checked:border-ink peer-checked:bg-ink peer-checked:text-sheet peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-focus peer-disabled:cursor-not-allowed peer-disabled:opacity-40"
                >
                  <span
                    aria-hidden="true"
                    className="mood-dot"
                    style={{ backgroundColor: `var(--color-mood-${mood.value})` }}
                  />
                  {MOOD_LABELS[mood.value]}
                </span>
              </label>
            );
          })}
        </div>
        {fieldErrors.moodTags ? (
          <span className="field-error">{fieldErrors.moodTags}</span>
        ) : null}
      </fieldset>

      {/* Honeypot: hidden from people, tempting to bots. */}
      <div aria-hidden="true" className="hidden">
        <label htmlFor="website">Website</label>
        <input id="website" name="website" type="text" tabIndex={-1} autoComplete="off" />
      </div>

      <div>
        {turnstileSiteKey ? (
          <>
            <span className="field-label">Quick check</span>
            <input type="hidden" name="turnstileToken" value={turnstileToken ?? ""} />
            <TurnstileWidget
              key={turnstileKey}
              siteKey={turnstileSiteKey}
              onToken={handleToken}
            />
            {waitingOnBotCheck ? (
              <p className="field-help">Complete this check to enable sending.</p>
            ) : null}
          </>
        ) : (
          <p className="field-help">
            The bot check is disabled in this environment. It is required in production.
          </p>
        )}
      </div>

      <div className="flex flex-col gap-3 border-t border-line pt-5 sm:flex-row sm:items-center sm:justify-between">
        <p className="prose-note max-w-sm">
          Letters are reviewed by a person before they appear. No account, no name, no IP
          address is stored.
        </p>
        <button
          type="submit"
          className="btn btn-primary"
          disabled={pending || waitingOnBotCheck}
        >
          <EnvelopeIcon className="h-4 w-4" />
          {pending ? "Sending…" : "Send it to the archive"}
        </button>
      </div>
    </form>
  );
}
