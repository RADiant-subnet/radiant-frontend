import { Activity, Clock, Cpu, DollarSign, Layers, Target } from "lucide-react";
import {
  Panel,
  PanelRow,
  StatStrip,
  StatTile,
} from "@/components/dashboard/panel";
import {
  formatPercent,
  formatScore,
  formatSeconds,
  formatUsd,
} from "@/lib/api/format";
import type { RoundEntryReport } from "@/lib/api/types";

export function EntryReportStats({ report }: { report: RoundEntryReport }) {
  return (
    <StatStrip
      label="Entry score summary"
      className="grid-cols-2 lg:grid-cols-4"
    >
      <StatTile
        icon={Target}
        label="Final Score"
        value={
          <span className="tabular-nums">
            {report.final_score !== null
              ? formatScore(report.final_score)
              : "—"}
          </span>
        }
        hint={
          report.reason_code
            ? `reason: ${report.reason_code}`
            : `failed items: ${report.failed_items}`
        }
      />
      <StatTile
        icon={Activity}
        label="Quality (Q)"
        value={
          <span className="tabular-nums">
            {report.quality_score !== null
              ? formatScore(report.quality_score)
              : "—"}
          </span>
        }
        hint="70% composite weight"
      />
      <StatTile
        icon={Clock}
        label="Speed (S)"
        value={
          <span className="tabular-nums">
            {report.speed_score !== null
              ? formatScore(report.speed_score)
              : "—"}
          </span>
        }
        hint={
          report.sandbox_wall_s !== null
            ? `wall ${formatSeconds(report.sandbox_wall_s)}`
            : "—"
        }
      />
      <StatTile
        icon={DollarSign}
        label="Cost (C)"
        value={
          <span className="tabular-nums">
            {report.cost_score !== null ? formatScore(report.cost_score) : "—"}
          </span>
        }
        hint={
          report.cost_usd !== null ? `est. ${formatUsd(report.cost_usd)}` : "—"
        }
      />
    </StatStrip>
  );
}

export function EntryQualityBreakdown({
  report,
}: {
  report: RoundEntryReport;
}) {
  const qb = report.quality_breakdown;
  if (!qb) return null;

  return (
    <Panel
      icon={Target}
      title="Two-Factor Quality Breakdown (AUROC + Chance-Adjusted F-Beta)"
      bodyClassName="grid gap-px bg-border sm:grid-cols-2 [&>*]:min-w-0"
    >
      <div className="bg-background">
        <PanelRow
          label={`AUROC (${qb.auroc.weight !== null ? formatPercent(qb.auroc.weight, 0) : "80%"} weight)`}
        >
          <div className="space-y-1 tabular-nums text-secondary">
            <p>
              Mean raw AUROC:{" "}
              <span className="text-foreground">
                {qb.auroc.mean_raw !== null
                  ? formatScore(qb.auroc.mean_raw)
                  : "—"}
              </span>
            </p>
            <p>
              Curved quality score:{" "}
              <span className="text-accent">
                {qb.auroc.quality_score !== null
                  ? formatScore(qb.auroc.quality_score)
                  : "—"}
              </span>
            </p>
          </div>
        </PanelRow>
      </div>

      <div className="bg-background">
        <PanelRow
          label={`F${qb.fbeta.beta ?? 2}-Beta @ ${qb.fbeta.threshold ?? 0.5} (${qb.fbeta.weight !== null ? formatPercent(qb.fbeta.weight, 0) : "20%"} weight)`}
        >
          <div className="space-y-1 tabular-nums text-secondary">
            <p>
              Mean raw / chance-adjusted:{" "}
              <span className="text-foreground">
                {qb.fbeta.mean_raw !== null
                  ? formatScore(qb.fbeta.mean_raw)
                  : "—"}{" "}
                /{" "}
                {qb.fbeta.mean_adjusted !== null
                  ? formatScore(qb.fbeta.mean_adjusted)
                  : "—"}
              </span>
            </p>
            <p>
              Curved quality score:{" "}
              <span className="text-accent">
                {qb.fbeta.quality_score !== null
                  ? formatScore(qb.fbeta.quality_score)
                  : "—"}
              </span>
            </p>
          </div>
        </PanelRow>
      </div>
    </Panel>
  );
}

