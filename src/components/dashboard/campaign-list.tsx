import {
  Archive,
  ArrowRight,
  Blocks,
  CalendarClock,
  CircleDot,
  Coins,
  Cpu,
  Flame,
  Hash,
  Stethoscope,
} from "lucide-react";
import Link from "next/link";
import {
  StatStrip,
  StatTile,
  type DashboardIcon,
} from "@/components/dashboard/panel";
import { SectionUnavailable } from "@/components/dashboard/section-unavailable";
import { CampaignStatusChip } from "@/components/dashboard/status-chip";
import { EmptyState } from "@/components/ui/empty-state";
import { getCampaigns, getInfo, getWeights } from "@/lib/api/endpoints";
import { isNotFound, isUnavailable } from "@/lib/api/errors";
import { formatAllowedGpus, formatPercent } from "@/lib/api/format";
import { formatWeightPercent } from "@/lib/api/scoring";
import { campaignHref } from "@/lib/routes";
import {
  isActiveCampaignStatus,
  type Campaign,
  type CampaignStatus,
  type WeightSet,
} from "@/lib/api/types";

function msAt(iso: string): number {
  const ms = new Date(iso).getTime();
  return Number.isNaN(ms) ? 0 : ms;
}

function byActiveOrder(a: Campaign, b: Campaign): number {
  const rank = (status: CampaignStatus) =>
    status === "open" ? 0 : status === "submissions_closed" ? 1 : 2;
  const rankDiff = rank(a.status) - rank(b.status);
  if (rankDiff !== 0) return rankDiff;
  return msAt(b.created_at) - msAt(a.created_at);
}

const GROUPS: {
  id: string;
  statuses: readonly CampaignStatus[];
  active?: boolean;
  title: string;
  subtitle: string;
  icon: DashboardIcon;
}[] = [
  {
    id: "active",
    statuses: ["open", "submissions_closed"],
    active: true,
    title: "Active Campaigns",
    subtitle: "Live evaluation rounds and active subnet emissions",
    icon: CircleDot,
  },
  {
    id: "draft",
    statuses: ["draft"],
    title: "Upcoming",
    subtitle: "Configured campaigns awaiting activation block",
    icon: CalendarClock,
  },
  {
    id: "closed",
    statuses: ["closed"],
    title: "Closed",
    subtitle: "Completed campaigns retained for public audit and downloads",
    icon: Archive,
  },
  {
    id: "archived",
    statuses: ["archived"],
    title: "Archived",
    subtitle: "Historical campaign records",
    icon: Archive,
  },
];

