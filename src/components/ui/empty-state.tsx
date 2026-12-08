import type { ReactNode } from "react";
import { AlertCircle, Info, Sparkles } from "lucide-react";
import { cn } from "@/lib/cn";

type EmptyStateProps = {
  title: string;
  message: string;
  tone?: "muted" | "rust" | "accent";
  children?: ReactNode;
  className?: string;
};

const ICON_TONE = {
  muted: "border-border bg-surface-elevated text-muted",
  rust: "border-rust/30 bg-rust-dim text-rust",
  accent: "border-accent/30 bg-accent-dim text-accent",
};

export function EmptyState({
  title,
  message,
  tone = "muted",
  children,
  className,
}: EmptyStateProps) {
  const Icon =
    tone === "rust" ? AlertCircle : tone === "accent" ? Sparkles : Info;

  return (
    <div
      className={cn(
        "radiant-card rounded-2xl border border-border px-6 py-14 text-center",
        className
      )}
    >
      <div
        className={cn(
          "mx-auto inline-flex size-11 items-center justify-center rounded-2xl border",
          ICON_TONE[tone]
        )}
        aria-hidden
      >
        <Icon className="size-5" />
      </div>
      <h3 className="mt-4 text-subhead font-semibold tracking-heading text-foreground">
        {title}
      </h3>
      <p className="mx-auto mt-2 max-w-md text-body leading-relaxed text-secondary">
        {message}
      </p>
      {children ? (
        <div className="mt-6 flex items-center justify-center gap-3">
          {children}
        </div>
      ) : null}
    </div>
  );
}
