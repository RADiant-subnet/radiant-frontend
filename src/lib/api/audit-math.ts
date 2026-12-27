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

/**
 * Build per-study weights stratifying negative mass between campaign-negative
 * (all-zero) scans and other-disease scans, matching `round/quality.py:stratified_negative_weights`.
 *
 * Returns `null` (unweighted) when `healthyNegativeWeight` is omitted or when
 * only one negative stratum is present.
 */
export function stratifiedNegativeWeights(
  yTrue: readonly (0 | 1)[],
  isCampaignNegative: readonly boolean[],
  healthyNegativeWeight?: number | null
): number[] | null {
  if (healthyNegativeWeight === undefined || healthyNegativeWeight === null) {
    return null;
  }
  if (
    !Number.isFinite(healthyNegativeWeight) ||
    healthyNegativeWeight <= 0 ||
    healthyNegativeWeight >= 1
  ) {
    return null;
  }
  if (yTrue.length !== isCampaignNegative.length) return null;

  let nHealthy = 0;
  let nOther = 0;
  for (let i = 0; i < yTrue.length; i += 1) {
    if (!yTrue[i]) {
      if (isCampaignNegative[i]) nHealthy += 1;
      else nOther += 1;
    }
  }
  if (nHealthy === 0 || nOther === 0) return null;

  const nNeg = nHealthy + nOther;
  const wHealthy = (nNeg * healthyNegativeWeight) / nHealthy;
  const wOther = (nNeg * (1 - healthyNegativeWeight)) / nOther;
  return yTrue.map((y, idx) =>
    y ? 1.0 : isCampaignNegative[idx] ? wHealthy : wOther
  );
}

/**
 * Exact binary ROC-AUC (or McClish-standardized weighted partial AUROC when
 * `maxFpr < 1.0` or `sampleWeight` is supplied), matching `round/quality.py:binary_auroc`.
 */
