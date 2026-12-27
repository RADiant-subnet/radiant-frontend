import {
  auditRoundEntry,
  type CompetingLabelFp,
  type LabelAuditResult,
  type LabelPairSimilarity,
  type RocPoint,
} from "@/lib/api/audit-math";
import {
  formatPercent,
  formatRoundEntryGpu,
  formatScore,
  formatSeconds,
  formatUsd,
} from "@/lib/api/format";
import { formatAnchorMargin, formatCompactPercent } from "@/lib/api/scoring";
import type {
  EfficiencyOvertakeRule,
  RoundEvidence,
  RoundEvidenceEntry,
} from "@/lib/api/types";

export const AUDIT_VERIFY_TOLERANCE = 1e-6;

export type AuditSummaryOptions = {
  /** Filter to a single entry_id; omit for all entries in the round. */
  entryId?: number;
  /** Filter per-label breakdowns to a single pathology; omit for all labels. */
  label?: string;
  /** Custom operating threshold in [0, 1]; defaults to campaign fbeta.threshold. */
  threshold?: number;
  /** Include full ROC point arrays per label (omitted by default to keep payloads compact). */
  includeRoc?: boolean;
};

export type AuditLabelSummary = {
  label: string;
  is_eligible: boolean;
  positives: number;
  negatives: number;
  max_fpr: number;
  healthy_negative_weight: number | null;
  target_prevalence: number | null;
  auroc: number | null;
  q_auroc: number | null;
  fbeta: number;
  adjusted_fbeta: number | null;
  q_fbeta: number | null;
  q: number | null;
  confusion: {
    tp: number;
    fp: number;
    fn: number;
    tn: number;
    precision: number;
    recall: number;
    specificity: number;
    weighted_fpr: number;
    weighted_specificity: number;
    clinic_ppv: number | null;
  };
  negatives_breakdown: {
    healthy_total: number;
    healthy_fp: number;
    healthy_specificity: number | null;
    other_disease_total: number;
    other_disease_fp: number;
    other_disease_specificity: number | null;
    competing_label_fps: CompetingLabelFp[];
  };
  roc?: RocPoint[];
};

export type AuditHeadSimilaritySummary = {
  label_a: string;
  label_b: string;
  exact_match_count: number;
  total_items: number;
  exact_match_rate: number;
  max_abs_diff: number;
  pearson_r: number | null;
  flagged_collapse: boolean;
};

export type AuditEntrySummary = {
  entry_id: number;
  submission_id: number;
  sha256: string;
  hotkey: string;
  role: RoundEvidenceEntry["role"];
  status: RoundEvidenceEntry["status"];
  reason_code: string | null;
  is_winner: boolean;
  gpu_requested: string | null;
  gpu_observed: string | null;
  cpus_requested: number | null;
  memory_mib_requested: number | null;
  host_load_s: number | null;
  host_eval_s: number | null;
  sandbox_wall_s: number | null;
  cost_usd: number | null;
  failed_items: number;
  final_score: number | null;
  speed_score: number | null;
  cost_score: number | null;
  reported_quality: number | null;
  recomputed_quality_at_rule: number | null;
  recomputed_quality_at_threshold: number | null;
  quality_delta: number | null;
  verified: boolean | null;
  healthy_study_count: number;
  healthy_any_label_flagged: number | null;
  healthy_or_referral_rate: number | null;
  collapsed_head_pairs: string[];
  head_similarities: AuditHeadSimilaritySummary[];
  labels: Record<string, AuditLabelSummary>;
};

