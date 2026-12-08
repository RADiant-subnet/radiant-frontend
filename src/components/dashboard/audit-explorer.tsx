"use client";

import { useMemo, useState } from "react";
import { CheckCircle2, ShieldCheck, Sliders, Target } from "lucide-react";
import {
  Panel,
  PanelRow,
  StatStrip,
  StatTile,
} from "@/components/dashboard/panel";
import { auditRoundEntry } from "@/lib/api/audit-math";
import { formatPercent, formatScore, truncateMiddle } from "@/lib/api/format";
import type { RoundEvidence } from "@/lib/api/types";

export function AuditExplorer({ evidence }: { evidence: RoundEvidence }) {
  const scoredEntries = useMemo(
    () => evidence.entries.filter((e) => e.status === "scored"),
    [evidence.entries]
  );

  const [selectedEntryId, setSelectedEntryId] = useState<number>(
    scoredEntries[0]?.entry_id ?? evidence.entries[0]?.entry_id ?? 0
  );
  const [selectedLabel, setSelectedLabel] = useState<string>(
    evidence.eligible_labels[0] ?? evidence.labels[0] ?? ""
  );
  const defaultThreshold = evidence.scoring_rule.fbeta?.threshold ?? 0.5;
  const [threshold, setThreshold] = useState<number>(defaultThreshold);

  const entry =
    evidence.entries.find((e) => e.entry_id === selectedEntryId) ??
    evidence.entries[0] ??
    null;

  const verifiedAtRule = useMemo(
    () => (entry ? auditRoundEntry(evidence, entry) : null),
    [evidence, entry]
  );

  const interactiveAudit = useMemo(
    () => (entry ? auditRoundEntry(evidence, entry, threshold) : null),
    [evidence, entry, threshold]
  );

  const labelResult =
    interactiveAudit && selectedLabel
      ? (interactiveAudit.labels[selectedLabel] ?? null)
      : null;

  const verifiedMatch =
    verifiedAtRule?.qualityDelta !== null &&
    verifiedAtRule?.qualityDelta !== undefined &&
    verifiedAtRule.qualityDelta <= 1e-3;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-4 border border-border bg-background px-4 py-3">
        <label className="flex items-center gap-2 font-mono text-caption uppercase tracking-caps text-muted">
          Entry
          <select
            value={entry?.entry_id ?? ""}
            onChange={(e) => setSelectedEntryId(Number(e.target.value))}
            className="border border-border bg-background px-2.5 py-1.5 font-mono text-body text-foreground outline-none focus:border-accent"
          >
            {evidence.entries.map((ent) => (
              <option key={ent.entry_id} value={ent.entry_id}>
                #{ent.submission_id} ({ent.role}) ·{" "}
                {truncateMiddle(ent.hotkey, 8, 4)} ·{" "}
                {ent.final_score !== null
                  ? formatScore(ent.final_score)
                  : ent.status}
              </option>
            ))}
          </select>
        </label>

        <label className="flex items-center gap-2 font-mono text-caption uppercase tracking-caps text-muted">
          Label
          <select
            value={selectedLabel}
            onChange={(e) => setSelectedLabel(e.target.value)}
            className="border border-border bg-background px-2.5 py-1.5 font-mono text-body text-foreground outline-none focus:border-accent"
          >
            {evidence.labels.map((lbl) => (
              <option key={lbl} value={lbl}>
                {lbl}
              </option>
            ))}
          </select>
        </label>

        <label className="ml-auto flex items-center gap-3 font-mono text-caption uppercase tracking-caps text-muted">
          <Sliders className="size-3.5" aria-hidden />
          Threshold:{" "}
          <span className="text-foreground tabular-nums">
            {threshold.toFixed(2)}
          </span>
          <input
            type="range"
            min={0.05}
            max={0.95}
            step={0.05}
            value={threshold}
            onChange={(e) => setThreshold(Number(e.target.value))}
            className="w-28 accent-accent"
          />
          {threshold !== defaultThreshold ? (
            <button
              type="button"
              onClick={() => setThreshold(defaultThreshold)}
              className="border border-border px-2 py-0.5 text-caption text-secondary hover:text-foreground"
            >
              Reset ({defaultThreshold})
            </button>
          ) : null}
        </label>
      </div>

      <StatStrip
        label="In-browser verification"
        className="grid-cols-2 lg:grid-cols-4"
      >
        <StatTile
          icon={ShieldCheck}
          label="Client Recomputed Q"
          value={
            <span className="tabular-nums">
              {verifiedAtRule?.recomputedQuality !== null &&
              verifiedAtRule?.recomputedQuality !== undefined
                ? formatScore(verifiedAtRule.recomputedQuality)
                : "—"}
            </span>
          }
          hint={
            verifiedAtRule?.reportedQuality !== null &&
            verifiedAtRule?.reportedQuality !== undefined
              ? `validator reported ${formatScore(verifiedAtRule.reportedQuality)}`
              : "entry not scored"
          }
        />
        <StatTile
          icon={CheckCircle2}
          label="Audit Match"
          value={
            verifiedMatch ? (
              <span className="text-accent">Verified</span>
            ) : (
              <span className="text-secondary">
                {verifiedAtRule?.qualityDelta !== null &&
                verifiedAtRule?.qualityDelta !== undefined
                  ? `Δ ${verifiedAtRule.qualityDelta.toFixed(4)}`
                  : "N/A"}
              </span>
            )
          }
          hint={`${evidence.items.length} opaque studies · ${evidence.prediction_decimals} decimals`}
        />
        <StatTile
          icon={Target}
          label={`${selectedLabel || "Label"} AUROC`}
          value={
            <span className="tabular-nums">
              {labelResult?.auroc !== null && labelResult?.auroc !== undefined
                ? formatScore(labelResult.auroc)
                : "—"}
            </span>
          }
          hint={
            labelResult
              ? `${labelResult.positives} pos · ${labelResult.negatives} neg`
              : undefined
          }
        />
        <StatTile
          icon={Sliders}
          label={`F${evidence.scoring_rule.fbeta?.beta ?? 2}-Beta @ ${threshold.toFixed(2)}`}
          value={
            <span className="tabular-nums">
              {labelResult ? formatScore(labelResult.fbeta) : "—"}
            </span>
          }
          hint={
            labelResult?.adjustedFbeta !== null &&
            labelResult?.adjustedFbeta !== undefined
              ? `chance-adjusted ${formatScore(labelResult.adjustedFbeta)}`
              : undefined
          }
        />
      </StatStrip>

      {labelResult ? (
        <div className="grid gap-6 lg:grid-cols-2 lg:items-start">
          <Panel
            icon={Target}
            title={`ROC Curve · ${selectedLabel}`}
            meta={
              labelResult.auroc !== null
                ? `AUC ${formatScore(labelResult.auroc)}`
                : "single class"
            }
            bodyClassName="p-4 sm:p-5"
          >
            <RocSvg points={labelResult.roc} />
          </Panel>

          <Panel
            icon={Sliders}
            title={`Confusion Matrix @ ${threshold.toFixed(2)}`}
            meta={`${labelResult.positives + labelResult.negatives} studies`}
          >
            <div className="grid grid-cols-2 gap-px bg-border">
              <div className="bg-background px-4 py-4">
                <p className="font-mono text-caption uppercase tracking-caps text-muted">
                  True Positives (TP)
                </p>
                <p className="mt-2 font-mono text-title text-accent tabular-nums">
                  {labelResult.confusion.tp}
                </p>
              </div>
              <div className="bg-background px-4 py-4">
                <p className="font-mono text-caption uppercase tracking-caps text-muted">
                  False Positives (FP)
                </p>
                <p className="mt-2 font-mono text-title text-rust tabular-nums">
                  {labelResult.confusion.fp}
                </p>
              </div>
              <div className="bg-background px-4 py-4">
                <p className="font-mono text-caption uppercase tracking-caps text-muted">
                  False Negatives (FN)
                </p>
                <p className="mt-2 font-mono text-title text-rust tabular-nums">
                  {labelResult.confusion.fn}
                </p>
              </div>
              <div className="bg-background px-4 py-4">
                <p className="font-mono text-caption uppercase tracking-caps text-muted">
                  True Negatives (TN)
                </p>
                <p className="mt-2 font-mono text-title text-foreground tabular-nums">
                  {labelResult.confusion.tn}
                </p>
              </div>
            </div>
            <PanelRow label="Operating Rates">
              <div className="flex flex-wrap gap-x-6 gap-y-2 tabular-nums text-secondary">
                <span>
                  Sensitivity / Recall:{" "}
                  <span className="text-foreground">
                    {formatPercent(labelResult.confusion.recall)}
                  </span>
                </span>
                <span>
                  Specificity:{" "}
                  <span className="text-foreground">
                    {formatPercent(labelResult.confusion.specificity)}
                  </span>
                </span>
                <span>
                  Precision:{" "}
                  <span className="text-foreground">
                    {formatPercent(labelResult.confusion.precision)}
                  </span>
                </span>
              </div>
            </PanelRow>
          </Panel>
        </div>
      ) : null}
    </div>
  );
}

