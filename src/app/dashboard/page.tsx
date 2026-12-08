import { Suspense } from "react";
import { Activity } from "lucide-react";
import { CampaignList } from "@/components/dashboard/campaign-list";

function CampaignsFallback() {
  return (
    <div className="space-y-6" aria-label="Loading campaigns">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="h-28 animate-pulse rounded-2xl border border-border bg-surface/50" />
        <div className="h-28 animate-pulse rounded-2xl border border-border bg-surface/50" />
        <div className="h-28 animate-pulse rounded-2xl border border-border bg-surface/50" />
        <div className="h-28 animate-pulse rounded-2xl border border-border bg-surface/50" />
      </div>
      <div className="h-64 animate-pulse rounded-2xl border border-border bg-surface/50" />
    </div>
  );
}

export default function DashboardPage() {
  return (
    <div className="space-y-8">
      <header className="space-y-3">
        <div className="inline-flex items-center gap-2 rounded-full border border-accent/25 bg-accent-dim px-3 py-1 text-label font-semibold tracking-caps text-accent uppercase">
          <Activity className="size-3.5" aria-hidden />
          Clinical Imaging Benchmark
        </div>
        <h1 className="text-display-section font-bold leading-display tracking-display text-foreground">
          Diagnostic Campaigns
        </h1>
        <p className="max-w-[62ch] text-body-lg leading-relaxed text-secondary">
          Live chest X-ray classification benchmarks on Bittensor — inspect
          clinical target pathologies, hardware envelopes, evaluation rounds,
          and verifiable audit evidence.
        </p>
      </header>

      <Suspense fallback={<CampaignsFallback />}>
        <CampaignList />
      </Suspense>
    </div>
  );
}
