"use client";

import { useId, useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Layers,
  ShieldCheck,
  Sliders,
  Target,
} from "lucide-react";
import { Panel, StatStrip, StatTile } from "@/components/dashboard/panel";
import { EntryStatusChip } from "@/components/dashboard/status-chip";
import { auditRoundEntry } from "@/lib/api/audit-math";
import { formatPercent, formatScore, truncateMiddle } from "@/lib/api/format";
import {
  describeNonScoredAuditEntry,
  pickTopScoredEntry,
} from "@/lib/api/scoring";
import type { RoundEvidence } from "@/lib/api/types";

function formatAurocLabel(maxFpr: number): string {
  return maxFpr < 1 ? `pAUROC(${maxFpr.toFixed(2)})` : "AUROC";
}

export function AuditExplorer({
  evidence,
  initialEntryId,
  initialLabel,
  initialThreshold,
}: {
  evidence: RoundEvidence;
  initialEntryId?: number;
  initialLabel?: string;
  initialThreshold?: number;
}) {
  const topScoredEntry = useMemo(
    () => pickTopScoredEntry(evidence.entries),
    [evidence.entries]
  );

  const matchedInitialEntry =
    initialEntryId !== undefined &&
    evidence.entries.some((e) => e.entry_id === initialEntryId)
      ? initialEntryId
      : (topScoredEntry?.entry_id ?? evidence.entries[0]?.entry_id ?? 0);

  const matchedInitialLabel =
    initialLabel !== undefined
      ? (evidence.labels.find(
          (l) => l.toLowerCase() === initialLabel.toLowerCase()
        ) ??
        evidence.eligible_labels[0] ??
        evidence.labels[0] ??
        "")
      : (evidence.eligible_labels[0] ?? evidence.labels[0] ?? "");

  const [selectedEntryId, setSelectedEntryId] =
    useState<number>(matchedInitialEntry);
  const [selectedLabel, setSelectedLabel] =
    useState<string>(matchedInitialLabel);
  const defaultThreshold = evidence.scoring_rule.fbeta?.threshold ?? 0.5;
  const [threshold, setThreshold] = useState<number>(
    initialThreshold !== undefined &&
      Number.isFinite(initialThreshold) &&
      initialThreshold >= 0 &&
      initialThreshold <= 1
      ? initialThreshold
      : defaultThreshold
  );

  const entry =
    evidence.entries.find((e) => e.entry_id === selectedEntryId) ??
    evidence.entries[0] ??
    null;

  const nonScoredNotice = entry ? describeNonScoredAuditEntry(entry) : null;
  const isEntryScored = entry !== null && nonScoredNotice === null;

  const verifiedAtRule = useMemo(
    () => (entry && isEntryScored ? auditRoundEntry(evidence, entry) : null),
    [evidence, entry, isEntryScored]
  );

  const interactiveAudit = useMemo(
    () =>
      entry && isEntryScored
        ? auditRoundEntry(evidence, entry, threshold)
        : null,
    [evidence, entry, isEntryScored, threshold]
  );

  const labelResult =
    interactiveAudit && selectedLabel
      ? (interactiveAudit.labels[selectedLabel] ?? null)
      : null;

  const verifiedMatch =
    verifiedAtRule?.qualityDelta !== null &&
    verifiedAtRule?.qualityDelta !== undefined &&
    verifiedAtRule.qualityDelta <= 1e-6;

  const ruleMaxFpr =
    evidence.scoring_rule.metric === "auroc"
      ? (evidence.scoring_rule.max_fpr ?? 1.0)
      : (evidence.scoring_rule.auroc?.max_fpr ?? 1.0);
  const aurocMetricName = formatAurocLabel(labelResult?.maxFpr ?? ruleMaxFpr);
  const beta = evidence.scoring_rule.fbeta?.beta ?? 2;
  const targetPrevalence =
    evidence.scoring_rule.fbeta?.target_prevalence ?? null;
  const isWeighted =
    labelResult?.healthyNegativeWeight !== null &&
    labelResult?.healthyNegativeWeight !== undefined;
  const collapsedPairs = useMemo(
    () =>
      (interactiveAudit?.headSimilarities ?? []).filter(
        (pair) => pair.flaggedCollapse
      ),
    [interactiveAudit]
  );

  const qualityHintParts: string[] = [];
  if (
    verifiedAtRule?.reportedQuality !== null &&
    verifiedAtRule?.reportedQuality !== undefined
  ) {
    qualityHintParts.push(
      `Reported ${formatScore(verifiedAtRule.reportedQuality)}`
    );
  } else {
    qualityHintParts.push("Entry not scored");
  }
  if (verifiedAtRule) {
    if (
      verifiedAtRule.metricAggregation === "geometric" &&
      verifiedAtRule.labelAggregation === "geometric"
    ) {
      qualityHintParts.push("dual geometric");
    } else if (verifiedAtRule.metricAggregation === "geometric") {
      qualityHintParts.push(
        `geometric metric · ${verifiedAtRule.labelAggregation} label`
      );
    } else {
      qualityHintParts.push(verifiedAtRule.labelAggregation);
    }
    if (verifiedAtRule.minCrownQuality !== null) {
      qualityHintParts.push(
        `floor ≥ ${verifiedAtRule.minCrownQuality.toFixed(2)}`
      );
    }
  }

  const negativesHint = labelResult
    ? labelResult.negativesBreakdown.otherDiseaseTotal > 0
      ? `${labelResult.positives} pos · ${labelResult.negatives} neg (${labelResult.negativesBreakdown.healthyTotal} healthy · ${labelResult.negativesBreakdown.otherDiseaseTotal} other)`
      : `${labelResult.positives} pos · ${labelResult.negatives} neg`
    : undefined;

  const fbetaHintParts: string[] = [];
  if (
    labelResult?.adjustedFbeta !== null &&
    labelResult?.adjustedFbeta !== undefined
  ) {
    fbetaHintParts.push(
      `Chance-adjusted ${formatScore(labelResult.adjustedFbeta)}`
    );
  }
  if (targetPrevalence !== null) {
    fbetaHintParts.push(`${formatPercent(targetPrevalence, 0)} clinic prior`);
  }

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
                {ent.status === "scored" && ent.final_score !== null
                  ? formatScore(ent.final_score)
                  : ent.status === "score_drift"
                    ? "score drift (0.000)"
                    : ent.final_score !== null
                      ? `${ent.status.replaceAll("_", " ")} (${formatScore(ent.final_score)})`
                      : ent.status.replaceAll("_", " ")}
              </option>
            ))}
          </select>
        </label>

        {isEntryScored ? (
          <>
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
          </>
        ) : entry ? (
          <div className="ml-auto flex flex-wrap items-center gap-3">
            <EntryStatusChip status={entry.status} />
            {topScoredEntry ? (
              <button
                type="button"
                onClick={() => setSelectedEntryId(topScoredEntry.entry_id)}
                className="rounded-lg border border-border bg-surface px-3 py-1.5 text-caption font-medium text-secondary transition-colors hover:border-border-strong hover:text-foreground"
              >
                Inspect top scored entry (#{topScoredEntry.submission_id})
              </button>
            ) : null}
          </div>
        ) : null}
      </div>

      {entry && nonScoredNotice ? (
        <Panel
          icon={AlertTriangle}
          tone={
            nonScoredNotice.tone === "danger"
              ? "rust"
              : nonScoredNotice.tone === "warn"
                ? "gold"
                : "neutral"
          }
          title={nonScoredNotice.title}
          meta={`Submission #${entry.submission_id} · ${entry.role}`}
          bodyClassName="space-y-4 p-5"
        >
          <p className="text-body-sm leading-relaxed text-secondary">
            {nonScoredNotice.description}
          </p>
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-border bg-surface-subtle/60 px-4 py-3">
              <p className="text-label font-semibold tracking-label text-muted uppercase">
                Status
              </p>
              <div className="mt-1.5">
                <EntryStatusChip status={entry.status} />
              </div>
            </div>
            <div className="rounded-xl border border-border bg-surface-subtle/60 px-4 py-3">
              <p className="text-label font-semibold tracking-label text-muted uppercase">
                Final Score
              </p>
              <p className="mt-1.5 font-mono text-body font-semibold text-foreground tabular-nums">
                {entry.final_score !== null
                  ? formatScore(entry.final_score)
                  : "—"}
              </p>
            </div>
            <div className="rounded-xl border border-border bg-surface-subtle/60 px-4 py-3">
              <p className="text-label font-semibold tracking-label text-muted uppercase">
                Reason Code
              </p>
              <p className="mt-1.5 font-mono text-body-sm text-secondary">
                {entry.reason_code ?? "—"}
              </p>
            </div>
          </div>
        </Panel>
      ) : (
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
            hint={qualityHintParts.join(" · ")}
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
                    ? `Δ ${
                        verifiedAtRule.qualityDelta < 1e-4
                          ? verifiedAtRule.qualityDelta.toExponential(2)
                          : verifiedAtRule.qualityDelta.toFixed(6)
                      }`
                    : "N/A"}
                </span>
              )
            }
            hint={
              verifiedAtRule && verifiedAtRule.healthyStudyCount > 0
                ? `${evidence.items.length} studies (${verifiedAtRule.healthyStudyCount} healthy) · ${evidence.prediction_decimals} decimals`
                : `${evidence.items.length} opaque studies · ${evidence.prediction_decimals} decimals`
            }
          />
          <StatTile
            icon={Target}
            tone="gold"
            label={`${selectedLabel || "Label"} ${aurocMetricName}`}
            value={
              <span className="tabular-nums">
                {labelResult?.auroc !== null && labelResult?.auroc !== undefined
                  ? formatScore(labelResult.auroc)
                  : "—"}
              </span>
            }
            hint={negativesHint}
          />
          <StatTile
            icon={Sliders}
            tone="neutral"
            label={`F${beta}-Beta @ ${threshold.toFixed(2)}`}
            value={
              <span className="tabular-nums">
                {labelResult ? formatScore(labelResult.fbeta) : "—"}
              </span>
            }
            hint={
              fbetaHintParts.length > 0 ? fbetaHintParts.join(" · ") : undefined
            }
          />
        </StatStrip>
      )}

      {labelResult ? (
        <div className="grid gap-6 lg:grid-cols-2 lg:items-start">
          <Panel
            icon={Target}
            tone="accent"
            title={`ROC Curve · ${selectedLabel}`}
            meta={
              labelResult.auroc !== null
                ? [
                    `${labelResult.maxFpr < 1 ? `pAUC(${labelResult.maxFpr.toFixed(2)})` : "AUC"} ${formatScore(labelResult.auroc)}`,
                    isWeighted && labelResult.healthyNegativeWeight !== null
                      ? `${Math.round(labelResult.healthyNegativeWeight * 100)}/${Math.round((1 - labelResult.healthyNegativeWeight) * 100)} weighted`
                      : null,
                  ]
                    .filter(Boolean)
                    .join(" · ")
                : "single class"
            }
            bodyClassName="p-5"
          >
            <RocSvg
              points={labelResult.roc}
              maxFpr={labelResult.maxFpr}
              weighted={isWeighted}
              operatingPoint={{
                fpr: labelResult.confusion.weightedFpr,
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

            <div
              className={`grid gap-3 rounded-xl border border-border bg-surface-subtle/65 p-4 ${
                labelResult.confusion.clinicPpv !== null
                  ? "grid-cols-2 sm:grid-cols-4"
                  : "grid-cols-3"
              }`}
            >
              <div>
                <p className="text-label font-medium text-muted">Sensitivity</p>
                <p className="mt-1 font-mono text-body-lg font-semibold text-foreground tabular-nums">
                  {formatPercent(labelResult.confusion.recall)}
                </p>
              </div>
              <div>
                <p className="text-label font-medium text-muted">
                  {isWeighted ? "Weighted Spec." : "Specificity"}
                </p>
                <p className="mt-1 font-mono text-body-lg font-semibold text-foreground tabular-nums">
                  {formatPercent(
                    isWeighted
                      ? labelResult.confusion.weightedSpecificity
                      : labelResult.confusion.specificity
                  )}
                </p>
              </div>
              <div>
                <p className="text-label font-medium text-muted">
                  Round Precision
                </p>
                <p className="mt-1 font-mono text-body-lg font-semibold text-foreground tabular-nums">
                  {formatPercent(labelResult.confusion.precision)}
                </p>
              </div>
              {labelResult.confusion.clinicPpv !== null &&
              targetPrevalence !== null ? (
                <div>
                  <p className="text-label font-medium text-muted">
                    Clinic PPV ({formatPercent(targetPrevalence, 0)})
                  </p>
                  <p className="mt-1 font-mono text-body-lg font-semibold text-accent tabular-nums">
                    {formatPercent(labelResult.confusion.clinicPpv)}
                  </p>
                </div>
              ) : null}
            </div>

            {labelResult.negativesBreakdown.healthyTotal > 0 ||
            labelResult.negativesBreakdown.otherDiseaseTotal > 0 ? (
              <div className="space-y-3 rounded-xl border border-border bg-surface-subtle/50 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-label font-semibold tracking-label text-muted uppercase">
                    Negative Stratification
                  </p>
                  {isWeighted && labelResult.healthyNegativeWeight !== null ? (
                    <span className="font-mono text-micro text-muted tabular-nums">
                      {Math.round(labelResult.healthyNegativeWeight * 100)}%
                      healthy ·{" "}
                      {Math.round(
                        (1 - labelResult.healthyNegativeWeight) * 100
                      )}
                      % other-disease weight
                    </span>
                  ) : null}
                </div>

                <div
                  className={`grid gap-3 ${
                    labelResult.negativesBreakdown.otherDiseaseTotal > 0
                      ? "sm:grid-cols-2"
                      : "grid-cols-1"
                  }`}
                >
                  {labelResult.negativesBreakdown.healthyTotal > 0 ? (
                    <div className="rounded-lg border border-border bg-surface/70 px-3.5 py-2.5">
                      <p className="text-micro font-medium text-muted">
                        Healthy-Lung Negatives (all-zero)
                      </p>
                      <div className="mt-1 flex items-baseline justify-between gap-2 font-mono tabular-nums">
                        <span className="text-body font-semibold text-foreground">
                          {labelResult.negativesBreakdown.healthySpecificity !==
                          null
                            ? `${formatPercent(labelResult.negativesBreakdown.healthySpecificity)} spec`
                            : "—"}
                        </span>
                        <span className="text-caption text-secondary">
                          {labelResult.negativesBreakdown.healthyFp} /{" "}
                          {labelResult.negativesBreakdown.healthyTotal} FP
                        </span>
                      </div>
                    </div>
                  ) : null}

                  {labelResult.negativesBreakdown.otherDiseaseTotal > 0 ? (
                    <div className="rounded-lg border border-border bg-surface/70 px-3.5 py-2.5">
                      <p className="text-micro font-medium text-muted">
                        Other-Disease Negatives
                      </p>
                      <div className="mt-1 flex items-baseline justify-between gap-2 font-mono tabular-nums">
                        <span className="text-body font-semibold text-foreground">
                          {labelResult.negativesBreakdown
                            .otherDiseaseSpecificity !== null
                            ? `${formatPercent(labelResult.negativesBreakdown.otherDiseaseSpecificity)} spec`
                            : "—"}
                        </span>
                        <span className="text-caption text-secondary">
                          {labelResult.negativesBreakdown.otherDiseaseFp} /{" "}
                          {labelResult.negativesBreakdown.otherDiseaseTotal} FP
                        </span>
                      </div>
                    </div>
                  ) : null}
                </div>

                {labelResult.negativesBreakdown.competingLabelFps.length > 0 ? (
                  <div className="space-y-1.5">
                    <p className="text-micro font-medium text-muted">
                      False positives by competing pathology
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {labelResult.negativesBreakdown.competingLabelFps.map(
                        (comp) => {
                          const fpRate =
                            comp.total > 0 ? comp.fp / comp.total : 0;
                          const highFp = fpRate >= 0.5;
                          return (
                            <span
                              key={comp.label}
                              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 font-mono text-caption tabular-nums ${
                                highFp
                                  ? "border-rust/35 bg-rust-dim/55 text-rust"
                                  : "border-border bg-surface/75 text-secondary"
                              }`}
                            >
                              <span className="font-sans font-medium capitalize">
                                {comp.label}
                              </span>
                              <span>
                                {comp.fp}/{comp.total} FP (
                                {formatPercent(fpRate, 0)})
                              </span>
                            </span>
                          );
                        }
                      )}
                    </div>
                  </div>
                ) : null}
              </div>
            ) : null}
          </Panel>
        </div>
      ) : null}

      {interactiveAudit && evidence.labels.length > 0 ? (
        <Panel
          icon={Layers}
          tone="accent"
          title="Cross-Label Breakdown & Head Independence"
          meta={[
            interactiveAudit.metricAggregation === "geometric" &&
            interactiveAudit.labelAggregation === "geometric"
              ? "geometric metric & label aggregation"
              : interactiveAudit.metricAggregation === "geometric"
                ? `geometric metric · ${interactiveAudit.labelAggregation} label aggregation`
                : `${interactiveAudit.labelAggregation} aggregation`,
            interactiveAudit.minCrownQuality !== null
              ? `crown floor ≥ ${interactiveAudit.minCrownQuality.toFixed(2)}`
              : null,
          ]
            .filter(Boolean)
            .join(" · ")}
          bodyClassName="divide-y divide-border"
        >
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-body-sm">
              <thead>
                <tr className="border-b border-border bg-surface-subtle/50 text-label font-semibold tracking-label text-muted uppercase">
                  <th className="px-5 py-3">Pathology</th>
                  <th className="px-5 py-3">Pos / Neg</th>
                  <th className="px-5 py-3">{formatAurocLabel(ruleMaxFpr)}</th>
                  <th className="px-5 py-3">q(AUC)</th>
                  <th className="px-5 py-3">F{beta}</th>
                  <th className="px-5 py-3">q(F{beta})</th>
                  <th className="px-5 py-3">Label Q</th>
                  <th className="px-5 py-3">Healthy Spec</th>
                  {evidence.labels.length > 1 ? (
                    <th className="px-5 py-3">Other-Dis Spec</th>
                  ) : null}
                </tr>
              </thead>
              <tbody className="divide-y divide-border font-mono">
                {evidence.labels.map((lbl) => {
                  const res = interactiveAudit.labels[lbl];
                  if (!res) return null;
                  const isSelected = lbl === selectedLabel;
                  return (
                    <tr
                      key={lbl}
                      onClick={() => setSelectedLabel(lbl)}
                      className={`cursor-pointer transition-colors hover:bg-surface-elevated/45 ${
                        isSelected ? "bg-accent-dim/25" : ""
                      } ${res.isEligible ? "" : "opacity-60"}`}
                    >
                      <td className="px-5 py-3 font-sans font-medium whitespace-nowrap text-foreground capitalize">
                        {lbl}
                        {!res.isEligible ? (
                          <span className="ml-2 text-label text-rust">
                            (excluded)
                          </span>
                        ) : null}
                      </td>
                      <td className="px-5 py-3 whitespace-nowrap tabular-nums text-secondary">
                        {res.positives} / {res.negatives}
                      </td>
                      <td className="px-5 py-3 whitespace-nowrap tabular-nums text-secondary">
                        {res.auroc !== null ? formatScore(res.auroc) : "—"}
                      </td>
                      <td className="px-5 py-3 whitespace-nowrap tabular-nums text-secondary">
                        {res.qAuroc !== null ? formatScore(res.qAuroc) : "—"}
                      </td>
                      <td className="px-5 py-3 whitespace-nowrap tabular-nums text-secondary">
                        {formatScore(res.fbeta)}
                      </td>
                      <td className="px-5 py-3 whitespace-nowrap tabular-nums text-secondary">
                        {res.qFbeta !== null ? formatScore(res.qFbeta) : "—"}
                      </td>
                      <td className="px-5 py-3 font-semibold whitespace-nowrap tabular-nums text-accent">
                        {res.q !== null ? formatScore(res.q) : "—"}
                      </td>
                      <td className="px-5 py-3 whitespace-nowrap tabular-nums text-secondary">
                        {res.negativesBreakdown.healthySpecificity !== null
                          ? formatPercent(
                              res.negativesBreakdown.healthySpecificity
                            )
                          : "—"}
                      </td>
                      {evidence.labels.length > 1 ? (
                        <td className="px-5 py-3 whitespace-nowrap tabular-nums text-secondary">
                          {res.negativesBreakdown.otherDiseaseSpecificity !==
                          null
                            ? formatPercent(
                                res.negativesBreakdown.otherDiseaseSpecificity
                              )
                            : "—"}
                        </td>
                      ) : null}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {interactiveAudit.healthyStudyCount > 0 ? (
            <div className="flex flex-wrap items-center justify-between gap-3 bg-surface-subtle/35 px-5 py-3.5 text-caption">
              <span className="font-medium text-secondary">
                Multi-label healthy false-referral rate (any pathology ≥{" "}
                {threshold.toFixed(2)})
              </span>
              <span className="font-mono font-semibold text-foreground tabular-nums">
                {interactiveAudit.healthyAnyLabelFlagged} /{" "}
                {interactiveAudit.healthyStudyCount} healthy scans (
                {interactiveAudit.healthyOrReferralRate !== null
                  ? formatPercent(interactiveAudit.healthyOrReferralRate)
                  : "—"}
                )
              </span>
            </div>
          ) : null}

          {interactiveAudit.headSimilarities.length > 0 ? (
            <div className="space-y-3 px-5 py-4">
              {collapsedPairs.length > 0 ? (
                <div className="flex items-start gap-2.5 rounded-xl border border-rust/35 bg-rust-dim/55 px-4 py-3 text-caption text-rust">
                  <AlertTriangle
                    className="mt-0.5 size-4 shrink-0"
                    aria-hidden
                  />
                  <div>
                    <p className="font-semibold">
                      Potential head collapse detected across{" "}
                      {collapsedPairs.length} label pair
                      {collapsedPairs.length === 1 ? "" : "s"}
                    </p>
                    <p className="mt-0.5 text-secondary">
                      {collapsedPairs
                        .map(
                          (p) =>
                            `${p.labelA} ↔ ${p.labelB} (${formatPercent(p.exactMatchRate, 0)} identical${p.pearsonR !== null ? `, r = ${p.pearsonR.toFixed(3)}` : ""})`
                        )
                        .join(" · ")}
                    </p>
                  </div>
                </div>
              ) : (
                <div className="flex items-center gap-2 text-caption font-medium text-emerald">
                  <CheckCircle2 className="size-4 shrink-0" aria-hidden />
                  <span>
                    All {evidence.labels.length} pathology heads produce
                    distinct prediction vectors
                  </span>
                </div>
              )}

              <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                {interactiveAudit.headSimilarities.map((pair) => (
                  <div
                    key={`${pair.labelA}-${pair.labelB}`}
                    className={`flex items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-caption ${
                      pair.flaggedCollapse
                        ? "border-rust/35 bg-rust-dim/40"
                        : "border-border bg-surface-subtle/50"
                    }`}
                  >
                    <span className="font-medium text-foreground capitalize">
                      {pair.labelA} ↔ {pair.labelB}
                    </span>
                    <span
                      className={`font-mono tabular-nums ${
                        pair.flaggedCollapse
                          ? "font-semibold text-rust"
                          : "text-secondary"
                      }`}
                    >
                      {formatPercent(pair.exactMatchRate, 0)} eq ·{" "}
                      {pair.pearsonR !== null
                        ? `r=${pair.pearsonR.toFixed(2)}`
                        : "const"}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ) : null}
        </Panel>
      ) : null}
    </div>
  );
}

function RocSvg({
  points,
  maxFpr = 1.0,
  weighted = false,
  operatingPoint,
}: {
  points: readonly { fpr: number; tpr: number; threshold: number }[];
  maxFpr?: number;
  weighted?: boolean;
  operatingPoint?: { fpr: number; tpr: number };
}) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const gradId = `roc-auc-${uid}`;
  const clipId = `roc-band-${uid}`;
  const size = 320;
  const padLeft = 60;
  const padBottom = 46;
  const padTop = 16;
  const padRight = 16;
  const plotW = size - padLeft - padRight;
  const plotH = size - padTop - padBottom;
  const x = (fpr: number) => padLeft + fpr * plotW;
  const y = (tpr: number) => padTop + (1 - tpr) * plotH;

  const isPartial = maxFpr < 1.0;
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
        {isPartial ? (
          <clipPath id={clipId}>
            <rect
              x={padLeft}
              y={padTop}
              width={maxFpr * plotW}
              height={plotH}
            />
          </clipPath>
        ) : null}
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
        {weighted
          ? "Weighted False Positive Rate (FPR)"
          : "False Positive Rate (FPR)"}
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

      {isPartial ? (
        <>
          {polyline ? (
            <polyline
              fill="none"
              points={polyline}
              className="stroke-muted/45"
              strokeWidth={1.5}
              strokeDasharray="4 3"
              strokeLinejoin="round"
            />
          ) : null}
          <g clipPath={`url(#${clipId})`}>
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
          </g>
          <line
            x1={x(maxFpr)}
            x2={x(maxFpr)}
            y1={padTop}
            y2={padTop + plotH}
            className="stroke-accent/70"
            strokeDasharray="4 3"
            strokeWidth={1.25}
          />
          <text
            x={x(maxFpr) + 5}
            y={padTop + 10}
            textAnchor="start"
            className="fill-accent font-mono text-micro font-semibold tabular-nums"
          >
            FPR ≤ {maxFpr.toFixed(2)}
          </text>
        </>
      ) : (
        <>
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
        </>
      )}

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
