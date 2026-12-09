import { AlertIcon } from "@/components/icons";

/**
 * Required content note: letters may contain sensitive emotional material.
 * Stated plainly once, at the top of the feed, not repeated per letter.
 */
export function ContentNote() {
  return (
    <aside
      aria-label="Content note"
      className="notice flex items-start gap-3"
    >
      <AlertIcon className="mt-0.5 h-4 w-4 shrink-0 text-ink-soft" />
      <p className="text-ink-soft">
        <span className="font-medium text-ink">A gentle note:</span> these letters hold
        grief, anger, longing and love. Some contain sensitive emotional content. Read at
        your own pace, and step away whenever you need to.
      </p>
    </aside>
  );
}
