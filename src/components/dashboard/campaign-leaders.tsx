import { Crown, ExternalLink, History, Repeat2, TrendingUp, Trophy } from "lucide-react";
import Link from "next/link";
import { CopyableMono } from "@/components/dashboard/copyable-mono";
import {
  Panel,
  PanelRow,
  StatStrip,
  StatTile,
} from "@/components/dashboard/panel";
import { ScoreProgressChart } from "@/components/dashboard/score-progress-chart";
import { EmptyState } from "@/components/ui/empty-state";
import { monoLinkClassName } from "@/components/ui/mono-link";
import { huggingFaceTreeHref } from "@/lib/api/artifacts";
import {
  formatScore,
  formatUtc,
  formatUtcShort,
  truncateHash,
  truncateMiddle,
} from "@/lib/api/format";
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
  const scoredPoints = points.filter((p) => p.leader_score !== null);
  const best = scoredPoints.length
    ? Math.max(...scoredPoints.map((p) => p.leader_score ?? 0))
    : null;
  const bestRound =
    scoredPoints.find((p) => p.leader_score === best) ?? null;
  const latest = scoredPoints.at(-1) ?? null;

  if (!leader && scoredPoints.length === 0 && history.history.length === 0) {
    return (
      <EmptyState
        tone="accent"
        title="Crown vacant"
        message="No solution has taken the crown yet. The first qualifying submission to score in a completed round becomes the campaign leader."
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
          label="Crown holder"
          value={
            leader ? (
              <CopyableMono
                value={leader.hotkey}
                display={truncateMiddle(leader.hotkey, 8, 6)}
                href={minerExplorerHref(leader.hotkey, network, netuid)}
              />
            ) : (
              "Vacant"
            )
          }
          hint={
            leader
              ? leader.is_seed_leader
                ? "Seed baseline (emissions burned)"
                : `won at block ${leader.won_at_block.toLocaleString("en-US")}`
              : "no active holder"
          }
        />

        <StatTile
          icon={TrendingUp}
          label="Current score"
          value={
            <span className="tabular-nums">
              {leader?.score != null ? formatScore(leader.score) : "—"}
            </span>
          }
          hint={
            leader?.quality != null
              ? `quality Q = ${formatScore(leader.quality)}`
              : campaign.manifest.scoring_rule.metric
          }
        />

        <StatTile
          icon={Trophy}
          label="Best score"
          value={
            <span className="tabular-nums">
              {best !== null ? formatScore(best) : "—"}
            </span>
          }
          hint={
            bestRound
              ? `round ${bestRound.round_ordinal}`
              : "no scored rounds"
          }
        />

        <StatTile
          icon={Repeat2}
          label="Scored rounds"
          value={<span className="tabular-nums">{scoredPoints.length}</span>}
          hint={
            points.length === 0
              ? "no rounds"
              : `of ${points.length} total${
                  latest ? ` · latest R${latest.round_ordinal}` : ""
                }`
          }
        />
      </StatStrip>

      <Panel
        icon={TrendingUp}
        title="Score Progress"
        meta={points.length > 0 ? `${points.length} rounds` : undefined}
        bodyClassName=""
      >
        {points.length === 0 ? (
          <p className="px-4 py-10 text-center text-body-lg text-muted">
            No rounds recorded yet.
          </p>
        ) : (
          <div className="px-4 py-5 sm:px-5">
            <ScoreProgressChart
              points={points}
              scoringLabel={campaign.manifest.scoring_rule.metric}
            />
          </div>
        )}
      </Panel>

      {leader ? (
        <Panel
          icon={Crown}
          title={
            leader.is_seed_leader
              ? "Active Crown · Seed Baseline (Emissions Burned)"
              : "Active Crown Holder"
          }
          bodyClassName="grid gap-px bg-border sm:grid-cols-2 lg:grid-cols-3 [&>*]:min-w-0"
        >
          <div className="bg-background">
            <PanelRow label="Miner Hotkey">
              <CopyableMono
                value={leader.hotkey}
                display={truncateMiddle(leader.hotkey, 12, 8)}
                href={minerExplorerHref(leader.hotkey, network, netuid)}
              />
            </PanelRow>
          </div>
          <div className="bg-background">
            <PanelRow label="Solution">
              {leader.sha256 ? (
                <Link
                  href={submissionHref(campaign.campaign_id, leader.sha256)}
                  className={monoLinkClassName(
                    { tone: "accent" },
                    "normal-case tracking-normal underline-offset-4 hover:underline"
                  )}
                >
                  {truncateHash(leader.sha256)}
                </Link>
              ) : (
                `#${leader.submission_id}`
              )}
            </PanelRow>
          </div>
          <div className="bg-background">
            <PanelRow label="Won At Block">
              <CopyableMono
                value={String(leader.won_at_block)}
                display={leader.won_at_block.toLocaleString("en-US")}
                href={blockExplorerHref(leader.won_at_block, network)}
              />
            </PanelRow>
          </div>
          <div className="bg-background">
            <PanelRow label="Score / Quality">
              <span className="tabular-nums text-secondary">
                {leader.score != null ? formatScore(leader.score) : "—"} /{" "}
                {leader.quality != null ? formatScore(leader.quality) : "—"}
              </span>
            </PanelRow>
          </div>
          <div className="bg-background">
            <PanelRow label="Reveal Status">
              {leader.revealed ? (
                <span className="text-accent">
                  Revealed{" "}
                  {leader.revealed_at ? formatUtc(leader.revealed_at) : ""}
                </span>
              ) : (
                <span className="text-muted">Private until reveal delay</span>
              )}
            </PanelRow>
          </div>
          <div className="bg-background">
            <PanelRow label="Hugging Face Pin">
              {hfHref && leader.pin_repo ? (
                <a
                  href={hfHref}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 text-accent underline decoration-border underline-offset-4 hover:text-foreground"
                >
                  {truncateMiddle(leader.pin_repo, 18, 10)}
                  <ExternalLink className="size-3.5 shrink-0" aria-hidden />
                </a>
              ) : (
                <span className="text-muted">Withheld until revealed</span>
              )}
            </PanelRow>
          </div>
        </Panel>
      ) : null}

      {history.history.length > 0 ? (
        <Panel
          icon={History}
          title="Crown History"
          meta={`${history.history.length} event${history.history.length === 1 ? "" : "s"}`}
          bodyClassName=""
        >
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left font-mono text-body">
              <thead>
                <tr className="border-b border-border text-caption uppercase tracking-caps text-muted">
                  <th className="px-4 py-3 font-medium">Event</th>
                  <th className="px-4 py-3 font-medium">Round</th>
                  <th className="px-4 py-3 font-medium">Hotkey</th>
                  <th className="px-4 py-3 font-medium">Score</th>
                  <th className="px-4 py-3 font-medium">Quality</th>
                  <th className="px-4 py-3 font-medium">Won Block</th>
                  <th className="px-4 py-3 font-medium">Time (UTC)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {history.history.map((item) => (
                  <tr
                    key={item.id}
                    className="transition-colors hover:bg-accent-dim/20"
                  >
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span
                        className={
                          item.event === "overtaken"
                            ? "text-accent"
                            : item.event === "vacated"
                              ? "text-rust"
                              : "text-secondary"
                        }
                      >
                        {item.event}
                      </span>
                      {item.is_seed_leader ? (
                        <span className="ml-2 text-caption text-muted">
                          (seed)
                        </span>
                      ) : null}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      {item.round_ordinal != null ? (
                        <Link
                          href={roundHref(
                            campaign.campaign_id,
                            item.round_ordinal
                          )}
                          className="text-foreground underline decoration-border underline-offset-4 hover:text-accent"
                        >
                          Round {item.round_ordinal}
                        </Link>
                      ) : item.round_id != null ? (
                        `#${item.round_id}`
                      ) : (
                        "—"
                      )}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-secondary">
                      {item.hotkey ? (
                        item.sha256 ? (
                          <Link
                            href={submissionHref(
                              campaign.campaign_id,
                              item.sha256
                            )}
                            className="underline decoration-border underline-offset-4 hover:text-foreground"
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
                    <td className="px-4 py-3 whitespace-nowrap tabular-nums text-foreground">
                      {item.score != null ? formatScore(item.score) : "—"}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap tabular-nums text-secondary">
                      {item.quality != null ? formatScore(item.quality) : "—"}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap tabular-nums text-muted">
                      {item.won_at_block.toLocaleString("en-US")}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-muted">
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