export function binaryAuroc(
  yTrue: readonly (0 | 1)[],
  yScore: readonly number[],
  maxFpr = 1.0,
  sampleWeight?: readonly number[] | null
): number | null {
  const n = yTrue.length;
  if (n === 0 || n !== yScore.length) return null;
  if (!Number.isFinite(maxFpr) || maxFpr <= 0 || maxFpr > 1) return null;
  if (sampleWeight !== undefined && sampleWeight !== null) {
    if (sampleWeight.length !== n) return null;
    for (const w of sampleWeight) {
      if (!Number.isFinite(w) || w < 0) return null;
    }
  }
  const weights =
    sampleWeight !== undefined && sampleWeight !== null ? sampleWeight : null;

  if (weights === null && maxFpr === 1.0) {
    let nPos = 0;
    for (const y of yTrue) if (y) nPos += 1;
    const nNeg = n - nPos;
    if (nPos === 0 || nNeg === 0) return null;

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

  let totalPosW = 0;
  let totalNegW = 0;
  for (let i = 0; i < n; i += 1) {
    const w = weights === null ? 1.0 : weights[i];
    if (yTrue[i]) totalPosW += w;
    else totalNegW += w;
  }
  if (totalPosW <= 0 || totalNegW <= 0) return null;

  const orderDesc = Array.from({ length: n }, (_, i) => i).sort(
    (a, b) => yScore[b] - yScore[a]
  );
  let tpW = 0;
  let fpW = 0;
  let prevFpr = 0;
  let prevTpr = 0;
  let area = 0;
  let i = 0;
  while (i < n) {
    let j = i;
    const val = yScore[orderDesc[i]];
    while (j + 1 < n && yScore[orderDesc[j + 1]] === val) j += 1;
    for (let k = i; k <= j; k += 1) {
      const idx = orderDesc[k];
      const w = weights === null ? 1.0 : weights[idx];
      if (yTrue[idx]) tpW += w;
      else fpW += w;
    }
    const fpr = Math.min(1, fpW / totalNegW);
    const tpr = Math.min(1, tpW / totalPosW);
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

  if (maxFpr === 1.0) return area;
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
  weightedFpr: number;
  weightedSpecificity: number;
  clinicPpv: number | null;
  fbeta: number;
};

export type FbetaOptions = {
  sampleWeight?: readonly number[] | null;
  targetPrevalence?: number | null;
};

export function confusionAtThreshold(
  yTrue: readonly (0 | 1)[],
  yScore: readonly number[],
  threshold: number,
  beta = 2.0,
  options?: FbetaOptions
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
  const precision = tp + fp > 0 ? tp / (tp + fp) : 0;
  const recall = tp + fn > 0 ? tp / (tp + fn) : 0;
  const specificity = tn + fp > 0 ? tn / (tn + fp) : 0;

  const weights =
    options?.sampleWeight !== undefined && options?.sampleWeight !== null
      ? options.sampleWeight
      : null;
  const targetPrevalence =
    options?.targetPrevalence !== undefined &&
    options?.targetPrevalence !== null
      ? options.targetPrevalence
      : null;

  let weightedFpr = tn + fp > 0 ? fp / (tn + fp) : 0;
  let weightedTpr = recall;
  if (weights !== null) {
    let posW = 0;
    let negW = 0;
    let tpW = 0;
    let fpW = 0;
    for (let i = 0; i < yTrue.length; i += 1) {
      const w = weights[i];
      if (yTrue[i]) {
        posW += w;
        if (yScore[i] >= threshold) tpW += w;
      } else {
        negW += w;
        if (yScore[i] >= threshold) fpW += w;
      }
    }
    weightedTpr = posW > 0 ? tpW / posW : 0;
    weightedFpr = negW > 0 ? fpW / negW : 0;
  }
  const weightedSpecificity = 1 - weightedFpr;

  let clinicPpv: number | null = null;
  if (
    targetPrevalence !== null &&
    Number.isFinite(targetPrevalence) &&
    targetPrevalence > 0 &&
    targetPrevalence < 1
  ) {
    const ppvNum = targetPrevalence * weightedTpr;
    const ppvDenom = ppvNum + (1 - targetPrevalence) * weightedFpr;
    clinicPpv = ppvDenom > 0 ? ppvNum / ppvDenom : 0;
  }

  const b2 = beta * beta;
  let fbeta = 0;
  if (weights === null && targetPrevalence === null) {
    const denom = (1 + b2) * tp + b2 * fn + fp;
    fbeta = tp > 0 && denom > 0 ? ((1 + b2) * tp) / denom : 0;
  } else {
    let posW = 0;
    let negW = 0;
    let tpW = 0;
    let fpW = 0;
    for (let i = 0; i < yTrue.length; i += 1) {
      const w = weights === null ? 1.0 : weights[i];
      if (yTrue[i]) {
        posW += w;
        if (yScore[i] >= threshold) tpW += w;
      } else {
        negW += w;
        if (yScore[i] >= threshold) fpW += w;
      }
    }
    if (posW > 0 && negW > 0) {
      const tpr = tpW / posW;
      const fpr = fpW / negW;
      if (tpr > 0) {
        if (targetPrevalence !== null) {
          const num = (1 + b2) * targetPrevalence * tpr;
          const denom =
            b2 * targetPrevalence +
            targetPrevalence * tpr +
            (1 - targetPrevalence) * fpr;
          fbeta = denom > 0 ? num / denom : 0;
        } else {
          const negToPos = negW / posW;
          const denom = b2 + tpr + negToPos * fpr;
          fbeta = denom > 0 ? ((1 + b2) * tpr) / denom : 0;
        }
      }
    }
  }

  return {
    tp,
    fp,
    fn,
    tn,
    precision,
    recall,
    specificity,
    weightedFpr,
    weightedSpecificity,
    clinicPpv,
    fbeta,
  };
}

export function fbetaChanceBaseline(
  positives: number,
  negatives: number,
  beta = 2.0,
  targetPrevalence?: number | null
): number | null {
  if (positives <= 0 || negatives <= 0) return null;
  const b2 = beta * beta;
  if (targetPrevalence !== undefined && targetPrevalence !== null) {
    if (
      !Number.isFinite(targetPrevalence) ||
      targetPrevalence <= 0 ||
      targetPrevalence >= 1
    ) {
      return null;
    }
    const num = (1 + b2) * targetPrevalence;
    return num / (num + (1 - targetPrevalence));
  }
  const num = (1 + b2) * positives;
  return num / (num + negatives);
}

export function chanceAdjustedFbeta(
  rawFbeta: number,
  positives: number,
  negatives: number,
  beta = 2.0,
  targetPrevalence?: number | null
): number | null {
  const c0 = fbetaChanceBaseline(positives, negatives, beta, targetPrevalence);
  if (c0 === null) return null;
  const b2 = beta * beta;
  const oneMinusC0 =
    targetPrevalence !== undefined && targetPrevalence !== null
      ? (1 - targetPrevalence) /
        ((1 + b2) * targetPrevalence + (1 - targetPrevalence))
      : negatives / ((1 + b2) * positives + negatives);
  const tol = Math.min(1e-12, 0.25 * oneMinusC0);
  if (rawFbeta <= c0 + tol) return 0;
  if (rawFbeta >= 1 || oneMinusC0 <= 0) return 1;
  return Math.min(1, (rawFbeta - c0) / oneMinusC0);
}

export type RocPoint = { fpr: number; tpr: number; threshold: number };

export function computeRocCurve(
  yTrue: readonly (0 | 1)[],
  yScore: readonly number[],
  sampleWeight?: readonly number[] | null
): RocPoint[] {
  const weights =
    sampleWeight !== undefined && sampleWeight !== null ? sampleWeight : null;
  let totalPosW = 0;
  let totalNegW = 0;
  for (let i = 0; i < yTrue.length; i += 1) {
    const w = weights === null ? 1.0 : weights[i];
    if (yTrue[i]) totalPosW += w;
    else totalNegW += w;
  }
  if (totalPosW <= 0 || totalNegW <= 0) return [];

  const paired = yTrue
    .map((y, idx) => ({
      y,
      score: yScore[idx],
      w: weights === null ? 1.0 : weights[idx],
    }))
    .sort((a, b) => b.score - a.score);

  const points: RocPoint[] = [{ fpr: 0, tpr: 0, threshold: 1.01 }];
  let tpW = 0;
  let fpW = 0;
  let i = 0;
  while (i < paired.length) {
    const thr = paired[i].score;
    while (i < paired.length && paired[i].score === thr) {
      if (paired[i].y) tpW += paired[i].w;
      else fpW += paired[i].w;
      i += 1;
    }
    points.push({
      fpr: Math.min(1, fpW / totalNegW),
      tpr: Math.min(1, tpW / totalPosW),
      threshold: thr,
    });
  }
  return points;
}

export type CompetingLabelFp = {
  label: string;
  total: number;
  fp: number;
};

export type NegativeStratification = {
  healthyTotal: number;
  healthyFp: number;
  healthySpecificity: number | null;
  otherDiseaseTotal: number;
  otherDiseaseFp: number;
  otherDiseaseSpecificity: number | null;
  competingLabelFps: CompetingLabelFp[];
};

export type LabelPairSimilarity = {
  labelA: string;
  labelB: string;
  exactMatchCount: number;
  totalItems: number;
  exactMatchRate: number;
  maxAbsDiff: number;
  pearsonR: number | null;
  flaggedCollapse: boolean;
};

export function computeHeadSimilarities(
  labels: readonly string[],
  scoresByLabel: Readonly<Record<string, readonly (number | null)[]>>
): LabelPairSimilarity[] {
  const pairs: LabelPairSimilarity[] = [];
  for (let i = 0; i < labels.length; i += 1) {
    for (let j = i + 1; j < labels.length; j += 1) {
      const labelA = labels[i];
      const labelB = labels[j];
      const arrA = scoresByLabel[labelA] ?? [];
      const arrB = scoresByLabel[labelB] ?? [];
      const n = Math.min(arrA.length, arrB.length);
      const xs: number[] = [];
      const ys: number[] = [];
      let exactMatchCount = 0;
      let maxAbsDiff = 0;

      for (let k = 0; k < n; k += 1) {
        const a = arrA[k];
        const b = arrB[k];
        if (
          a === null ||
          b === null ||
          !Number.isFinite(a) ||
          !Number.isFinite(b)
        ) {
          continue;
        }
        xs.push(a);
        ys.push(b);
        const diff = Math.abs(a - b);
        if (diff <= 1e-9) exactMatchCount += 1;
        if (diff > maxAbsDiff) maxAbsDiff = diff;
      }

      const totalItems = xs.length;
      if (totalItems === 0) continue;

      const exactMatchRate = exactMatchCount / totalItems;
      const meanX = xs.reduce((acc, v) => acc + v, 0) / totalItems;
      const meanY = ys.reduce((acc, v) => acc + v, 0) / totalItems;
      let cov = 0;
      let varX = 0;
      let varY = 0;
      for (let k = 0; k < totalItems; k += 1) {
        const dx = xs[k] - meanX;
        const dy = ys[k] - meanY;
        cov += dx * dy;
        varX += dx * dx;
        varY += dy * dy;
      }
      const denom = Math.sqrt(varX * varY);
      const pearsonR =
        denom > 1e-12 ? Math.max(-1, Math.min(1, cov / denom)) : null;

      const flaggedCollapse =
        exactMatchRate >= 0.95 || (pearsonR !== null && pearsonR >= 0.98);

      pairs.push({
        labelA,
        labelB,
        exactMatchCount,
        totalItems,
        exactMatchRate,
        maxAbsDiff,
        pearsonR,
        flaggedCollapse,
      });
    }
  }
  return pairs;
}

export type LabelAuditResult = {
  label: string;
  isEligible: boolean;
  positives: number;
  negatives: number;
  maxFpr: number;
  healthyNegativeWeight: number | null;
  targetPrevalence: number | null;
  auroc: number | null;
  qAuroc: number | null;
  fbeta: number;
  adjustedFbeta: number | null;
  qFbeta: number | null;
  q: number | null;
  confusion: ConfusionMatrix;
  negativesBreakdown: NegativeStratification;
  roc: RocPoint[];
};

export type EfficiencyScaling = "linear" | "log_ratio";

/**
 * Mirror `round/score.py:_efficiency_score`: map an entry's wall time or cost
 * relative to the round anchor into `[0, 1]`.
 */
export function efficiencyScore(
  value: number,
  anchor: number | null,
  scaling: EfficiencyScaling = "linear"
): number {
  if (
    anchor === null ||
    !Number.isFinite(value) ||
    !Number.isFinite(anchor) ||
    value <= 0 ||
    anchor <= 0
  ) {
    return 1.0;
  }
  if (scaling === "log_ratio") {
    const ratio = value / anchor;
    if (ratio <= 1.0) return 1.0;
    return Math.max(0, Math.min(1, 1.0 / (1.0 + Math.log(ratio))));
  }
  return Math.max(0, Math.min(1, anchor / value));
}

export type RecomputedCompositeScore = {
  entryId: number;
  submissionId: number;
  quality: number;
  speed: number;
  cost: number;
  finalScore: number;
};

function entryAurocStats(entry: RoundEvidenceEntry): {
  meanAuroc: number | null;
  labelAurocs: Record<string, number> | null;
  labelQualities: Record<string, number> | null;
} {
  const plm = entry.per_label_metrics;
  if (!plm) {
    return { meanAuroc: null, labelAurocs: null, labelQualities: null };
  }
  let wSum = 0;
  let vSum = 0;
  const labelAurocs: Record<string, number> = {};
  const labelQualities: Record<string, number> = {};
  for (const [label, rec] of Object.entries(plm)) {
    if (!rec || !rec.included) continue;
    const rawAuc =
      typeof rec.auroc === "number"
        ? rec.auroc
        : rec.metric === "auroc" && typeof rec.raw_metric === "number"
          ? rec.raw_metric
          : null;
    if (rawAuc !== null && Number.isFinite(rawAuc)) {
      labelAurocs[label] = rawAuc;
      const w =
        typeof rec.weight === "number" &&
        Number.isFinite(rec.weight) &&
        rec.weight > 0
          ? rec.weight
          : 1.0;
      vSum += w * rawAuc;
      wSum += w;
    }
    if (typeof rec.q === "number" && Number.isFinite(rec.q)) {
      labelQualities[label] = rec.q;
    }
  }
  return {
    meanAuroc: wSum > 0 ? vSum / wSum : null,
    labelAurocs: Object.keys(labelAurocs).length > 0 ? labelAurocs : null,
    labelQualities:
      Object.keys(labelQualities).length > 0 ? labelQualities : null,
  };
}

function passesOvertakeGateForAnchor(
  candidate: RoundEvidenceEntry,
  leader: RoundEvidenceEntry,
  candidateQuality: number,
  leaderQuality: number,
  minPaurocGain: number,
  minErrorReduction: number | null,
  clinicalQualityOnly: boolean,
  requireNonRegressingQ: boolean,
  efficiencyOvertake: RoundEvidence["scoring_rule"]["efficiency_overtake"]
): boolean {
  const enforcePaurocGain = minPaurocGain > 0;
  if (!enforcePaurocGain && !requireNonRegressingQ) return true;

  const lStats = entryAurocStats(leader);
  const cStats = entryAurocStats(candidate);
  const deltaAuroc =
    cStats.meanAuroc !== null && lStats.meanAuroc !== null
      ? cStats.meanAuroc - lStats.meanAuroc
      : null;

  let effectivePaurocGain = minPaurocGain;
  if (
    enforcePaurocGain &&
    minErrorReduction !== null &&
    minErrorReduction > 0 &&
    lStats.meanAuroc !== null
  ) {
    const errRed = Math.max(0, Math.min(1, minErrorReduction));
    const headroom = Math.max(0, 1 - lStats.meanAuroc);
    effectivePaurocGain = Math.min(minPaurocGain, errRed * headroom);
  }

  // Path 1: Clinical Upgrade (fail-closed if meanAuroc is missing when required).
  // When clinicalQualityOnly is enabled, require strict Q > leader.Q here so an
  // equal-Q candidate falls through to Path 2 (and cannot spoil anchorPool).
  const clinicalQOnly = clinicalQualityOnly && enforcePaurocGain;
  const qOk = clinicalQOnly
    ? candidateQuality > leaderQuality + 1e-9
    : !requireNonRegressingQ || candidateQuality >= leaderQuality - 1e-9;
  const paurocOk =
    !enforcePaurocGain ||
    (deltaAuroc !== null &&
      deltaAuroc > 0 &&
      deltaAuroc >= effectivePaurocGain - 1e-9);
  if (qOk && paurocOk) return true;

  // Path 2: Quantization / Inference Efficiency Upgrade (when configured).
  if (efficiencyOvertake) {
    const minSpeedup = efficiencyOvertake.min_speedup_ratio;
    const minCostRed = efficiencyOvertake.min_cost_reduction_ratio;
    const maxQDrop = Math.max(0, efficiencyOvertake.max_quality_drop ?? 0);
    const maxPaurocDrop = Math.max(0, efficiencyOvertake.max_pauroc_drop ?? 0);
    const hasAnyAuroc =
      enforcePaurocGain ||
      lStats.meanAuroc !== null ||
      cStats.meanAuroc !== null;
    const effQOk = candidateQuality >= leaderQuality - maxQDrop - 1e-9;
    const effPaurocOk =
      (deltaAuroc === null && !hasAnyAuroc) ||
      (deltaAuroc !== null && deltaAuroc >= -maxPaurocDrop - 1e-9);

    let effLblQOk = true;
    if (typeof efficiencyOvertake.max_label_q_drop === "number") {
      const maxLblQDrop = Math.max(0, efficiencyOvertake.max_label_q_drop);
      const lQs = lStats.labelQualities;
      const cQs = cStats.labelQualities;
      if (!lQs || !cQs) {
        effLblQOk = false;
      } else {
        effLblQOk = Object.entries(lQs).every(
          ([lbl, lq]) =>
            typeof cQs[lbl] === "number" && cQs[lbl] >= lq - maxLblQDrop - 1e-9
        );
      }
    }

    let effLblPaurocOk = true;
    if (typeof efficiencyOvertake.max_label_pauroc_drop === "number") {
      const maxLblPaurocDrop = Math.max(
        0,
        efficiencyOvertake.max_label_pauroc_drop
      );
      const lAucs = lStats.labelAurocs;
      const cAucs = cStats.labelAurocs;
      if (lAucs === null && cAucs === null && !hasAnyAuroc) {
        effLblPaurocOk = true;
      } else if (!lAucs || !cAucs) {
        effLblPaurocOk = false;
      } else {
        effLblPaurocOk = Object.entries(lAucs).every(
          ([lbl, lauc]) =>
            typeof cAucs[lbl] === "number" &&
            cAucs[lbl] >= lauc - maxLblPaurocDrop - 1e-9
        );
      }
    }

    if (effQOk && effPaurocOk && effLblQOk && effLblPaurocOk) {
      const lWall = leader.sandbox_wall_s ?? 0;
      const cWall = candidate.sandbox_wall_s ?? 0;
      const lCost = leader.cost_usd ?? 0;
      const cCost = candidate.cost_usd ?? 0;
      const speedupOk =
        lWall > 0 && cWall > 0 && cWall <= lWall / minSpeedup + 1e-9;
      const costOk =
        lCost > 0 && cCost > 0 && cCost <= lCost / minCostRed + 1e-9;
      if (speedupOk || costOk) return true;
    }
  }
  return false;
}

/**
 * Mirror `round/score.py:score_round_entries` for a settled round's evidence,
 * supporting both `v1` and quality-gated `v2` as well as `linear` and
 * concave `log_ratio` efficiency scaling.
 */
export function recomputeRoundCompositeScores(
  evidence: RoundEvidence,
  qualitiesByEntryId?: ReadonlyMap<number, number>
): Record<number, RecomputedCompositeScore> {
  const rule = evidence.scoring_rule;
  const isV2 = rule.name === "weighted_quality_speed_cost_v2";
  const effScaling: EfficiencyScaling =
    rule.efficiency_scaling === "log_ratio" ? "log_ratio" : "linear";
  const minCrownQ =
    isV2 &&
    typeof rule.min_crown_quality === "number" &&
    Number.isFinite(rule.min_crown_quality)
      ? Math.max(0, rule.min_crown_quality)
      : 0;
  const anchorMargin =
    isV2 &&
    typeof rule.anchor_quality_margin === "number" &&
    Number.isFinite(rule.anchor_quality_margin)
      ? Math.max(0, Math.min(1, rule.anchor_quality_margin))
      : null;
  const minPaurocGain =
    typeof rule.min_overtake_pauroc_gain === "number" &&
    Number.isFinite(rule.min_overtake_pauroc_gain)
      ? Math.max(0, rule.min_overtake_pauroc_gain)
      : 0;
  const minErrRed =
    typeof rule.min_overtake_error_reduction === "number" &&
    Number.isFinite(rule.min_overtake_error_reduction) &&
    rule.min_overtake_error_reduction > 0
      ? Math.min(1, rule.min_overtake_error_reduction)
      : null;
  const clinicalQOnly = isV2 && Boolean(rule.clinical_overtake_quality_only);
  const reqNonReg = Boolean(rule.require_non_regressing_quality);
  const wq = rule.weights.quality;
  const ws = rule.weights.speed;
  const wc = rule.weights.cost;

  const qualityOf = (entry: RoundEvidenceEntry): number => {
    const q =
      qualitiesByEntryId?.get(entry.entry_id) ?? entry.quality_score ?? 0;
    return Math.max(0, Math.min(1, Number.isFinite(q) ? q : 0));
  };

  const survivors = evidence.entries.filter((e) => e.status === "scored");
  let anchorPool: RoundEvidenceEntry[];
  if (isV2 && (minCrownQ > 0 || anchorMargin !== null)) {
    const qualified = survivors.filter((e) => qualityOf(e) >= minCrownQ);
    if (qualified.length > 0 && anchorMargin !== null) {
      const leaderQEntry = qualified.find((e) => e.role === "leader");
      const refQ =
        leaderQEntry !== undefined
          ? qualityOf(leaderQEntry)
          : Math.max(...qualified.map((e) => qualityOf(e)));
      const anchorFloor = Math.max(minCrownQ, refQ - anchorMargin);
      let competitive = qualified.filter(
        (e) => qualityOf(e) >= anchorFloor - 1e-12
      );
      // P1-3 anti-spoiler parity with round/score.py: exclude overtake-ineligible
      // challengers from anchoring round-wide min_t/min_c against an active leader.
      if (leaderQEntry !== undefined && (minPaurocGain > 0 || reqNonReg)) {
        const leaderQ = qualityOf(leaderQEntry);
        competitive = competitive.filter(
          (e) =>
            e.role === "leader" ||
            passesOvertakeGateForAnchor(
              e,
              leaderQEntry,
              qualityOf(e),
              leaderQ,
              minPaurocGain,
              minErrRed,
              clinicalQOnly,
              reqNonReg,
              rule.efficiency_overtake
            )
        );
      }
      anchorPool = competitive.length > 0 ? competitive : qualified;
    } else {
      anchorPool = qualified.length > 0 ? qualified : survivors;
    }
  } else {
    anchorPool = survivors;
  }

  let posTimes = anchorPool
    .map((e) => e.sandbox_wall_s)
    .filter(
      (t): t is number => typeof t === "number" && Number.isFinite(t) && t > 0
    );
  if (posTimes.length === 0 && anchorPool !== survivors) {
    posTimes = survivors
      .map((e) => e.sandbox_wall_s)
      .filter(
        (t): t is number => typeof t === "number" && Number.isFinite(t) && t > 0
      );
  }
  let posCosts = anchorPool
    .map((e) => e.cost_usd)
    .filter(
      (c): c is number => typeof c === "number" && Number.isFinite(c) && c > 0
    );
  if (posCosts.length === 0 && anchorPool !== survivors) {
    posCosts = survivors
      .map((e) => e.cost_usd)
      .filter(
        (c): c is number => typeof c === "number" && Number.isFinite(c) && c > 0
      );
  }
  const minT = posTimes.length > 0 ? Math.min(...posTimes) : null;
  const minC = posCosts.length > 0 ? Math.min(...posCosts) : null;

  const out: Record<number, RecomputedCompositeScore> = {};
  for (const entry of evidence.entries) {
    if (entry.status !== "scored") {
      out[entry.entry_id] = {
        entryId: entry.entry_id,
        submissionId: entry.submission_id,
        quality: 0,
        speed: 0,
        cost: 0,
        finalScore: 0,
      };
      continue;
    }
    const q = qualityOf(entry);
    const s = efficiencyScore(entry.sandbox_wall_s ?? 0, minT, effScaling);
    const c = efficiencyScore(entry.cost_usd ?? 0, minC, effScaling);
    const finalScore = isV2
      ? wq * q + q * (ws * s + wc * c)
      : wq * q + ws * s + wc * c;
    out[entry.entry_id] = {
      entryId: entry.entry_id,
      submissionId: entry.submission_id,
      quality: roundHalfToEven(q, 6),
      speed: roundHalfToEven(s, 6),
      cost: roundHalfToEven(c, 6),
      finalScore: roundHalfToEven(finalScore, 6),
    };
  }
  return out;
}

export type EntryAuditResult = {
  entryId: number;
  submissionId: number;
  recomputedQuality: number | null;
  reportedQuality: number | null;
  qualityDelta: number | null;
  metricAggregation: "arithmetic" | "geometric";
  labelAggregation: "arithmetic" | "geometric";
  efficiencyScaling: EfficiencyScaling;
  minCrownQuality: number | null;
  healthyStudyCount: number;
  healthyAnyLabelFlagged: number;
  healthyOrReferralRate: number | null;
  headSimilarities: LabelPairSimilarity[];
  labels: Record<string, LabelAuditResult>;
};

const _f64Buf = new ArrayBuffer(8);
const _f64View = new DataView(_f64Buf);
const _BIG_ZERO = BigInt(0);
const _BIG_ONE = BigInt(1);
const _BIG_TEN = BigInt(10);
const _BIG_32 = BigInt(32);

/**
 * Exact IEEE-754 round-half-to-even matching Python's built-in `round(x, decimals)`.
 * Uses exact binary64 mantissa/exponent BigInt arithmetic so intermediate scaling
 * (`x * 10^d`) never introduces double-rounding drift at decimal midpoints.
 */
export function roundHalfToEven(value: number, decimals: number): number {
  if (
    !Number.isFinite(value) ||
    !Number.isInteger(decimals) ||
    value === 0 ||
    decimals > 15 ||
    decimals < -15
  ) {
    return value;
  }
  const neg = value < 0;
  const abs = neg ? -value : value;
  if (abs >= 1e16) return value;

  _f64View.setFloat64(0, abs, false);
  const hi = _f64View.getUint32(0, false);
  const lo = _f64View.getUint32(4, false);
  const expBits = (hi >>> 20) & 0x7ff;
  const mantHi = hi & 0xfffff;

  let m: bigint;
  let e: number;
  if (expBits === 0) {
    m = (BigInt(mantHi) << _BIG_32) | BigInt(lo);
    e = -1074;
  } else {
    m = (BigInt(mantHi | 0x100000) << _BIG_32) | BigInt(lo);
    e = expBits - 1075;
  }

  let num = m;
  let den = _BIG_ONE;
  if (decimals >= 0) {
    num *= _BIG_TEN ** BigInt(decimals);
  } else {
    den *= _BIG_TEN ** BigInt(-decimals);
  }
  if (e >= 0) {
    num <<= BigInt(e);
  } else {
    den <<= BigInt(-e);
  }

  const q = num / den;
  const r = num % den;
  const twiceR = r << _BIG_ONE;
  const rounded =
    twiceR > den || (twiceR === den && (q & _BIG_ONE) === _BIG_ONE)
      ? q + _BIG_ONE
      : q;

  if (rounded === _BIG_ZERO) return 0;
  const res =
    decimals >= 0
      ? Number(`${rounded.toString()}e-${decimals}`)
      : Number(`${rounded.toString()}e${-decimals}`);
  return neg ? -res : res;
}

export function auditRoundEntry(
  evidence: RoundEvidence,
  entry: RoundEvidenceEntry,
  thresholdOverride?: number
): EntryAuditResult {
  const rule = evidence.scoring_rule;
  const decimals =
    typeof evidence.prediction_decimals === "number" &&
    Number.isInteger(evidence.prediction_decimals) &&
    evidence.prediction_decimals >= 0
      ? evidence.prediction_decimals
      : 3;
  const aurocWeight = rule.auroc?.weight ?? 0.8;
  const aurocCurve: QualityCurve = rule.auroc?.curve ??
    rule.curve ?? {
      chance: 0.5,
      knee: 0.8,
      knee_value: 0.8,
      curvature: 2.0,
    };
  const fbetaWeight = rule.fbeta?.weight ?? 0.2;
  const beta = rule.fbeta?.beta ?? 2.0;
  const threshold = thresholdOverride ?? rule.fbeta?.threshold ?? 0.5;
  const targetPrevalence = rule.fbeta?.target_prevalence ?? null;
  const healthyNegativeWeight = rule.healthy_negative_weight ?? null;
  const fbetaCurve: QualityCurve = rule.fbeta?.curve ??
    rule.curve ?? {
      chance: 0.0,
      knee: 0.6,
      knee_value: 0.8,
      curvature: 2.0,
    };

  const isCampaignNegative = evidence.items.map((item) =>
    evidence.labels.every((lbl) => !item.labels[lbl])
  );

  // Mirror `round/quality.py:381-402`: validate every label on an item jointly and round to
  // `prediction_decimals` before metric computation; if any label on an item is missing,
  // non-finite, or outside [0, 1], invalidate the whole item so every label scores it maximally wrong.
  const itemPreds: Array<Record<string, number> | null> = evidence.items.map(
    (item) => {
      const rawPred = entry.predictions[item.opaque_item_id];
      if (!rawPred || typeof rawPred !== "object") return null;
      const cleaned: Record<string, number> = {};
      for (const lbl of evidence.labels) {
        const v = rawPred[lbl];
        if (typeof v !== "number" || !Number.isFinite(v) || v < 0 || v > 1) {
          return null;
        }
        const rounded = roundHalfToEven(v, decimals);
        if (!Number.isFinite(rounded) || rounded < 0 || rounded > 1) {
          return null;
        }
        cleaned[lbl] = rounded;
      }
      return cleaned;
    }
  );

  const results: Record<string, LabelAuditResult> = {};
  const rawPredsByLabel: Record<string, (number | null)[]> = {};
  const scoredByLabel: Record<string, number[]> = {};
  const metricAggregation =
    rule.metric_aggregation === "geometric" ? "geometric" : "arithmetic";
  const labelAggregation =
    rule.label_aggregation === "geometric" ? "geometric" : "arithmetic";
  const efficiencyScaling: EfficiencyScaling =
    rule.efficiency_scaling === "log_ratio" ? "log_ratio" : "linear";
  const minCrownQuality =
    typeof rule.min_crown_quality === "number" &&
    Number.isFinite(rule.min_crown_quality)
      ? rule.min_crown_quality
      : null;
  const usedTerms: Array<{ w: number; q: number }> = [];
  let weightedSum = 0;
  let weightTotal = 0;

  for (const label of evidence.labels) {
    const yTrue: (0 | 1)[] = [];
    const yScore: number[] = [];
    const rawPreds: (number | null)[] = [];

    for (let i = 0; i < evidence.items.length; i += 1) {
      const item = evidence.items[i];
      const truth = item.labels[label] ? 1 : 0;
      yTrue.push(truth);
      const pred = itemPreds[i];
      if (pred === null) {
        // Failed/missing items are scored maximally wrong.
        yScore.push(truth ? 0.0 : 1.0);
        rawPreds.push(null);
      } else {
        yScore.push(pred[label]);
        rawPreds.push(pred[label]);
      }
    }
    rawPredsByLabel[label] = rawPreds;
    scoredByLabel[label] = yScore;

    const positives = yTrue.reduce<number>((acc, y) => acc + y, 0);
    const negatives = yTrue.length - positives;
    const sampleWeight = stratifiedNegativeWeights(
      yTrue,
      isCampaignNegative,
      healthyNegativeWeight
    );
    const maxFpr =
      rule.metric === "auroc"
        ? (rule.max_fpr ?? 1.0)
        : (rule.auroc?.max_fpr ?? 1.0);
    const auroc = binaryAuroc(yTrue, yScore, maxFpr, sampleWeight);
    const confusion = confusionAtThreshold(yTrue, yScore, threshold, beta, {
      sampleWeight,
      targetPrevalence,
    });
    const adjustedFbeta = chanceAdjustedFbeta(
      confusion.fbeta,
      positives,
      negatives,
      beta,
      targetPrevalence
    );
    const qAuroc = auroc === null ? null : qualityCurve(auroc, aurocCurve);
    const qFbeta =
      adjustedFbeta === null ? null : qualityCurve(adjustedFbeta, fbetaCurve);

    let healthyTotal = 0;
    let healthyFp = 0;
    let otherDiseaseTotal = 0;
    let otherDiseaseFp = 0;
    const competingTotals = new Map<string, { total: number; fp: number }>();
    for (const other of evidence.labels) {
      if (other !== label) competingTotals.set(other, { total: 0, fp: 0 });
    }
    for (let i = 0; i < evidence.items.length; i += 1) {
      if (yTrue[i]) continue;
      const flagged = yScore[i] >= threshold;
      if (isCampaignNegative[i]) {
        healthyTotal += 1;
        if (flagged) healthyFp += 1;
      } else {
        otherDiseaseTotal += 1;
        if (flagged) otherDiseaseFp += 1;
        const itemLabels = evidence.items[i].labels;
        for (const [other, counts] of competingTotals) {
          if (itemLabels[other]) {
            counts.total += 1;
            if (flagged) counts.fp += 1;
          }
        }
      }
    }
    const competingLabelFps: CompetingLabelFp[] = [];
    for (const [other, counts] of competingTotals) {
      if (counts.total > 0) {
        competingLabelFps.push({
          label: other,
          total: counts.total,
          fp: counts.fp,
        });
      }
    }
    const negativesBreakdown: NegativeStratification = {
      healthyTotal,
      healthyFp,
      healthySpecificity:
        healthyTotal > 0 ? (healthyTotal - healthyFp) / healthyTotal : null,
      otherDiseaseTotal,
      otherDiseaseFp,
      otherDiseaseSpecificity:
        otherDiseaseTotal > 0
          ? (otherDiseaseTotal - otherDiseaseFp) / otherDiseaseTotal
          : null,
      competingLabelFps,
    };

    let q: number | null = null;
    if (rule.metric === "auroc" && qAuroc !== null) {
      q = qAuroc;
    } else if (rule.metric === "fbeta" && qFbeta !== null) {
      q = qFbeta;
    } else if (qAuroc !== null && qFbeta !== null) {
      if (metricAggregation === "geometric") {
        const wPair = aurocWeight + fbetaWeight;
        if (qAuroc <= 0 || qFbeta <= 0 || wPair <= 0) {
          q = 0;
        } else {
          q = Math.max(
            0,
            Math.min(
              1,
              Math.exp(
                (aurocWeight * Math.log(qAuroc) +
                  fbetaWeight * Math.log(qFbeta)) /
                  wPair
              )
            )
          );
        }
      } else {
        q = aurocWeight * qAuroc + fbetaWeight * qFbeta;
      }
    }

    const isEligible =
      evidence.eligible_labels.length === 0 &&
      evidence.skipped_labels.length === 0
        ? true
        : evidence.eligible_labels.includes(label);
    if (isEligible && q !== null) {
      const w = rule.label_weights?.[label] ?? 1.0;
      weightedSum += w * q;
      weightTotal += w;
      usedTerms.push({ w, q });
    }

    results[label] = {
      label,
      isEligible,
      positives,
      negatives,
      maxFpr,
      healthyNegativeWeight:
        sampleWeight !== null ? healthyNegativeWeight : null,
      targetPrevalence,
      auroc,
      qAuroc,
      fbeta: confusion.fbeta,
      adjustedFbeta,
      qFbeta,
      q,
      confusion,
      negativesBreakdown,
      roc: computeRocCurve(yTrue, yScore, sampleWeight),
    };
  }

  let healthyStudyCount = 0;
  let healthyAnyLabelFlagged = 0;
  for (let i = 0; i < evidence.items.length; i += 1) {
    if (!isCampaignNegative[i]) continue;
    healthyStudyCount += 1;
    const anyFlagged = evidence.labels.some(
      (lbl) => (scoredByLabel[lbl]?.[i] ?? 0) >= threshold
    );
    if (anyFlagged) healthyAnyLabelFlagged += 1;
  }
  const healthyOrReferralRate =
    healthyStudyCount > 0 ? healthyAnyLabelFlagged / healthyStudyCount : null;
  const headSimilarities = computeHeadSimilarities(
    evidence.labels,
    rawPredsByLabel
  );

  let rawQuality: number | null = null;
  if (entry.status === "scored") {
    if (weightTotal <= 0) {
      rawQuality = 0;
    } else if (labelAggregation === "geometric") {
      if (usedTerms.some((t) => t.q <= 0)) {
        rawQuality = 0;
      } else {
        const logSum = usedTerms.reduce(
          (acc, t) => acc + t.w * Math.log(t.q),
          0
        );
        rawQuality = Math.max(0, Math.min(1, Math.exp(logSum / weightTotal)));
      }
    } else {
      rawQuality = weightedSum / weightTotal;
    }
  }
  const recomputedQuality =
    rawQuality !== null ? roundHalfToEven(rawQuality, 6) : null;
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
    metricAggregation,
    labelAggregation,
    efficiencyScaling,
    minCrownQuality,
    healthyStudyCount,
    healthyAnyLabelFlagged,
    healthyOrReferralRate,
    headSimilarities,
    labels: results,
  };
}
