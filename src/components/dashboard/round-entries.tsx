import { ArrowUpRight, Award, Crown } from "lucide-react";
import Link from "next/link";
import { Panel } from "@/components/dashboard/panel";
import { EntryStatusChip } from "@/components/dashboard/status-chip";
import {
  formatScore,
  formatSeconds,
  formatUsd,
  truncateDigest,
  truncateMiddle,
} from "@/lib/api/format";
import { roundEntryReportHref, submissionHref } from "@/lib/routes";
import type { RoundDetail } from "@/lib/api/types";

export function RoundEntries({ round }: { round: RoundDetail }) {
  return (
    <Panel
      icon={Award}
      title="Ranked Contenders"
      meta={`${round.entries.length} entr${round.entries.length === 1 ? "y" : "ies"}`}
      bodyClassName=""
    >
      {round.entries.length === 0 ? (
        <p className="px-4 py-10 text-center font-mono text-body text-muted">
          No entries recorded for this round.
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left font-mono text-body">
            <thead>
              <tr className="border-b border-border text-caption uppercase tracking-caps text-muted">
                <th className="px-4 py-3 font-medium">Submission</th>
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
              {round.entries.map((entry) => {
                const isWinner =
                  round.winner_submission_id !== null &&
                  entry.submission_id === round.winner_submission_id;

                return (
                  <tr
                    key={entry.entry_id}
                    className={`transition-colors hover:bg-accent-dim/25 ${
                      isWinner ? "bg-accent-dim/15" : ""
                    }`}
                  >
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        {isWinner ? (
                          <Crown
                            className="size-3.5 shrink-0 text-accent"
                            aria-label="Round winner"
                          />
                        ) : null}
                        <Link
                          href={submissionHref(round.campaign_id, entry.sha256)}
                          className="text-foreground underline decoration-border underline-offset-4 hover:text-accent"
                        >
                          {truncateDigest(entry.sha256, 8, 6)}
                        </Link>
                      </div>
                      <p
                        className="mt-1 text-caption text-muted"
                        title={entry.hotkey}
                      >
                        {truncateMiddle(entry.hotkey, 8, 6)}
                      </p>
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap text-secondary">
                      {entry.role}
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <EntryStatusChip status={entry.status} />
                      {entry.reason_code ? (
                        <p className="mt-1 text-caption text-rust">
                          {entry.reason_code}
                        </p>
                      ) : null}
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap text-secondary">
                      {entry.gpu_observed ?? entry.gpu_requested}
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap tabular-nums text-secondary">
                      {entry.quality_score !== null
                        ? formatScore(entry.quality_score)
                        : "—"}
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap tabular-nums text-secondary">
                      {entry.speed_score !== null
                        ? formatScore(entry.speed_score)
                        : "—"}
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap tabular-nums text-secondary">
                      {entry.cost_score !== null
                        ? formatScore(entry.cost_score)
                        : "—"}
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap tabular-nums font-medium text-foreground">
                      {entry.final_score !== null
                        ? formatScore(entry.final_score)
                        : "—"}
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap tabular-nums text-muted">
                      {entry.sandbox_wall_s !== null
                        ? formatSeconds(entry.sandbox_wall_s)
                        : "—"}{" "}
                      /{" "}
                      {entry.cost_usd !== null
                        ? formatUsd(entry.cost_usd)
                        : "—"}
                    </td>
                    <td className="px-4 py-3.5 text-right whitespace-nowrap">
                      <Link
                        href={roundEntryReportHref(
                          round.campaign_id,
                          round.round_ordinal,
                          entry.entry_id
                        )}
                        className="inline-flex items-center gap-1 text-caption uppercase tracking-caps text-accent hover:underline"
                      >
                        Breakdown
                        <ArrowUpRight className="size-3.5" aria-hidden />
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </Panel>
  );
}
