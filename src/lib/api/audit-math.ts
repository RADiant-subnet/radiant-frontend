import type {
  QualityCurve,
  RoundEvidence,
  RoundEvidenceEntry,
} from "@/lib/api/types";

/**
 * Exact TypeScript implementation of RADiant's validator scoring math
 * (`round/quality.py`, `campaign/models.py:quality_curve`, `round/score.py`)
 * for live in-browser audit verification on settled round evidence.
 */

export function qualityCurve(m: number, curve: QualityCurve): number {
  const { chance: m0, knee: k, knee_value: qk, curvature: p } = curve;
  const alpha = curve.lower_curvature ?? 1.0;
  if (m <= m0) return 0;
  if (m <= k) {
    if (alpha === 1.0) return (qk * (m - m0)) / (k - m0);
    return qk * ((m - m0) / (k - m0)) ** alpha;
  }
  const clamped = Math.min(m, 1);
  return qk + (1 - qk) * (1 - (1 - (clamped - k) / (1 - k)) ** p);
}

/** Exact binary ROC-AUC (or McClish-standardized partial AUROC when `maxFpr < 1.0`). */
export function binaryAuroc(
  yTrue: readonly (0 | 1)[],
  yScore: readonly number[],
  maxFpr = 1.0
): number | null {
  const n = yTrue.length;
  if (n === 0 || n !== yScore.length) return null;
  if (!Number.isFinite(maxFpr) || maxFpr <= 0 || maxFpr > 1) return null;
  let nPos = 0;
  for (const y of yTrue) if (y) nPos += 1;
  const nNeg = n - nPos;
  if (nPos === 0 || nNeg === 0) return null;

  if (maxFpr === 1.0) {
    const order = Array.from({ length: n }, (_, i) => i).sort(
      (a, b) => yScore[a] - yScore[b]
    );
    const ranks = new Array<number>(n).fill(0);
    let i = 0;
    while (i < n) {
      let j = i;
      const val = yScore[order[i]];
      while (j + 1 < n && yScore[order[j + 1]] === val) j += 1;
      const avgRank = 0.5 * (i + j) + 1;
      for (let k = i; k <= j; k += 1) {
        ranks[order[k]] = avgRank;
      }
      i = j + 1;
    }

    let sumPosRanks = 0;
    for (let idx = 0; idx < n; idx += 1) {
      if (yTrue[idx]) sumPosRanks += ranks[idx];
    }
    const uStat = sumPosRanks - (nPos * (nPos + 1)) / 2;
    return uStat / (nPos * nNeg);
  }

  const orderDesc = Array.from({ length: n }, (_, i) => i).sort(
    (a, b) => yScore[b] - yScore[a]
  );
  let tp = 0;
  let fp = 0;
  let prevFpr = 0;
  let prevTpr = 0;
  let area = 0;
  let i = 0;
  while (i < n) {
    let j = i;
    const val = yScore[orderDesc[i]];
    while (j + 1 < n && yScore[orderDesc[j + 1]] === val) j += 1;
    for (let k = i; k <= j; k += 1) {
      if (yTrue[orderDesc[k]]) tp += 1;
      else fp += 1;
    }
    const fpr = fp / nNeg;
    const tpr = tp / nPos;
    if (fpr <= maxFpr) {
      area += 0.5 * (prevTpr + tpr) * (fpr - prevFpr);
      prevFpr = fpr;
      prevTpr = tpr;
      if (fpr === maxFpr) break;
    } else {
      const frac = (maxFpr - prevFpr) / (fpr - prevFpr);
      const interpTpr = prevTpr + frac * (tpr - prevTpr);
      area += 0.5 * (prevTpr + interpTpr) * (maxFpr - prevFpr);
      break;
    }
    i = j + 1;
  }

  const minArea = 0.5 * maxFpr * maxFpr;
  const maxArea = maxFpr;
  return 0.5 * (1 + (area - minArea) / (maxArea - minArea));
}

