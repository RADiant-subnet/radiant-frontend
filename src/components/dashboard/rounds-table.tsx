import { ArrowUpRight, Crown, Repeat2 } from "lucide-react";
import Link from "next/link";
import { Panel } from "@/components/dashboard/panel";
import { RoundStatusChip } from "@/components/dashboard/status-chip";
import { TablePageControls } from "@/components/dashboard/table-page-controls";
import { EmptyState } from "@/components/ui/empty-state";
import { formatScore, formatUtcShort } from "@/lib/api/format";
import { describeRoundOutcome } from "@/lib/api/scoring";
import { roundAuditHref, roundHref } from "@/lib/routes";
import type { CampaignStatus, RoundsPage } from "@/lib/api/types";

export const ROUNDS_PAGE_SIZE = 20;

export function EmptyRounds({ status }: { status: CampaignStatus }) {
  return (
    <EmptyState
      tone="accent"
      title="No rounds yet"
      message={
        status === "open"
          ? "No evaluation rounds have started yet. Once enough qualified challengers enter the queue (or the round max wait elapses), the first round will appear here."
          : status === "submissions_closed"
            ? "No evaluation rounds have started yet. New submissions are closed; any already-queued challengers will drain into final rounds."
            : "This campaign has no recorded evaluation rounds."
      }
    />
  );
}

export function RoundsTable({
  campaignId,
  page,
  data,
  pageHref,
  minCrownQuality = null,
}: {
  campaignId: string;
  page: number;
  data: RoundsPage;
  pageHref: (nextPage: number) => string;
  minCrownQuality?: number | null;
}) {
  const totalPages = Math.max(1, Math.ceil(data.total / ROUNDS_PAGE_SIZE));

  return (
    <Panel
      icon={Repeat2}
      tone="accent"
      title="Evaluation Rounds"
      meta={`${data.total} total`}
      bodyClassName=""
    >
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left text-body-sm">
          <thead>
            <tr className="border-b border-border bg-surface-subtle/50 text-label font-semibold tracking-label text-muted uppercase">
              <th className="px-5 py-3">Round</th>
              <th className="px-5 py-3">Status</th>
              <th className="px-5 py-3">Seed Block</th>
              <th className="px-5 py-3">Entries</th>
              <th className="px-5 py-3">Leader Q</th>
              <th className="px-5 py-3">Outcome</th>
              <th className="px-5 py-3">Settled (UTC)</th>
              <th className="px-5 py-3 text-right">Audit</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border font-mono">
            {data.rounds.map((round) => {
              const outcome = describeRoundOutcome(round, minCrownQuality);
              return (
                <tr
                  key={round.round_id}
                  className="transition-colors hover:bg-surface-elevated/45"
                >
                  <td className="px-5 py-3.5 whitespace-nowrap">
                    <Link
                      href={roundHref(campaignId, round.round_ordinal)}
                      className="font-sans font-semibold text-foreground underline decoration-border-strong underline-offset-4 transition-colors hover:text-accent hover:decoration-accent"
                    >
                      Round {round.round_ordinal}
                    </Link>
                  </td>
                  <td className="px-5 py-3.5 whitespace-nowrap">
                    <RoundStatusChip status={round.status} />
                  </td>
                  <td className="px-5 py-3.5 whitespace-nowrap tabular-nums text-secondary">
                    {round.seed_block.toLocaleString("en-US")}
                  </td>
                  <td className="px-5 py-3.5 whitespace-nowrap tabular-nums text-secondary">
                    {round.entry_count}
                  </td>
                  <td className="px-5 py-3.5 font-semibold whitespace-nowrap tabular-nums text-foreground">
                    {round.leader_quality !== null
                      ? formatScore(round.leader_quality)
                      : "—"}
                  </td>
                  <td className="px-5 py-3.5 font-sans whitespace-nowrap text-secondary">
                    {outcome.kind === "void" ? (
                      <span className="text-rust">{outcome.tableLabel}</span>
                    ) : outcome.kind === "overtaken" ? (
                      <span className="inline-flex items-center gap-1.5 font-medium text-gold">
                        <Crown className="size-3.5" aria-hidden />
                        {outcome.tableLabel}
                      </span>
                    ) : outcome.kind === "vacant" ? (
                      <span className="text-muted" title={outcome.hint}>
                        {outcome.tableLabel}
                      </span>
                    ) : (
                      outcome.tableLabel
                    )}
                  </td>
                  <td className="px-5 py-3.5 whitespace-nowrap text-muted">
                    {round.settled_at
                      ? formatUtcShort(round.settled_at)
                      : round.started_at
                        ? `started ${formatUtcShort(round.started_at)}`
                        : "—"}
                  </td>
                  <td className="px-5 py-3.5 text-right whitespace-nowrap">
                    {round.status === "completed" ? (
                      <Link
                        href={roundAuditHref(campaignId, round.round_ordinal)}
                        className="inline-flex items-center gap-1 rounded-full border border-accent/30 bg-accent-dim px-2.5 py-1 font-sans text-caption font-medium text-accent transition-colors hover:border-accent hover:text-foreground"
                      >
                        Evidence
                        <ArrowUpRight className="size-3.5" aria-hidden />
                      </Link>
                    ) : (
                      <span className="text-caption text-muted">—</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <TablePageControls
        page={page}
        totalPages={totalPages}
        pageHref={pageHref}
        label="Rounds pagination"
      />
    </Panel>
  );
}
