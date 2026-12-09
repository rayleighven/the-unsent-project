import Link from "next/link";

export type NoticeTone = "info" | "warning";

interface PageNoticeProps {
  tone?: NoticeTone;
  children: React.ReactNode;
  action?: { label: string; href: string };
}

export function PageNotice({ tone = "info", children, action }: PageNoticeProps) {
  return (
    <div
      role="status"
      className={`notice flex flex-wrap items-center justify-between gap-3 ${
        tone === "warning" ? "notice-warn" : ""
      }`}
    >
      <p className="text-ink">{children}</p>
      {action ? (
        <Link href={action.href} className="shrink-0 font-medium text-accent hover:text-accent-deep">
          {action.label}
        </Link>
      ) : null}
    </div>
  );
}