export type RoundAuditSummary = {
  campaign_id: string;
  round_id: number;
  round_ordinal: number;
  status: RoundEvidence["status"];
  seed_block: number;
  manifest_hash: string;
  started_at: string | null;
  settled_at: string | null;
  items_count: number;
  healthy_study_count: number;
  prediction_decimals: number;
  labels: string[];
  eligible_labels: string[];
  skipped_labels: string[];
  overtaken: boolean;
  leader_submission_id: number | null;
  winner_submission_id: number | null;
  scoring_rule: {
    name: string | null;
    metric: string;
    metric_aggregation: "arithmetic" | "geometric";
    label_aggregation: "arithmetic" | "geometric";
    efficiency_scaling: "linear" | "log_ratio";
    max_fpr: number;
    fbeta_beta: number;
    rule_threshold: number;
    evaluated_threshold: number;
    target_prevalence: number | null;
    healthy_negative_weight: number | null;
    min_crown_quality: number | null;
    anchor_quality_margin: number | null;
    overtake_epsilon: number;
    min_overtake_pauroc_gain: number | null;
    min_overtake_error_reduction: number | null;
    clinical_overtake_quality_only: boolean;
    require_non_regressing_quality: boolean;
    efficiency_overtake: EfficiencyOvertakeRule | null;
    weights: {
      quality: number;
      speed: number;
      cost: number;
    };
  };
  entries: AuditEntrySummary[];
};

function roundNum(value: number | null, digits = 6): number | null {
  if (value === null || !Number.isFinite(value)) return null;
  return Number(value.toFixed(digits));
}

function serializeLabelResult(
  res: LabelAuditResult,
  includeRoc: boolean
): AuditLabelSummary {
  const out: AuditLabelSummary = {
    label: res.label,
    is_eligible: res.isEligible,
    positives: res.positives,
    negatives: res.negatives,
    max_fpr: res.maxFpr,
    healthy_negative_weight: res.healthyNegativeWeight,
    target_prevalence: res.targetPrevalence,
    auroc: roundNum(res.auroc),
    q_auroc: roundNum(res.qAuroc),
    fbeta: roundNum(res.fbeta) ?? 0,
    adjusted_fbeta: roundNum(res.adjustedFbeta),
    q_fbeta: roundNum(res.qFbeta),
    q: roundNum(res.q),
    confusion: {
      tp: res.confusion.tp,
      fp: res.confusion.fp,
      fn: res.confusion.fn,
      tn: res.confusion.tn,
      precision: roundNum(res.confusion.precision) ?? 0,
      recall: roundNum(res.confusion.recall) ?? 0,
      specificity: roundNum(res.confusion.specificity) ?? 0,
      weighted_fpr: roundNum(res.confusion.weightedFpr) ?? 0,
      weighted_specificity: roundNum(res.confusion.weightedSpecificity) ?? 0,
      clinic_ppv: roundNum(res.confusion.clinicPpv),
    },
    negatives_breakdown: {
      healthy_total: res.negativesBreakdown.healthyTotal,
      healthy_fp: res.negativesBreakdown.healthyFp,
      healthy_specificity: roundNum(res.negativesBreakdown.healthySpecificity),
      other_disease_total: res.negativesBreakdown.otherDiseaseTotal,
      other_disease_fp: res.negativesBreakdown.otherDiseaseFp,
      other_disease_specificity: roundNum(
        res.negativesBreakdown.otherDiseaseSpecificity
      ),
      competing_label_fps: res.negativesBreakdown.competingLabelFps,
    },
  };
  if (includeRoc) {
    out.roc = res.roc;
  }
  return out;
}

function serializeHeadSimilarity(
  pair: LabelPairSimilarity
): AuditHeadSimilaritySummary {
  return {
    label_a: pair.labelA,
    label_b: pair.labelB,
    exact_match_count: pair.exactMatchCount,
    total_items: pair.totalItems,
    exact_match_rate: roundNum(pair.exactMatchRate) ?? 0,
    max_abs_diff: roundNum(pair.maxAbsDiff) ?? 0,
    pearson_r: roundNum(pair.pearsonR),
    flagged_collapse: pair.flaggedCollapse,
  };
}

/**
 * Compute the full Audit Explorer breakdown for a settled round's evidence
 * (all entries & pathologies by default, or filtered by entry / label / threshold).
 */
