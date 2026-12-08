import type { ComponentType, ReactNode } from "react";
import { cn } from "@/lib/cn";

export type DashboardIcon = ComponentType<{ className?: string }>;

type AccentTone = "accent" | "gold" | "emerald" | "rust" | "neutral";

const ICON_BADGE_TONE: Record<AccentTone, string> = {
  accent: "bg-accent-dim text-accent border-accent/20",
  gold: "bg-gold-dim text-gold border-gold/25",
  emerald: "bg-emerald-dim text-emerald border-emerald/20",
  rust: "bg-rust-dim text-rust border-rust/20",
  neutral: "bg-surface-elevated text-secondary border-border",
};

export function Panel({
  icon: Icon,
  title,
  meta,
  tone = "accent",
  bodyClassName = "divide-y divide-border",
  children,
}: {
  icon: DashboardIcon;
  title: string;
  meta?: ReactNode;
  tone?: AccentTone;
  bodyClassName?: string;
  children: ReactNode;
}) {
  return (
    <section
      aria-label={title}
      className="radiant-card overflow-hidden rounded-2xl border border-border backdrop-blur-md"
    >
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-surface-elevated/35 px-5 py-3.5">
        <div className="flex items-center gap-2.5">
          <span
            className={cn(
              "inline-flex size-7 shrink-0 items-center justify-center rounded-lg border",
              ICON_BADGE_TONE[tone]
            )}
            aria-hidden
          >
            <Icon className="size-3.5" />
          </span>
          <h2 className="text-body font-semibold tracking-heading text-foreground">
            {title}
          </h2>
        </div>
        {meta ? (
          <div className="rounded-full border border-border bg-surface-subtle/80 px-2.5 py-0.5 font-mono text-label font-medium text-muted">
            {meta}
          </div>
        ) : null}
      </header>
      <div className={bodyClassName}>{children}</div>
    </section>
  );
}

export function PanelRow({
  label,
  className,
  children,
}: {
  label: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={cn("px-5 py-3.5", className)}>
      <p className="text-label font-semibold tracking-label text-muted uppercase">
        {label}
      </p>
      <div className="mt-1.5 font-mono text-body-sm text-foreground">
        {children}
      </div>
    </div>
  );
}

export function StatStrip({
  label,
  className,
  children,
}: {
  label: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section
      aria-label={label}
      className={cn("grid gap-4 [&>*]:min-w-0", className)}
    >
      {children}
    </section>
  );
}

export function StatTile({
  icon: Icon,
  label,
  value,
  hint,
  tone = "accent",
  children,
}: {
  icon: DashboardIcon;
  label: string;
  value: ReactNode;
  hint?: string;
  tone?: AccentTone;
  children?: ReactNode;
}) {
  return (
    <div className="radiant-tile group min-w-0 rounded-2xl border border-border p-5 transition-colors hover:border-border-strong">
      <div className="flex items-center justify-between gap-3">
        <p className="text-caption font-medium text-muted">{label}</p>
        <span
          className={cn(
            "inline-flex size-7 shrink-0 items-center justify-center rounded-lg border",
            ICON_BADGE_TONE[tone]
          )}
          aria-hidden
        >
          <Icon className="size-3.5" />
        </span>
      </div>
      <div className="mt-3 min-w-0 font-mono text-metric font-semibold tracking-heading wrap-break-word text-foreground">
        {value}
      </div>
      {children}
      {hint ? (
        <p className="mt-2 text-caption leading-snug text-muted">{hint}</p>
      ) : null}
    </div>
  );
}