function CampaignCard({
  campaign,
  feeCurrency,
  emissionShare,
  featured,
}: {
  campaign: Campaign;
  feeCurrency: string;
  emissionShare: number | null;
  featured: boolean;
}) {
  const { scoring_rule: rule, rounds, emission_rule } = campaign.manifest;
  const maxEmission = emission_rule.start_weight;
  const activeBarPct =
    emissionShare !== null
      ? Math.min(100, Math.max(4, emissionShare * 100))
      : Math.min(100, Math.max(4, maxEmission * 100));

  return (
    <article
      className={`radiant-card group relative overflow-hidden rounded-2xl border border-border transition-all duration-200 hover:border-accent/45 hover:shadow-[0_16px_40px_-18px_rgba(60,164,242,0.28)] focus-within:border-accent/60 ${
        featured ? "lg:col-span-2" : ""
      }`}
    >
      {isActiveCampaignStatus(campaign.status) ? (
        <div
          className="h-0.5 w-full bg-linear-to-r from-accent via-gold/75 to-transparent"
          aria-hidden
        />
      ) : null}

      <div className="p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0 flex-1 space-y-2.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <CampaignStatusChip status={campaign.status} />
              <span className="inline-flex items-center gap-1 rounded-full border border-border bg-surface-subtle/80 px-2.5 py-0.5 font-mono text-label text-muted">
                <Hash className="size-3 text-muted" aria-hidden />
                {campaign.campaign_id}
              </span>
            </div>

            <h3 className="text-title font-semibold leading-snug tracking-heading wrap-break-word text-foreground transition-colors group-hover:text-white">
              <Link
                href={campaignHref(campaign.campaign_id)}
                className="outline-none after:absolute after:inset-0 focus-visible:after:rounded-2xl focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-accent"
              >
                {campaign.title}
              </Link>
            </h3>
          </div>

          <div className="shrink-0 rounded-xl border border-gold/25 bg-gold-dim/70 px-3.5 py-2 text-right">
            <p className="text-micro font-semibold tracking-caps text-gold/85 uppercase">
              {emissionShare !== null ? "Live Emission" : "Max Emission"}
            </p>
            <p className="mt-0.5 font-mono text-card-title font-semibold text-gold tabular-nums">
              {emissionShare !== null
                ? formatPercent(emissionShare, 2)
                : formatPercent(maxEmission, 1)}
            </p>
          </div>
        </div>

        <div className="mt-5">
          <p className="text-label font-semibold tracking-label text-muted uppercase">
            Target Clinical Pathologies ({campaign.labels.length})
          </p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {campaign.labels.map((label) => (
              <span
                key={label}
                className="inline-flex items-center rounded-full border border-accent/25 bg-accent-dim/75 px-2.5 py-0.5 text-caption font-medium text-accent capitalize"
              >
                {label}
              </span>
            ))}
          </div>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-3 rounded-xl border border-border bg-surface-subtle/65 p-3.5 sm:grid-cols-4">
          <div className="min-w-0">
            <p className="flex items-center gap-1.5 text-label font-medium text-muted">
              <Cpu className="size-3 shrink-0 text-accent/80" aria-hidden />
              Allowed GPUs
            </p>
            <p className="mt-1 truncate font-mono text-body-sm font-medium text-foreground">
              {formatAllowedGpus(campaign.allowed_gpus)}
            </p>
          </div>

          <div className="min-w-0">
            <p className="flex items-center gap-1.5 text-label font-medium text-muted">
              <Coins className="size-3 shrink-0 text-gold/80" aria-hidden />
              Submission Fee
            </p>
            <p className="mt-1 font-mono text-body-sm font-medium text-foreground tabular-nums">
              {campaign.submission_fee.amount_tao} {feeCurrency}
            </p>
          </div>

          <div className="min-w-0">
            <p className="text-label font-medium text-muted">Round Sample</p>
            <p className="mt-1 font-mono text-body-sm font-medium text-foreground tabular-nums">
              {rounds.round_sample_size} studies
            </p>
          </div>

          <div className="min-w-0">
            <p className="text-label font-medium text-muted">Objective</p>
            <p className="mt-1 font-mono text-body-sm font-medium text-secondary tabular-nums">
              Q {formatWeightPercent(rule.weights.quality)} · S{" "}
              {formatWeightPercent(rule.weights.speed)} · C{" "}
              {formatWeightPercent(rule.weights.cost)}
            </p>
          </div>
        </div>

        <div className="mt-4 flex items-center justify-between gap-4">
          <div className="flex min-w-0 flex-1 items-center gap-2.5">
            <div className="h-1.5 w-28 overflow-hidden rounded-full bg-surface-elevated">
              <div
                className="h-full rounded-full bg-linear-to-r from-accent to-gold"
                style={{ width: `${activeBarPct}%` }}
              />
            </div>
            <span className="truncate text-caption text-muted">
              Decay {formatPercent(emission_rule.start_weight, 1)} →{" "}
              {formatPercent(emission_rule.floor_weight, 1)}
            </span>
          </div>

          <span className="inline-flex shrink-0 items-center gap-1.5 text-body-sm font-semibold text-accent transition-transform duration-200 group-hover:translate-x-0.5">
            Inspect campaign
            <ArrowRight className="size-4" aria-hidden />
          </span>
        </div>
      </div>
    </article>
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
        title="No campaigns yet"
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

  const activeCount = campaigns.filter((c) =>
    isActiveCampaignStatus(c.status)
  ).length;
  const openCount = campaigns.filter((c) => c.status === "open").length;
  const uniqueLabels = new Set(campaigns.flatMap((c) => c.labels));
  const burnWeight = weights
    ? (weights.weights[String(weights.burn_uid)] ?? 0)
    : null;
  const activeMinerWeight =
    burnWeight !== null ? Math.max(0, 1 - burnWeight) : null;

  return (
    <div className="space-y-10">
      <StatStrip label="Subnet overview" className="grid-cols-2 lg:grid-cols-4">
        <StatTile
          icon={CircleDot}
          tone="emerald"
          label="Active Campaigns"
          value={<span className="tabular-nums">{activeCount}</span>}
          hint={
            openCount < activeCount
              ? `${openCount} open for submissions · ${campaigns.length} total`
              : `${campaigns.length} total campaign${campaigns.length === 1 ? "" : "s"} tracked`
          }
        />
        <StatTile
          icon={Stethoscope}
          tone="accent"
          label="Clinical Pathologies"
          value={<span className="tabular-nums">{uniqueLabels.size}</span>}
          hint="chest X-ray diagnostic targets"
        />
        <StatTile
          icon={Coins}
          tone="gold"
          label="Active Emissions"
          value={
            <span className="text-gold tabular-nums">
              {activeMinerWeight !== null
                ? formatPercent(activeMinerWeight, 2)
                : "—"}
            </span>
          }
          hint={
            burnWeight !== null
              ? `${formatPercent(burnWeight, 2)} burn residual`
              : "awaiting weight set"
          }
        />
        <StatTile
          icon={weights ? Blocks : Flame}
          tone="neutral"
          label="Latest Weight Block"
          value={
            <span className="tabular-nums">
              {weights ? weights.block_number.toLocaleString("en-US") : "—"}
            </span>
          }
          hint={
            weights
              ? weights.set_on_chain
                ? `weight set #${weights.weight_set_id} on-chain`
                : `weight set #${weights.weight_set_id} pending`
              : "no weights computed yet"
          }
        />
      </StatStrip>

      {GROUPS.map((group) => {
        const rows = campaigns
          .filter((campaign) => group.statuses.includes(campaign.status))
          .sort(byActiveOrder);
        if (rows.length === 0) return null;

        const Icon = group.icon;

        return (
          <section
            key={group.id}
            aria-label={group.title}
            className="space-y-4"
          >
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div className="space-y-1">
                <div className="flex items-center gap-2.5">
                  <Icon
                    className={`size-4 ${
                      group.active ? "text-emerald" : "text-muted"
                    }`}
                    aria-hidden
                  />
                  <h2 className="text-card-title font-semibold tracking-heading text-foreground">
                    {group.title}
                  </h2>
                  <span className="rounded-full border border-border bg-surface px-2 py-0.5 font-mono text-label text-muted tabular-nums">
                    {rows.length}
                  </span>
                </div>
                <p className="text-body-sm text-muted">{group.subtitle}</p>
              </div>
            </div>

            <div className="grid gap-5 lg:grid-cols-2">
              {rows.map((campaign) => (
                <CampaignCard
                  key={campaign.campaign_id}
                  campaign={campaign}
                  feeCurrency={feeCurrency}
                  featured={rows.length === 1}
                  emissionShare={
                    shareByCampaign.has(campaign.campaign_id)
                      ? (shareByCampaign.get(campaign.campaign_id) ?? null)
                      : null
                  }
                />
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}