export function buildRoundAuditSummary(
  evidence: RoundEvidence,
  options: AuditSummaryOptions = {}
): RoundAuditSummary {
  const rule = evidence.scoring_rule;
  const ruleThreshold = rule.fbeta?.threshold ?? 0.5;
  const evaluatedThreshold = options.threshold ?? ruleThreshold;
  const thresholdDiffers = Math.abs(evaluatedThreshold - ruleThreshold) > 1e-12;
  const includeRoc = Boolean(options.includeRoc);

  const selectedEntries =
    options.entryId !== undefined
      ? evidence.entries.filter((e) => e.entry_id === options.entryId)
      : evidence.entries;

  const selectedLabels =
    options.label !== undefined
      ? evidence.labels.filter((l) => l === options.label)
      : evidence.labels;

  const healthyStudyCount = evidence.items.reduce(
    (count, item) =>
      count + (evidence.labels.every((lbl) => !item.labels[lbl]) ? 1 : 0),
    0
  );

  const ruleMaxFpr =
    rule.metric === "auroc"
      ? (rule.max_fpr ?? 1.0)
      : (rule.auroc?.max_fpr ?? 1.0);

  const entries: AuditEntrySummary[] = selectedEntries.map((entry) => {
    const isWinner =
      evidence.winner_submission_id !== null &&
      entry.submission_id === evidence.winner_submission_id;

    if (entry.status !== "scored") {
      return {
        entry_id: entry.entry_id,
        submission_id: entry.submission_id,
        sha256: entry.sha256,
        hotkey: entry.hotkey,
        role: entry.role,
        status: entry.status,
        reason_code: entry.reason_code,
        is_winner: isWinner,
        gpu_requested: entry.gpu_requested,
        gpu_observed: entry.gpu_observed,
        cpus_requested: entry.cpus_requested ?? null,
        memory_mib_requested: entry.memory_mib_requested ?? null,
        host_load_s: entry.host_load_s,
        host_eval_s: entry.host_eval_s,
        sandbox_wall_s: entry.sandbox_wall_s,
        cost_usd: entry.cost_usd,
        failed_items: entry.failed_items,
        final_score: entry.final_score,
        speed_score: entry.speed_score,
        cost_score: entry.cost_score,
        reported_quality: entry.quality_score,
        recomputed_quality_at_rule: null,
        recomputed_quality_at_threshold: null,
        quality_delta: null,
        verified: null,
        healthy_study_count: healthyStudyCount,
        healthy_any_label_flagged: null,
        healthy_or_referral_rate: null,
        collapsed_head_pairs: [],
        head_similarities: [],
        labels: {},
      };
    }

    const atRule = auditRoundEntry(evidence, entry);
    const atThreshold = thresholdDiffers
      ? auditRoundEntry(evidence, entry, evaluatedThreshold)
      : atRule;

    const labels: Record<string, AuditLabelSummary> = {};
    for (const lbl of selectedLabels) {
      const res = atThreshold.labels[lbl];
      if (res) {
        labels[lbl] = serializeLabelResult(res, includeRoc);
      }
    }

    const headSimilarities = atThreshold.headSimilarities.map(
      serializeHeadSimilarity
    );
    const collapsedHeadPairs = headSimilarities
      .filter((p) => p.flagged_collapse)
      .map((p) => `${p.label_a}<->${p.label_b}`);

    const verified =
      atRule.qualityDelta !== null
        ? atRule.qualityDelta <= AUDIT_VERIFY_TOLERANCE
        : null;

    return {
      entry_id: entry.entry_id,
      submission_id: entry.submission_id,
      sha256: entry.sha256,
      hotkey: entry.hotkey,
      role: entry.role,
      status: entry.status,
      reason_code: entry.reason_code,
      is_winner: isWinner,
      gpu_requested: entry.gpu_requested,
      gpu_observed: entry.gpu_observed,
      cpus_requested: entry.cpus_requested ?? null,
      memory_mib_requested: entry.memory_mib_requested ?? null,
      host_load_s: entry.host_load_s,
      host_eval_s: entry.host_eval_s,
      sandbox_wall_s: entry.sandbox_wall_s,
      cost_usd: entry.cost_usd,
      failed_items: entry.failed_items,
      final_score: entry.final_score,
      speed_score: entry.speed_score,
      cost_score: entry.cost_score,
      reported_quality: atRule.reportedQuality,
      recomputed_quality_at_rule: atRule.recomputedQuality,
      recomputed_quality_at_threshold: atThreshold.recomputedQuality,
      quality_delta: roundNum(atRule.qualityDelta, 8),
      verified,
      healthy_study_count: atThreshold.healthyStudyCount,
      healthy_any_label_flagged: atThreshold.healthyAnyLabelFlagged,
      healthy_or_referral_rate: roundNum(atThreshold.healthyOrReferralRate),
      collapsed_head_pairs: collapsedHeadPairs,
      head_similarities: headSimilarities,
      labels,
    };
  });

  return {
    campaign_id: evidence.campaign_id,
    round_id: evidence.round_id,
    round_ordinal: evidence.round_ordinal,
    status: evidence.status,
    seed_block: evidence.seed_block,
    manifest_hash: evidence.manifest_hash,
    started_at: evidence.started_at,
    settled_at: evidence.settled_at,
    items_count: evidence.items.length,
    healthy_study_count: healthyStudyCount,
    prediction_decimals: evidence.prediction_decimals,
    labels: evidence.labels,
    eligible_labels: evidence.eligible_labels,
    skipped_labels: evidence.skipped_labels,
    overtaken: evidence.overtaken,
    leader_submission_id: evidence.leader_submission_id,
    winner_submission_id: evidence.winner_submission_id,
    scoring_rule: {
      name: rule.name ?? null,
      metric: rule.metric,
      metric_aggregation:
        rule.metric_aggregation === "geometric" ? "geometric" : "arithmetic",
      label_aggregation:
        rule.label_aggregation === "geometric" ? "geometric" : "arithmetic",
      efficiency_scaling:
        rule.efficiency_scaling === "log_ratio" ? "log_ratio" : "linear",
      max_fpr: ruleMaxFpr,
      fbeta_beta: rule.fbeta?.beta ?? 2.0,
      rule_threshold: ruleThreshold,
      evaluated_threshold: evaluatedThreshold,
      target_prevalence: rule.fbeta?.target_prevalence ?? null,
      healthy_negative_weight: rule.healthy_negative_weight ?? null,
      min_crown_quality:
        typeof rule.min_crown_quality === "number" &&
        Number.isFinite(rule.min_crown_quality)
          ? rule.min_crown_quality
          : null,
      anchor_quality_margin:
        typeof rule.anchor_quality_margin === "number" &&
        Number.isFinite(rule.anchor_quality_margin)
          ? rule.anchor_quality_margin
          : null,
      overtake_epsilon: evidence.overtake_epsilon,
      min_overtake_pauroc_gain:
        evidence.min_overtake_pauroc_gain ??
        rule.min_overtake_pauroc_gain ??
        null,
      min_overtake_error_reduction:
        typeof rule.min_overtake_error_reduction === "number" &&
        Number.isFinite(rule.min_overtake_error_reduction) &&
        rule.min_overtake_error_reduction > 0
          ? rule.min_overtake_error_reduction
          : null,
      clinical_overtake_quality_only: Boolean(
        rule.clinical_overtake_quality_only
      ),
      require_non_regressing_quality: Boolean(
        rule.require_non_regressing_quality
      ),
      efficiency_overtake: rule.efficiency_overtake ?? null,
      weights: rule.weights,
    },
    entries,
  };
}

