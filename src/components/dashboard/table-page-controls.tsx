import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

function PageControl({
  href,
  direction,
  children,
}: {
  href: string | null;
  direction: "prev" | "next";
  children: string;
}) {
  const Icon = direction === "prev" ? ChevronLeft : ChevronRight;
  const className =
    "inline-flex h-8 min-w-20 items-center justify-center gap-1 rounded-lg border border-border bg-surface-subtle/80 px-3 text-caption font-medium transition-all";

  if (!href) {
    return (
      <span
        aria-disabled="true"
        className={`${className} cursor-not-allowed text-muted/40`}
      >
        {direction === "prev" ? (
          <Icon className="size-3.5" aria-hidden />
        ) : null}
        {children}
        {direction === "next" ? (
          <Icon className="size-3.5" aria-hidden />
        ) : null}
      </span>
    );
  }

  return (
    <Link
      href={href}
      className={`${className} text-secondary hover:border-border-strong hover:bg-surface-elevated hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent`}
    >
      {direction === "prev" ? <Icon className="size-3.5" aria-hidden /> : null}
      {children}
      {direction === "next" ? <Icon className="size-3.5" aria-hidden /> : null}
    </Link>
  );
}

export function TablePageControls({
  page,
  totalPages,
  pageHref,
  label,
  leading,
}: {
  page: number;
  totalPages: number;
  pageHref: (page: number) => string;
  label: string;
  leading?: ReactNode;
}) {
  if (totalPages <= 1 && !leading) return null;

  return (
    <nav
      aria-label={label}
      className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-t border-border bg-surface-subtle/40 px-5 py-3.5"
    >
      {leading ?? <span />}
      <div className="ml-auto flex flex-wrap items-center gap-x-4 gap-y-2">
        <p className="text-caption text-muted">
          Page{" "}
          <span className="font-mono font-medium text-foreground tabular-nums">
            {page} / {totalPages}
          </span>
        </p>
        <div className="flex items-center gap-2">
          <PageControl
            href={page > 1 ? pageHref(page - 1) : null}
            direction="prev"
          >
            Prev
          </PageControl>
          <PageControl
            href={page < totalPages ? pageHref(page + 1) : null}
            direction="next"
          >
            Next
          </PageControl>
        </div>
      </div>
    </nav>
  );
}
