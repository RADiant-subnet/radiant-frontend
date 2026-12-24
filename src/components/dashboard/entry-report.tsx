import { Activity, Clock, Cpu, DollarSign, Layers, Target } from "lucide-react";
import { Panel, StatStrip, StatTile } from "@/components/dashboard/panel";
import {
  formatPercent,
  formatScore,
  formatSeconds,
  formatUsd,
} from "@/lib/api/format";
import type { RoundEntryReport } from "@/lib/api/types";

export function EntryReportStats({
  report,
  qualityWeight,
}: {
  report: RoundEntryReport;
  qualityWeight?: number | null;
}) {
  const qualityWeightHint =
    typeof qualityWeight === "number" &&
    Number.isFinite(qualityWeight) &&
    qualityWeight > 0
      ? `${Math.round(qualityWeight * 100)}% composite weight`
      : "Composite quality";

  return (
    <StatStrip
      label="Entry score summary"
      className="grid-cols-2 lg:grid-cols-4"
    >
      <StatTile
        icon={Target}
        tone="gold"
        label="Final Score"
        value={
          <span className="tabular-nums text-gold">
            {report.final_score !== null
              ? formatScore(report.final_score)
              : "—"}
          </span>
        }
        hint={
          report.status === "score_drift"
            ? "Score drift across 3 shuffled passes (0.0)"
            : report.reason_code
              ? `Reason: ${report.reason_code}`
              : `Failed items: ${report.failed_items}`
        }
      />
      <StatTile
        icon={Activity}
        tone="accent"
        label="Quality (Q)"
        value={
          <span className="tabular-nums">
            {report.quality_score !== null
              ? formatScore(report.quality_score)
              : "—"}
          </span>
        }
        hint={qualityWeightHint}
      />
      <StatTile
        icon={Clock}
        tone="emerald"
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
            ? `Wall ${formatSeconds(report.sandbox_wall_s)}`
            : "—"
        }
      />
      <StatTile
        icon={DollarSign}
        tone="neutral"
        label="Cost (C)"
        value={
          <span className="tabular-nums">
            {report.cost_score !== null ? formatScore(report.cost_score) : "—"}
          </span>
        }
        hint={
          report.cost_usd !== null ? `Est. ${formatUsd(report.cost_usd)}` : "—"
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

  const aurocTitle =
    qb.auroc.max_fpr !== undefined && qb.auroc.max_fpr < 1
      ? `pAUROC(${qb.auroc.max_fpr.toFixed(2)})`
      : "AUROC";
  const metaParts: string[] = [];
  if (
    qb.metric_aggregation === "geometric" &&
    qb.label_aggregation === "geometric"
  ) {
    metaParts.push("geometric metric & label mean");
  } else {
    if (qb.metric_aggregation) {
      metaParts.push(`${qb.metric_aggregation} metric mean`);
    }
    if (qb.label_aggregation) {
      metaParts.push(`${qb.label_aggregation} label mean`);
    }
  }
  if (qb.healthy_negative_weight !== undefined) {
    metaParts.push(
      `${Math.round(qb.healthy_negative_weight * 100)}/${Math.round((1 - qb.healthy_negative_weight) * 100)} healthy/other neg`
    );
  }

  return (
    <Panel
      icon={Target}
      tone="accent"
      title={`Two-Factor Quality Breakdown (${aurocTitle} + Chance-Adjusted F-Beta)`}
      meta={metaParts.length > 0 ? metaParts.join(" · ") : undefined}
      bodyClassName="grid gap-4 p-5 sm:grid-cols-2 [&>*]:min-w-0"
    >
      <div className="rounded-xl border border-border bg-surface-subtle/65 p-4">
        <p className="text-label font-semibold tracking-label text-muted uppercase">
          {aurocTitle} (
          {qb.auroc.weight !== null ? formatPercent(qb.auroc.weight, 0) : "80%"}{" "}
          weight)
        </p>
        <div className="mt-3 space-y-1.5 font-mono text-body-sm tabular-nums text-secondary">
          <p className="flex items-center justify-between gap-2">
            <span>Mean raw {aurocTitle}</span>
            <span className="font-semibold text-foreground">
              {qb.auroc.mean_raw !== null
                ? formatScore(qb.auroc.mean_raw)
                : "—"}
            </span>
          </p>
          <p className="flex items-center justify-between gap-2">
            <span>Curved quality score</span>
            <span className="font-semibold text-accent">
              {qb.auroc.quality_score !== null
                ? formatScore(qb.auroc.quality_score)
                : "—"}
            </span>
          </p>
        </div>
      </div>

      <div className="rounded-xl border border-border bg-surface-subtle/65 p-4">
        <p className="text-label font-semibold tracking-label text-muted uppercase">
          F{qb.fbeta.beta ?? 2}-Beta @ {qb.fbeta.threshold ?? 0.5}
          {qb.fbeta.target_prevalence !== undefined
            ? ` · ${formatPercent(qb.fbeta.target_prevalence, 0)} prior`
            : ""}{" "}
          (
          {qb.fbeta.weight !== null ? formatPercent(qb.fbeta.weight, 0) : "20%"}{" "}
          weight)
        </p>
        <div className="mt-3 space-y-1.5 font-mono text-body-sm tabular-nums text-secondary">
          <p className="flex items-center justify-between gap-2">
            <span>Mean raw / adjusted</span>
            <span className="font-semibold text-foreground">
              {qb.fbeta.mean_raw !== null
                ? formatScore(qb.fbeta.mean_raw)
                : "—"}{" "}
              /{" "}
              {qb.fbeta.mean_adjusted !== null
                ? formatScore(qb.fbeta.mean_adjusted)
                : "—"}
            </span>
          </p>
          <p className="flex items-center justify-between gap-2">
            <span>Curved quality score</span>
            <span className="font-semibold text-accent">
              {qb.fbeta.quality_score !== null
                ? formatScore(qb.fbeta.quality_score)
                : "—"}
            </span>
          </p>
        </div>
      </div>

      {qb.metric_aggregation === "geometric" ||
      qb.label_aggregation === "geometric" ? (
        <p className="sm:col-span-2 text-caption text-muted">
          Factor summaries above are arithmetic means across eligible labels.{" "}
          {qb.metric_aggregation === "geometric" ? (
            <>
              Each label&apos;s <span className="font-mono">Label Q</span> is
              the{" "}
              <span className="font-medium text-secondary">
                weighted geometric mean
              </span>{" "}
              of its curved {aurocTitle} and F{qb.fbeta.beta ?? 2} factors (a
              zero in either factor collapses that label to 0.0)
              {qb.label_aggregation === "geometric" ? ", and overall " : "."}
            </>
          ) : (
            "Overall "
          )}
          {qb.label_aggregation === "geometric" ? (
            <>
              Quality (Q) is the{" "}
              <span className="font-medium text-secondary">geometric mean</span>{" "}
              of each label&apos;s <span className="font-mono">Label Q</span>{" "}
              below, so overall Q is lower than the arithmetic factor blend
              whenever factors or per-label scores diverge.
            </>
          ) : null}
        </p>
      ) : null}
    </Panel>
  );
}

export function EntryPerLabelTable({ report }: { report: RoundEntryReport }) {
  const entries = Object.entries(report.per_label_metrics);
  const partialMaxFpr =
    report.quality_breakdown?.auroc.max_fpr ??
    entries.find(([, m]) => m.max_fpr !== undefined && m.max_fpr < 1)?.[1]
      .max_fpr;
  const aurocColLabel =
    partialMaxFpr !== undefined && partialMaxFpr < 1
      ? `pAUROC(${partialMaxFpr.toFixed(2)})`
      : "AUROC";

  return (
    <Panel
      icon={Layers}
      tone="emerald"
      title="Per-Label Diagnostic Metrics"
      meta={`${entries.length} label${entries.length === 1 ? "" : "s"}`}
      bodyClassName=""
    >
      {entries.length === 0 ? (
        <p className="px-5 py-10 text-center text-body text-muted">
          No per-label metrics recorded for this entry.
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-body-sm">
            <thead>
              <tr className="border-b border-border bg-surface-subtle/50 text-label font-semibold tracking-label text-muted uppercase">
                <th className="px-5 py-3">Pathology</th>
                <th className="px-5 py-3">Pos / Neg</th>
                <th className="px-5 py-3">{aurocColLabel}</th>
                <th className="px-5 py-3">q(AUROC)</th>
                <th className="px-5 py-3">F-Beta</th>
                <th className="px-5 py-3">Adj. F-Beta</th>
                <th className="px-5 py-3">q(F-Beta)</th>
                <th className="px-5 py-3">Label Q</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border font-mono">
              {entries.map(([label, m]) => (
                <tr
                  key={label}
                  className={`transition-colors hover:bg-surface-elevated/45 ${
                    m.included ? "" : "opacity-60"
                  }`}
                >
                  <td className="px-5 py-3.5 font-sans font-medium whitespace-nowrap text-foreground capitalize">
                    {label}
                    {!m.included ? (
                      <span className="ml-2 text-label text-rust">
                        ({m.reason ?? "excluded"})
                      </span>
                    ) : null}
                  </td>
                  <td className="px-5 py-3.5 whitespace-nowrap tabular-nums text-secondary">
                    <div>
                      {m.positives} / {m.negatives}
                    </div>
                    {m.healthy_negatives !== undefined &&
                    m.other_disease_negatives !== undefined ? (
                      <div className="text-micro text-muted">
                        {m.healthy_negatives} healthy ·{" "}
                        {m.other_disease_negatives} other
                      </div>
                    ) : null}
                  </td>
                  <td className="px-5 py-3.5 whitespace-nowrap tabular-nums text-secondary">
                    {m.auroc !== undefined ? formatScore(m.auroc) : "—"}
                  </td>
                  <td className="px-5 py-3.5 whitespace-nowrap tabular-nums text-secondary">
                    {m.q_auroc !== undefined ? formatScore(m.q_auroc) : "—"}
                  </td>
                  <td className="px-5 py-3.5 whitespace-nowrap tabular-nums text-secondary">
                    {m.fbeta !== undefined ? formatScore(m.fbeta) : "—"}
                  </td>
                  <td className="px-5 py-3.5 whitespace-nowrap tabular-nums text-secondary">
                    {m.adjusted_fbeta !== undefined
                      ? formatScore(m.adjusted_fbeta)
                      : "—"}
                  </td>
                  <td className="px-5 py-3.5 whitespace-nowrap tabular-nums text-secondary">
                    {m.q_fbeta !== undefined ? formatScore(m.q_fbeta) : "—"}
                  </td>
                  <td className="px-5 py-3.5 font-semibold whitespace-nowrap tabular-nums text-accent">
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

function formatRam(memoryMib: number | null | undefined): string {
  if (memoryMib === null || memoryMib === undefined) return "—";
  return memoryMib % 1024 === 0
    ? `${memoryMib / 1024} GiB`
    : `${memoryMib} MiB`;
}

export function EntryExecutionPanel({ report }: { report: RoundEntryReport }) {
  const cpuRamSummary =
    report.cpus_requested != null || report.memory_mib_requested != null
      ? `${report.cpus_requested ?? "—"} core${report.cpus_requested === 1 ? "" : "s"} · ${formatRam(report.memory_mib_requested)}`
      : "—";

  return (
    <Panel
      icon={Cpu}
      tone="neutral"
      title="Sandbox Timing & Hardware"
      bodyClassName="grid gap-3 p-5 sm:grid-cols-2 lg:grid-cols-5 [&>*]:min-w-0"
    >
      <div className="rounded-xl border border-border bg-surface-subtle/65 px-4 py-3.5">
        <p className="text-label font-semibold tracking-label text-muted uppercase">
          GPU Requested / Observed
        </p>
        <p className="mt-1.5 font-mono text-body-sm text-secondary">
          {report.gpu_requested === null && report.gpu_observed === null
            ? "CPU only"
            : `${report.gpu_requested ?? "CPU only"} / ${report.gpu_observed ?? "—"}`}
        </p>
      </div>
      <div className="rounded-xl border border-border bg-surface-subtle/65 px-4 py-3.5">
        <p className="text-label font-semibold tracking-label text-muted uppercase">
          CPU / RAM Requested
        </p>
        <p className="mt-1.5 font-mono text-body-sm tabular-nums text-secondary">
          {cpuRamSummary}
        </p>
      </div>
      <div className="rounded-xl border border-border bg-surface-subtle/65 px-4 py-3.5">
        <p className="text-label font-semibold tracking-label text-muted uppercase">
          Model Load (Host)
        </p>
        <p className="mt-1.5 font-mono text-body-sm tabular-nums text-secondary">
          {report.host_load_s !== null
            ? formatSeconds(report.host_load_s)
            : "—"}
        </p>
      </div>
      <div className="rounded-xl border border-border bg-surface-subtle/65 px-4 py-3.5">
        <p className="text-label font-semibold tracking-label text-muted uppercase">
          Inference Eval (Host)
        </p>
        <p className="mt-1.5 font-mono text-body-sm tabular-nums text-secondary">
          {report.host_eval_s !== null
            ? formatSeconds(report.host_eval_s)
            : "—"}
        </p>
      </div>
      <div className="rounded-xl border border-border bg-surface-subtle/65 px-4 py-3.5">
        <p className="text-label font-semibold tracking-label text-muted uppercase">
          External Sandbox Wall
        </p>
        <p className="mt-1.5 font-mono text-body-sm font-semibold tabular-nums text-foreground">
          {report.sandbox_wall_s !== null
            ? formatSeconds(report.sandbox_wall_s)
            : "—"}
        </p>
      </div>
    </Panel>
  );
}
