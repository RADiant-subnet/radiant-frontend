"use client";

import { EmptyState } from "@/components/ui/empty-state";

export default function DashboardError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <EmptyState
      tone="rust"
      title="Dashboard error"
      message="An unexpected error occurred while rendering this view. Retry to reload data from the validator API."
    >
      <button
        type="button"
        onClick={reset}
        className="border border-border px-4 py-2 font-mono text-caption uppercase tracking-caps text-foreground hover:border-accent"
      >
        Retry
      </button>
    </EmptyState>
  );
}
