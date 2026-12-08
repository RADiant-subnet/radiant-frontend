import { Blocks, Coins, Flame, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { CopyableMono } from "@/components/dashboard/copyable-mono";
import { Panel, StatStrip, StatTile } from "@/components/dashboard/panel";
import { EmissionStatusChip } from "@/components/dashboard/status-chip";
import { formatPercent, formatUtc, truncateMiddle } from "@/lib/api/format";
import {
  blockExplorerHref,
  campaignHref,
  minerExplorerHref,
} from "@/lib/routes";
import type { Campaign, NetworkName, WeightSet } from "@/lib/api/types";

const LEADER_SEGMENT_COLORS = [
  "bg-accent",
  "bg-gold",
  "bg-emerald",
  "bg-sky-300",
];

export function EmissionsView({
  weights,
  campaigns,
  network,
  netuid,
}: {
  weights: WeightSet;
  campaigns: Campaign[];
  network: NetworkName;
  netuid: number;
}) {
  const burnWeight = weights.weights[String(weights.burn_uid)] ?? 0;
  const activeWeight = Math.max(0, 1 - burnWeight);
  const campaignMap = new Map(campaigns.map((c) => [c.campaign_id, c]));

  const uidEntries = Object.entries(weights.weights).sort(
    ([, a], [, b]) => b - a
  );
  const leaderUidEntries = uidEntries.filter(
    ([uid]) => Number(uid) !== weights.burn_uid
  );

  const activeCampaignCount = weights.breakdown.filter(
    (b) => b.status === "active"
  ).length;

  return (
    <div className="space-y-7">
      <StatStrip
        label="Emissions summary"
        className="grid-cols-2 lg:grid-cols-4"
      >
        <StatTile
          icon={Coins}
          tone="gold"
          label="Active Miner Emissions"
          value={
            <span className="tabular-nums text-gold">
              {formatPercent(activeWeight, 2)}
            </span>
          }
          hint={`${activeCampaignCount} active leader campaign${activeCampaignCount === 1 ? "" : "s"}`}
        />
        <StatTile
          icon={Flame}
          tone="rust"
          label={`Burn Residual (UID ${weights.burn_uid})`}
          value={
            <span className="tabular-nums">{formatPercent(burnWeight, 2)}</span>
          }
          hint="Unallocated, seed, or decayed share"
        />
        <StatTile
          icon={Blocks}
          tone="accent"
          label="Computed Block"
          value={
            <CopyableMono
              value={String(weights.block_number)}
              display={weights.block_number.toLocaleString("en-US")}
              href={blockExplorerHref(weights.block_number, network)}
              className="text-card-title"
            />
          }
          hint={formatUtc(weights.created_at)}
        />
        <StatTile
          icon={ShieldCheck}
          tone={weights.set_on_chain ? "emerald" : "neutral"}
          label="On-Chain Status"
          value={
            <span className={weights.set_on_chain ? "text-emerald" : undefined}>
              {weights.set_on_chain ? "Submitted" : "Pending"}
            </span>
          }
          hint={weights.tx_hash ? `tx ${weights.tx_hash}` : "Not yet submitted"}
        />
      </StatStrip>

      <Panel
        icon={Coins}
        tone="gold"
        title="UID Weight Allocation Vector"
        meta={`weight set #${weights.weight_set_id}`}
        bodyClassName="p-5 space-y-5"
      >
        <div className="space-y-2">
          <div className="flex items-center justify-between text-caption text-muted">
            <span>Network weight distribution</span>
            <span className="font-mono tabular-nums">100.00%</span>
          </div>
          <div className="flex h-3 w-full overflow-hidden rounded-full bg-surface-subtle p-0.5 ring-1 ring-border">
            {leaderUidEntries.map(([uid, weight], idx) => (
              <div
                key={uid}
                title={`UID ${uid}: ${formatPercent(weight, 2)}`}
                className={`h-full first:rounded-l-full last:rounded-r-full ${
                  LEADER_SEGMENT_COLORS[idx % LEADER_SEGMENT_COLORS.length]
                }`}
                style={{ width: `${Math.min(100, weight * 100)}%` }}
              />
            ))}
            {burnWeight > 0 ? (
              <div
                title={`Burn UID ${weights.burn_uid}: ${formatPercent(burnWeight, 2)}`}
                className="h-full bg-muted/45 first:rounded-l-full last:rounded-r-full"
                style={{ width: `${Math.min(100, burnWeight * 100)}%` }}
              />
            ) : null}
          </div>
        </div>

        <div className="space-y-3.5 pt-1">
          {uidEntries.map(([uid, weight]) => {
            const isBurn = Number(uid) === weights.burn_uid;
            return (
              <div
                key={uid}
                className="rounded-xl border border-border bg-surface-subtle/60 px-4 py-3"
              >
                <div className="flex items-center justify-between gap-3 text-body-sm">
                  <div className="flex items-center gap-2.5">
                    <span className="font-mono font-semibold text-foreground">
                      UID {uid}
                    </span>
                    {isBurn ? (
                      <span className="rounded-full border border-border bg-surface px-2 py-0.5 text-label font-medium text-muted">
                        Burn UID
                      </span>
                    ) : (
                      <span className="rounded-full border border-gold/30 bg-gold-dim px-2 py-0.5 text-label font-medium text-gold">
                        Campaign Leader
                      </span>
                    )}
                  </div>
                  <span className="font-mono font-semibold text-foreground tabular-nums">
                    {formatPercent(weight, 3)}
                  </span>
                </div>
                <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-surface-elevated">
                  <div
                    className={`h-full rounded-full ${
                      isBurn
                        ? "bg-muted/65"
                        : "bg-linear-to-r from-accent to-gold"
                    }`}
                    style={{ width: `${Math.min(100, weight * 100)}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </Panel>

      <Panel
        icon={Flame}
        tone="accent"
        title="Per-Campaign Emission Breakdown & Decay"
        meta={`${weights.breakdown.length} campaign${weights.breakdown.length === 1 ? "" : "s"}`}
        bodyClassName=""
      >
        {weights.breakdown.length === 0 ? (
          <p className="px-5 py-10 text-center text-body text-muted">
            No open campaigns in the latest weight set.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-body-sm">
              <thead>
                <tr className="border-b border-border bg-surface-subtle/50 text-label font-semibold tracking-label text-muted uppercase">
                  <th className="px-5 py-3">Campaign</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3">Leader / UID</th>
                  <th className="px-5 py-3">Decay Progress</th>
                  <th className="px-5 py-3 text-right">Emission Share</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border font-mono">
                {weights.breakdown.map((row) => {
                  const camp = campaignMap.get(row.campaign_id);
                  const decayBlocks =
                    camp?.manifest.emission_rule.decay_blocks ?? 201600;
                  const decayPct =
                    row.blocks_held !== undefined && decayBlocks > 0
                      ? Math.min(100, (row.blocks_held / decayBlocks) * 100)
                      : null;

                  return (
                    <tr
                      key={row.campaign_id}
                      className="transition-colors hover:bg-surface-elevated/45"
                    >
                      <td className="px-5 py-3.5 whitespace-nowrap">
                        <Link
                          href={campaignHref(row.campaign_id)}
                          className="font-sans font-semibold text-foreground underline decoration-border-strong underline-offset-4 transition-colors hover:text-accent hover:decoration-accent"
                        >
                          {row.campaign_id}
                        </Link>
                      </td>
                      <td className="px-5 py-3.5 whitespace-nowrap">
                        <EmissionStatusChip status={row.status} />
                        {row.reason ? (
                          <p className="mt-1 font-sans text-label text-rust">
                            {row.reason}
                          </p>
                        ) : null}
                      </td>
                      <td className="px-5 py-3.5 whitespace-nowrap text-secondary">
                        {row.hotkey ? (
                          <CopyableMono
                            value={row.hotkey}
                            display={`${truncateMiddle(row.hotkey, 8, 6)}${row.uid !== undefined ? ` (UID ${row.uid})` : ""}`}
                            href={minerExplorerHref(
                              row.hotkey,
                              network,
                              netuid
                            )}
                          />
                        ) : (
                          "—"
                        )}
                      </td>
                      <td className="px-5 py-3.5 whitespace-nowrap tabular-nums text-muted">
                        {row.blocks_held !== undefined ? (
                          <div className="space-y-1.5">
                            <span className="text-caption">
                              {row.blocks_held.toLocaleString("en-US")} /{" "}
                              {decayBlocks.toLocaleString("en-US")} blocks
                            </span>
                            {decayPct !== null ? (
                              <div className="h-1.5 w-36 overflow-hidden rounded-full bg-surface-subtle">
                                <div
                                  className="h-full rounded-full bg-accent"
                                  style={{ width: `${decayPct}%` }}
                                />
                              </div>
                            ) : null}
                          </div>
                        ) : (
                          "—"
                        )}
                      </td>
                      <td className="px-5 py-3.5 text-right font-semibold whitespace-nowrap tabular-nums text-gold">
                        {formatPercent(row.emission_share, 3)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </div>
  );
}
