import type { ComponentType, ReactNode } from "react";
import { cn } from "@/lib/cn";

export type DashboardIcon = ComponentType<{ className?: string }>;

export function Panel({
  icon: Icon,
  title,
  meta,
  bodyClassName = "divide-y divide-border",
  children,
}: {
  icon: DashboardIcon;
  title: string;
  meta?: ReactNode;
  bodyClassName?: string;
  children: ReactNode;
}) {
  return (
    <section
      aria-label={title}
      className="border border-border bg-surface/35 backdrop-blur-xs"
    >
      <header className="flex items-center justify-between gap-3 border-b border-border bg-surface/65 px-4 py-3">
        <div className="flex items-center gap-2">
          <Icon className="size-3.5 shrink-0 text-muted" aria-hidden />
          <h2 className="font-mono text-caption uppercase tracking-caps text-muted">
            {title}
          </h2>
        </div>
        {meta ? (
          <p className="font-serif text-body-lg italic text-muted">{meta}</p>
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
    <div className={cn("px-4 py-3", className)}>
      <p className="font-mono text-caption uppercase tracking-caps text-muted">
        {label}
      </p>
      <div className="mt-1.5 font-mono text-body text-foreground">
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
      className={cn(
        "grid gap-px border border-border bg-border [&>*]:min-w-0",
        className
      )}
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
  children,
}: {
  icon: DashboardIcon;
  label: string;
  value: ReactNode;
  hint?: string;
  children?: ReactNode;
}) {
  return (
    <div className="min-w-0 bg-surface px-5 py-4">
      <div className="flex items-center gap-2">
        <Icon className="size-3.5 shrink-0 text-muted" aria-hidden />
        <p className="font-mono text-caption uppercase tracking-caps text-muted">
          {label}
        </p>
      </div>
      <div className="mt-3 min-w-0 font-mono text-title tracking-tight wrap-break-word text-foreground">
        {value}
      </div>
      {children}
      {hint ? (
        <p className="mt-2 font-mono text-body text-muted">{hint}</p>
      ) : null}
    </div>
  );
}
