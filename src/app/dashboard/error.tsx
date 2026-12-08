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
        className="rounded-lg border border-accent/40 bg-accent-dim px-4 py-2 text-body-sm font-semibold text-accent transition-colors hover:border-accent hover:text-foreground"
      >
        Retry
      </button>
    </EmptyState>
  );
}
