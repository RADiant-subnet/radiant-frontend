import {
  ArrowUpRight,
  Clock,
  Crown,
  Hash,
  Layers,
  ShieldAlert,
  Tag,
} from "lucide-react";
import Link from "next/link";
import { CopyableMono } from "@/components/dashboard/copyable-mono";
import { LiveElapsed } from "@/components/dashboard/live-elapsed";
import { Panel, StatStrip, StatTile } from "@/components/dashboard/panel";
import { RoundStatusChip } from "@/components/dashboard/status-chip";
import {
  elapsedBetween,
  formatDuration,
  formatScore,
  formatUtc,
} from "@/lib/api/format";
import { describeRoundOutcome, formatQualityFloor } from "@/lib/api/scoring";
import { blockExplorerHref, campaignHref, roundAuditHref } from "@/lib/routes";
import type { Campaign, NetworkName, RoundDetail } from "@/lib/api/types";

function MetaCell({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="min-w-0 rounded-xl border border-border bg-surface-subtle/65 px-4 py-3.5">
      <p className="text-label font-semibold tracking-label text-muted uppercase">
        {label}
      </p>
      <div className="mt-1.5 font-mono text-body-sm text-foreground">
        {children}
      </div>
    </div>
  );
}

export function RoundTitle({
  round,
  campaign,
}: {
  round: RoundDetail;
  campaign: Campaign | null;
}) {
  return (
    <header className="radiant-card flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border p-6">
      <div className="min-w-0 space-y-2">
        <div className="flex flex-wrap items-center gap-2.5">
          <RoundStatusChip status={round.status} />
          <span className="font-mono text-caption text-muted">
            Seed block {round.seed_block.toLocaleString("en-US")}
          </span>
        </div>

        <h1 className="text-display-section font-bold leading-display tracking-display text-foreground">
          Evaluation Round {round.round_ordinal}
        </h1>

        <p className="text-body-sm text-secondary">
          Campaign:{" "}
          <Link
            href={campaignHref(round.campaign_id)}
            className="font-medium text-accent underline decoration-accent/30 underline-offset-4 transition-colors hover:decoration-accent"
          >
            {campaign?.title ?? round.campaign_id}
          </Link>
        </p>
      </div>

      {round.status === "completed" ? (
        <Link
          href={roundAuditHref(round.campaign_id, round.round_ordinal)}
          className="inline-flex items-center gap-1.5 rounded-xl border border-accent/40 bg-accent-dim px-4 py-2.5 text-body-sm font-semibold text-accent transition-all hover:border-accent hover:bg-accent/20 hover:text-foreground"
        >
          Open Audit Explorer
          <ArrowUpRight className="size-4" aria-hidden />
        </Link>
      ) : null}
    </header>
  );
}

export function RoundVoidNotice({ round }: { round: RoundDetail }) {
  return (
    <section
      aria-label="Void round notice"
      className="rounded-2xl border border-rust/35 bg-rust-dim/70 px-5 py-4"
    >
      <div className="flex items-center gap-2 text-caption font-semibold tracking-label text-rust uppercase">
        <ShieldAlert className="size-4" aria-hidden />
        Round Voided
      </div>
      <p className="mt-2 font-mono text-body-sm text-foreground">
        Reason: {round.void_reason ?? "unspecified"}
      </p>
      <p className="mt-1.5 text-body-sm leading-relaxed text-secondary">
        Void rounds do not alter crown ownership, do not start reveal clocks,
        and never publish audit evidence. Queued challengers are returned to the
        queue automatically.
      </p>
    </section>
  );
}

export function RoundNoWinnerNotice({
  round,
  minCrownQuality,
}: {
  round: RoundDetail;
  minCrownQuality: number | null;
}) {
  const outcome = describeRoundOutcome(round, minCrownQuality);
  if (outcome.kind !== "vacant") return null;

  const floorStr =
    minCrownQuality !== null ? formatQualityFloor(minCrownQuality) : null;
  const bestChallengerQ = round.entries
    .filter(
      (e) =>
        e.role === "challenger" &&
        e.status === "scored" &&
        e.quality_score !== null
    )
    .reduce<number | null>(
      (best, e) =>
        best === null || (e.quality_score as number) > best
          ? (e.quality_score as number)
          : best,
      null
    );

  return (
    <section
      aria-label="No crown winner notice"
      className="rounded-2xl border border-gold/35 bg-gold-dim/45 px-5 py-4"
    >
      <div className="flex items-center gap-2 text-caption font-semibold tracking-label text-gold uppercase">
        <Crown className="size-4" aria-hidden />
        No New Crown Leader
      </div>
      <p className="mt-2 font-mono text-body-sm text-foreground">
        {outcome.belowQualityFloor && floorStr !== null
          ? `Highest challenger quality ${
              bestChallengerQ !== null ? formatScore(bestChallengerQ) : "0.0000"
            } did not meet the minimum crown threshold (Q ≥ ${floorStr}).`
          : "No challenger completed scoring in this round."}
      </p>
      <p className="mt-1.5 text-body-sm leading-relaxed text-secondary">
        The crown remains vacant and campaign emissions continue to burn until a
        qualifying challenger meets the quality threshold in a completed round.
      </p>
    </section>
  );
}