export type ConfusionMatrix = {
  tp: number;
  fp: number;
  fn: number;
  tn: number;
  precision: number;
  recall: number;
  specificity: number;
  fbeta: number;
};

export function confusionAtThreshold(
  yTrue: readonly (0 | 1)[],
  yScore: readonly number[],
  threshold: number,
  beta = 2.0
): ConfusionMatrix {
  let tp = 0;
  let fp = 0;
  let fn = 0;
  let tn = 0;
  for (let i = 0; i < yTrue.length; i += 1) {
    const pred = yScore[i] >= threshold;
    if (yTrue[i] && pred) tp += 1;
    else if (!yTrue[i] && pred) fp += 1;
    else if (yTrue[i] && !pred) fn += 1;
    else tn += 1;
  }
  const b2 = beta * beta;
  const denom = (1 + b2) * tp + b2 * fn + fp;
  const fbeta = tp > 0 && denom > 0 ? ((1 + b2) * tp) / denom : 0;
  const precision = tp + fp > 0 ? tp / (tp + fp) : 0;
  const recall = tp + fn > 0 ? tp / (tp + fn) : 0;
  const specificity = tn + fp > 0 ? tn / (tn + fp) : 0;
  return { tp, fp, fn, tn, precision, recall, specificity, fbeta };
}

export function fbetaChanceBaseline(
  positives: number,
  negatives: number,
  beta = 2.0
): number | null {
  if (positives <= 0 || negatives <= 0) return null;
  const b2 = beta * beta;
  const num = (1 + b2) * positives;
  return num / (num + negatives);
}

export function chanceAdjustedFbeta(
  rawFbeta: number,
  positives: number,
  negatives: number,
  beta = 2.0
): number | null {
  const c0 = fbetaChanceBaseline(positives, negatives, beta);
  if (c0 === null) return null;
  if (c0 >= 1) return 0;
  return Math.max(0, Math.min(1, (rawFbeta - c0) / (1 - c0)));
}

export type RocPoint = { fpr: number; tpr: number; threshold: number };

export function computeRocCurve(
  yTrue: readonly (0 | 1)[],
  yScore: readonly number[]
): RocPoint[] {
  let totalPos = 0;
  for (const y of yTrue) if (y) totalPos += 1;
  const totalNeg = yTrue.length - totalPos;
  if (totalPos === 0 || totalNeg === 0) return [];

  const paired = yTrue
    .map((y, idx) => ({ y, score: yScore[idx] }))
    .sort((a, b) => b.score - a.score);

  const points: RocPoint[] = [{ fpr: 0, tpr: 0, threshold: 1.01 }];
  let tp = 0;
  let fp = 0;
  let i = 0;
  while (i < paired.length) {
    const thr = paired[i].score;
    while (i < paired.length && paired[i].score === thr) {
      if (paired[i].y) tp += 1;
      else fp += 1;
      i += 1;
    }
    points.push({
      fpr: fp / totalNeg,
      tpr: tp / totalPos,
      threshold: thr,
    });
  }
  return points;
}

export type LabelAuditResult = {
  label: string;
  positives: number;
  negatives: number;
  auroc: number | null;
  qAuroc: number | null;
  fbeta: number;
  adjustedFbeta: number | null;
  qFbeta: number | null;
  q: number | null;
  confusion: ConfusionMatrix;
  roc: RocPoint[];
};

export type EntryAuditResult = {
  entryId: number;
  submissionId: number;
  recomputedQuality: number | null;
  reportedQuality: number | null;
  qualityDelta: number | null;
  labels: Record<string, LabelAuditResult>;
};

