"use client";

import { Check, Copy } from "lucide-react";
import { useState, type MouseEvent } from "react";
import { cn } from "@/lib/cn";

type CopyableMonoProps = {
  value: string;
  display?: string;
  href?: string | null;
  hint?: string;
  className?: string;
  iconOnly?: boolean;
};

export function CopyableMono({
  value,
  display,
  href,
  hint,
  className = "",
  iconOnly = false,
}: CopyableMonoProps) {
  const [copied, setCopied] = useState(false);

  async function onCopy(event: MouseEvent<HTMLButtonElement>) {
    event.preventDefault();
    event.stopPropagation();
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1400);
    } catch {}
  }

  const label = copied ? "Copied" : `Copy ${value}`;

  const copyIcon = (
    <span
      className={`inline-flex shrink-0 cursor-pointer text-muted transition-all group-hover:opacity-100 group-focus-visible:opacity-100 ${
        copied ? "opacity-100" : "opacity-55"
      }`}
    >
      {copied ? (
        <Check className="size-3.5 text-emerald" aria-hidden />
      ) : (
        <Copy className="size-3.5" aria-hidden />
      )}
    </span>
  );

  const shell = cn(
    "group inline-flex min-w-0 max-w-full items-center gap-1.5 font-mono text-body-sm tracking-tight text-secondary transition-colors",
    className
  );

  if (href) {
    return (
      <span className={cn(shell, "relative")}>
        <a
          href={href}
          target="_blank"
          rel="noreferrer"
          title={hint ?? value}
          aria-label={hint ?? `Open ${value}`}
          className="truncate text-accent/90 underline decoration-accent/30 underline-offset-4 transition-colors hover:text-accent hover:decoration-accent"
        >
          {display ?? value}
        </a>
        <button
          type="button"
          onClick={onCopy}
          aria-label={label}
          className="inline-flex cursor-pointer rounded p-0.5 hover:bg-surface-elevated hover:text-foreground"
        >
          {copyIcon}
        </button>
      </span>
    );
  }

  return (
    <button
      type="button"
      onClick={onCopy}
      title={label}
      aria-label={label}
      className={cn(
        iconOnly ? "inline-flex" : "group inline-flex",
        "min-w-0 max-w-full cursor-pointer items-center gap-1.5 rounded font-mono text-body-sm tracking-tight text-secondary transition-colors hover:text-foreground",
        className
      )}
    >
      {iconOnly ? null : (
        <span className="min-w-0 truncate">{display ?? value}</span>
      )}
      {copyIcon}
    </button>
  );
}