export function RoundStats({
  round,
  now,
  minCrownQuality = null,
}: {
  round: RoundDetail;
  now: string;
  minCrownQuality?: number | null;
}) {
  const scoredCount = round.entries.filter((e) => e.status === "scored").length;
  const elapsed =
    round.started_at && round.settled_at
      ? elapsedBetween(round.started_at, round.settled_at)
      : round.started_at
        ? elapsedBetween(round.started_at, now)
        : null;
  const topScore =
    round.entries.find((e) => e.status === "scored" && e.final_score !== null)
      ?.final_score ?? null;
  const outcome = describeRoundOutcome(round, minCrownQuality);

  return (
    <StatStrip label="Round summary" className="grid-cols-2 lg:grid-cols-4">
      <StatTile
        icon={Crown}
        tone={
          outcome.kind === "void"
            ? "rust"
            : outcome.kind === "overtaken"
              ? "gold"
              : outcome.kind === "vacant"
                ? "neutral"
                : "emerald"
        }
        label="Outcome"
        value={
          <span
            className={
              outcome.kind === "void"
                ? "text-rust"
                : outcome.kind === "overtaken"
                  ? "text-gold"
                  : outcome.kind === "vacant"
                    ? "text-secondary"
                    : undefined
            }
          >
            {outcome.label}
          </span>
        }
        hint={
          outcome.kind === "vacant" || outcome.crashedIncumbentHeld
            ? outcome.hint
            : topScore !== null
              ? `Top score ${formatScore(topScore)}`
              : outcome.hint
        }
      />
      <StatTile
        icon={Layers}
        tone="accent"
        label="Contenders"
        value={
          <span className="tabular-nums">
            {scoredCount} / {round.entries.length}
          </span>
        }
        hint="Scored entries"
      />
      <StatTile
        icon={Tag}
        tone="emerald"
        label="Eligible Labels"
        value={
          <span className="tabular-nums">{round.eligible_labels.length}</span>
        }
        hint={
          round.skipped_labels.length > 0
            ? `${round.skipped_labels.length} skipped (quota unmet)`
            : "All campaign labels met quota"
        }
      />
      <StatTile
        icon={Clock}
        tone="neutral"
        label={round.status === "running" ? "Elapsed" : "Duration"}
        value={
          round.status === "running" && round.started_at ? (
            <LiveElapsed
              since={round.started_at}
              initialMs={elapsed ?? 0}
              className="text-accent"
            />
          ) : (
            <span>{elapsed !== null ? formatDuration(elapsed) : "—"}</span>
          )
        }
        hint={
          round.settled_at
            ? `Settled ${formatUtc(round.settled_at)}`
            : round.heartbeat_at
              ? `Heartbeat ${formatUtc(round.heartbeat_at)}`
              : "—"
        }
      />
    </StatStrip>
  );
}

export function RoundMetadata({
  round,
  network,
}: {
  round: RoundDetail;
  network: NetworkName;
}) {
  return (
    <Panel
      icon={Hash}
      tone="neutral"
      title="Round Metadata"
      bodyClassName="grid gap-3 p-5 sm:grid-cols-2 lg:grid-cols-3 [&>*]:min-w-0"
    >
      <MetaCell label="Round ID">
        <CopyableMono value={String(round.round_id)} />
      </MetaCell>
      <MetaCell label="Seed Block">
        <CopyableMono
          value={String(round.seed_block)}
          display={round.seed_block.toLocaleString("en-US")}
          href={blockExplorerHref(round.seed_block, network)}
        />
      </MetaCell>
      <MetaCell label="Leader Quality">
        <span className="tabular-nums text-foreground">
          {round.leader_quality !== null
            ? formatScore(round.leader_quality)
            : "—"}
        </span>
      </MetaCell>
      <MetaCell label="Eligible Labels">
        <div className="flex flex-wrap gap-1.5 font-sans">
          {round.eligible_labels.length > 0 ? (
            round.eligible_labels.map((label) => (
              <span
                key={label}
                className="rounded-full border border-accent/25 bg-accent-dim/75 px-2.5 py-0.5 text-label font-medium text-accent capitalize"
              >
                {label}
              </span>
            ))
          ) : (
            <span className="text-muted">—</span>
          )}
        </div>
      </MetaCell>
      {round.skipped_labels.length > 0 ? (
        <MetaCell label="Skipped Labels">
          <div className="flex flex-wrap gap-1.5 font-sans">
            {round.skipped_labels.map((label) => (
              <span
                key={label}
                className="rounded-full border border-rust/30 bg-rust-dim px-2.5 py-0.5 text-label font-medium text-rust capitalize"
              >
                {label}
              </span>
            ))}
          </div>
        </MetaCell>
      ) : null}
      <MetaCell label="Started">
        <span className="text-secondary">
          {round.started_at ? formatUtc(round.started_at) : "—"}
        </span>
      </MetaCell>
      <MetaCell label="Settled">
        <span className="text-secondary">
          {round.settled_at ? formatUtc(round.settled_at) : "Not settled yet"}
        </span>
      </MetaCell>
    </Panel>
  );
}
