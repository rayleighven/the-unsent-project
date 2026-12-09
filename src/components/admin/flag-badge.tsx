import Link from "next/link";
import { FlagIcon } from "@/components/icons";
import type { LetterFlag } from "@/lib/moderation/flags";

const severityStyles: Record<LetterFlag["severity"], string> = {
  high: "border-accent/50 bg-accent-wash text-accent-deep",
  medium: "border-line-strong bg-paper-deep text-ink",
  low: "border-line bg-transparent text-ink-soft",
};

export function FlagBadge({ flag }: { flag: LetterFlag }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-sm border px-2 py-1 text-xs font-medium ${severityStyles[flag.severity]}`}
    >
      <FlagIcon className="h-3.5 w-3.5" />
      {flag.label}
      {flag.count && flag.count > 1 ? (
        <span className="tabular-nums opacity-70">×{flag.count}</span>
      ) : null}
      <span className="sr-only">Severity: {flag.severity}</span>
    </span>
  );
}

export function FlagList({ flags }: { flags: readonly LetterFlag[] }) {
  if (flags.length === 0) {
    return (
      <p className="text-xs text-ink-soft">No automated flags. Still needs a human read.</p>
    );
  }

  return (
    <ul className="flex flex-wrap gap-1.5" aria-label="Automated moderation flags">
      {flags.map((flag) => (
        <li key={flag.code}>
          <FlagBadge flag={flag} />
        </li>
      ))}
    </ul>
  );
}

export function PriorityNote({ flags }: { flags: readonly LetterFlag[] }) {
  const priority = flags.find((flag) => flag.severity === "high");
  if (!priority) return null;

  return (
    <p className="mt-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-accent-deep">
      Priority review
    </p>
  );
}

export function AdminBackLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="text-sm font-medium text-ink-soft hover:text-ink">
      {children}
    </Link>
  );
}