export function auditRoundEntry(
  evidence: RoundEvidence,
  entry: RoundEvidenceEntry,
  thresholdOverride?: number
): EntryAuditResult {
  const rule = evidence.scoring_rule;
  const aurocWeight = rule.auroc?.weight ?? 0.8;
  const aurocCurve: QualityCurve = rule.auroc?.curve ?? {
    chance: 0.5,
    knee: 0.8,
    knee_value: 0.8,
    curvature: 2.0,
  };
  const fbetaWeight = rule.fbeta?.weight ?? 0.2;
  const beta = rule.fbeta?.beta ?? 2.0;
  const threshold = thresholdOverride ?? rule.fbeta?.threshold ?? 0.5;
  const fbetaCurve: QualityCurve = rule.fbeta?.curve ?? {
    chance: 0.0,
    knee: 0.6,
    knee_value: 0.8,
    curvature: 2.0,
  };

  const results: Record<string, LabelAuditResult> = {};
  const labelAggregation = rule.label_aggregation ?? "arithmetic";
  const usedTerms: Array<{ w: number; q: number }> = [];
  let weightedSum = 0;
  let weightTotal = 0;

  for (const label of evidence.labels) {
    const yTrue: (0 | 1)[] = [];
    const yScore: number[] = [];

    for (const item of evidence.items) {
      const truth = item.labels[label] ? 1 : 0;
      yTrue.push(truth);
      const predObj = entry.predictions[item.opaque_item_id];
      if (!predObj || typeof predObj[label] !== "number") {
        // Failed/missing items are scored maximally wrong.
        yScore.push(truth ? 0.0 : 1.0);
      } else {
        yScore.push(predObj[label]);
      }
    }

    const positives = yTrue.reduce<number>((acc, y) => acc + y, 0);
    const negatives = yTrue.length - positives;
    const maxFpr =
      rule.metric === "auroc"
        ? (rule.max_fpr ?? 1.0)
        : (rule.auroc?.max_fpr ?? 1.0);
    const auroc = binaryAuroc(yTrue, yScore, maxFpr);
    const confusion = confusionAtThreshold(yTrue, yScore, threshold, beta);
    const adjustedFbeta = chanceAdjustedFbeta(
      confusion.fbeta,
      positives,
      negatives,
      beta
    );
    const qAuroc = auroc === null ? null : qualityCurve(auroc, aurocCurve);
    const qFbeta =
      adjustedFbeta === null ? null : qualityCurve(adjustedFbeta, fbetaCurve);

    let q: number | null = null;
    if (rule.metric === "auroc" && qAuroc !== null) {
      q = qAuroc;
    } else if (rule.metric === "fbeta" && qFbeta !== null) {
      q = qFbeta;
    } else if (qAuroc !== null && qFbeta !== null) {
      q = aurocWeight * qAuroc + fbetaWeight * qFbeta;
    }

    const isEligible =
      evidence.eligible_labels.length === 0 ||
      evidence.eligible_labels.includes(label);
    if (isEligible && q !== null) {
      const w = rule.label_weights?.[label] ?? 1.0;
      weightedSum += w * q;
      weightTotal += w;
      usedTerms.push({ w, q });
    }

    results[label] = {
      label,
      positives,
      negatives,
      auroc,
      qAuroc,
      fbeta: confusion.fbeta,
      adjustedFbeta,
      qFbeta,
      q,
      confusion,
      roc: computeRocCurve(yTrue, yScore),
    };
  }

  let rawQuality: number | null = null;
  if (entry.status === "scored" && weightTotal > 0) {
    if (labelAggregation === "geometric") {
      if (usedTerms.some((t) => t.q <= 0)) {
        rawQuality = 0;
      } else {
        const logSum = usedTerms.reduce((acc, t) => acc + t.w * Math.log(t.q), 0);
        rawQuality = Math.max(0, Math.min(1, Math.exp(logSum / weightTotal)));
      }
    } else {
      rawQuality = weightedSum / weightTotal;
    }
  }
  const recomputedQuality =
    rawQuality !== null ? Number(rawQuality.toFixed(6)) : null;
  const reportedQuality = entry.quality_score;
  const qualityDelta =
    recomputedQuality !== null && reportedQuality !== null
      ? Math.abs(recomputedQuality - reportedQuality)
      : null;

  return {
    entryId: entry.entry_id,
    submissionId: entry.submission_id,
    recomputedQuality,
    reportedQuality,
    qualityDelta,
    labels: results,
  };
}
