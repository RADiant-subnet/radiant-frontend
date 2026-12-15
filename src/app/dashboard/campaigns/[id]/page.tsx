import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { Cpu } from "lucide-react";
import { BackLink } from "@/components/dashboard/back-link";
import { CampaignLeaders } from "@/components/dashboard/campaign-leaders";
import { CampaignMetadata } from "@/components/dashboard/campaign-spec";
import { CampaignStats } from "@/components/dashboard/campaign-stats";
import { CampaignTabs } from "@/components/dashboard/campaign-tabs";
import { CopyableMono } from "@/components/dashboard/copyable-mono";
import {
  LivePoll,
  LivePollHost,
  ROUND_POLL_INTERVAL_MS,
} from "@/components/dashboard/live-poll";
import {
  EmptyRounds,
  ROUNDS_PAGE_SIZE,
  RoundsTable,
} from "@/components/dashboard/rounds-table";
import { SectionUnavailable } from "@/components/dashboard/section-unavailable";
import { CampaignStatusChip } from "@/components/dashboard/status-chip";
import {
  EmptySubmissions,
  SubmissionsTable,
} from "@/components/dashboard/submissions-table";
import {
  getAllCampaignSubmissions,
  getCampaign,
  getCampaignLeader,
  getInfo,
  getLeaderHistory,
  getRounds,
  getScoreProgress,
} from "@/lib/api/endpoints";
import { isNotFound, isUnavailable } from "@/lib/api/errors";
import { minCrownQualityFor } from "@/lib/api/scoring";
import { formatAllowedGpus } from "@/lib/api/format";
import {
  buildSubmissionsView,
  parseOutcome,
  parsePageSize,
  parseSearch,
  parseSubmissionSort,
  type PageSize,
  type SubmissionSort,
} from "@/lib/api/submissions-view";
import { isLiveCampaignPage } from "@/lib/api/types";
import {
  campaignListHref,
  clampedCampaignListHref,
  parseCampaignTab,
  type CampaignTab,
} from "@/lib/routes";

type PageProps = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{
    page?: string;
    submissions?: string;
    tab?: string;
    sort?: string;
    outcome?: string;
    size?: string;
    q?: string;
  }>;
};

type PageQuery = {
  page: number;
  submissions: number;
  tab: CampaignTab;
  sort: SubmissionSort;
  outcome: string;
  search: string;
  size: PageSize;
};

function parsePage(value: string | undefined): number {
  const n = Number.parseInt(value ?? "1", 10);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 1;
}

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { id } = await params;
  return {
    title: id,
    description: `Live rounds, submissions, manifest, and leader progress for RADiant campaign ${id}.`,
  };
}