function RocSvg({
  points,
}: {
  points: readonly { fpr: number; tpr: number; threshold: number }[];
}) {
  const size = 280;
  const pad = 34;
  const plot = size - pad * 2;
  const x = (fpr: number) => pad + fpr * plot;
  const y = (tpr: number) => pad + (1 - tpr) * plot;

  const polyline = points.map((p) => `${x(p.fpr)},${y(p.tpr)}`).join(" ");

  return (
    <svg
      viewBox={`0 0 ${size} ${size}`}
      role="img"
      aria-label="Receiver Operating Characteristic curve"
      className="mx-auto block w-full max-w-sm overflow-visible"
    >
      {[0, 0.25, 0.5, 0.75, 1].map((tick) => (
        <g key={tick}>
          <line
            x1={pad}
            x2={pad + plot}
            y1={y(tick)}
            y2={y(tick)}
            className="stroke-border"
            strokeWidth={1}
          />
          <line
            x1={x(tick)}
            x2={x(tick)}
            y1={pad}
            y2={pad + plot}
            className="stroke-border"
            strokeWidth={1}
          />
          <text
            x={pad - 6}
            y={y(tick)}
            textAnchor="end"
            dominantBaseline="middle"
            className="fill-muted font-mono text-caption tabular-nums"
          >
            {tick.toFixed(2)}
          </text>
          <text
            x={x(tick)}
            y={pad + plot + 16}
            textAnchor="middle"
            className="fill-muted font-mono text-caption tabular-nums"
          >
            {tick.toFixed(2)}
          </text>
        </g>
      ))}
      <line
        x1={x(0)}
        y1={y(0)}
        x2={x(1)}
        y2={y(1)}
        className="stroke-border-strong"
        strokeDasharray="4 4"
        strokeWidth={1}
      />
      {polyline ? (
        <polyline
          fill="none"
          points={polyline}
          className="stroke-accent"
          strokeWidth={2}
          strokeLinejoin="round"
        />
      ) : null}
    </svg>
  );
}
