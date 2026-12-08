import {
  Activity,
  ArrowUpRight,
  Award,
  Clock,
  Eye,
  GitBranch,
  ShieldAlert,
  TrendingUp,
  User,
} from "lucide-react";
import Link from "next/link";
import { CopyableMono } from "@/components/dashboard/copyable-mono";
import { LiveElapsed } from "@/components/dashboard/live-elapsed";
import {
  Panel,
  PanelRow,
  StatStrip,
  StatTile,
} from "@/components/dashboard/panel";
import {
  SolutionArtifact,
  type SolutionAvailability,
} from "@/components/dashboard/solution-artifact";
import {
  EntryStatusChip,
  PipelineChip,
} from "@/components/dashboard/status-chip";
import { monoLinkClassName } from "@/components/ui/mono-link";
import {
  elapsedBetween,
  formatBytes,
  formatDuration,
  formatScore,
  formatSeconds,
  formatUsd,
  formatUtc,
  formatUtcShort,
  truncateDigest,
  truncateHash,
  truncateMiddle,
} from "@/lib/api/format";
import {
  blockExplorerHref,
  campaignHref,
  minerExplorerHref,
  roundEntryReportHref,
  roundHref,
} from "@/lib/routes";
import {
  getSubmissionStateMeta,
  happyPathIndex,
  isFailedState,
  isTerminalState,
  SUBMISSION_HAPPY_PATH,
  type Campaign,
  type IntakeRejection,
  type NetworkName,
  type SubmissionRecord,
} from "@/lib/api/types";

export function SubmissionTitle({
  sha256,
  record,
  campaign,
}: {
  sha256: string;
  record: SubmissionRecord;
  campaign: Campaign | null;
}) {
  return (
    <div className="min-w-0">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <h1 className="break-all font-mono text-display-section font-medium leading-display tracking-tight text-foreground">
          {truncateDigest(sha256, 8, 6)}
        </h1>
        <PipelineChip state={record.state} />
      </div>
      <div className="mt-2 flex flex-col items-start gap-y-1 font-mono text-body text-secondary">
        <span>
          Campaign:{" "}
          <Link
            href={campaignHref(record.campaign_id)}
            className={monoLinkClassName(
              { tone: "accent" },
              "normal-case tracking-normal underline-offset-4 hover:underline"
            )}
          >
            {campaign?.title ?? record.campaign_id}
          </Link>
        </span>
        <span className="max-w-full">
          Solution hash:{" "}
          <CopyableMono value={sha256} display={truncateHash(sha256, 14, 8)} />
        </span>
      </div>
    </div>
  );
}

