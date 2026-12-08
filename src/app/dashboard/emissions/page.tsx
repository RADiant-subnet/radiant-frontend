import type { Metadata } from "next";
import { Suspense } from "react";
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
    <div className="space-y-8">
      <div className="flex items-start gap-4">
        <BackLink href="/dashboard" label="All campaigns" />
        <header>
          <h1 className="display-serif text-display-section leading-display text-foreground">
            Emissions &amp; Burn
          </h1>
          <p className="mt-3 max-w-[54ch] text-body-lg leading-relaxed text-secondary">
            Latest owner weight vector across open campaigns, linear leader
            decay progress, and residual burn allocation.
          </p>
        </header>
      </div>

      <Suspense
        fallback={
          <div className="h-72 animate-pulse border border-border bg-border/10" />
        }
      >
        <EmissionsContent />
      </Suspense>
    </div>
  );
}