export function EntryPerLabelTable({ report }: { report: RoundEntryReport }) {
  const entries = Object.entries(report.per_label_metrics);

  return (
    <Panel
      icon={Layers}
      title="Per-Label Diagnostic Metrics"
      meta={`${entries.length} label${entries.length === 1 ? "" : "s"}`}
      bodyClassName=""
    >
      {entries.length === 0 ? (
        <p className="px-4 py-10 text-center font-mono text-body text-muted">
          No per-label metrics recorded for this entry.
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left font-mono text-body">
            <thead>
              <tr className="border-b border-border text-caption uppercase tracking-caps text-muted">
                <th className="px-4 py-3 font-medium">Label</th>
                <th className="px-4 py-3 font-medium">Pos / Neg</th>
                <th className="px-4 py-3 font-medium">AUROC</th>
                <th className="px-4 py-3 font-medium">q(AUROC)</th>
                <th className="px-4 py-3 font-medium">F-Beta</th>
                <th className="px-4 py-3 font-medium">Adj. F-Beta</th>
                <th className="px-4 py-3 font-medium">q(F-Beta)</th>
                <th className="px-4 py-3 font-medium">Label Q</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {entries.map(([label, m]) => (
                <tr key={label} className={m.included ? "" : "opacity-60"}>
                  <td className="px-4 py-3 whitespace-nowrap text-foreground">
                    {label}
                    {!m.included ? (
                      <span className="ml-2 text-caption text-rust">
                        ({m.reason ?? "excluded"})
                      </span>
                    ) : null}
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap tabular-nums text-secondary">
                    {m.positives} / {m.negatives}
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap tabular-nums text-secondary">
                    {m.auroc !== undefined ? formatScore(m.auroc) : "—"}
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap tabular-nums text-secondary">
                    {m.q_auroc !== undefined ? formatScore(m.q_auroc) : "—"}
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap tabular-nums text-secondary">
                    {m.fbeta !== undefined ? formatScore(m.fbeta) : "—"}
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap tabular-nums text-secondary">
                    {m.adjusted_fbeta !== undefined
                      ? formatScore(m.adjusted_fbeta)
                      : "—"}
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap tabular-nums text-secondary">
                    {m.q_fbeta !== undefined ? formatScore(m.q_fbeta) : "—"}
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap tabular-nums font-medium text-accent">
                    {m.q !== undefined ? formatScore(m.q) : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Panel>
  );
}

export function EntryExecutionPanel({ report }: { report: RoundEntryReport }) {
  return (
    <Panel
      icon={Cpu}
      title="Sandbox Timing & Hardware"
      bodyClassName="grid gap-px bg-border sm:grid-cols-2 lg:grid-cols-4 [&>*]:min-w-0"
    >
      <div className="bg-background">
        <PanelRow label="GPU Requested / Observed">
          <span className="text-secondary">
            {report.gpu_requested} / {report.gpu_observed ?? "—"}
          </span>
        </PanelRow>
      </div>
      <div className="bg-background">
        <PanelRow label="Model Load (Host)">
          <span className="tabular-nums text-secondary">
            {report.host_load_s !== null
              ? formatSeconds(report.host_load_s)
              : "—"}
          </span>
        </PanelRow>
      </div>
      <div className="bg-background">
        <PanelRow label="Inference Eval (Host)">
          <span className="tabular-nums text-secondary">
            {report.host_eval_s !== null
              ? formatSeconds(report.host_eval_s)
              : "—"}
          </span>
        </PanelRow>
      </div>
      <div className="bg-background">
        <PanelRow label="External Sandbox Wall">
          <span className="tabular-nums text-foreground">
            {report.sandbox_wall_s !== null
              ? formatSeconds(report.sandbox_wall_s)
              : "—"}
          </span>
        </PanelRow>
      </div>
    </Panel>
  );
}