export function SubmissionStats({ record }: { record: SubmissionRecord }) {
  const meta = getSubmissionStateMeta(record.state);
  const failed = isFailedState(record.state);
  const active = !isTerminalState(record.state);

  const reached = Math.max(
    happyPathIndex(record.state),
    ...record.events.map((e) => happyPathIndex(e.state)),
    0
  );

  const startedAt =
    record.created_at ?? record.events[0]?.at ?? new Date().toISOString();
  const settlementEvent = [...record.events]
    .reverse()
    .find((e) => e.state !== "revealed");
  const lastAt = settlementEvent?.at ?? record.updated_at ?? startedAt;
  const settledMs = elapsedBetween(startedAt, lastAt) ?? 0;
  const runningMs = elapsedBetween(startedAt, new Date().toISOString()) ?? 0;

  const latestRound = record.round_entries[0] ?? null;
  const scoreHint =
    latestRound?.quality_score != null
      ? `quality Q = ${formatScore(latestRound.quality_score)}`
      : record.state === "rejected"
        ? "rejected at gate"
        : record.state === "duplicate"
          ? "duplicate submission"
          : record.state === "infra_failed"
            ? "infra failure (retryable)"
            : "awaiting round";
  const revealHint =
    record.revealed && record.revealed_at
      ? formatUtcShort(record.revealed_at) + " UTC"
      : failed
        ? "not eligible (not scored)"
        : "withheld until reveal delay";

  return (
    <StatStrip
      label="Submission summary"
      className="grid-cols-2 lg:grid-cols-4"
    >
      <StatTile
        icon={Activity}
        label="Pipeline State"
        value={
          <span className={failed ? "text-rust" : undefined}>{meta.label}</span>
        }
        hint={`${Math.min(reached + 1, SUBMISSION_HAPPY_PATH.length)} of ${SUBMISSION_HAPPY_PATH.length} stages`}
      >
        <div className="mt-2 flex gap-px" aria-hidden>
          {SUBMISSION_HAPPY_PATH.map((st, idx) => (
            <span
              key={st}
              className={`h-1 flex-1 ${
                idx <= reached
                  ? failed
                    ? "bg-rust/70"
                    : "bg-accent"
                  : "bg-border-strong"
              }`}
            />
          ))}
        </div>
      </StatTile>

      <StatTile
        icon={Clock}
        label={active ? "Running for" : "Settled in"}
        value={
          active ? (
            <LiveElapsed
              since={startedAt}
              initialMs={runningMs}
              className="text-accent"
            />
          ) : (
            <span>{formatDuration(settledMs)}</span>
          )
        }
        hint={`ingested ${formatUtcShort(startedAt)} UTC`}
      />

      <StatTile
        icon={TrendingUp}
        label="Latest Round Score"
        value={
          <span className="tabular-nums">
            {latestRound?.final_score != null
              ? formatScore(latestRound.final_score)
              : "—"}
          </span>
        }
        hint={scoreHint}
      />

      <StatTile
        icon={Eye}
        label="Reveal"
        value={record.revealed ? "Public" : "Private"}
        hint={revealHint}
      />
    </StatStrip>
  );
}

