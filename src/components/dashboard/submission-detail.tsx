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
import {
  elapsedBetween,
  formatBytes,
  formatDuration,
  formatRoundEntryGpu,
  formatScore,
  formatSeconds,
  formatSubmissionGpu,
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
    <header className="radiant-card rounded-2xl border border-border p-6">
      <div className="flex flex-wrap items-center gap-2.5">
        <PipelineChip state={record.state} />
        <span className="rounded-full border border-border bg-surface-subtle/80 px-2.5 py-0.5">
          <CopyableMono
            value={sha256}
            display={truncateHash(sha256, 14, 8)}
            className="text-caption"
          />
        </span>
      </div>

      <h1 className="mt-3 break-all font-mono text-display-section font-semibold leading-display tracking-tight text-foreground">
        {truncateDigest(sha256, 8, 6)}
      </h1>

      <p className="mt-2 text-body-sm text-secondary">
        Campaign:{" "}
        <Link
          href={campaignHref(record.campaign_id)}
          className="font-medium text-accent underline decoration-accent/30 underline-offset-4 transition-colors hover:decoration-accent"
        >
          {campaign?.title ?? record.campaign_id}
        </Link>
      </p>
    </header>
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
      ? `Quality Q = ${formatScore(latestRound.quality_score)}`
      : record.state === "rejected"
        ? "Rejected at gate"
        : record.state === "rejected_duplicate" || record.state === "duplicate"
          ? "Duplicate submission"
          : record.state === "infra_failed"
            ? "Infra failure (retryable)"
            : "Awaiting round";
  const revealHint =
    record.revealed && record.revealed_at
      ? formatUtcShort(record.revealed_at) + " UTC"
      : failed
        ? "Not eligible (not scored)"
        : "Withheld until reveal delay";

  return (
    <StatStrip
      label="Submission summary"
      className="grid-cols-2 lg:grid-cols-4"
    >
      <StatTile
        icon={Activity}
        tone={failed ? "rust" : active ? "accent" : "emerald"}
        label="Pipeline State"
        value={
          <span className={failed ? "text-rust" : undefined}>{meta.label}</span>
        }
        hint={`${Math.min(reached + 1, SUBMISSION_HAPPY_PATH.length)} of ${SUBMISSION_HAPPY_PATH.length} stages`}
      >
        <div className="mt-3 flex gap-1" aria-hidden>
          {SUBMISSION_HAPPY_PATH.map((st, idx) => (
            <span
              key={st}
              className={`h-1.5 flex-1 rounded-full ${
                idx <= reached
                  ? failed
                    ? "bg-rust/80"
                    : "bg-accent"
                  : "bg-surface-subtle"
              }`}
            />
          ))}
        </div>
      </StatTile>

      <StatTile
        icon={Clock}
        tone="neutral"
        label={active ? "Running For" : "Settled In"}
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
        hint={`Ingested ${formatUtcShort(startedAt)} UTC`}
      />

      <StatTile
        icon={TrendingUp}
        tone="gold"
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
        tone={record.revealed ? "emerald" : "neutral"}
        label="Reveal"
        value={
          <span className={record.revealed ? "text-emerald" : undefined}>
            {record.revealed ? "Public" : "Private"}
          </span>
        }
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
      tone="gold"
      title="Round Evaluations"
      meta={`${record.round_entries.length} round${record.round_entries.length === 1 ? "" : "s"}`}
      bodyClassName=""
    >
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left text-body-sm">
          <thead>
            <tr className="border-b border-border bg-surface-subtle/50 text-label font-semibold tracking-label text-muted uppercase">
              <th className="px-5 py-3">Round</th>
              <th className="px-5 py-3">Role</th>
              <th className="px-5 py-3">Status</th>
              <th className="px-5 py-3">GPU</th>
              <th className="px-5 py-3">Quality</th>
              <th className="px-5 py-3">Speed</th>
              <th className="px-5 py-3">Cost</th>
              <th className="px-5 py-3">Final</th>
              <th className="px-5 py-3">Wall / USD</th>
              <th className="px-5 py-3 text-right">Report</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border font-mono">
            {record.round_entries.map((entry) => (
              <tr
                key={entry.entry_id}
                className="transition-colors hover:bg-surface-elevated/45"
              >
                <td className="px-5 py-3.5 whitespace-nowrap">
                  <Link
                    href={roundHref(record.campaign_id, entry.round_ordinal)}
                    className="font-sans font-semibold text-foreground underline decoration-border-strong underline-offset-4 transition-colors hover:text-accent hover:decoration-accent"
                  >
                    Round {entry.round_ordinal}
                  </Link>
                </td>
                <td className="px-5 py-3.5 font-sans whitespace-nowrap text-secondary capitalize">
                  {entry.role}
                </td>
                <td className="px-5 py-3.5 whitespace-nowrap">
                  <EntryStatusChip status={entry.status} />
                </td>
                <td className="px-5 py-3.5 whitespace-nowrap text-secondary">
                  <span>{formatRoundEntryGpu(entry)}</span>
                  {entry.cpus_requested != null ||
                  entry.memory_mib_requested != null ? (
                    <p className="mt-0.5 text-label text-muted">
                      {entry.cpus_requested != null
                        ? `${entry.cpus_requested}c`
                        : "—"}
                      {" · "}
                      {entry.memory_mib_requested != null
                        ? entry.memory_mib_requested % 1024 === 0
                          ? `${entry.memory_mib_requested / 1024} GiB`
                          : `${entry.memory_mib_requested} MiB`
                        : "—"}
                    </p>
                  ) : null}
                </td>
                <td className="px-5 py-3.5 whitespace-nowrap tabular-nums text-secondary">
                  {entry.quality_score !== null
                    ? formatScore(entry.quality_score)
                    : "—"}
                </td>
                <td className="px-5 py-3.5 whitespace-nowrap tabular-nums text-secondary">
                  {entry.speed_score !== null
                    ? formatScore(entry.speed_score)
                    : "—"}
                </td>
                <td className="px-5 py-3.5 whitespace-nowrap tabular-nums text-secondary">
                  {entry.cost_score !== null
                    ? formatScore(entry.cost_score)
                    : "—"}
                </td>
                <td className="px-5 py-3.5 font-semibold whitespace-nowrap tabular-nums text-foreground">
                  {entry.final_score !== null
                    ? formatScore(entry.final_score)
                    : "—"}
                </td>
                <td className="px-5 py-3.5 whitespace-nowrap tabular-nums text-muted">
                  {entry.sandbox_wall_s !== null
                    ? formatSeconds(entry.sandbox_wall_s)
                    : "—"}{" "}
                  / {entry.cost_usd !== null ? formatUsd(entry.cost_usd) : "—"}
                </td>
                <td className="px-5 py-3.5 text-right whitespace-nowrap">
                  <Link
                    href={roundEntryReportHref(
                      record.campaign_id,
                      entry.round_ordinal,
                      entry.entry_id
                    )}
                    className="inline-flex items-center gap-1 rounded-full border border-accent/30 bg-accent-dim px-2.5 py-1 font-sans text-caption font-medium text-accent transition-colors hover:border-accent hover:text-foreground"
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
      tone="rust"
      title="Chain Intake Rejections"
      meta={`${rejections.length}`}
    >
      {rejections.map((rej, idx) => (
        <div
          key={`${rej.hotkey}-${rej.commit_block}-${idx}`}
          className="flex flex-wrap items-center justify-between gap-4 px-5 py-3.5 font-mono text-body-sm"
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
      <Panel icon={User} tone="accent" title="Miner & On-Chain Proof">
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

      <Panel icon={GitBranch} tone="emerald" title="Solution & Reveal">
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
            {formatSubmissionGpu(record)}
            {record.size_bytes !== null
              ? ` · ${formatBytes(record.size_bytes)}`
              : ""}
          </span>
        </PanelRow>
      </Panel>
    </aside>
  );
}