async function CampaignBody({ id, query }: { id: string; query: PageQuery }) {
  let campaign;
  try {
    campaign = await getCampaign(id);
  } catch (error) {
    if (isNotFound(error)) notFound();
    return (
      <div className="space-y-6">
        <LivePoll enabled />
        <BackLink href="/dashboard" label="All campaigns" />
        <h1 className="font-mono text-display-section font-semibold text-foreground">
          {id}
        </h1>
        <SectionUnavailable
          message={
            isUnavailable(error)
              ? "Campaign is temporarily unavailable (validator API unreachable)."
              : "Could not load campaign."
          }
        />
      </div>
    );
  }

  const [info, roundsResult, subsResult] = await Promise.all([
    getInfo().catch(() => null),
    getRounds(id, {
      limit: ROUNDS_PAGE_SIZE,
      offset: (query.page - 1) * ROUNDS_PAGE_SIZE,
    })
      .then((data) => ({ ok: true as const, data }))
      .catch((error) => ({ ok: false as const, error })),
    getAllCampaignSubmissions(id)
      .then((data) => ({ ok: true as const, data }))
      .catch((error) => ({ ok: false as const, error })),
  ]);

  const feeCurrency = info?.fee_currency ?? "TAO";
  const network = info?.network ?? "test";
  const netuid = info?.netuid ?? 706;

  const filteredSubsTotal = subsResult.ok
    ? buildSubmissionsView(subsResult.data.rows, {
        page: 1,
        size: query.size,
        sort: query.sort,
        outcome: query.outcome,
        search: query.search,
      }).total
    : null;

  const clamped = clampedCampaignListHref(id, query, {
    pageSize: ROUNDS_PAGE_SIZE,
    roundsPageSize: ROUNDS_PAGE_SIZE,
    submissionsPageSize: query.size,
    roundsTotal: roundsResult.ok ? roundsResult.data.total : null,
    submissionsTotal: filteredSubsTotal,
  });
  if (clamped) redirect(clamped);

  const live = isLiveCampaignPage({
    campaignStatus: campaign.status,
    submissions: subsResult.ok ? subsResult.data.rows : null,
    rounds: roundsResult.ok ? roundsResult.data.rounds : null,
  });

  let panelNode: React.ReactNode = null;

  if (query.tab === "rounds") {
    if (!roundsResult.ok) {
      panelNode = (
        <SectionUnavailable message="Rounds are temporarily unavailable." />
      );
    } else if (roundsResult.data.total === 0) {
      panelNode = <EmptyRounds status={campaign.status} />;
    } else {
      panelNode = (
        <RoundsTable
          campaignId={id}
          page={query.page}
          data={roundsResult.data}
          minCrownQuality={minCrownQualityFor(campaign.manifest.scoring_rule)}
          pageHref={(next) => campaignListHref(id, { ...query, page: next })}
        />
      );
    }
  } else if (query.tab === "submissions") {
    if (!subsResult.ok) {
      panelNode = (
        <SectionUnavailable message="Submissions are temporarily unavailable." />
      );
    } else if (subsResult.data.total === 0) {
      panelNode = <EmptySubmissions status={campaign.status} />;
    } else {
      const view = buildSubmissionsView(subsResult.data.rows, {
        page: query.submissions,
        size: query.size,
        sort: query.sort,
        outcome: query.outcome,
        search: query.search,
      });
      panelNode = (
        <SubmissionsTable
          campaignId={id}
          view={view}
          sort={query.sort}
          size={query.size}
          outcome={query.outcome}
          search={query.search}
          pageHref={(next) =>
            campaignListHref(id, { ...query, submissions: next })
          }
          resetHref={campaignListHref(id, {
            tab: "submissions",
            size: query.size,
            sort: query.sort,
          })}
        />
      );
    }
  } else if (query.tab === "metadata") {
    panelNode = (
      <CampaignMetadata campaign={campaign} feeCurrency={feeCurrency} />
    );
  } else {
    let leadersData: {
      leader: Awaited<ReturnType<typeof getCampaignLeader>>;
      series: Awaited<ReturnType<typeof getScoreProgress>>;
      history: Awaited<ReturnType<typeof getLeaderHistory>>;
    } | null = null;
    try {
      const [leader, series, history] = await Promise.all([
        getCampaignLeader(id),
        getScoreProgress(id),
        getLeaderHistory(id),
      ]);
      leadersData = { leader, series, history };
    } catch {
      leadersData = null;
    }
    panelNode = leadersData ? (
      <CampaignLeaders
        campaign={campaign}
        leader={leadersData.leader}
        series={leadersData.series}
        history={leadersData.history}
        network={network}
        netuid={netuid}
      />
    ) : (
      <SectionUnavailable message="Leader history is temporarily unavailable." />
    );
  }

  return (
    <div className="space-y-7">
      <LivePoll enabled={live} />

      <div className="space-y-4">
        <BackLink href="/dashboard" label="All campaigns" />

        <header className="radiant-card rounded-2xl border border-border p-6">
          <div className="flex flex-wrap items-center gap-2.5">
            <CampaignStatusChip status={campaign.status} />
            <span className="rounded-full border border-border bg-surface-subtle/80 px-2.5 py-0.5">
              <CopyableMono
                value={campaign.campaign_id}
                className="text-caption"
              />
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface-subtle/80 px-2.5 py-0.5 font-mono text-caption text-secondary">
              <Cpu className="size-3 text-muted" aria-hidden />
              {formatAllowedGpus(campaign.allowed_gpus)}
            </span>
          </div>

          <h1 className="mt-3 text-display-section font-bold leading-display tracking-display text-foreground">
            {campaign.title}
          </h1>

          <div className="mt-4 flex flex-wrap items-center gap-1.5">
            {campaign.labels.map((label) => (
              <span
                key={label}
                className="inline-flex items-center rounded-full border border-accent/25 bg-accent-dim/75 px-2.5 py-0.5 text-caption font-medium text-accent capitalize"
              >
                {label}
              </span>
            ))}
          </div>
        </header>
      </div>

      <CampaignStats
        campaign={campaign}
        rounds={roundsResult.ok ? roundsResult.data : null}
        submissionsTotal={subsResult.ok ? subsResult.data.total : null}
        feeCurrency={feeCurrency}
      />

      <div className="space-y-5">
        <CampaignTabs
          active={query.tab}
          hrefFor={(tab) => campaignListHref(id, { ...query, tab })}
          counts={{
            rounds: roundsResult.ok ? roundsResult.data.total : null,
            submissions: subsResult.ok ? subsResult.data.total : null,
          }}
        />
        {panelNode}
      </div>
    </div>
  );
}

export default async function CampaignPage({
  params,
  searchParams,
}: PageProps) {
  const { id } = await params;
  const sp = await searchParams;
  const query: PageQuery = {
    page: parsePage(sp.page),
    submissions: parsePage(sp.submissions),
    tab: parseCampaignTab(sp.tab),
    sort: parseSubmissionSort(sp.sort),
    outcome: parseOutcome(sp.outcome),
    search: parseSearch(sp.q),
    size: parsePageSize(sp.size),
  };

  return (
    <LivePollHost intervalMs={ROUND_POLL_INTERVAL_MS}>
      <Suspense
        fallback={
          <div className="space-y-6" aria-busy="true">
            <div className="h-32 animate-pulse rounded-2xl border border-border bg-surface/60" />
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
              <div className="h-28 animate-pulse rounded-2xl border border-border bg-surface/50" />
              <div className="h-28 animate-pulse rounded-2xl border border-border bg-surface/50" />
              <div className="h-28 animate-pulse rounded-2xl border border-border bg-surface/50" />
              <div className="h-28 animate-pulse rounded-2xl border border-border bg-surface/50" />
            </div>
            <div className="h-72 animate-pulse rounded-2xl border border-border bg-surface/50" />
          </div>
        }
      >
        <CampaignBody id={id} query={query} />
      </Suspense>
    </LivePollHost>
  );
}
