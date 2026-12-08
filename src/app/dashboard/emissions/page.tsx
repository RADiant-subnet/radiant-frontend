import type { Metadata } from "next";
import { Suspense } from "react";
import { Flame } from "lucide-react";
import { BackLink } from "@/components/dashboard/back-link";
import { EmissionsView } from "@/components/dashboard/emissions-view";
import { SectionUnavailable } from "@/components/dashboard/section-unavailable";
import { EmptyState } from "@/components/ui/empty-state";
import { getCampaigns, getInfo, getWeights } from "@/lib/api/endpoints";
import { isNotFound, isUnavailable } from "@/lib/api/errors";

export const metadata: Metadata = {
  title: "Emissions & Weights",
  description:
    "Latest owner validator weight vector, active campaign leader emissions, decay progress, and burn residual.",
};

async function EmissionsContent() {
  let payload: {
    weights: Awaited<ReturnType<typeof getWeights>>;
    campaigns: Awaited<ReturnType<typeof getCampaigns>>;
    info: Awaited<ReturnType<typeof getInfo>> | null;
  } | null = null;
  let loadError: unknown = null;

  try {
    const [weights, campaigns, info] = await Promise.all([
      getWeights(),
      getCampaigns().catch(() => []),
      getInfo().catch(() => null),
    ]);
    payload = { weights, campaigns, info };
  } catch (error) {
    loadError = error;
  }

  if (loadError || !payload) {
    if (isNotFound(loadError)) {
      return (
        <EmptyState
          tone="accent"
          title="No weight set yet"
          message="The owner validator has not computed an emission weight vector yet. Once the weights service runs, UID allocations and burn residuals will appear here."
        />
      );
    }
    return (
      <SectionUnavailable
        message={
          isUnavailable(loadError)
            ? "Emissions data is temporarily unavailable (validator API unreachable)."
            : "Could not load emissions weights."
        }
      />
    );
  }

  return (
    <EmissionsView
      weights={payload.weights}
      campaigns={payload.campaigns}
      network={payload.info?.network ?? "test"}
      netuid={payload.info?.netuid ?? 292}
    />
  );
}

export default function EmissionsPage() {
  return (
    <div className="space-y-7">
      <div className="space-y-4">
        <BackLink href="/dashboard" label="All campaigns" />
        <header className="space-y-3">
          <div className="inline-flex items-center gap-2 rounded-full border border-gold/25 bg-gold-dim px-3 py-1 text-label font-semibold tracking-caps text-gold uppercase">
            <Flame className="size-3.5" aria-hidden />
            Subnet Incentives
          </div>
          <h1 className="text-display-section font-bold leading-display tracking-display text-foreground">
            Emissions &amp; Burn
          </h1>
          <p className="max-w-[60ch] text-body-lg leading-relaxed text-secondary">
            Latest owner weight vector across open campaigns, linear leader
            decay progress, and residual burn allocation.
          </p>
        </header>
      </div>

      <Suspense
        fallback={
          <div className="h-72 animate-pulse rounded-2xl border border-border bg-surface/50" />
        }
      >
        <EmissionsContent />
      </Suspense>
    </div>
  );
}
