import Link from "next/link";
import { SearchIcon, ShuffleIcon } from "@/components/icons";
import { MoodFilterLink } from "@/components/mood-chips";
import { MOODS } from "@/lib/letters/constants";
import type { FeedFilters } from "@/lib/letters/feed";
import { feedHref } from "@/lib/letters/hrefs";

interface FeedToolbarProps {
  filters: FeedFilters;
}

/** Mood links preserve the active search, and vice versa. Plain GET forms and
 * anchors only: the whole filtering surface works without JavaScript. */
export function FeedToolbar({ filters }: FeedToolbarProps) {
  const searchQuery = filters.search ?? "";

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <form action="/" method="get" role="search" className="flex w-full items-center gap-2">
          <label htmlFor="feed-search" className="sr-only">
            Search letters by emotion or topic
          </label>
          <div className="relative w-full">
            <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-soft" />
            <input
              id="feed-search"
              name="q"
              type="search"
              defaultValue={searchQuery}
              placeholder="Search by feeling or topic"
              maxLength={120}
              autoComplete="off"
              className="field-input pl-9"
            />
          </div>
          {filters.mood ? <input type="hidden" name="mood" value={filters.mood} /> : null}
          <button type="submit" className="btn btn-secondary shrink-0">
            Search
          </button>
        </form>

        <Link href="/random" prefetch={false} className="btn btn-secondary shrink-0">
          <ShuffleIcon className="h-4 w-4" />
          Random letter
        </Link>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Link
          href={feedHref({ q: filters.search })}
          className={`chip ${filters.mood ? "" : "chip-active"}`}
          aria-current={filters.mood ? undefined : "page"}
          scroll={false}
        >
          All feelings
        </Link>
        {MOODS.map((mood) => (
          <MoodFilterLink
            key={mood.value}
            mood={mood.value}
            active={filters.mood === mood.value}
            href={feedHref({
              q: filters.search,
              mood: filters.mood === mood.value ? null : mood.value,
            })}
          />
        ))}
      </div>
    </div>
  );
}
