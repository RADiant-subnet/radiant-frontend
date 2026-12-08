import {
  Archive,
  CalendarClock,
  ChevronRight,
  CircleDot,
  Coins,
  Cpu,
  Hash,
} from "lucide-react";
import Link from "next/link";
import { Panel, type DashboardIcon } from "@/components/dashboard/panel";
import { SectionUnavailable } from "@/components/dashboard/section-unavailable";
import { EmptyState } from "@/components/ui/empty-state";
import { getCampaigns, getInfo, getWeights } from "@/lib/api/endpoints";
import { isNotFound, isUnavailable } from "@/lib/api/errors";
import { formatPercent } from "@/lib/api/format";
import { campaignHref } from "@/lib/routes";
import type { Campaign, CampaignStatus, WeightSet } from "@/lib/api/types";

function msAt(iso: string): number {
  const ms = new Date(iso).getTime();
  return Number.isNaN(ms) ? 0 : ms;
}

function byNewest(a: Campaign, b: Campaign): number {
  return msAt(b.created_at) - msAt(a.created_at);
}

const GROUPS: {
  status: CampaignStatus;
  title: string;
  icon: DashboardIcon;
}[] = [
  { status: "open", title: "Open", icon: CircleDot },
  { status: "draft", title: "Upcoming", icon: CalendarClock },
  { status: "closed", title: "Closed", icon: Archive },
  { status: "archived", title: "Archived", icon: Archive },
];

function CampaignRow({
  campaign,
  feeCurrency,
  emissionShare,
}: {
  campaign: Campaign;
  feeCurrency: string;
  emissionShare: number | null;
}) {
  return (
    <div className="group relative px-5 py-5 transition-colors hover:bg-accent-dim/30 focus-within:bg-accent-dim/30">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="min-w-0 text-title font-medium tracking-tight wrap-break-word text-foreground">
            <Link
              href={campaignHref(campaign.campaign_id)}
              className="outline-none after:absolute after:inset-0 focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-accent"
            >
              {campaign.title}
            </Link>
          </p>

          <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
            {campaign.labels.map((label) => (
              <span
                key={label}
                className="inline-flex items-center border border-accent/40 bg-accent-dim px-2 py-0.5 font-mono text-caption text-accent"
              >
                {label}
              </span>
            ))}
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1.5 font-mono text-body text-secondary">
            <span className="inline-flex items-center gap-1.5">
              <Hash className="size-3.5 shrink-0 text-muted" aria-hidden />
              {campaign.campaign_id}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Cpu className="size-3.5 shrink-0 text-muted" aria-hidden />
              {campaign.allowed_gpus.join(" · ") || "—"}
            </span>
            <span className="inline-flex items-center gap-1.5 tabular-nums">
              <Coins className="size-3.5 shrink-0 text-muted" aria-hidden />
              {campaign.submission_fee.amount_tao} {feeCurrency}
            </span>
            {emissionShare !== null ? (
              <span className="text-muted tabular-nums">
                emission{" "}
                <span className="text-foreground">
                  {formatPercent(emissionShare, 2)}
                </span>
              </span>
            ) : (
              <span className="text-muted tabular-nums">
                max{" "}
                {formatPercent(campaign.manifest.emission_rule.start_weight, 1)}{" "}
                emission
              </span>
            )}
          </div>
        </div>

        <ChevronRight
          className="mt-1 size-4 shrink-0 text-muted transition-colors group-hover:text-foreground"
          aria-hidden
        />
      </div>
    </div>
  );
}

export async function CampaignList() {
  let campaigns: Campaign[] | null = null;
  let error: unknown = null;
  let feeCurrency = "TAO";
  let weights: WeightSet | null = null;

  try {
    const [campList, infoResult, weightsResult] = await Promise.all([
      getCampaigns(),
      getInfo().catch(() => null),
      getWeights().catch((err) => {
        if (isNotFound(err)) return null;
        return null;
      }),
    ]);
    campaigns = campList;
    if (infoResult) feeCurrency = infoResult.fee_currency;
    weights = weightsResult;
  } catch (err) {
    error = err;
  }

  if (error || !campaigns) {
    return (
      <SectionUnavailable
        message={
          isUnavailable(error)
            ? "Campaign list is temporarily unavailable (validator API unreachable)."
            : "Could not load campaigns."
        }
      />
    );
  }

  if (campaigns.length === 0) {
    return (
      <EmptyState
        tone="accent"
        title="No campaigns"
        message="There are no active campaigns to display yet. When a campaign opens, it will appear here with its target labels, allowed GPUs, and emission share."
      />
    );
  }

  const shareByCampaign = new Map<string, number>();
  if (weights) {
    for (const item of weights.breakdown) {
      shareByCampaign.set(item.campaign_id, item.emission_share);
    }
  }

  return (
    <div className="space-y-8">
      {GROUPS.map((group) => {
        const rows = campaigns
          .filter((campaign) => campaign.status === group.status)
          .sort(byNewest);
        if (rows.length === 0) return null;

        return (
          <Panel
            key={group.status}
            icon={group.icon}
            title={group.title}
            meta={`${rows.length} campaign${rows.length === 1 ? "" : "s"}`}
          >
            {rows.map((campaign) => (
              <CampaignRow
                key={campaign.campaign_id}
                campaign={campaign}
                feeCurrency={feeCurrency}
                emissionShare={
                  shareByCampaign.has(campaign.campaign_id)
                    ? (shareByCampaign.get(campaign.campaign_id) ?? null)
                    : null
                }
              />
            ))}
          </Panel>
        );
      })}
    </div>
  );
}
