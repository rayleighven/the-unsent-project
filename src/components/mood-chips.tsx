import Link from "next/link";
import { MOOD_COLORS, MOOD_LABELS, type Mood } from "@/lib/letters/constants";

export function MoodDot({ mood }: { mood: Mood }) {
  return (
    <span
      aria-hidden="true"
      className="mood-dot"
      style={{ backgroundColor: MOOD_COLORS[mood] }}
    />
  );
}

/** Non-interactive mood label for a letter. */
export function MoodBadge({ mood }: { mood: Mood }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-[0.8125rem] text-ink-soft">
      <MoodDot mood={mood} />
      {MOOD_LABELS[mood]}
    </span>
  );
}

export function MoodBadgeList({ moods }: { moods: readonly Mood[] }) {
  return (
    <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
      {moods.map((mood) => (
        <MoodBadge key={mood} mood={mood} />
      ))}
    </span>
  );
}

interface MoodFilterLinkProps {
  mood: Mood;
  href: string;
  active: boolean;
}

/** Filter chip as a real link so it works without JavaScript. */
export function MoodFilterLink({ mood, href, active }: MoodFilterLinkProps) {
  return (
    <Link
      href={href}
      className={`chip ${active ? "chip-active" : ""}`}
      aria-current={active ? "page" : undefined}
      scroll={false}
    >
      <MoodDot mood={mood} />
      {MOOD_LABELS[mood]}
    </Link>
  );
}
