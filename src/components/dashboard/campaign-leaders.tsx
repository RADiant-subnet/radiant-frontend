import {
  Crown,
  ExternalLink,
  History,
  Repeat2,
  TrendingUp,
  Trophy,
} from "lucide-react";
import Link from "next/link";
import { CopyableMono } from "@/components/dashboard/copyable-mono";
import { Panel, StatStrip, StatTile } from "@/components/dashboard/panel";
import { ScoreProgressChart } from "@/components/dashboard/score-progress-chart";
import { EmptyState } from "@/components/ui/empty-state";
import { huggingFaceTreeHref } from "@/lib/api/artifacts";
import {
  formatScore,
  formatUtc,
  formatUtcShort,
  truncateHash,
  truncateMiddle,
} from "@/lib/api/format";
import {
  effectiveLeaderScore,
  formatQualityFloor,
  minCrownQualityFor,
} from "@/lib/api/scoring";
import {
  blockExplorerHref,
  minerExplorerHref,
  roundHref,
  submissionHref,
} from "@/lib/routes";
import type {
  Campaign,
  CampaignLeader,
  LeaderHistoryResponse,
  NetworkName,
  ScoreProgressSeries,
} from "@/lib/api/types";

function DetailCell({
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

export function CampaignLeaders({
  campaign,
  leader,
  series,
  history,
  network,
  netuid,
}: {
  campaign: Campaign;
  leader: CampaignLeader | null;
  series: ScoreProgressSeries;
  history: LeaderHistoryResponse;
  network: NetworkName;
  netuid: number;
}) {
  const points = [...series.points].sort(
    (a, b) => a.round_ordinal - b.round_ordinal
  );
  const scoredPoints = points.filter((p) => effectiveLeaderScore(p) !== null);
  const best = scoredPoints.length
    ? Math.max(...scoredPoints.map((p) => effectiveLeaderScore(p) ?? 0))
    : null;
  const bestRound =
    scoredPoints.find((p) => effectiveLeaderScore(p) === best) ?? null;
  const latest = scoredPoints.at(-1) ?? null;
  const minCrownQ = minCrownQualityFor(campaign.manifest.scoring_rule);
  const floorStr = minCrownQ !== null ? formatQualityFloor(minCrownQ) : null;

  if (!leader && scoredPoints.length === 0 && history.history.length === 0) {
    return (
      <EmptyState
        tone="accent"
        title="Crown vacant"
        message={
          floorStr !== null
            ? `No solution has taken the crown yet. The first qualifying submission with Q ≥ ${floorStr} in a completed round becomes the campaign leader.`
            : "No solution has taken the crown yet. The first qualifying submission to score in a completed round becomes the campaign leader."
        }
      />
    );
  }

  const hfHref =
    leader?.revealed && leader.pin_repo
      ? huggingFaceTreeHref(leader.pin_repo, leader.pin_revision)
      : null;

  return (
    <div className="space-y-6">
      <StatStrip label="Leader summary" className="grid-cols-2 lg:grid-cols-4">
        <StatTile
          icon={Crown}
          tone="gold"
          label="Crown Holder"
          value={
            leader ? (
              <CopyableMono
                value={leader.hotkey}
                display={truncateMiddle(leader.hotkey, 8, 6)}
                href={minerExplorerHref(leader.hotkey, network, netuid)}
                className="text-subhead"
              />
            ) : (
              "Vacant"
            )
          }
          hint={
            leader
              ? leader.is_seed_leader
                ? "Seed baseline (emissions burned)"
                : `Won at block ${leader.won_at_block.toLocaleString("en-US")}`
              : floorStr !== null
                ? `Requires Q ≥ ${floorStr} to claim`
                : "No active holder"
          }
        />

        <StatTile
          icon={TrendingUp}
          tone="accent"
          label="Current Score"
          value={
            <span className="tabular-nums">
              {leader?.score != null ? formatScore(leader.score) : "—"}
            </span>
          }
          hint={
            leader?.quality != null
              ? `Quality Q = ${formatScore(leader.quality)}`
              : campaign.manifest.scoring_rule.metric
          }
        />

        <StatTile
          icon={Trophy}
          tone="emerald"
          label="Best Score"
          value={
            <span className="tabular-nums">
              {best !== null ? formatScore(best) : "—"}
            </span>
          }
          hint={
            bestRound ? `Round ${bestRound.round_ordinal}` : "No scored rounds"
          }
        />

        <StatTile
          icon={Repeat2}
          tone="neutral"
          label="Scored Rounds"
          value={<span className="tabular-nums">{scoredPoints.length}</span>}
          hint={
            points.length === 0
              ? "No rounds"
              : `of ${points.length} total${
                  latest ? ` · latest R${latest.round_ordinal}` : ""
                }`
          }
        />
      </StatStrip>

      <Panel
        icon={TrendingUp}
        tone="accent"
        title="Score Progress"
        meta={points.length > 0 ? `${points.length} rounds` : undefined}
        bodyClassName=""
      >
        {points.length === 0 ? (
          <p className="px-5 py-10 text-center text-body text-muted">
            No rounds recorded yet.
          </p>
        ) : (
          <div className="px-5 py-5">
            <ScoreProgressChart
              points={points}
              scoringLabel={campaign.manifest.scoring_rule.metric}
              minCrownQuality={minCrownQ}
            />
          </div>
        )}
      </Panel>

      {leader ? (
        <Panel
          icon={Crown}
          tone="gold"
          title={
            leader.is_seed_leader
              ? "Active Crown · Seed Baseline (Emissions Burned)"
              : "Active Crown Holder"
          }
          bodyClassName="grid gap-3 p-5 sm:grid-cols-2 lg:grid-cols-3 [&>*]:min-w-0"
        >
          <DetailCell label="Miner Hotkey">
            <CopyableMono
              value={leader.hotkey}
              display={truncateMiddle(leader.hotkey, 12, 8)}
              href={minerExplorerHref(leader.hotkey, network, netuid)}
            />
          </DetailCell>
          <DetailCell label="Solution">
            {leader.sha256 ? (
              <Link
                href={submissionHref(campaign.campaign_id, leader.sha256)}
                className="font-mono text-accent underline decoration-accent/30 underline-offset-4 transition-colors hover:decoration-accent"
              >
                {truncateHash(leader.sha256)}
              </Link>
            ) : (
              `#${leader.submission_id}`
            )}
          </DetailCell>
          <DetailCell label="Won At Block">
            <CopyableMono
              value={String(leader.won_at_block)}
              display={leader.won_at_block.toLocaleString("en-US")}
              href={blockExplorerHref(leader.won_at_block, network)}
            />
          </DetailCell>
          <DetailCell label="Score / Quality">
            <span className="tabular-nums text-foreground">
              {leader.score != null ? formatScore(leader.score) : "—"}{" "}
              <span className="text-muted">/</span>{" "}
              <span className="text-accent">
                {leader.quality != null ? formatScore(leader.quality) : "—"}
              </span>
            </span>
          </DetailCell>
          <DetailCell label="Reveal Status">
            {leader.revealed ? (
              <span className="text-emerald">
                Revealed{" "}
                {leader.revealed_at ? formatUtc(leader.revealed_at) : ""}
              </span>
            ) : (
              <span className="text-muted">Private until reveal delay</span>
            )}
          </DetailCell>
          <DetailCell label="Hugging Face Pin">
            {hfHref && leader.pin_repo ? (
              <a
                href={hfHref}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 text-accent underline decoration-accent/30 underline-offset-4 hover:decoration-accent"
              >
                {truncateMiddle(leader.pin_repo, 18, 10)}
                <ExternalLink className="size-3.5 shrink-0" aria-hidden />
              </a>
            ) : (
              <span className="text-muted">Withheld until revealed</span>
            )}
          </DetailCell>
        </Panel>
      ) : null}

      {history.history.length > 0 ? (
        <Panel
          icon={History}
          tone="neutral"
          title="Crown History"
          meta={`${history.history.length} event${history.history.length === 1 ? "" : "s"}`}
          bodyClassName=""
        >
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-body-sm">
              <thead>
                <tr className="border-b border-border bg-surface-subtle/50 text-label font-semibold tracking-label text-muted uppercase">
                  <th className="px-5 py-3">Event</th>
                  <th className="px-5 py-3">Round</th>
                  <th className="px-5 py-3">Hotkey</th>
                  <th className="px-5 py-3">Score</th>
                  <th className="px-5 py-3">Quality</th>
                  <th className="px-5 py-3">Won Block</th>
                  <th className="px-5 py-3">Time (UTC)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border font-mono">
                {history.history.map((item) => (
                  <tr
                    key={item.id}
                    className="transition-colors hover:bg-surface-elevated/45"
                  >
                    <td className="px-5 py-3.5 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 font-sans text-label font-semibold capitalize ${
                          item.event === "overtaken"
                            ? "border-gold/30 bg-gold-dim text-gold"
                            : item.event === "vacated"
                              ? "border-rust/30 bg-rust-dim text-rust"
                              : "border-border-strong bg-surface-elevated/60 text-secondary"
                        }`}
                      >
                        {item.event}
                      </span>
                      {item.is_seed_leader ? (
                        <span className="ml-2 font-sans text-label text-muted">
                          (seed)
                        </span>
                      ) : null}
                    </td>
                    <td className="px-5 py-3.5 whitespace-nowrap">
                      {item.round_ordinal != null ? (
                        <Link
                          href={roundHref(
                            campaign.campaign_id,
                            item.round_ordinal
                          )}
                          className="text-foreground underline decoration-border-strong underline-offset-4 transition-colors hover:text-accent hover:decoration-accent"
                        >
                          Round {item.round_ordinal}
                        </Link>
                      ) : item.round_id != null ? (
                        `#${item.round_id}`
                      ) : (
                        "—"
                      )}
                    </td>
                    <td className="px-5 py-3.5 whitespace-nowrap text-secondary">
                      {item.hotkey ? (
                        item.sha256 ? (
                          <Link
                            href={submissionHref(
                              campaign.campaign_id,
                              item.sha256
                            )}
                            className="underline decoration-border-strong underline-offset-4 transition-colors hover:text-foreground"
                          >
                            {truncateMiddle(item.hotkey, 8, 6)}
                          </Link>
                        ) : (
                          truncateMiddle(item.hotkey, 8, 6)
                        )
                      ) : (
                        "—"
                      )}
                    </td>
                    <td className="px-5 py-3.5 font-semibold whitespace-nowrap tabular-nums text-foreground">
                      {item.score != null ? formatScore(item.score) : "—"}
                    </td>
                    <td className="px-5 py-3.5 whitespace-nowrap tabular-nums text-secondary">
                      {item.quality != null ? formatScore(item.quality) : "—"}
                    </td>
                    <td className="px-5 py-3.5 whitespace-nowrap tabular-nums text-muted">
                      {item.won_at_block.toLocaleString("en-US")}
                    </td>
                    <td className="px-5 py-3.5 whitespace-nowrap text-muted">
                      {formatUtcShort(item.created_at)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      ) : null}
    </div>
  );
}