function fmtOptScore(v: number | null): string {
  return v !== null ? formatScore(v) : "—";
}

function fmtOptPct(v: number | null, decimals = 1): string {
  return v !== null ? formatPercent(v, decimals) : "—";
}

/**
 * Render a `RoundAuditSummary` as compact, LLM-friendly GitHub-Flavored Markdown.
 */
export function formatRoundAuditMarkdown(summary: RoundAuditSummary): string {
  const sr = summary.scoring_rule;
  const aucHeader =
    sr.max_fpr < 1 ? `pAUROC(${sr.max_fpr.toFixed(2)})` : "AUROC";
  const betaStr = Number.isInteger(sr.fbeta_beta)
    ? String(sr.fbeta_beta)
    : sr.fbeta_beta.toFixed(1);
  const customThreshold =
    Math.abs(sr.evaluated_threshold - sr.rule_threshold) > 1e-12;

  const lines: string[] = [];
  lines.push(
    `# RADiant Round ${summary.round_ordinal} Audit — ${summary.campaign_id}`
  );
  lines.push("");

  const metaParts: string[] = [
    `Round ID: ${summary.round_id}`,
    `Status: ${summary.status}`,
    `Studies: ${summary.items_count} (${summary.healthy_study_count} healthy)`,
    `Predictions: ${summary.prediction_decimals} decimals`,
  ];
  if (summary.settled_at) metaParts.push(`Settled: ${summary.settled_at}`);
  lines.push(`- **Round:** ${metaParts.join(" · ")}`);

  const ruleParts: string[] = [
    sr.name ?? sr.metric,
    `metric=${sr.metric_aggregation}`,
    `label=${sr.label_aggregation}`,
    ...(sr.efficiency_scaling === "log_ratio" ? ["efficiency=log_ratio"] : []),
    `${aucHeader}`,
    `F${betaStr} @ ${sr.evaluated_threshold.toFixed(2)}${customThreshold ? ` (rule: ${sr.rule_threshold.toFixed(2)})` : ""}`,
  ];
  if (sr.target_prevalence !== null) {
    ruleParts.push(`clinic prior=${formatPercent(sr.target_prevalence, 0)}`);
  }
  if (sr.healthy_negative_weight !== null) {
    ruleParts.push(
      `neg weights=${Math.round(sr.healthy_negative_weight * 100)}% healthy / ${Math.round((1 - sr.healthy_negative_weight) * 100)}% other-disease`
    );
  }
  if (sr.min_crown_quality !== null) {
    ruleParts.push(`crown floor>=${sr.min_crown_quality.toFixed(2)}`);
  }
  if (sr.anchor_quality_margin !== null) {
    ruleParts.push(
      `anchor margin=${formatAnchorMargin(sr.anchor_quality_margin)}`
    );
  }
  if (Number.isFinite(sr.overtake_epsilon) && sr.overtake_epsilon > 0) {
    ruleParts.push(
      `overtake ε=+${formatAnchorMargin(sr.overtake_epsilon * 100)}%`
    );
  }
  const isV2 = sr.name === "weighted_quality_speed_cost_v2";
  const hasPositivePaurocGain =
    sr.min_overtake_pauroc_gain !== null && sr.min_overtake_pauroc_gain > 0;
  if (hasPositivePaurocGain && sr.min_overtake_pauroc_gain !== null) {
    const aucMetricLabel = sr.max_fpr < 1 ? "pAUROC" : "AUROC";
    const capSuffix =
      sr.min_overtake_error_reduction !== null
        ? ` (capped at ${formatCompactPercent(sr.min_overtake_error_reduction)} error reduction, Δ>0)`
        : "";
    ruleParts.push(
      `min Δ${aucMetricLabel}>=+${formatAnchorMargin(sr.min_overtake_pauroc_gain)}${capSuffix}`
    );
  }
  if (isV2 && hasPositivePaurocGain && sr.clinical_overtake_quality_only) {
    ruleParts.push("Path-1 Q>leader.Q (quality-only)");
  } else if (sr.require_non_regressing_quality) {
    ruleParts.push("non-regressing Q");
  }
  if (sr.efficiency_overtake !== null) {
    const eo = sr.efficiency_overtake;
    const aucMetricLabel = sr.max_fpr < 1 ? "pAUROC" : "AUROC";
    const dropParts = [
      `ΔQ>=-${eo.max_quality_drop}`,
      `Δ${aucMetricLabel}>=-${eo.max_pauroc_drop}`,
    ];
    if (eo.max_label_pauroc_drop !== undefined) {
      dropParts.push(
        `per-label Δ${aucMetricLabel}>=-${eo.max_label_pauroc_drop}`
      );
    }
    if (eo.max_label_q_drop !== undefined) {
      dropParts.push(`per-label Δq>=-${eo.max_label_q_drop}`);
    }
    ruleParts.push(
      `efficiency overtake>=${eo.min_speedup_ratio}x speed/${eo.min_cost_reduction_ratio}x cost (${dropParts.join(", ")})`
    );
  }
  lines.push(`- **Scoring Rule:** ${ruleParts.join(" · ")}`);
  lines.push(
    `- **Eligible Labels:** ${summary.eligible_labels.length > 0 ? summary.eligible_labels.join(", ") : "none"}${summary.skipped_labels.length > 0 ? ` (skipped: ${summary.skipped_labels.join(", ")})` : ""}`
  );
  lines.push("");

  lines.push("## Entries Overview");
  lines.push("");
  lines.push(
    "| Entry | Sub | Role | Status | GPU | Final | Q (Rule) | Verified | Speed | Cost | Wall / USD | Healthy OR-FPR | Head Collapse |"
  );
  lines.push(
    "| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |"
  );

  for (const e of summary.entries) {
    const winnerTag = e.is_winner ? " ★" : "";
    const statusCell = e.reason_code
      ? `${e.status} (${e.reason_code})`
      : e.status;
    const verifiedCell =
      e.verified === true
        ? "yes"
        : e.verified === false
          ? `Δ=${e.quality_delta ?? "?"}`
          : "—";
    const wallUsd =
      e.sandbox_wall_s !== null || e.cost_usd !== null
        ? `${e.sandbox_wall_s !== null ? formatSeconds(e.sandbox_wall_s) : "—"} / ${e.cost_usd !== null ? formatUsd(e.cost_usd) : "—"}`
        : "—";
    const healthyOr =
      e.healthy_or_referral_rate !== null &&
      e.healthy_any_label_flagged !== null
        ? `${formatPercent(e.healthy_or_referral_rate)} (${e.healthy_any_label_flagged}/${e.healthy_study_count})`
        : "—";
    const collapseCell =
      e.status !== "scored"
        ? "—"
        : e.collapsed_head_pairs.length > 0
          ? `FLAGGED (${e.collapsed_head_pairs.join(", ")})`
          : "none";

    lines.push(
      `| ${e.entry_id}${winnerTag} | #${e.submission_id} | ${e.role} | ${statusCell} | ${formatRoundEntryGpu(e)} | ${fmtOptScore(e.final_score)} | ${fmtOptScore(e.recomputed_quality_at_rule)} | ${verifiedCell} | ${fmtOptScore(e.speed_score)} | ${fmtOptScore(e.cost_score)} | ${wallUsd} | ${healthyOr} | ${collapseCell} |`
    );
  }

  for (const e of summary.entries) {
    if (e.status !== "scored") continue;
    const labelList = Object.values(e.labels);
    if (labelList.length === 0) continue;

    lines.push("");
    lines.push(
      `## Entry ${e.entry_id} — Submission #${e.submission_id} (${e.role}${e.is_winner ? ", winner" : ""})`
    );
    lines.push("");
    lines.push(
      `- **Submission SHA-256:** \`${e.sha256}\` · **Hotkey:** \`${e.hotkey}\``
    );
    if (customThreshold) {
      lines.push(
        `- **Quality:** Rule (${sr.rule_threshold.toFixed(2)}) = ${fmtOptScore(e.recomputed_quality_at_rule)} · Evaluated (${sr.evaluated_threshold.toFixed(2)}) = ${fmtOptScore(e.recomputed_quality_at_threshold)}`
      );
    }
    lines.push("");

    const showClinicPpv = sr.target_prevalence !== null;
    const showOtherSpec = summary.labels.length > 1;
    const headers = [
      "Pathology",
      "Pos/Neg",
      aucHeader,
      "q(AUC)",
      `F${betaStr}`,
      `q(F${betaStr})`,
      "Label Q",
      "TP/FP/FN/TN",
      "Sens",
      sr.healthy_negative_weight !== null ? "W-Spec" : "Spec",
      ...(showClinicPpv
        ? [`Clinic PPV (${formatPercent(sr.target_prevalence!, 0)})`]
        : []),
      "Healthy Spec",
      ...(showOtherSpec ? ["Other-Dis Spec"] : []),
    ];
    lines.push(`| ${headers.join(" | ")} |`);
    lines.push(`| ${headers.map(() => ":---").join(" | ")} |`);

    for (const lbl of labelList) {
      const c = lbl.confusion;
      const nb = lbl.negatives_breakdown;
      const specVal =
        sr.healthy_negative_weight !== null
          ? c.weighted_specificity
          : c.specificity;
      const row = [
        lbl.is_eligible ? lbl.label : `${lbl.label} (excluded)`,
        `${lbl.positives}/${lbl.negatives}`,
        fmtOptScore(lbl.auroc),
        fmtOptScore(lbl.q_auroc),
        formatScore(lbl.fbeta),
        fmtOptScore(lbl.q_fbeta),
        fmtOptScore(lbl.q),
        `${c.tp}/${c.fp}/${c.fn}/${c.tn}`,
        formatPercent(c.recall),
        formatPercent(specVal),
        ...(showClinicPpv ? [fmtOptPct(c.clinic_ppv)] : []),
        nb.healthy_total > 0
          ? `${fmtOptPct(nb.healthy_specificity)} (${nb.healthy_fp}/${nb.healthy_total} FP)`
          : "—",
        ...(showOtherSpec
          ? [
              nb.other_disease_total > 0
                ? `${fmtOptPct(nb.other_disease_specificity)} (${nb.other_disease_fp}/${nb.other_disease_total} FP)`
                : "—",
            ]
          : []),
      ];
      lines.push(`| ${row.join(" | ")} |`);
    }

    const competingNotes: string[] = [];
    for (const lbl of labelList) {
      const comps = lbl.negatives_breakdown.competing_label_fps.filter(
        (c) => c.fp > 0
      );
      if (comps.length > 0) {
        const detail = comps
          .map(
            (c) =>
              `${c.label} ${c.fp}/${c.total} (${formatPercent(c.fp / c.total, 0)})`
          )
          .join(", ");
        competingNotes.push(`${lbl.label}: ${detail}`);
      }
    }
    if (competingNotes.length > 0) {
      lines.push("");
      lines.push(
        `- **False positives on competing pathologies (@ ${sr.evaluated_threshold.toFixed(2)}):** ${competingNotes.join(" · ")}`
      );
    }

    if (e.head_similarities.length > 0) {
      const pairSummary = e.head_similarities
        .map(
          (p) =>
            `${p.label_a}↔${p.label_b} (${formatPercent(p.exact_match_rate, 0)} eq, ${p.pearson_r !== null ? `r=${p.pearson_r.toFixed(2)}` : "const"}${p.flagged_collapse ? " [COLLAPSE]" : ""})`
        )
        .join(" · ");
      lines.push(`- **Head independence:** ${pairSummary}`);
    }
  }

  return `${lines.join("\n")}\n`;
}
