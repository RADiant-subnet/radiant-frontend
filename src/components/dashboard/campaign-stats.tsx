import { Coins, Eye, Layers, Repeat2 } from "lucide-react";
import { StatStrip, StatTile } from "@/components/dashboard/panel";
import { formatDuration, formatPercent } from "@/lib/api/format";
import type { Campaign, RoundsPage } from "@/lib/api/types";

export function CampaignStats({
  campaign,
  rounds,
  submissionsTotal,
  feeCurrency,
}: {
  campaign: Campaign;
  rounds: RoundsPage | null;
  submissionsTotal: number | null;
  feeCurrency: string;
}) {
  const queued = rounds?.queued_challengers ?? 0;
  const roundSize = rounds?.round_size ?? campaign.manifest.rounds.round_size;
  const maxSize =
    rounds?.round_max_size ?? campaign.manifest.rounds.round_max_size;
  const pct =
    roundSize > 0 ? Math.min(100, Math.round((queued / roundSize) * 100)) : 0;

  const revealDelay =
    campaign.visibility.mode === "private"
      ? "Private"
      : campaign.visibility.reveal_delay_s != null
        ? formatDuration(campaign.visibility.reveal_delay_s * 1000)
        : "Public after reveal";

  const fastHint =
    campaign.visibility.mode === "public_after_reveal" &&
    campaign.visibility.fast_reveal_delay_s != null &&
    campaign.visibility.fast_reveal_quality_threshold != null
      ? `Fast reveal ${formatDuration(campaign.visibility.fast_reveal_delay_s * 1000)} if Q < ${campaign.visibility.fast_reveal_quality_threshold}`
      : campaign.visibility.mode.replaceAll("_", " ");

  return (
    <StatStrip label="Campaign summary" className="grid-cols-2 lg:grid-cols-4">
      <StatTile
        icon={Repeat2}
        tone="accent"
        label="Next Round Queue"
        value={
          <span className="tabular-nums">
            {queued} / {roundSize}
          </span>
        }
        hint={`Max ${maxSize} · wait ${formatDuration(
          campaign.manifest.rounds.round_max_wait_s * 1000
        )}`}
      >
        <div
          className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-surface-subtle"
          role="progressbar"
          aria-valuenow={queued}
          aria-valuemin={0}
          aria-valuemax={roundSize}
        >
          <div
            className="h-full rounded-full bg-linear-to-r from-accent to-emerald transition-all"
            style={{ width: `${pct}%` }}
          />
        </div>
      </StatTile>

      <StatTile
        icon={Layers}
        tone="emerald"
        label="Submissions"
        value={
          <span className="tabular-nums">
            {submissionsTotal !== null ? submissionsTotal : "—"}
          </span>
        }
        hint={
          rounds !== null
            ? `${rounds.total} round${rounds.total === 1 ? "" : "s"} recorded`
            : "Loading rounds"
        }
      />

      <StatTile
        icon={Coins}
        tone="gold"
        label="Emission & Fee"
        value={
          <span className="tabular-nums">
            {formatPercent(campaign.manifest.emission_rule.start_weight, 1)}{" "}
            <span className="text-gold">→</span>{" "}
            {formatPercent(campaign.manifest.emission_rule.floor_weight, 1)}
          </span>
        }
        hint={`Fee ${campaign.submission_fee.amount_tao} ${feeCurrency} · decay ${campaign.manifest.emission_rule.decay_blocks.toLocaleString("en-US")} blocks`}
      />

      <StatTile
        icon={Eye}
        tone="neutral"
        label="Reveal Policy"
        value={revealDelay}
        hint={fastHint}
      />
    </StatStrip>
  );
}
