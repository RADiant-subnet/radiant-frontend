import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { BackLink } from "@/components/dashboard/back-link";
import { CopyableMono } from "@/components/dashboard/copyable-mono";
import {
  EntryExecutionPanel,
  EntryPerLabelTable,
  EntryQualityBreakdown,
  EntryReportStats,
} from "@/components/dashboard/entry-report";
import { SectionUnavailable } from "@/components/dashboard/section-unavailable";
import { EntryStatusChip } from "@/components/dashboard/status-chip";
import {
  getCampaign,
  getInfo,
  getRoundByOrdinal,
  getRoundEntryReport,
} from "@/lib/api/endpoints";
import { isNotFound, isUnavailable } from "@/lib/api/errors";
import { truncateMiddle } from "@/lib/api/format";
import {
  minerExplorerHref,
  parseEntryId,
  parseRoundOrdinal,
  roundAuditHref,
  roundHref,
  submissionHref,
} from "@/lib/routes";

type PageProps = {
  params: Promise<{ id: string; ordinal: string; entryId: string }>;
};

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { ordinal: raw } = await params;
  const ordinal = parseRoundOrdinal(raw);
  return {
    title:
      ordinal === null
        ? "Entry Score Breakdown"
        : `Round ${ordinal} Entry Breakdown`,
    description:
      "Two-factor AUROC + chance-adjusted F2-beta quality breakdown, per-label metrics, timings, and cost.",
  };
}

async function ReportSections({
  campaignId,
  ordinal,
  entryId,
}: {
  campaignId: string;
  ordinal: number;
  entryId: number;
}) {
  let report;
  try {
    const round = await getRoundByOrdinal(campaignId, ordinal);
    if (!round) notFound();
    report = await getRoundEntryReport(round.round_id, entryId);
  } catch (error) {
    if (isNotFound(error)) notFound();
    return (
      <SectionUnavailable
        message={
          isUnavailable(error)
            ? "This breakdown is temporarily unavailable (validator API unreachable)."
            : "Could not load this entry breakdown."
        }
      />
    );
  }

  const [info, campaign] = await Promise.all([
    getInfo().catch(() => null),
    getCampaign(campaignId).catch(() => null),
  ]);
  const network = info?.network ?? "test";
  const netuid = info?.netuid ?? 706;
  const qualityWeight = campaign?.manifest.scoring_rule.weights.quality ?? null;

  return (
    <div className="space-y-7">
      <div className="space-y-4">
        <BackLink href={roundHref(campaignId, ordinal)} label="Back to round" />

        <header className="radiant-card flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border p-6">
          <div className="min-w-0 space-y-2.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <EntryStatusChip status={report.status} />
              <span className="rounded-full border border-border bg-surface-subtle px-2.5 py-0.5 text-label font-medium text-secondary capitalize">
                {report.role}
              </span>
              <span className="rounded-full border border-border bg-surface-subtle px-2.5 py-0.5">
                <CopyableMono
                  value={report.hotkey}
                  display={truncateMiddle(report.hotkey)}
                  href={minerExplorerHref(report.hotkey, network, netuid)}
                  className="text-caption"
                />
              </span>
            </div>

            <h1 className="text-display-section font-bold leading-display tracking-display text-foreground">
              Round {ordinal} Score Breakdown
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              href={submissionHref(campaignId, report.sha256)}
              className="inline-flex items-center gap-1 rounded-xl border border-border bg-surface-subtle px-3.5 py-2 text-body-sm font-medium text-secondary transition-colors hover:border-border-strong hover:text-foreground"
            >
              Submission
              <ArrowUpRight className="size-3.5 shrink-0" aria-hidden />
            </Link>
            {report.round_status === "completed" ? (
              <Link
                href={roundAuditHref(campaignId, ordinal, { entry: entryId })}
                className="inline-flex items-center gap-1 rounded-xl border border-accent/40 bg-accent-dim px-3.5 py-2 text-body-sm font-semibold text-accent transition-colors hover:border-accent hover:text-foreground"
              >
                Audit Evidence
                <ArrowUpRight className="size-3.5 shrink-0" aria-hidden />
              </Link>
            ) : null}
          </div>
        </header>
      </div>

      <EntryReportStats report={report} qualityWeight={qualityWeight} />
      <EntryQualityBreakdown report={report} />
      <EntryPerLabelTable report={report} />
      <EntryExecutionPanel report={report} />
    </div>
  );
}

export default async function RoundEntryReportPage({ params }: PageProps) {
  const {
    id: campaignId,
    ordinal: rawOrdinal,
    entryId: rawEntryId,
  } = await params;
  const ordinal = parseRoundOrdinal(rawOrdinal);
  const entryId = parseEntryId(rawEntryId);
  if (ordinal === null || entryId === null) notFound();

  return (
    <Suspense
      fallback={
        <div className="space-y-6" aria-busy="true">
          <div className="h-28 animate-pulse rounded-2xl border border-border bg-surface/60" />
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
      <ReportSections
        campaignId={campaignId}
        ordinal={ordinal}
        entryId={entryId}
      />
    </Suspense>
  );
}