export function SubmissionRoundsPanel({
  record,
}: {
  record: SubmissionRecord;
}) {
  if (record.round_entries.length === 0) return null;

  return (
    <Panel
      icon={Award}
      title="Round Evaluations"
      meta={`${record.round_entries.length} round${record.round_entries.length === 1 ? "" : "s"}`}
      bodyClassName=""
    >
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left font-mono text-body">
          <thead>
            <tr className="border-b border-border text-caption uppercase tracking-caps text-muted">
              <th className="px-4 py-3 font-medium">Round</th>
              <th className="px-4 py-3 font-medium">Role</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 font-medium">GPU</th>
              <th className="px-4 py-3 font-medium">Quality</th>
              <th className="px-4 py-3 font-medium">Speed</th>
              <th className="px-4 py-3 font-medium">Cost</th>
              <th className="px-4 py-3 font-medium">Final</th>
              <th className="px-4 py-3 font-medium">Wall / USD</th>
              <th className="px-4 py-3 text-right font-medium">Report</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {record.round_entries.map((entry) => (
              <tr
                key={entry.entry_id}
                className="transition-colors hover:bg-accent-dim/25"
              >
                <td className="px-4 py-3 whitespace-nowrap">
                  <Link
                    href={roundHref(record.campaign_id, entry.round_ordinal)}
                    className="text-foreground underline decoration-border underline-offset-4 hover:text-accent"
                  >
                    Round {entry.round_ordinal}
                  </Link>
                </td>
                <td className="px-4 py-3 whitespace-nowrap text-secondary">
                  {entry.role}
                </td>
                <td className="px-4 py-3 whitespace-nowrap">
                  <EntryStatusChip status={entry.status} />
                </td>
                <td className="px-4 py-3 whitespace-nowrap text-secondary">
                  {entry.gpu_observed ?? entry.gpu_requested}
                </td>
                <td className="px-4 py-3 whitespace-nowrap tabular-nums text-secondary">
                  {entry.quality_score !== null
                    ? formatScore(entry.quality_score)
                    : "—"}
                </td>
                <td className="px-4 py-3 whitespace-nowrap tabular-nums text-secondary">
                  {entry.speed_score !== null
                    ? formatScore(entry.speed_score)
                    : "—"}
                </td>
                <td className="px-4 py-3 whitespace-nowrap tabular-nums text-secondary">
                  {entry.cost_score !== null
                    ? formatScore(entry.cost_score)
                    : "—"}
                </td>
                <td className="px-4 py-3 whitespace-nowrap tabular-nums font-medium text-foreground">
                  {entry.final_score !== null
                    ? formatScore(entry.final_score)
                    : "—"}
                </td>
                <td className="px-4 py-3 whitespace-nowrap tabular-nums text-muted">
                  {entry.sandbox_wall_s !== null
                    ? formatSeconds(entry.sandbox_wall_s)
                    : "—"}{" "}
                  / {entry.cost_usd !== null ? formatUsd(entry.cost_usd) : "—"}
                </td>
                <td className="px-4 py-3 text-right whitespace-nowrap">
                  <Link
                    href={roundEntryReportHref(
                      record.campaign_id,
                      entry.round_ordinal,
                      entry.entry_id
                    )}
                    className="inline-flex items-center gap-1 text-caption uppercase tracking-caps text-accent hover:underline"
                  >
                    Breakdown
                    <ArrowUpRight className="size-3.5" aria-hidden />
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Panel>
  );
}

export function IntakeRejectionsPanel({
  rejections,
}: {
  rejections: IntakeRejection[];
}) {
  if (rejections.length === 0) return null;

  return (
    <Panel
      icon={ShieldAlert}
      title="Chain Intake Rejections"
      meta={`${rejections.length}`}
    >
      {rejections.map((rej, idx) => (
        <div
          key={`${rej.hotkey}-${rej.commit_block}-${idx}`}
          className="flex flex-wrap items-center justify-between gap-4 px-4 py-3 font-mono text-body"
        >
          <div>
            <span className="text-rust">{rej.reason}</span>
            <span className="ml-3 text-secondary">
              {truncateMiddle(rej.hotkey, 10, 6)}
            </span>
          </div>
          <span className="text-caption text-muted tabular-nums">
            block {rej.commit_block.toLocaleString("en-US")} ·{" "}
            {formatUtc(rej.last_seen)}
          </span>
        </div>
      ))}
    </Panel>
  );
}

export function SubmissionMetadata({
  sha256,
  record,
  solution,
  network,
  netuid,
}: {
  sha256: string;
  record: SubmissionRecord;
  solution: SolutionAvailability;
  network: NetworkName;
  netuid: number;
}) {
  return (
    <aside className="grid gap-6 sm:grid-cols-2 xl:grid-cols-1 xl:content-start">
      <Panel icon={User} title="Miner & On-Chain Proof">
        <PanelRow label="Hotkey">
          <CopyableMono
            value={record.hotkey}
            display={truncateMiddle(record.hotkey, 12, 8)}
            href={minerExplorerHref(record.hotkey, network, netuid)}
          />
        </PanelRow>
        <PanelRow label="Commit Block">
          <CopyableMono
            value={String(record.commit_block)}
            display={record.commit_block.toLocaleString("en-US")}
            href={blockExplorerHref(record.commit_block, network)}
          />
        </PanelRow>
        <PanelRow label="Payment Proof">
          <span className="text-secondary">
            {record.payment ?? "Fee exempt"}
          </span>
        </PanelRow>
        <PanelRow label="Submission ID">
          <CopyableMono value={String(record.submission_id)} />
        </PanelRow>
      </Panel>

      <Panel icon={GitBranch} title="Solution & Reveal">
        <PanelRow label="Code Archive">
          <SolutionArtifact
            campaignId={record.campaign_id}
            sha256={sha256}
            initial={solution}
          />
        </PanelRow>
        {record.code_sha256 ? (
          <PanelRow label="Code SHA-256 (.env stripped)">
            <CopyableMono
              value={record.code_sha256}
              display={truncateHash(record.code_sha256, 12, 6)}
            />
          </PanelRow>
        ) : null}
        <PanelRow label="Declared GPU / Archive Size">
          <span className="text-secondary">
            {record.gpu ?? "—"}
            {record.size_bytes !== null
              ? ` · ${formatBytes(record.size_bytes)}`
              : ""}
          </span>
        </PanelRow>
      </Panel>
    </aside>
  );
}
