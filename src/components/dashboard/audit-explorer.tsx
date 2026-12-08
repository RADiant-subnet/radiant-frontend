"use client";

import { useId, useMemo, useState } from "react";
import { CheckCircle2, ShieldCheck, Sliders, Target } from "lucide-react";
import { Panel, StatStrip, StatTile } from "@/components/dashboard/panel";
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
      <div className="radiant-card flex flex-wrap items-center gap-4 rounded-2xl border border-border px-5 py-4">
        <label className="flex items-center gap-2 text-caption font-medium text-muted">
          Entry
          <select
            value={entry?.entry_id ?? ""}
            onChange={(e) => setSelectedEntryId(Number(e.target.value))}
            className="rounded-xl border border-border bg-surface-subtle px-3 py-2 font-mono text-body-sm text-foreground outline-none focus:border-accent"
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

        <label className="flex items-center gap-2 text-caption font-medium text-muted">
          Pathology
          <select
            value={selectedLabel}
            onChange={(e) => setSelectedLabel(e.target.value)}
            className="rounded-xl border border-border bg-surface-subtle px-3 py-2 text-body-sm text-foreground capitalize outline-none focus:border-accent"
          >
            {evidence.labels.map((lbl) => (
              <option key={lbl} value={lbl}>
                {lbl}
              </option>
            ))}
          </select>
        </label>

        <label className="ml-auto flex flex-wrap items-center gap-3 text-caption font-medium text-muted">
          <span className="inline-flex items-center gap-1.5">
            <Sliders className="size-3.5 text-accent" aria-hidden />
            Threshold:
          </span>
          <span className="rounded-md bg-accent-dim px-2 py-0.5 font-mono text-body-sm font-semibold text-accent tabular-nums">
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
              className="rounded-lg border border-border bg-surface px-2.5 py-1 text-caption font-medium text-secondary transition-colors hover:border-border-strong hover:text-foreground"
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
          tone="accent"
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
              ? `Validator reported ${formatScore(verifiedAtRule.reportedQuality)}`
              : "Entry not scored"
          }
        />
        <StatTile
          icon={CheckCircle2}
          tone={verifiedMatch ? "emerald" : "neutral"}
          label="Audit Match"
          value={
            verifiedMatch ? (
              <span className="text-emerald">Verified</span>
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
          tone="gold"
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
          tone="neutral"
          label={`F${evidence.scoring_rule.fbeta?.beta ?? 2}-Beta @ ${threshold.toFixed(2)}`}
          value={
            <span className="tabular-nums">
              {labelResult ? formatScore(labelResult.fbeta) : "—"}
            </span>
          }
          hint={
            labelResult?.adjustedFbeta !== null &&
            labelResult?.adjustedFbeta !== undefined
              ? `Chance-adjusted ${formatScore(labelResult.adjustedFbeta)}`
              : undefined
          }
        />
      </StatStrip>

      {labelResult ? (
        <div className="grid gap-6 lg:grid-cols-2 lg:items-start">
          <Panel
            icon={Target}
            tone="accent"
            title={`ROC Curve · ${selectedLabel}`}
            meta={
              labelResult.auroc !== null
                ? `AUC ${formatScore(labelResult.auroc)}`
                : "single class"
            }
            bodyClassName="p-5"
          >
            <RocSvg
              points={labelResult.roc}
              operatingPoint={{
                fpr: 1 - labelResult.confusion.specificity,
                tpr: labelResult.confusion.recall,
              }}
            />
          </Panel>

          <Panel
            icon={Sliders}
            tone="emerald"
            title={`Confusion Matrix @ ${threshold.toFixed(2)}`}
            meta={`${labelResult.positives + labelResult.negatives} studies`}
            bodyClassName="p-5 space-y-4"
          >
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl border border-emerald/30 bg-emerald-dim/55 px-4 py-4">
                <p className="text-label font-semibold tracking-label text-emerald uppercase">
                  True Positives (TP)
                </p>
                <p className="mt-2 font-mono text-metric-lg font-semibold text-foreground tabular-nums">
                  {labelResult.confusion.tp}
                </p>
              </div>
              <div className="rounded-xl border border-rust/30 bg-rust-dim/50 px-4 py-4">
                <p className="text-label font-semibold tracking-label text-rust uppercase">
                  False Positives (FP)
                </p>
                <p className="mt-2 font-mono text-metric-lg font-semibold text-foreground tabular-nums">
                  {labelResult.confusion.fp}
                </p>
              </div>
              <div className="rounded-xl border border-rust/30 bg-rust-dim/50 px-4 py-4">
                <p className="text-label font-semibold tracking-label text-rust uppercase">
                  False Negatives (FN)
                </p>
                <p className="mt-2 font-mono text-metric-lg font-semibold text-foreground tabular-nums">
                  {labelResult.confusion.fn}
                </p>
              </div>
              <div className="rounded-xl border border-accent/25 bg-accent-dim/50 px-4 py-4">
                <p className="text-label font-semibold tracking-label text-accent uppercase">
                  True Negatives (TN)
                </p>
                <p className="mt-2 font-mono text-metric-lg font-semibold text-foreground tabular-nums">
                  {labelResult.confusion.tn}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3 rounded-xl border border-border bg-surface-subtle/65 p-4">
              <div>
                <p className="text-label font-medium text-muted">Sensitivity</p>
                <p className="mt-1 font-mono text-body-lg font-semibold text-foreground tabular-nums">
                  {formatPercent(labelResult.confusion.recall)}
                </p>
              </div>
              <div>
                <p className="text-label font-medium text-muted">Specificity</p>
                <p className="mt-1 font-mono text-body-lg font-semibold text-foreground tabular-nums">
                  {formatPercent(labelResult.confusion.specificity)}
                </p>
              </div>
              <div>
                <p className="text-label font-medium text-muted">Precision</p>
                <p className="mt-1 font-mono text-body-lg font-semibold text-foreground tabular-nums">
                  {formatPercent(labelResult.confusion.precision)}
                </p>
              </div>
            </div>
          </Panel>
        </div>
      ) : null}
    </div>
  );
}

