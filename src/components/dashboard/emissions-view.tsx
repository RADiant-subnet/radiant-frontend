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

  const activeCampaignCount = weights.breakdown.filter(
    (b) => b.status === "active"
  ).length;

  return (
    <div className="space-y-8">
      <StatStrip
        label="Emissions summary"
        className="grid-cols-2 lg:grid-cols-4"
      >
        <StatTile
          icon={Coins}
          label="Active Miner Emissions"
          value={
            <span className="tabular-nums text-accent">
              {formatPercent(activeWeight, 2)}
            </span>
          }
          hint={`${activeCampaignCount} active leader campaign${activeCampaignCount === 1 ? "" : "s"}`}
        />
        <StatTile
          icon={Flame}
          label={`Burn Residual (UID ${weights.burn_uid})`}
          value={
            <span className="tabular-nums">{formatPercent(burnWeight, 2)}</span>
          }
          hint="unallocated, seed, or decayed share"
        />
        <StatTile
          icon={Blocks}
          label="Computed Block"
          value={
            <CopyableMono
              value={String(weights.block_number)}
              display={weights.block_number.toLocaleString("en-US")}
              href={blockExplorerHref(weights.block_number, network)}
            />
          }
          hint={formatUtc(weights.created_at)}
        />
        <StatTile
          icon={ShieldCheck}
          label="On-Chain Status"
          value={weights.set_on_chain ? "Submitted" : "Pending"}
          hint={weights.tx_hash ? `tx ${weights.tx_hash}` : "not yet submitted"}
        />
      </StatStrip>

      <Panel
        icon={Coins}
        title="UID Weight Allocation Vector"
        meta={`weight set #${weights.weight_set_id}`}
        bodyClassName="p-4 sm:p-5 space-y-4"
      >
        {uidEntries.map(([uid, weight]) => {
          const isBurn = Number(uid) === weights.burn_uid;
          return (
            <div key={uid} className="space-y-1.5">
              <div className="flex items-center justify-between font-mono text-body">
                <span className="text-foreground">
                  UID {uid}{" "}
                  {isBurn ? (
                    <span className="text-caption uppercase tracking-caps text-muted">
                      (Burn UID)
                    </span>
                  ) : (
                    <span className="text-caption uppercase tracking-caps text-accent">
                      (Campaign Leader)
                    </span>
                  )}
                </span>
                <span className="tabular-nums text-secondary">
                  {formatPercent(weight, 3)}
                </span>
              </div>
              <div className="h-2 w-full bg-border">
                <div
                  className={`h-full ${isBurn ? "bg-muted" : "bg-accent"}`}
                  style={{ width: `${Math.min(100, weight * 100)}%` }}
                />
              </div>
            </div>
          );
        })}
      </Panel>

      <Panel
        icon={Flame}
        title="Per-Campaign Emission Breakdown & Decay"
        meta={`${weights.breakdown.length} campaign${weights.breakdown.length === 1 ? "" : "s"}`}
        bodyClassName=""
      >
        {weights.breakdown.length === 0 ? (
          <p className="px-4 py-10 text-center font-mono text-body text-muted">
            No open campaigns in the latest weight set.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left font-mono text-body">
              <thead>
                <tr className="border-b border-border text-caption uppercase tracking-caps text-muted">
                  <th className="px-4 py-3 font-medium">Campaign</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium">Leader / UID</th>
                  <th className="px-4 py-3 font-medium">Decay Progress</th>
                  <th className="px-4 py-3 text-right font-medium">
                    Emission Share
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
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
                      className="transition-colors hover:bg-accent-dim/20"
                    >
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <Link
                          href={campaignHref(row.campaign_id)}
                          className="text-foreground underline decoration-border underline-offset-4 hover:text-accent"
                        >
                          {row.campaign_id}
                        </Link>
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <EmissionStatusChip status={row.status} />
                        {row.reason ? (
                          <p className="mt-1 text-caption text-rust">
                            {row.reason}
                          </p>
                        ) : null}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap text-secondary">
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
                      <td className="px-4 py-3.5 whitespace-nowrap tabular-nums text-muted">
                        {row.blocks_held !== undefined ? (
                          <div className="space-y-1">
                            <span>
                              {row.blocks_held.toLocaleString("en-US")} /{" "}
                              {decayBlocks.toLocaleString("en-US")} blocks
                            </span>
                            {decayPct !== null ? (
                              <div className="h-1 w-32 bg-border">
                                <div
                                  className="h-full bg-accent"
                                  style={{ width: `${decayPct}%` }}
                                />
                              </div>
                            ) : null}
                          </div>
                        ) : (
                          "—"
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-right whitespace-nowrap tabular-nums font-medium text-foreground">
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
