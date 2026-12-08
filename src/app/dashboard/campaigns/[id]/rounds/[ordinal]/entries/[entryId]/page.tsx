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
import { monoLinkClassName } from "@/components/ui/mono-link";
import {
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

  const info = await getInfo().catch(() => null);
  const network = info?.network ?? "test";
  const netuid = info?.netuid ?? 292;

  return (
    <div className="space-y-8">
      <div className="flex items-start gap-4">
        <BackLink
          href={roundHref(campaignId, ordinal)}
          label="Back to round"
        />
        <div className="min-w-0 space-y-2">
          <h1 className="font-mono text-display-section font-medium leading-display tracking-tight text-foreground">
            Round {ordinal} Breakdown
          </h1>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <EntryStatusChip status={report.status} />
            <span className="font-mono text-body text-secondary">
              {report.role}
            </span>
            <CopyableMono
              value={report.hotkey}
              display={truncateMiddle(report.hotkey)}
              href={minerExplorerHref(report.hotkey, network, netuid)}
            />
            <Link
              href={submissionHref(campaignId, report.sha256)}
              className={monoLinkClassName(
                { tone: "muted" },
                "inline-flex items-center gap-1 underline decoration-border underline-offset-4"
              )}
            >
              Submission
              <ArrowUpRight className="size-3.5 shrink-0" aria-hidden />
            </Link>
            {report.round_status === "completed" ? (
              <Link
                href={roundAuditHref(campaignId, ordinal)}
                className={monoLinkClassName(
                  { tone: "accent" },
                  "inline-flex items-center gap-1 underline decoration-border underline-offset-4"
                )}
              >
                Audit Evidence
                <ArrowUpRight className="size-3.5 shrink-0" aria-hidden />
              </Link>
            ) : null}
          </div>
        </div>
      </div>

      <EntryReportStats report={report} />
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
        <div className="space-y-8" aria-busy="true">
          <div className="h-10 w-64 animate-pulse bg-border/40" />
          <div className="h-28 animate-pulse border border-border bg-border/10" />
          <div className="h-72 animate-pulse border border-border bg-border/10" />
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