function RocSvg({
  points,
  operatingPoint,
}: {
  points: readonly { fpr: number; tpr: number; threshold: number }[];
  operatingPoint?: { fpr: number; tpr: number };
}) {
  const gradId = `roc-auc-${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const size = 320;
  const padLeft = 60;
  const padBottom = 46;
  const padTop = 16;
  const padRight = 16;
  const plotW = size - padLeft - padRight;
  const plotH = size - padTop - padBottom;
  const x = (fpr: number) => padLeft + fpr * plotW;
  const y = (tpr: number) => padTop + (1 - tpr) * plotH;

  const polyline = points.map((p) => `${x(p.fpr)},${y(p.tpr)}`).join(" ");
  const areaPath =
    points.length >= 2
      ? [
          `M ${x(points[0].fpr)} ${y(0)}`,
          ...points.map((p) => `L ${x(p.fpr)} ${y(p.tpr)}`),
          `L ${x(points[points.length - 1].fpr)} ${y(0)}`,
          "Z",
        ].join(" ")
      : "";

  return (
    <svg
      viewBox={`0 0 ${size} ${size}`}
      role="img"
      aria-label="Receiver Operating Characteristic curve"
      className="mx-auto block w-full max-w-sm overflow-visible"
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.26" />
          <stop offset="100%" stopColor="var(--accent)" stopOpacity="0.02" />
        </linearGradient>
      </defs>

      {[0, 0.25, 0.5, 0.75, 1].map((tick) => (
        <g key={tick}>
          <line
            x1={padLeft}
            x2={padLeft + plotW}
            y1={y(tick)}
            y2={y(tick)}
            className="stroke-border"
            strokeWidth={1}
            strokeDasharray={tick === 0 || tick === 1 ? undefined : "3 4"}
          />
          <line
            x1={x(tick)}
            x2={x(tick)}
            y1={padTop}
            y2={padTop + plotH}
            className="stroke-border"
            strokeWidth={1}
            strokeDasharray={tick === 0 || tick === 1 ? undefined : "3 4"}
          />
          <text
            x={padLeft - 8}
            y={y(tick)}
            textAnchor="end"
            dominantBaseline="middle"
            className="fill-muted font-mono text-micro tabular-nums"
          >
            {tick.toFixed(2)}
          </text>
          <text
            x={x(tick)}
            y={padTop + plotH + 16}
            textAnchor="middle"
            className="fill-muted font-mono text-micro tabular-nums"
          >
            {tick.toFixed(2)}
          </text>
        </g>
      ))}
      <text
        x={padLeft + plotW / 2}
        y={size - 6}
        textAnchor="middle"
        className="fill-muted text-micro font-semibold tracking-label uppercase"
      >
        False Positive Rate (FPR)
      </text>
      <text
        x={14}
        y={padTop + plotH / 2}
        textAnchor="middle"
        transform={`rotate(-90 14 ${padTop + plotH / 2})`}
        className="fill-muted text-micro font-semibold tracking-label uppercase"
      >
        True Positive Rate (TPR)
      </text>
      <line
        x1={x(0)}
        y1={y(0)}
        x2={x(1)}
        y2={y(1)}
        className="stroke-border-strong"
        strokeDasharray="4 4"
        strokeWidth={1}
      />
      {areaPath ? <path d={areaPath} fill={`url(#${gradId})`} /> : null}
      {polyline ? (
        <polyline
          fill="none"
          points={polyline}
          className="stroke-accent"
          strokeWidth={2.25}
          strokeLinejoin="round"
        />
      ) : null}
      {operatingPoint ? (
        <g>
          <line
            x1={x(operatingPoint.fpr)}
            x2={x(operatingPoint.fpr)}
            y1={y(0)}
            y2={y(operatingPoint.tpr)}
            className="stroke-gold/45"
            strokeDasharray="3 3"
            strokeWidth={1}
          />
          <line
            x1={x(0)}
            x2={x(operatingPoint.fpr)}
            y1={y(operatingPoint.tpr)}
            y2={y(operatingPoint.tpr)}
            className="stroke-gold/45"
            strokeDasharray="3 3"
            strokeWidth={1}
          />
          <circle
            cx={x(operatingPoint.fpr)}
            cy={y(operatingPoint.tpr)}
            r={7}
            className="fill-gold/25"
          />
          <circle
            cx={x(operatingPoint.fpr)}
            cy={y(operatingPoint.tpr)}
            r={4}
            className="fill-gold stroke-background"
            strokeWidth={1.5}
          />
        </g>
      ) : null}
    </svg>
  );
}
