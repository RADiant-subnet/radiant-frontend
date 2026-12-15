import { ArrowUpRight, Award, Crown } from "lucide-react";
import Link from "next/link";
import { Panel } from "@/components/dashboard/panel";
import { EntryStatusChip } from "@/components/dashboard/status-chip";
import {
  formatRoundEntryGpu,
  formatScore,
  formatSeconds,
  formatUsd,
  truncateDigest,
  truncateMiddle,
} from "@/lib/api/format";
import { formatQualityFloor } from "@/lib/api/scoring";
import { roundEntryReportHref, submissionHref } from "@/lib/routes";
import type { RoundDetail } from "@/lib/api/types";

export function RoundEntries({
  round,
  minCrownQuality = null,
}: {
  round: RoundDetail;
  minCrownQuality?: number | null;
}) {
  return (
    <Panel
      icon={Award}
      tone="gold"
      title="Ranked Contenders"
      meta={`${round.entries.length} entr${round.entries.length === 1 ? "y" : "ies"}`}
      bodyClassName=""
    >
      {round.entries.length === 0 ? (
        <p className="px-5 py-10 text-center text-body text-muted">
          No entries recorded for this round.
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-body-sm">
            <thead>
              <tr className="border-b border-border bg-surface-subtle/50 text-label font-semibold tracking-label text-muted uppercase">
                <th className="px-5 py-3">Submission</th>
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
              {round.entries.map((entry) => {
                const isWinner =
                  round.winner_submission_id !== null &&
                  entry.submission_id === round.winner_submission_id;

                return (
                  <tr
                    key={entry.entry_id}
                    className={`transition-colors hover:bg-surface-elevated/45 ${
                      isWinner ? "bg-gold-dim/25" : ""
                    }`}
                  >
                    <td className="px-5 py-3.5 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        {isWinner ? (
                          <span
                            className="inline-flex size-5 items-center justify-center rounded-md bg-gold-dim text-gold"
                            aria-label="Round winner"
                          >
                            <Crown className="size-3.5 shrink-0" />
                          </span>
                        ) : null}
                        <Link
                          href={submissionHref(round.campaign_id, entry.sha256)}
                          className="text-foreground underline decoration-border-strong underline-offset-4 transition-colors hover:text-accent hover:decoration-accent"
                        >
                          {truncateDigest(entry.sha256, 8, 6)}
                        </Link>
                      </div>
                      <p
                        className="mt-1 text-label text-muted"
                        title={entry.hotkey}
                      >
                        {truncateMiddle(entry.hotkey, 8, 6)}
                      </p>
                    </td>
                    <td className="px-5 py-3.5 font-sans whitespace-nowrap text-secondary capitalize">
                      {entry.role}
                    </td>
                    <td className="px-5 py-3.5 whitespace-nowrap">
                      <EntryStatusChip status={entry.status} />
                      {entry.reason_code ? (
                        <p className="mt-1 text-label text-rust">
                          {entry.reason_code}
                        </p>
                      ) : null}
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
                      <span>
                        {entry.quality_score !== null
                          ? formatScore(entry.quality_score)
                          : "—"}
                      </span>
                      {minCrownQuality !== null &&
                      entry.role === "challenger" &&
                      entry.status === "scored" &&
                      entry.quality_score !== null &&
                      entry.quality_score < minCrownQuality ? (
                        <p className="mt-0.5 font-sans text-label text-muted">
                          &lt; {formatQualityFloor(minCrownQuality)} floor
                        </p>
                      ) : null}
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
                      /{" "}
                      {entry.cost_usd !== null
                        ? formatUsd(entry.cost_usd)
                        : "—"}
                    </td>
                    <td className="px-5 py-3.5 text-right whitespace-nowrap">
                      <Link
                        href={roundEntryReportHref(
                          round.campaign_id,
                          round.round_ordinal,
                          entry.entry_id
                        )}
                        className="inline-flex items-center gap-1 rounded-full border border-accent/30 bg-accent-dim px-2.5 py-1 font-sans text-caption font-medium text-accent transition-colors hover:border-accent hover:text-foreground"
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
