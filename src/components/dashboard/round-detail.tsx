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
import {
  Panel,
  PanelRow,
  StatStrip,
  StatTile,
} from "@/components/dashboard/panel";
import { RoundStatusChip } from "@/components/dashboard/status-chip";
import { monoLinkClassName } from "@/components/ui/mono-link";
import {
  elapsedBetween,
  formatDuration,
  formatScore,
  formatUtc,
} from "@/lib/api/format";
import { blockExplorerHref, campaignHref, roundAuditHref } from "@/lib/routes";
import type { Campaign, NetworkName, RoundDetail } from "@/lib/api/types";

export function RoundTitle({
  round,
  campaign,
}: {
  round: RoundDetail;
  campaign: Campaign | null;
}) {
  return (
    <div className="min-w-0">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <h1 className="font-mono text-display-section font-medium leading-display tracking-tight text-foreground">
          Round {round.round_ordinal}
        </h1>
        <RoundStatusChip status={round.status} />
        {round.status === "completed" ? (
          <Link
            href={roundAuditHref(round.campaign_id, round.round_ordinal)}
            className="inline-flex items-center gap-1 border border-accent/40 bg-accent-dim px-2.5 py-1 font-mono text-caption uppercase tracking-caps text-accent transition-colors hover:border-accent hover:text-foreground"
          >
            Audit Explorer
            <ArrowUpRight className="size-3.5" aria-hidden />
          </Link>
        ) : null}
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-body text-secondary">
        <span>
          Campaign:{" "}
          <Link
            href={campaignHref(round.campaign_id)}
            className={monoLinkClassName(
              { tone: "accent" },
              "normal-case tracking-normal underline-offset-4 hover:underline"
            )}
          >
            {campaign?.title ?? round.campaign_id}
          </Link>
        </span>
      </div>
    </div>
  );
}

export function RoundVoidNotice({ round }: { round: RoundDetail }) {
  return (
    <section
      aria-label="Void round notice"
      className="border border-rust/40 bg-rust/10 px-4 py-4"
    >
      <div className="flex items-center gap-2 font-mono text-caption uppercase tracking-caps text-rust">
        <ShieldAlert className="size-3.5" aria-hidden />
        Round Voided
      </div>
      <p className="mt-2 font-mono text-body text-foreground">
        Reason: {round.void_reason ?? "unspecified"}
      </p>
      <p className="mt-1.5 text-body leading-relaxed text-secondary">
        Void rounds do not alter crown ownership, do not start reveal clocks,
        and never publish audit evidence. Queued challengers are returned to the
        queue automatically.
      </p>
    </section>
  );
}

export function RoundStats({
  round,
  now,
}: {
  round: RoundDetail;
  now: string;
}) {
  const scoredCount = round.entries.filter((e) => e.status === "scored").length;
  const elapsed =
    round.started_at && round.settled_at
      ? elapsedBetween(round.started_at, round.settled_at)
      : round.started_at
        ? elapsedBetween(round.started_at, now)
        : null;
  const topScore =
    round.entries.find((e) => e.final_score !== null)?.final_score ?? null;

  return (
    <StatStrip label="Round summary" className="grid-cols-2 lg:grid-cols-4">
      <StatTile
        icon={Crown}
        label="Outcome"
        value={
          round.status === "void"
            ? "Void"
            : round.overtaken
              ? "Overtaken"
              : round.status === "completed"
                ? "Defended"
                : "Running"
        }
        hint={
          topScore !== null
            ? `top score ${formatScore(topScore)}`
            : "awaiting settlement"
        }
      />
      <StatTile
        icon={Layers}
        label="Contenders"
        value={
          <span className="tabular-nums">
            {scoredCount} / {round.entries.length}
          </span>
        }
        hint="scored entries"
      />
      <StatTile
        icon={Tag}
        label="Eligible labels"
        value={
          <span className="tabular-nums">{round.eligible_labels.length}</span>
        }
        hint={
          round.skipped_labels.length > 0
            ? `${round.skipped_labels.length} skipped (quota unmet)`
            : "all campaign labels met quota"
        }
      />
      <StatTile
        icon={Clock}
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
            ? `settled ${formatUtc(round.settled_at)}`
            : round.heartbeat_at
              ? `heartbeat ${formatUtc(round.heartbeat_at)}`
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
      title="Round Metadata"
      bodyClassName="grid gap-px bg-border sm:grid-cols-2 lg:grid-cols-3 [&>*]:min-w-0"
    >
      <PanelRow label="Round ID" className="bg-background">
        <CopyableMono value={String(round.round_id)} />
      </PanelRow>
      <PanelRow label="Seed Block" className="bg-background">
        <CopyableMono
          value={String(round.seed_block)}
          display={round.seed_block.toLocaleString("en-US")}
          href={blockExplorerHref(round.seed_block, network)}
        />
      </PanelRow>
      <PanelRow label="Leader Quality" className="bg-background">
        <span className="tabular-nums text-secondary">
          {round.leader_quality !== null
            ? formatScore(round.leader_quality)
            : "—"}
        </span>
      </PanelRow>
      <PanelRow label="Eligible Labels" className="bg-background">
        <div className="flex flex-wrap gap-1.5">
          {round.eligible_labels.length > 0 ? (
            round.eligible_labels.map((label) => (
              <span
                key={label}
                className="border border-accent/40 bg-accent-dim px-2 py-0.5 text-caption text-accent"
              >
                {label}
              </span>
            ))
          ) : (
            <span className="text-muted">—</span>
          )}
        </div>
      </PanelRow>
      {round.skipped_labels.length > 0 ? (
        <PanelRow label="Skipped Labels" className="bg-background">
          <div className="flex flex-wrap gap-1.5">
            {round.skipped_labels.map((label) => (
              <span
                key={label}
                className="border border-rust/40 px-2 py-0.5 text-caption text-rust"
              >
                {label}
              </span>
            ))}
          </div>
        </PanelRow>
      ) : null}
      <PanelRow label="Started" className="bg-background">
        <span className="text-secondary">
          {round.started_at ? formatUtc(round.started_at) : "—"}
        </span>
      </PanelRow>
      <PanelRow label="Settled" className="bg-background">
        <span className="text-secondary">
          {round.settled_at ? formatUtc(round.settled_at) : "Not settled yet"}
        </span>
      </PanelRow>
    </Panel>
  );
}
