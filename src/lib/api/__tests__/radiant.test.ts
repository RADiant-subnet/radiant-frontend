import { describe, expect, it } from "vitest";
import {
  auditRoundEntry,
  binaryAuroc,
  chanceAdjustedFbeta,
  confusionAtThreshold,
  efficiencyScore,
  qualityCurve,
  recomputeRoundCompositeScores,
  roundHalfToEven,
} from "@/lib/api/audit-math";
import {
  buildRoundAuditSummary,
  formatRoundAuditMarkdown,
} from "@/lib/api/audit-summary";
import {
  formatAllowedGpus,
  formatRoundEntryGpu,
  formatScore,
  formatSubmissionGpu,
} from "@/lib/api/format";
import {
  mockGetCampaignSubmissionDetail,
  mockGetRoundByOrdinal,
  mockGetRoundEvidence,
  mockGetRoundEvidenceByOrdinal,
  mockListRounds,
  mockListSubmissions,
} from "@/lib/api/mocks";
import {
  parseCampaign,
  parseCampaignSubmissionDetail,
  parseLeaderHistory,
  parseRoundDetail,
  parseRoundEntryReport,
  parseRoundEvidence,
  parseRoundsPage,
  parseScoreProgress,
  parseSubmissionLookup,
  parseWeightSet,
} from "@/lib/api/parse";
import {
  campaignListHref,
  decodeSubmissionHash,
  isSubmissionHash,
  parseEntryId,
  parseRoundOrdinal,
  roundAuditHref,
} from "@/lib/routes";
import {
  describeNonScoredAuditEntry,
  describeRoundOutcome,
  effectiveLeaderScore,
  formatAnchorMargin,
  formatWeightPercent,
  isQualityGatedScoringRule,
  isScoredProgressEntry,
  minCrownQualityFor,
  pickTopScoredEntry,
  summarizeProgressPointEntries,
} from "@/lib/api/scoring";
import { buildSubmissionsView } from "@/lib/api/submissions-view";
import { isActiveCampaignStatus, isLiveCampaignPage } from "@/lib/api/types";

describe("audit-math", () => {
  it("computes exact binary AUROC with midpoint tie handling", () => {
    const auroc = binaryAuroc([1, 1, 0, 0], [0.9, 0.5, 0.5, 0.1]);
    expect(auroc).toBeCloseTo(0.875, 6);

    // McClish partial AUROC (max_fpr = 0.3): perfect=1.0, constant=0.5, low-FPR separation beats high-FPR-only separation.
    expect(
      binaryAuroc([0, 0, 0, 1, 1], [0.1, 0.2, 0.3, 0.8, 0.9], 0.3)
    ).toBeCloseTo(1.0, 6);
    expect(
      binaryAuroc([0, 0, 0, 1, 1], [0.5, 0.5, 0.5, 0.5, 0.5], 0.3)
    ).toBeCloseTo(0.5, 6);
    const yTrue = [1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] as const;
    const scoresA = [
      0.99, 0.35, 0.9, 0.8, 0.7, 0.6, 0.5, 0.4, 0.3, 0.2, 0.1, 0.05,
    ];
    const scoresB = [
      0.75, 0.7, 0.95, 0.9, 0.8, 0.6, 0.5, 0.4, 0.3, 0.2, 0.1, 0.05,
    ];
    expect(binaryAuroc(yTrue, scoresA, 0.3)).toBeCloseTo(
      0.5 * (1 + (0.15 - 0.045) / 0.255),
      6
    );
    expect(binaryAuroc(yTrue, scoresB, 0.3)).toBeCloseTo(
      0.5 * (1 - 0.045 / 0.255),
      6
    );
  });

  it("matches RADiant quality_curve piecewise diminishing returns", () => {
    const curve = { chance: 0.5, knee: 0.8, knee_value: 0.8, curvature: 2.0 };
    expect(qualityCurve(0.5, curve)).toBe(0);
    expect(qualityCurve(0.65, curve)).toBeCloseTo(0.4, 6);
    expect(qualityCurve(0.8, curve)).toBeCloseTo(0.8, 6);
    expect(qualityCurve(0.9, curve)).toBeCloseTo(0.95, 6);

    const parabolic = {
      chance: 0.5,
      knee: 0.9,
      knee_value: 0.8,
      lower_curvature: 2.0,
      curvature: 2.0,
    };
    expect(qualityCurve(0.6, parabolic)).toBeCloseTo(0.05, 6);
    expect(qualityCurve(0.8, parabolic)).toBeCloseTo(0.45, 6);
    expect(qualityCurve(0.9, parabolic)).toBeCloseTo(0.8, 6);
    expect(qualityCurve(0.95, parabolic)).toBeCloseTo(0.95, 6);
  });

  it("computes confusion matrix and chance-adjusted F2-beta", () => {
    const cm = confusionAtThreshold([1, 1, 0, 0], [0.8, 0.2, 0.1, 0.7], 0.5, 2);
    expect(cm.tp).toBe(1);
    expect(cm.fp).toBe(1);
    expect(cm.fn).toBe(1);
    expect(cm.tn).toBe(1);
    const adj = chanceAdjustedFbeta(cm.fbeta, 2, 2, 2);
    expect(adj).toBeGreaterThanOrEqual(0);
    expect(adj).toBeLessThanOrEqual(1);
  });

  it("supports geometric label aggregation and zeroes ignored labels", () => {
    const baseEvidence: Parameters<typeof auditRoundEntry>[0] = {
      evidence_version: 1,
      round_id: 1,
      campaign_id: "testnet-cxr-001",
      round_ordinal: 1,
      status: "completed",
      seed_block: 100,
      manifest_hash: "sha256:" + "0".repeat(64),
      labels: ["tb", "silicosis"],
      prediction_decimals: 3,
      overtake_epsilon: 0.01,
      leader_submission_id: null,
      winner_submission_id: null,
      leader_quality: null,
      overtaken: false,
      eligible_labels: ["tb", "silicosis"],
      skipped_labels: [],
      started_at: null,
      settled_at: null,
      items: [
        { opaque_item_id: "i0", labels: { tb: 1, silicosis: 1 } },
        { opaque_item_id: "i1", labels: { tb: 1, silicosis: 0 } },
        { opaque_item_id: "i2", labels: { tb: 0, silicosis: 1 } },
        { opaque_item_id: "i3", labels: { tb: 0, silicosis: 0 } },
      ],
      scoring_rule: {
        name: "weighted_quality_speed_cost_v2",
        metric: "auroc",
        label_aggregation: "geometric",
        weights: { quality: 0.7, speed: 0.15, cost: 0.15 },
        overtake_epsilon: 0.01,
        auroc: {
          weight: 1.0,
          curve: {
            chance: 0.5,
            knee: 0.9,
            knee_value: 0.8,
            lower_curvature: 2.0,
            curvature: 2.0,
          },
        },
      },
      entries: [],
    };

    const baseEntry = {
      round_id: 1,
      sha256: "sha256:" + "a".repeat(64),
      hotkey: "5Test",
      role: "challenger" as const,
      status: "scored" as const,
      reason_code: null,
      speed_score: 1,
      cost_score: 1,
      host_load_s: 2,
      host_eval_s: 8,
      sandbox_wall_s: 10,
      cost_usd: 0.01,
      gpu_requested: "T4",
      gpu_observed: "T4",
      cpus_requested: 2,
      memory_mib_requested: 4096,
      failed_items: 0,
      commit_block: 100,
      quality_breakdown: null,
      per_label_metrics: {},
      completed_at: null,
    };

    const specialist = auditRoundEntry(baseEvidence, {
      ...baseEntry,
      entry_id: 1,
      submission_id: 1,
      quality_score: 0,
      final_score: 0,
      predictions: {
        i0: { tb: 0.9, silicosis: 0.0 },
        i1: { tb: 0.9, silicosis: 0.0 },
        i2: { tb: 0.1, silicosis: 0.0 },
        i3: { tb: 0.1, silicosis: 0.0 },
      },
    });
    expect(specialist.recomputedQuality).toBe(0);

    const balanced = auditRoundEntry(baseEvidence, {
      ...baseEntry,
      entry_id: 2,
      submission_id: 2,
      quality_score: 0.3125,
      final_score: 0.3125,
      predictions: {
        i0: { tb: 0.9, silicosis: 0.9 },
        i1: { tb: 0.4, silicosis: 0.6 },
        i2: { tb: 0.6, silicosis: 0.4 },
        i3: { tb: 0.1, silicosis: 0.1 },
      },
    });
    expect(balanced.recomputedQuality).toBeCloseTo(0.3125, 6);
  });

  it("matches validator prevalence-adjusted F2, healthy-stratified pAUROC(0.30), and extreme ULP bounds", () => {
    // 1) Prevalence-adjusted F2 identity & overflagger penalty at target_prevalence = 0.05
    const yTrue = [
      ...Array.from({ length: 15 }, () => 1 as const),
      ...Array.from({ length: 85 }, () => 0 as const),
    ];
    const overflagScores = [
      ...Array.from({ length: 15 }, () => 0.8),
      ...Array.from({ length: 26 }, () => 0.3),
      ...Array.from({ length: 59 }, () => 0.05),
    ];
    const emp = confusionAtThreshold(yTrue, overflagScores, 0.2, 2.0);
    const samePrev = confusionAtThreshold(yTrue, overflagScores, 0.2, 2.0, {
      targetPrevalence: 0.15,
    });
    expect(samePrev.fbeta).toBeCloseTo(emp.fbeta, 9);

    const adjOver = confusionAtThreshold(yTrue, overflagScores, 0.2, 2.0, {
      targetPrevalence: 0.05,
    });
    expect(emp.fbeta).toBeGreaterThan(0.74);
    expect(adjOver.fbeta).toBeLessThan(0.48);

    // Extreme target_prevalence ULP check: all-positive -> 0, perfect -> 1
    const extPi = 0.999999999999;
    const extAllPos = confusionAtThreshold([1, 0], [1, 1], 0.5, 2.0, {
      targetPrevalence: extPi,
    });
    expect(chanceAdjustedFbeta(extAllPos.fbeta, 1, 1, 2.0, extPi)).toBe(0);
    expect(chanceAdjustedFbeta(1.0, 1, 1, 2.0, extPi)).toBe(1);

    // 2) Full testnet-cxr-002 clinical auditRoundEntry parity (70/30 neg weight, pAUROC(0.30), F2(0.05)@0.20, geometric)
    const labels = ["tuberculosis", "silicosis", "pneumonia", "fibrosis"];
    const items: Array<{
      opaque_item_id: string;
      labels: Record<string, 0 | 1>;
    }> = [];
    let idx = 0;
    for (let k = 0; k < 50; k += 1) {
      items.push({
        opaque_item_id: `i${idx++}`,
        labels: Object.fromEntries(labels.map((l) => [l, 0 as 0 | 1])),
      });
    }
    for (const lbl of labels) {
      for (let k = 0; k < 10; k += 1) {
        items.push({
          opaque_item_id: `i${idx++}`,
          labels: Object.fromEntries(
            labels.map((l) => [l, (l === lbl ? 1 : 0) as 0 | 1])
          ),
        });
      }
    }
    for (const pair of [
      ["tuberculosis", "silicosis"],
      ["pneumonia", "fibrosis"],
    ]) {
      for (let k = 0; k < 5; k += 1) {
        items.push({
          opaque_item_id: `i${idx++}`,
          labels: Object.fromEntries(
            labels.map((l) => [l, (pair.includes(l) ? 1 : 0) as 0 | 1])
          ),
        });
      }
    }

    const evidence: Parameters<typeof auditRoundEntry>[0] = {
      evidence_version: 1,
      round_id: 2,
      campaign_id: "testnet-cxr-002",
      round_ordinal: 1,
      status: "completed",
      seed_block: 200,
      manifest_hash: "sha256:" + "1".repeat(64),
      labels,
      prediction_decimals: 3,
      overtake_epsilon: 0.01,
      leader_submission_id: null,
      winner_submission_id: null,
      leader_quality: null,
      overtaken: false,
      eligible_labels: labels,
      skipped_labels: [],
      started_at: null,
      settled_at: null,
      items,
      scoring_rule: {
        name: "weighted_quality_speed_cost_v2",
        metric: "auroc_fbeta",
        label_aggregation: "geometric",
        healthy_negative_weight: 0.7,
        weights: { quality: 0.7, speed: 0.15, cost: 0.15 },
        overtake_epsilon: 0.01,
        min_crown_quality: 0.4,
        auroc: {
          weight: 0.6,
          max_fpr: 0.3,
          curve: {
            chance: 0.5,
            knee: 0.85,
            knee_value: 0.7,
            lower_curvature: 2.0,
            curvature: 2.0,
          },
        },
        fbeta: {
          weight: 0.4,
          beta: 2.0,
          threshold: 0.2,
          target_prevalence: 0.05,
          curve: {
            chance: 0.0,
            knee: 0.8,
            knee_value: 0.8,
            lower_curvature: 2.0,
            curvature: 2.0,
          },
        },
      },
      entries: [],
    };

    const baseEntry = {
      entry_id: 1,
      round_id: 2,
      submission_id: 10,
      sha256: "sha256:" + "b".repeat(64),
      hotkey: "5Clin",
      role: "challenger" as const,
      status: "scored" as const,
      reason_code: null,
      speed_score: 1,
      cost_score: 1,
      host_load_s: 2,
      host_eval_s: 8,
      sandbox_wall_s: 10,
      cost_usd: 0.01,
      gpu_requested: "T4",
      gpu_observed: "T4",
      cpus_requested: 2,
      memory_mib_requested: 4096,
      failed_items: 0,
      commit_block: 200,
      quality_breakdown: null,
      per_label_metrics: {},
      completed_at: null,
    };

    // Constant predictor -> exact 0.0
    const constRes = auditRoundEntry(evidence, {
      ...baseEntry,
      quality_score: 0,
      final_score: 0,
      predictions: Object.fromEntries(
        items.map((it) => [
          it.opaque_item_id,
          Object.fromEntries(labels.map((l) => [l, 0.2])),
        ])
      ),
    });
    expect(constRes.recomputedQuality).toBe(0);

    // Oracle abnormal-only single-head detector -> matches Python Q = 0.198827 (< 0.40 floor!)
    const abnRes = auditRoundEntry(evidence, {
      ...baseEntry,
      quality_score: 0.198827,
      final_score: 0.198827,
      predictions: Object.fromEntries(
        items.map((it) => {
          const isSick = Object.values(it.labels).some((v) => v === 1);
          return [
            it.opaque_item_id,
            Object.fromEntries(labels.map((l) => [l, isSick ? 0.9 : 0.05])),
          ];
        })
      ),
    });
    expect(abnRes.recomputedQuality).toBeCloseTo(0.198827, 6);
    expect(abnRes.qualityDelta!).toBeLessThanOrEqual(1e-6);
    expect(abnRes.labels.tuberculosis?.auroc).toBeCloseTo(0.705882, 5);
    expect(abnRes.labels.tuberculosis?.fbeta).toBeCloseTo(0.46729, 5);
    expect(abnRes.labels.tuberculosis?.adjustedFbeta).toBeCloseTo(0.327103, 5);

    // A1: weighted operating point matches weighted ROC FPR (0.30, not unweighted 35/85 = 0.4118)
    const abnTb = abnRes.labels.tuberculosis!;
    expect(abnTb.confusion.weightedFpr).toBeCloseTo(0.3, 6);
    expect(abnTb.confusion.weightedSpecificity).toBeCloseTo(0.7, 6);
    expect(1 - abnTb.confusion.specificity).toBeCloseTo(35 / 85, 6);
    // Clinic PPV at 5% prior: (0.05 * 1.0) / (0.05 * 1.0 + 0.95 * 0.30) = 0.05 / 0.335
    expect(abnTb.confusion.clinicPpv).toBeCloseTo(0.05 / 0.335, 6);
    // A3: negative stratification shows 100% healthy specificity and 0% other-disease specificity
    expect(abnTb.negativesBreakdown.healthyTotal).toBe(50);
    expect(abnTb.negativesBreakdown.healthyFp).toBe(0);
    expect(abnTb.negativesBreakdown.healthySpecificity).toBe(1);
    expect(abnTb.negativesBreakdown.otherDiseaseTotal).toBe(35);
    expect(abnTb.negativesBreakdown.otherDiseaseFp).toBe(35);
    expect(abnTb.negativesBreakdown.otherDiseaseSpecificity).toBe(0);
    // A4: all 6 label pairs flagged as collapsed on abnormal-only M10 detector
    expect(abnRes.headSimilarities).toHaveLength(6);
    expect(abnRes.headSimilarities.every((p) => p.flaggedCollapse)).toBe(true);
    expect(abnRes.healthyStudyCount).toBe(50);
    expect(abnRes.healthyAnyLabelFlagged).toBe(0);
    expect(abnRes.healthyOrReferralRate).toBe(0);
    expect(abnRes.labelAggregation).toBe("geometric");
    expect(abnRes.minCrownQuality).toBe(0.4);

    // Hybrid B (2/4 specialist + residual elimination copied identically to TB & silicosis):
    // Flags ONLY tuberculosis <-> silicosis collapse and exposes 10/10 silicosis FP on TB.
    const hybridBRes = auditRoundEntry(evidence, {
      ...baseEntry,
      quality_score: 0.883922,
      final_score: 0.883922,
      predictions: Object.fromEntries(
        items.map((it) => {
          const isSick = Object.values(it.labels).some((v) => v === 1);
          const resid =
            isSick && !it.labels.pneumonia && !it.labels.fibrosis ? 0.9 : 0.05;
          return [
            it.opaque_item_id,
            {
              pneumonia: it.labels.pneumonia ? 0.9 : 0.05,
              fibrosis: it.labels.fibrosis ? 0.9 : 0.05,
              tuberculosis: resid,
              silicosis: resid,
            },
          ];
        })
      ),
    });
    const hybridTb = hybridBRes.labels.tuberculosis!;
    expect(hybridTb.confusion.weightedFpr).toBeCloseTo((10 / 35) * 0.3, 6);
    const silComp = hybridTb.negativesBreakdown.competingLabelFps.find(
      (c) => c.label === "silicosis"
    );
    const pneuComp = hybridTb.negativesBreakdown.competingLabelFps.find(
      (c) => c.label === "pneumonia"
    );
    expect(silComp).toEqual({ label: "silicosis", total: 10, fp: 10 });
    expect(pneuComp).toEqual({ label: "pneumonia", total: 15, fp: 0 });
    const collapsed = hybridBRes.headSimilarities.filter(
      (p) => p.flaggedCollapse
    );
    expect(collapsed).toHaveLength(1);
    expect(collapsed[0]).toMatchObject({
      labelA: "tuberculosis",
      labelB: "silicosis",
      exactMatchRate: 1,
    });

    // True balanced 4-disease model: zero collapsed pairs and accurate healthy OR referral rate
    const balancedRes = auditRoundEntry(evidence, {
      ...baseEntry,
      quality_score: 1,
      final_score: 1,
      predictions: Object.fromEntries(
        items.map((it, itemIdx) => [
          it.opaque_item_id,
          Object.fromEntries(
            labels.map((l) => [
              l,
              // Flag 2 healthy scans on tuberculosis only -> 2/50 = 4% OR referral rate
              itemIdx < 2 && l === "tuberculosis"
                ? 0.4
                : it.labels[l]
                  ? 0.9
                  : 0.05,
            ])
          ),
        ])
      ),
    });
    expect(balancedRes.headSimilarities.some((p) => p.flaggedCollapse)).toBe(
      false
    );
    expect(balancedRes.healthyAnyLabelFlagged).toBe(2);
    expect(balancedRes.healthyOrReferralRate).toBeCloseTo(2 / 50, 6);

    // Backwards compatibility: legacy testnet-cxr-001 rule leaves weightedFpr == unweighted FPR,
    // clinicPpv == null, maxFpr == 1.0, healthyNegativeWeight == null, labelAggregation == arithmetic
    const legacyEvidence: Parameters<typeof auditRoundEntry>[0] = {
      ...evidence,
      campaign_id: "testnet-cxr-001",
      scoring_rule: {
        name: "weighted_quality_speed_cost_v2",
        metric: "auroc_fbeta",
        weights: { quality: 0.7, speed: 0.15, cost: 0.15 },
        overtake_epsilon: 0.01,
        min_crown_quality: 0.25,
        auroc: {
          weight: 0.8,
          curve: { chance: 0.5, knee: 0.8, knee_value: 0.8, curvature: 2.0 },
        },
        fbeta: {
          weight: 0.2,
          beta: 2.0,
          threshold: 0.5,
          curve: { chance: 0.0, knee: 0.6, knee_value: 0.8, curvature: 2.0 },
        },
      },
    };
    const legacyRes = auditRoundEntry(legacyEvidence, {
      ...baseEntry,
      quality_score: 0.7344,
      final_score: 0.7344,
      predictions: Object.fromEntries(
        items.map((it) => {
          const isSick = Object.values(it.labels).some((v) => v === 1);
          return [
            it.opaque_item_id,
            Object.fromEntries(labels.map((l) => [l, isSick ? 0.9 : 0.05])),
          ];
        })
      ),
    });
    expect(legacyRes.labelAggregation).toBe("arithmetic");
    expect(legacyRes.minCrownQuality).toBe(0.25);
    expect(legacyRes.labels.tuberculosis?.maxFpr).toBe(1.0);
    expect(legacyRes.labels.tuberculosis?.healthyNegativeWeight).toBeNull();
    expect(legacyRes.labels.tuberculosis?.targetPrevalence).toBeNull();
    expect(legacyRes.labels.tuberculosis?.confusion.clinicPpv).toBeNull();
    expect(legacyRes.labels.tuberculosis?.confusion.weightedFpr).toBeCloseTo(
      1 - legacyRes.labels.tuberculosis!.confusion.specificity,
      9
    );

    // Parser test for testnet-cxr-002 manifest fields
    const parsed = parseCampaign({
      campaign_id: "testnet-cxr-002",
      title: "Testnet 002",
      status: "open",
      manifest_hash: "sha256:" + "2".repeat(64),
      manifest: {
        manifest_version: 1,
        campaign_id: "testnet-cxr-002",
        labels,
        rounds: {
          round_sample_size: 100,
          min_positives_per_label: 15,
          min_negatives_per_label: 50,
          sampling: {
            policy: "balanced-v2",
            normal_reserve_share: 0.4,
            single_label_share: 0.5,
            multi_label_share: 0.2,
            fill_mode: "normal_first",
            min_normal_studies: 35,
          },
        },
        scoring_rule: evidence.scoring_rule,
      },
    });
    expect(parsed.manifest.scoring_rule.healthy_negative_weight).toBe(0.7);
    expect(parsed.manifest.scoring_rule.fbeta?.target_prevalence).toBe(0.05);
    expect(parsed.manifest.scoring_rule.auroc?.max_fpr).toBe(0.3);
    expect(parsed.manifest.rounds.sampling?.min_normal_studies).toBe(35);
    expect(parsed.manifest.rounds.sampling?.fill_mode).toBe("normal_first");
  });

  it("handles standalone metric='fbeta' top-level curve, empty eligible_labels, prediction rounding, and whole-item invalidation (M-2 & M-3)", () => {
    // M-2: standalone metric='fbeta' has curve at top-level scoring_rule.curve (not under fbeta)
    const fbetaCamp = parseCampaign({
      campaign_id: "fbeta-only-01",
      title: "Standalone F2",
      status: "open",
      manifest_hash: "sha256:" + "3".repeat(64),
      manifest: {
        manifest_version: 1,
        campaign_id: "fbeta-only-01",
        labels: ["tb"],
        scoring_rule: {
          name: "weighted_quality_speed_cost_v2",
          metric: "fbeta",
          fbeta: { beta: 2.0, threshold: 0.2 },
          curve: { chance: 0.0, knee: 0.6, knee_value: 0.8, curvature: 2.0 },
          weights: { quality: 0.7, speed: 0.15, cost: 0.15 },
          overtake_epsilon: 0.01,
        },
      },
    });
    expect(fbetaCamp.manifest.scoring_rule.fbeta?.curve).toBeUndefined();
    expect(fbetaCamp.manifest.scoring_rule.curve?.chance).toBe(0.0);

    const fbetaItems = [
      { opaque_item_id: "p0", labels: { tb: 1 as const } },
      { opaque_item_id: "p1", labels: { tb: 1 as const } },
      { opaque_item_id: "n0", labels: { tb: 0 as const } },
      { opaque_item_id: "n1", labels: { tb: 0 as const } },
      { opaque_item_id: "n2", labels: { tb: 0 as const } },
    ];
    const fbetaEvidence: Parameters<typeof auditRoundEntry>[0] = {
      evidence_version: 1,
      round_id: 10,
      campaign_id: "fbeta-only-01",
      round_ordinal: 1,
      status: "completed",
      seed_block: 100,
      manifest_hash: "sha256:" + "3".repeat(64),
      labels: ["tb"],
      prediction_decimals: 3,
      overtake_epsilon: 0.01,
      leader_submission_id: null,
      winner_submission_id: null,
      leader_quality: null,
      overtaken: false,
      eligible_labels: ["tb"],
      skipped_labels: [],
      started_at: null,
      settled_at: null,
      items: fbetaItems,
      scoring_rule: fbetaCamp.manifest.scoring_rule,
      entries: [],
    };
    const stubEntry = {
      entry_id: 1,
      round_id: 10,
      submission_id: 1,
      sha256: "sha256:" + "d".repeat(64),
      hotkey: "5Test",
      role: "challenger" as const,
      status: "scored" as const,
      reason_code: null,
      speed_score: 1,
      cost_score: 1,
      host_load_s: 1,
      host_eval_s: 1,
      sandbox_wall_s: 2,
      cost_usd: 0.001,
      gpu_requested: null,
      gpu_observed: null,
      failed_items: 0,
      commit_block: 100,
      quality_breakdown: null,
      per_label_metrics: {},
      completed_at: null,
    };

    // M-3 rounding: 0.1996 rounds to 0.200 at 3 decimals and crosses threshold 0.20!
    // TP=2, FP=1, FN=0, TN=2 -> raw F2 = 10/11, c0 = 10/13 -> adj = (10/11 - 10/13) / (3/13) = 20/33 ≈ 0.60606
    const fbetaRes = auditRoundEntry(fbetaEvidence, {
      ...stubEntry,
      quality_score: null,
      final_score: null,
      predictions: {
        p0: { tb: 0.9 },
        p1: { tb: 0.1996 }, // rounds to 0.200 -> TP!
        n0: { tb: 0.5 }, // FP
        n1: { tb: 0.1 },
        n2: { tb: 0.1 },
      },
    });
    expect(fbetaRes.labels.tb?.confusion.tp).toBe(2);
    expect(fbetaRes.labels.tb?.confusion.fn).toBe(0);
    // Must use top-level curve (chance=0.0, knee=0.6), NOT fabricated chance=0.5!
    expect(fbetaRes.recomputedQuality).toBeGreaterThan(0.8);

    // M-3 empty eligible_labels with skipped_labels -> Q = 0 (not 1.0!)
    const allSkippedRes = auditRoundEntry(
      {
        ...fbetaEvidence,
        eligible_labels: [],
        skipped_labels: ["tb"],
      },
      {
        ...stubEntry,
        quality_score: 0,
        final_score: 0,
        predictions: {
          p0: { tb: 0.9 },
          p1: { tb: 0.9 },
          n0: { tb: 0.05 },
          n1: { tb: 0.05 },
          n2: { tb: 0.05 },
        },
      }
    );
    expect(allSkippedRes.labels.tb?.isEligible).toBe(false);
    expect(allSkippedRes.recomputedQuality).toBe(0);
    expect(allSkippedRes.qualityDelta).toBe(0);

    // M-3 whole-item invalidation: out-of-range silicosis invalidates tb on that item too
    const multiEvidence: Parameters<typeof auditRoundEntry>[0] = {
      ...fbetaEvidence,
      labels: ["tb", "silicosis"],
      eligible_labels: ["tb", "silicosis"],
      items: [
        { opaque_item_id: "i0", labels: { tb: 1, silicosis: 1 } },
        { opaque_item_id: "i1", labels: { tb: 1, silicosis: 0 } },
        { opaque_item_id: "i2", labels: { tb: 0, silicosis: 1 } },
        { opaque_item_id: "i3", labels: { tb: 0, silicosis: 0 } },
      ],
      scoring_rule: {
        name: "weighted_quality_speed_cost_v2",
        metric: "auroc",
        weights: { quality: 0.7, speed: 0.15, cost: 0.15 },
        overtake_epsilon: 0.01,
        curve: { chance: 0.5, knee: 0.8, knee_value: 0.8, curvature: 2.0 },
      },
    };
    const partialInvalidRes = auditRoundEntry(multiEvidence, {
      ...stubEntry,
      quality_score: null,
      final_score: null,
      predictions: {
        i0: { tb: 0.9, silicosis: 1.5 }, // out-of-range silicosis invalidates entire i0!
        i1: { tb: 0.9, silicosis: 0.1 },
        i2: { tb: 0.1, silicosis: 0.9 },
        i3: { tb: 0.1, silicosis: 0.1 },
      },
    });
    // i0 is positive for tb and invalidated -> scored 0.0 (below both negatives 0.1), so tb AUROC = 0.5 (not 1.0!)
    expect(partialInvalidRes.labels.tb?.auroc).toBeCloseTo(0.5, 6);

    // Non-tie just above midpoint (0.2005000000000001 at 3 decimals) must round UP to 0.201, not tie 0.2
    const midpointBoundaryRes = auditRoundEntry(
      {
        ...fbetaEvidence,
        items: [
          { opaque_item_id: "pos", labels: { tb: 1 as const } },
          { opaque_item_id: "neg", labels: { tb: 0 as const } },
        ],
      },
      {
        ...stubEntry,
        quality_score: null,
        final_score: null,
        predictions: {
          pos: { tb: 0.2005000000000001 },
          neg: { tb: 0.2 },
        },
      }
    );
    expect(midpointBoundaryRes.labels.tb?.auroc).toBe(1);

    // Extreme prediction_decimals (>= 309) must remain finite and terminate cleanly (never NaN-loop)
    const hugeDecimalsRes = auditRoundEntry(
      {
        ...fbetaEvidence,
        prediction_decimals: 309,
      },
      {
        ...stubEntry,
        quality_score: null,
        final_score: null,
        predictions: {
          p0: { tb: 0.9 },
          p1: { tb: 0.8 },
          n0: { tb: 0.1 },
          n1: { tb: 0.05 },
          n2: { tb: 0.02 },
        },
      }
    );
    expect(hugeDecimalsRes.labels.tb?.auroc).toBe(1);
    expect(hugeDecimalsRes.recomputedQuality).toBe(1);
  });
});

describe("parsers", () => {
  it("parses campaign manifest including both canonical and legacy key names", () => {
    const camp = parseCampaign({
      campaign_id: "testnet-cxr-01",
      title: "Testnet CXR",
      status: "open",
      manifest_hash: "sha256:" + "1".repeat(64),
      manifest: {
        manifest_version: 1,
        campaign_id: "testnet-cxr-01",
        labels: ["tuberculosis"],
        limits: {
          eval_timeout_min_s: 300,
          eval_timeout_per_megapixel_s: 0.05,
        },
        gates: {
          weights_formats: ["safetensors"],
          obfuscation_rules: "radiant-v1",
        },
      },
      labels: ["tuberculosis"],
      allowed_gpus: ["T4"],
      submission_fee: { amount_tao: "0.01", recipient: "5A" },
      submission_fee_history: [
        { amount_tao: "0.01", recipient: "5A", effective_from_block: 0 },
      ],
      visibility: { mode: "public_after_reveal", reveal_delay_s: 172800 },
      opened_at_block: 8500000,
      created_at: "2026-12-01T00:00:00+00:00",
      updated_at: "2026-12-01T00:00:00+00:00",
    });
    expect(camp.manifest.limits.eval_timeout_min_s).toBe(300);
    expect(camp.manifest.gates.obfuscation_rules).toBe("radiant-v1");
    expect(camp.opened_at_block).toBe(8500000);
  });

  it("parses paginated rounds, score progress, submissions, and weights", () => {
    const rounds = parseRoundsPage(
      {
        campaign_id: "testnet-cxr-01",
        total: 5,
        limit: 10,
        offset: 0,
        round_size: 10,
        round_max_size: 15,
        queued_challengers: 4,
        rounds: [],
      },
      { campaign_id: "testnet-cxr-01", limit: 10, offset: 0 }
    );
    expect(rounds.total).toBe(5);
    expect(rounds.queued_challengers).toBe(4);

    const progress = parseScoreProgress(
      {
        campaign_id: "testnet-cxr-01",
        points: [
          {
            round_id: 12,
            round_ordinal: 3,
            status: "completed",
            leader_score: 0.88,
            entries: [],
          },
        ],
      },
      "testnet-cxr-01"
    );
    expect(progress.points[0].leader_score).toBe(0.88);

    const lookup = parseSubmissionLookup({
      sha256: "sha256:" + "a".repeat(64),
      submissions: [
        {
          submission_id: 42,
          campaign_id: "testnet-cxr-01",
          hotkey: "5GZ9",
          state: "scored",
          commit_block: 100,
          events: [{ state: "pending", at: "2026-12-01T00:00:00+00:00" }],
          round_entries: [],
        },
      ],
      rejections: [],
    });
    expect(lookup.submissions[0].submission_id).toBe(42);

    const weights = parseWeightSet({
      weight_set_id: 1,
      block_number: 8600000,
      burn_uid: 0,
      weights: { "0": 0.9, "7": 0.1 },
      breakdown: [
        {
          campaign_id: "testnet-cxr-01",
          status: "active",
          leader_history_id: 9,
          emission_share: 0.1,
        },
      ],
      set_on_chain: true,
      tx_hash: "8600001-1",
      created_at: "2026-12-08T00:00:00+00:00",
    });
    expect(weights.weights["7"]).toBe(0.1);
    expect(weights.breakdown[0].leader_history_id).toBe(9);

    const history = parseLeaderHistory(
      {
        campaign_id: "testnet-cxr-01",
        has_more: true,
        next_before_id: 9,
        history: [],
      },
      "testnet-cxr-01"
    );
    expect(history.has_more).toBe(true);
    expect(history.next_before_id).toBe(9);

    const csub = parseCampaignSubmissionDetail(
      {
        campaign_id: "testnet-cxr-01",
        sha256: "sha256:" + "a".repeat(64),
        submission: {
          submission_id: 42,
          campaign_id: "testnet-cxr-01",
          hotkey: "5GZ9",
          state: "scored",
          commit_block: 100,
          events: [],
          round_entries: [],
        },
        rejections: [],
      },
      { campaign_id: "testnet-cxr-01", sha256: "sha256:" + "a".repeat(64) }
    );
    expect(csub.submission?.submission_id).toBe(42);
  });

  it("parses CPU-only campaigns and null-GPU round entries", () => {
    const camp = parseCampaign({
      campaign_id: "cpu-only-01",
      title: "CPU Only",
      status: "open",
      manifest_hash: "sha256:" + "2".repeat(64),
      manifest: {
        manifest_version: 1,
        campaign_id: "cpu-only-01",
        labels: ["tuberculosis"],
        hardware: { allowed_gpus: null, max_cpus: 8, max_memory_mib: 16384 },
      },
      labels: ["tuberculosis"],
      allowed_gpus: null,
      submission_fee: { amount_tao: "0.01", recipient: "5A" },
      submission_fee_history: [],
      visibility: { mode: "public_after_reveal" },
      created_at: "2026-12-01T00:00:00+00:00",
      updated_at: "2026-12-01T00:00:00+00:00",
    });
    expect(camp.allowed_gpus).toBeNull();
    expect(camp.manifest.hardware.allowed_gpus).toBeNull();
    expect(formatAllowedGpus(camp.allowed_gpus)).toBe("CPU only");
    expect(formatAllowedGpus(["L40S", "T4"])).toBe("L40S · T4");
    expect(formatAllowedGpus([])).toBe("—");

    const round = parseRoundDetail({
      round_id: 7,
      campaign_id: "testnet-cxr-01",
      round_ordinal: 1,
      status: "completed",
      seed_block: 100,
      entries: [
        {
          entry_id: 1,
          round_id: 7,
          submission_id: 5,
          sha256: "sha256:" + "3".repeat(64),
          hotkey: "5AAA",
          role: "challenger",
          status: "scored",
          gpu_requested: null,
          gpu_observed: null,
          cpus_requested: 2,
          memory_mib_requested: 2048,
        },
      ],
    });
    expect(round.entries[0].gpu_requested).toBeNull();
    expect(round.entries[0].gpu_observed).toBeNull();
    expect(formatRoundEntryGpu(round.entries[0])).toBe("CPU only");
    expect(
      formatRoundEntryGpu({ gpu_requested: "T4", gpu_observed: "T4" })
    ).toBe("T4");
    expect(formatSubmissionGpu({ gpu: null, cpus: 2, memory_mib: 2048 })).toBe(
      "CPU only"
    );
    expect(
      formatSubmissionGpu({ gpu: null, cpus: null, memory_mib: null })
    ).toBe("—");
    expect(
      formatSubmissionGpu({ gpu: "L40S", cpus: 2, memory_mib: 2048 })
    ).toBe("L40S");
  });
});

describe("routes and submissions view", () => {
  it("validates route params and constructs canonical URLs", () => {
    const hash = "sha256:" + "a".repeat(64);
    expect(isSubmissionHash(hash)).toBe(true);
    expect(decodeSubmissionHash(encodeURIComponent(hash))).toBe(hash);
    expect(parseRoundOrdinal("3")).toBe(3);
    expect(parseRoundOrdinal("0")).toBeNull();
    expect(parseEntryId("201")).toBe(201);
    expect(parseEntryId("-1")).toBeNull();
    expect(roundAuditHref("testnet-cxr-01", 3)).toBe(
      "/dashboard/campaigns/testnet-cxr-01/rounds/3/audit"
    );
    expect(campaignListHref("testnet-cxr-01", { tab: "leaders" })).toBe(
      "/dashboard/campaigns/testnet-cxr-01?tab=leaders"
    );
  });

  it("filters and sorts submissions cleanly", () => {
    const view = buildSubmissionsView(
      [
        {
          submission_id: 1,
          hotkey: "5AAA",
          sha256: "sha256:" + "a".repeat(64),
          code_sha256: "sha256:" + "b".repeat(64),
          state: "scored",
          gpu: "T4",
          commit_block: 100,
          reason_code: null,
          revealed: true,
          latest_round_id: 1,
          latest_score: 0.75,
          latest_quality: 0.7,
          created_at: "2026-12-01T00:00:00+00:00",
          updated_at: "2026-12-01T01:00:00+00:00",
        },
        {
          submission_id: 2,
          hotkey: "5BBB",
          sha256: "sha256:" + "c".repeat(64),
          code_sha256: "sha256:" + "d".repeat(64),
          state: "scored",
          gpu: "L40S",
          commit_block: 105,
          reason_code: null,
          revealed: false,
          latest_round_id: 1,
          latest_score: 0.9,
          latest_quality: 0.88,
          created_at: "2026-12-01T02:00:00+00:00",
          updated_at: "2026-12-01T03:00:00+00:00",
        },
      ],
      { page: 1, size: 10, sort: "score_desc", outcome: "scored", search: "" }
    );
    expect(view.total).toBe(2);
    expect(view.rows[0].submission_id).toBe(2);

    const cpuView = buildSubmissionsView(
      [
        {
          submission_id: 3,
          hotkey: "5CCC",
          sha256: "sha256:" + "e".repeat(64),
          code_sha256: "sha256:" + "f".repeat(64),
          state: "queued",
          gpu: null,
          cpus: 2,
          memory_mib: 2048,
          commit_block: 110,
          reason_code: null,
          revealed: false,
          latest_round_id: null,
          latest_score: null,
          latest_quality: null,
          created_at: "2026-12-01T04:00:00+00:00",
          updated_at: "2026-12-01T04:00:00+00:00",
        },
      ],
      { page: 1, size: 10, sort: "newest", outcome: "all", search: "cpu" }
    );
    expect(cpuView.total).toBe(1);
    expect(cpuView.rows[0].submission_id).toBe(3);
  });

  it("formats tabular scores to uniform 4 decimals", () => {
    expect(formatScore(0.788)).toBe("0.7880");
    expect(formatScore(1)).toBe("1.0000");
    expect(formatScore(-0.00001)).toBe("0.0000");
  });
});

describe("mock fixture integrity", () => {
  it("recomputes exact verified audit match across all mock rounds", () => {
    const campaignId = "testnet-cxr-01";
    const rounds = mockListRounds(campaignId);
    const subs = mockListSubmissions(campaignId);
    const queuedCount = subs.submissions.filter(
      (s) => s.state === "queued"
    ).length;
    expect(rounds.queued_challengers).toBe(queuedCount);

    for (const ordinal of [1, 2, 3]) {
      const round = mockGetRoundByOrdinal(campaignId, ordinal);
      expect(round).not.toBeNull();
      const evidence = mockGetRoundEvidenceByOrdinal(campaignId, ordinal);
      expect(evidence).toEqual(mockGetRoundEvidence(round!.round_id));
      expect(evidence.items).toHaveLength(100);
      expect(evidence.round_ordinal).toBe(ordinal);

      for (const entry of evidence.entries) {
        const res = auditRoundEntry(evidence, entry);
        expect(res.qualityDelta).not.toBeNull();
        expect(res.qualityDelta!).toBeLessThanOrEqual(1e-6);

        // Every mock entry's submission must resolve without 404.
        const detail = mockGetCampaignSubmissionDetail(
          campaignId,
          entry.sha256
        );
        expect(detail.submission).not.toBeNull();
      }
    }

    const r2 = mockGetRoundByOrdinal(campaignId, 2)!;
    const r3 = mockGetRoundByOrdinal(campaignId, 3)!;
    expect(r2.overtaken).toBe(false);
    expect(r2.seed_block).not.toBe(r3.seed_block);

    expect(() => mockGetRoundEvidenceByOrdinal(campaignId, 0)).toThrow(/404/);
    expect(() => mockGetRoundEvidenceByOrdinal(campaignId, 99)).toThrow(/404/);
    expect(() => mockGetRoundEvidenceByOrdinal("no-such-campaign", 1)).toThrow(
      /404/
    );
  });
});

describe("scoring v2 & vacant crown outcomes", () => {
  it("parses min_crown_quality from campaign scoring_rule and detects v2 floor", () => {
    const camp = parseCampaign({
      campaign_id: "testnet-cxr-001",
      title: "Testnet v2",
      status: "open",
      manifest_version: 1,
      manifest_hash: "sha256:" + "a".repeat(64),
      labels: ["tuberculosis"],
      manifest: {
        campaign_id: "testnet-cxr-001",
        labels: ["tuberculosis"],
        scoring_rule: {
          name: "weighted_quality_speed_cost_v2",
          metric: "auroc_fbeta",
          weights: { quality: 0.7, speed: 0.15, cost: 0.15 },
          overtake_epsilon: 0.01,
          min_crown_quality: 0.25,
        },
      },
    });
    expect(camp.manifest.scoring_rule.name).toBe(
      "weighted_quality_speed_cost_v2"
    );
    expect(camp.manifest.scoring_rule.min_crown_quality).toBe(0.25);
    expect(minCrownQualityFor(camp.manifest.scoring_rule)).toBe(0.25);
    expect(isQualityGatedScoringRule(camp.manifest.scoring_rule)).toBe(true);

    const v1Rule = {
      name: "weighted_quality_speed_cost_v1",
      metric: "auroc_fbeta",
      weights: { quality: 0.7, speed: 0.15, cost: 0.15 },
      overtake_epsilon: 0.01,
    };
    expect(minCrownQualityFor(v1Rule)).toBeNull();
    expect(isQualityGatedScoringRule(v1Rule)).toBe(false);
  });

  it("classifies vacant completed rounds below min_crown_quality instead of Defended", () => {
    const vacant = describeRoundOutcome(
      {
        status: "completed",
        overtaken: false,
        winner_submission_id: null,
        void_reason: null,
        entries: [
          {
            entry_id: 1,
            round_id: 1,
            submission_id: 10,
            sha256: "sha256:" + "1".repeat(64),
            hotkey: "5Null",
            role: "challenger",
            status: "scored",
            reason_code: null,
            gpu_requested: null,
            gpu_observed: null,
            cpus_requested: 1,
            memory_mib_requested: 128,
            host_load_s: 0.5,
            host_eval_s: 1.5,
            sandbox_wall_s: 2.0,
            cost_usd: 0.00008,
            quality_score: 0.12,
            speed_score: 1.0,
            cost_score: 1.0,
            final_score: 0.12,
            per_label_metrics: {},
            quality_breakdown: null,
            failed_items: 0,
            completed_at: null,
          },
        ],
      },
      0.25
    );
    expect(vacant.kind).toBe("vacant");
    expect(vacant.label).toBe("No winner");
    expect(vacant.tableLabel).toBe("Vacant (Q < 0.25)");
    expect(vacant.hint).toBe("No challenger met Q ≥ 0.25");
    expect(vacant.belowQualityFloor).toBe(true);

    const crashedHeld = describeRoundOutcome(
      {
        status: "completed",
        overtaken: false,
        winner_submission_id: 5,
        void_reason: null,
        entries: [
          {
            entry_id: 1,
            round_id: 2,
            submission_id: 5,
            sha256: "sha256:" + "2".repeat(64),
            hotkey: "5Leader",
            role: "leader",
            status: "failed",
            reason_code: "EVAL_CRASH",
            gpu_requested: "T4",
            gpu_observed: "T4",
            cpus_requested: 4,
            memory_mib_requested: 4096,
            host_load_s: 1.0,
            host_eval_s: 2.0,
            sandbox_wall_s: 3.0,
            cost_usd: 0.001,
            quality_score: 0.0,
            speed_score: 0.0,
            cost_score: 0.0,
            final_score: 0.0,
            per_label_metrics: {},
            quality_breakdown: null,
            failed_items: 0,
            completed_at: null,
          },
        ],
      },
      0.25
    );
    expect(crashedHeld.kind).toBe("defended");
    expect(crashedHeld.label).toBe("Retained");
    expect(crashedHeld.crashedIncumbentHeld).toBe(true);
    expect(crashedHeld.hint).toBe("Leader failed; no challenger met Q ≥ 0.25");

    const defended = describeRoundOutcome(
      {
        status: "completed",
        overtaken: false,
        winner_submission_id: 5,
        void_reason: null,
      },
      0.25
    );
    expect(defended.kind).toBe("defended");
    expect(defended.label).toBe("Defended");
  });
});

describe("campaign status lifecycle", () => {
  it("parses submissions_closed campaigns as active and non-accepting", () => {
    const draining = parseCampaign({
      campaign_id: "testnet-cxr-001",
      title: "Testnet CXR 001",
      status: "submissions_closed",
      accepting_submissions: false,
      manifest_hash: "sha256:" + "4".repeat(64),
      manifest: {
        manifest_version: 1,
        campaign_id: "testnet-cxr-001",
        labels: ["tuberculosis"],
      },
    });
    expect(draining.status).toBe("submissions_closed");
    expect(draining.accepting_submissions).toBe(false);

    const legacyClosedSubs = parseCampaign({
      campaign_id: "testnet-cxr-002",
      status: "submissions_closed",
    });
    expect(legacyClosedSubs.status).toBe("submissions_closed");
    expect(legacyClosedSubs.accepting_submissions).toBe(false);

    const openCampaign = parseCampaign({
      campaign_id: "testnet-cxr-003",
      status: "open",
    });
    expect(openCampaign.accepting_submissions).toBe(true);

    expect(isActiveCampaignStatus("open")).toBe(true);
    expect(isActiveCampaignStatus("submissions_closed")).toBe(true);
    expect(isActiveCampaignStatus("draft")).toBe(false);
    expect(isActiveCampaignStatus("closed")).toBe(false);
    expect(isActiveCampaignStatus("archived")).toBe(false);

    expect(
      isLiveCampaignPage({
        campaignStatus: "submissions_closed",
        submissions: [],
        rounds: [],
      })
    ).toBe(true);
    expect(
      isLiveCampaignPage({
        campaignStatus: "closed",
        submissions: [],
        rounds: [],
      })
    ).toBe(false);
  });
});

describe("single-image inference API & score_drift status", () => {
  it("omits max_batch_size when absent and preserves score_drift round entries", () => {
    const camp = parseCampaign({
      campaign_id: "testnet-cxr-002",
      title: "Testnet CXR 002",
      status: "open",
      manifest_version: 1,
      manifest_hash: "sha256:" + "a".repeat(64),
      manifest: {
        campaign_id: "testnet-cxr-002",
        labels: ["tuberculosis"],
        harness: {
          input_dtype: "uint16",
          prediction_decimals: 3,
        },
      },
    });
    expect(camp.manifest.harness.max_batch_size).toBeUndefined();
    expect(camp.manifest.harness.input_dtype).toBe("uint16");

    const detail = parseRoundDetail({
      round_id: 7,
      round_ordinal: 1,
      status: "completed",
      seed_block: 100,
      overtaken: false,
      winner_submission_id: null,
      entries: [
        {
          entry_id: 1,
          round_id: 7,
          submission_id: 42,
          sha256: "sha256:" + "9".repeat(64),
          hotkey: "5Drift",
          role: "challenger",
          status: "score_drift",
          reason_code: "SCORE_DRIFT",
          quality_score: 0.0,
          speed_score: 0.0,
          cost_score: 0.0,
          final_score: 0.0,
        },
      ],
    });
    expect(detail.entries[0].status).toBe("score_drift");
    expect(detail.entries[0].reason_code).toBe("SCORE_DRIFT");
    expect(detail.entries[0].final_score).toBe(0.0);

    const outcome = describeRoundOutcome(
      {
        status: "completed",
        overtaken: false,
        winner_submission_id: 42,
        void_reason: null,
        entries: [{ ...detail.entries[0], role: "leader" }],
      },
      0.4
    );
    expect(outcome.label).toBe("Retained");
    expect(outcome.hint).toContain("Leader drifted");
  });
});

describe("geometric intra-label metric_aggregation parity (PR #67 / testnet-cxr-002)", () => {
  it("matches validator round/quality.py for dual-geometric testnet-cxr-002 and preserves metric_aggregation in parsers", () => {
    const labels = ["tuberculosis", "silicosis", "pneumonia", "fibrosis"];
    const items: Array<{
      opaque_item_id: string;
      labels: Record<string, 0 | 1>;
    }> = [];
    let idx = 0;
    for (let k = 0; k < 50; k += 1) {
      items.push({
        opaque_item_id: `i${idx++}`,
        labels: Object.fromEntries(labels.map((l) => [l, 0 as 0 | 1])),
      });
    }
    for (const lbl of labels) {
      for (let k = 0; k < 10; k += 1) {
        items.push({
          opaque_item_id: `i${idx++}`,
          labels: Object.fromEntries(
            labels.map((l) => [l, (l === lbl ? 1 : 0) as 0 | 1])
          ),
        });
      }
    }
    for (const pair of [
      ["tuberculosis", "silicosis"],
      ["pneumonia", "fibrosis"],
    ]) {
      for (let k = 0; k < 5; k += 1) {
        items.push({
          opaque_item_id: `i${idx++}`,
          labels: Object.fromEntries(
            labels.map((l) => [l, (pair.includes(l) ? 1 : 0) as 0 | 1])
          ),
        });
      }
    }

    const scoringRuleRaw = {
      name: "weighted_quality_speed_cost_v2",
      metric: "auroc_fbeta",
      metric_aggregation: "geometric",
      label_aggregation: "geometric",
      healthy_negative_weight: 0.55,
      weights: { quality: 0.7, speed: 0.15, cost: 0.15 },
      overtake_epsilon: 0.01,
      min_crown_quality: 0.4,
      auroc: {
        weight: 0.6,
        max_fpr: 0.3,
        curve: {
          chance: 0.5,
          knee: 0.85,
          knee_value: 0.7,
          lower_curvature: 2.0,
          curvature: 2.0,
        },
      },
      fbeta: {
        weight: 0.4,
        beta: 2.0,
        threshold: 0.2,
        target_prevalence: 0.05,
        curve: {
          chance: 0.0,
          knee: 0.8,
          knee_value: 0.8,
          lower_curvature: 2.0,
          curvature: 2.0,
        },
      },
    };

    // 1) Parsers preserve metric_aggregation on campaign, round evidence, and entry report
    const parsedCampaign = parseCampaign({
      campaign_id: "testnet-cxr-002",
      title: "Testnet CXR 002",
      status: "open",
      manifest_hash: "sha256:" + "c".repeat(64),
      manifest: {
        manifest_version: 1,
        campaign_id: "testnet-cxr-002",
        labels,
        scoring_rule: scoringRuleRaw,
      },
    });
    expect(parsedCampaign.manifest.scoring_rule.metric_aggregation).toBe(
      "geometric"
    );
    expect(parsedCampaign.manifest.scoring_rule.healthy_negative_weight).toBe(
      0.55
    );

    const parsedReport = parseRoundEntryReport({
      entry_id: 1,
      round_id: 9,
      submission_id: 50,
      sha256: "sha256:" + "e".repeat(64),
      hotkey: "5Geom",
      role: "challenger",
      status: "scored",
      quality_score: 0.942936,
      final_score: 0.942936,
      quality_breakdown: {
        metric: "auroc_fbeta",
        metric_aggregation: "geometric",
        label_aggregation: "geometric",
        healthy_negative_weight: 0.55,
        auroc: {
          weight: 0.6,
          max_fpr: 0.3,
          mean_raw: 0.996765,
          quality_score: 0.999442,
        },
        fbeta: {
          weight: 0.4,
          beta: 2.0,
          threshold: 0.2,
          target_prevalence: 0.05,
          mean_raw: 0.934264,
          mean_adjusted: 0.916965,
          quality_score: 0.889386,
        },
      },
      per_label_metrics: {},
    });
    expect(parsedReport.quality_breakdown?.metric_aggregation).toBe(
      "geometric"
    );
    expect(parsedReport.quality_breakdown?.label_aggregation).toBe("geometric");

    const parsedEvidence = parseRoundEvidence({
      evidence_version: 1,
      round_id: 9,
      campaign_id: "testnet-cxr-002",
      round_ordinal: 1,
      status: "completed",
      seed_block: 300,
      manifest_hash: "sha256:" + "c".repeat(64),
      labels,
      prediction_decimals: 3,
      overtake_epsilon: 0.01,
      eligible_labels: labels,
      skipped_labels: [],
      items,
      scoring_rule: scoringRuleRaw,
      entries: [],
    });
    expect(parsedEvidence.scoring_rule.metric_aggregation).toBe("geometric");

    const baseEntry = {
      entry_id: 1,
      round_id: 9,
      submission_id: 50,
      sha256: "sha256:" + "e".repeat(64),
      hotkey: "5Geom",
      role: "challenger" as const,
      status: "scored" as const,
      reason_code: null,
      speed_score: 1,
      cost_score: 1,
      host_load_s: 2,
      host_eval_s: 8,
      sandbox_wall_s: 10,
      cost_usd: 0.01,
      gpu_requested: "T4",
      gpu_observed: "T4",
      cpus_requested: 2,
      memory_mib_requested: 4096,
      failed_items: 0,
      commit_block: 300,
      quality_breakdown: null,
      per_label_metrics: {},
      completed_at: null,
    };

    // 2) Realistic asymmetric model: fibrosis misses 3 pos + 3 healthy FP -> Python Q = 0.942936
    const asymRes = auditRoundEntry(parsedEvidence, {
      ...baseEntry,
      quality_score: 0.942936,
      final_score: 0.942936,
      predictions: Object.fromEntries(
        items.map((it, j) => [
          it.opaque_item_id,
          Object.fromEntries(
            labels.map((l) => [
              l,
              it.labels[l]
                ? l === "fibrosis" && j >= 97
                  ? 0.15
                  : 0.85
                : l === "fibrosis" && j < 3
                  ? 0.25
                  : 0.05,
            ])
          ),
        ])
      ),
    });
    expect(asymRes.metricAggregation).toBe("geometric");
    expect(asymRes.labelAggregation).toBe("geometric");
    expect(asymRes.recomputedQuality).toBeCloseTo(0.942936, 6);
    expect(asymRes.qualityDelta!).toBeLessThanOrEqual(1e-6);
    expect(asymRes.labels.fibrosis?.q).toBeCloseTo(0.79055, 5);

    // 3) Uncalibrated high-pAUROC / dead-threshold (< 0.20 everywhere) -> exact Q = 0.0
    const deadThrRes = auditRoundEntry(parsedEvidence, {
      ...baseEntry,
      quality_score: 0,
      final_score: 0,
      predictions: Object.fromEntries(
        items.map((it) => [
          it.opaque_item_id,
          Object.fromEntries(
            labels.map((l) => [l, it.labels[l] ? 0.19 : 0.05])
          ),
        ])
      ),
    });
    expect(deadThrRes.labels.tuberculosis?.qAuroc).toBe(1);
    expect(deadThrRes.labels.tuberculosis?.qFbeta).toBe(0);
    expect(deadThrRes.labels.tuberculosis?.q).toBe(0);
    expect(deadThrRes.recomputedQuality).toBe(0);
    expect(deadThrRes.qualityDelta).toBe(0);

    // 4) 3 perfect heads + 1 dead-threshold head -> exact Q = 0.0 (cross-label geometric collapse)
    const oneDeadRes = auditRoundEntry(parsedEvidence, {
      ...baseEntry,
      quality_score: 0,
      final_score: 0,
      predictions: Object.fromEntries(
        items.map((it) => [
          it.opaque_item_id,
          Object.fromEntries(
            labels.map((l) => [
              l,
              l === "tuberculosis"
                ? it.labels[l]
                  ? 0.19
                  : 0.05
                : it.labels[l]
                  ? 0.9
                  : 0.05,
            ])
          ),
        ])
      ),
    });
    expect(oneDeadRes.labels.tuberculosis?.q).toBe(0);
    expect(oneDeadRes.labels.silicosis?.q).toBe(1);
    expect(oneDeadRes.recomputedQuality).toBe(0);
    expect(oneDeadRes.qualityDelta).toBe(0);

    // 5) Oracle abnormal-only single-head detector under 55/45 + dual geometric -> Python Q = 0.060008
    const abnRes = auditRoundEntry(parsedEvidence, {
      ...baseEntry,
      quality_score: 0.060008,
      final_score: 0.060008,
      predictions: Object.fromEntries(
        items.map((it) => {
          const isSick = Object.values(it.labels).some((v) => v === 1);
          return [
            it.opaque_item_id,
            Object.fromEntries(labels.map((l) => [l, isSick ? 0.9 : 0.05])),
          ];
        })
      ),
    });
    expect(abnRes.recomputedQuality).toBeCloseTo(0.060008, 6);
    expect(abnRes.qualityDelta!).toBeLessThanOrEqual(1e-6);

    // 6) Legacy manifest without metric_aggregation defaults to arithmetic
    const legacyEvidence = parseRoundEvidence({
      ...parsedEvidence,
      campaign_id: "testnet-cxr-001",
      scoring_rule: {
        ...scoringRuleRaw,
        metric_aggregation: undefined,
        label_aggregation: undefined,
      },
    });
    const legacyRes = auditRoundEntry(legacyEvidence, {
      ...baseEntry,
      quality_score: 0.6,
      final_score: 0.6,
      predictions: Object.fromEntries(
        items.map((it) => [
          it.opaque_item_id,
          Object.fromEntries(
            labels.map((l) => [l, it.labels[l] ? 0.19 : 0.05])
          ),
        ])
      ),
    });
    expect(legacyRes.metricAggregation).toBe("arithmetic");
    expect(legacyRes.labelAggregation).toBe("arithmetic");
    expect(legacyRes.recomputedQuality).toBeCloseTo(0.6, 6);
  });

  it("parses min_overtake_pauroc_gain on campaign scoring_rule and round evidence (PR #71)", () => {
    const campWithGate = parseCampaign({
      id: "testnet-cxr-002",
      status: "open",
      manifest: {
        campaign_id: "testnet-cxr-002",
        labels: ["tuberculosis", "silicosis", "pneumonia", "fibrosis"],
        scoring_rule: {
          name: "weighted_quality_speed_cost_v2",
          metric: "auroc_fbeta",
          overtake_epsilon: 0.05,
          min_overtake_pauroc_gain: 0.01,
          min_crown_quality: 0.4,
          weights: { quality: 0.7, speed: 0.15, cost: 0.15 },
        },
      },
    });
    expect(campWithGate.manifest.scoring_rule.overtake_epsilon).toBe(0.05);
    expect(campWithGate.manifest.scoring_rule.min_overtake_pauroc_gain).toBe(
      0.01
    );

    const evidenceWithGate = parseRoundEvidence({
      evidence_version: 1,
      round_id: 108,
      campaign_id: "testnet-cxr-002",
      round_ordinal: 2,
      status: "completed",
      seed_block: 9600,
      manifest_hash: "sha256:abc",
      labels: ["tuberculosis"],
      prediction_decimals: 3,
      overtake_epsilon: 0.05,
      min_overtake_pauroc_gain: 0.01,
      scoring_rule: {
        name: "weighted_quality_speed_cost_v2",
        metric: "auroc_fbeta",
        overtake_epsilon: 0.05,
        min_overtake_pauroc_gain: 0.01,
        min_crown_quality: 0.4,
        weights: { quality: 0.7, speed: 0.15, cost: 0.15 },
      },
      items: [],
      entries: [],
    });
    expect(evidenceWithGate.overtake_epsilon).toBe(0.05);
    expect(evidenceWithGate.min_overtake_pauroc_gain).toBe(0.01);
    expect(evidenceWithGate.scoring_rule.min_overtake_pauroc_gain).toBe(0.01);

    const legacyEvidence = parseRoundEvidence({
      evidence_version: 1,
      round_id: 10,
      campaign_id: "testnet-cxr-001",
      round_ordinal: 1,
      status: "completed",
      seed_block: 8550000,
      manifest_hash: "sha256:def",
      labels: ["tuberculosis"],
      prediction_decimals: 3,
      overtake_epsilon: 0.01,
      scoring_rule: {
        name: "weighted_quality_speed_cost_v2",
        metric: "auroc_fbeta",
        overtake_epsilon: 0.01,
        min_crown_quality: 0.25,
        weights: { quality: 0.7, speed: 0.15, cost: 0.15 },
      },
      items: [],
      entries: [],
    });
    expect(legacyEvidence.min_overtake_pauroc_gain).toBeUndefined();
    expect(
      legacyEvidence.scoring_rule.min_overtake_pauroc_gain
    ).toBeUndefined();
  });

  it("filters non-scored score_drift/failed entries out of ScoreProgressChart helpers", () => {
    const entries = [
      {
        entry_id: 1,
        submission_id: 10,
        hotkey: "5A",
        role: "leader" as const,
        status: "scored" as const,
        final_score: 0.72,
        quality_score: 0.68,
      },
      {
        entry_id: 2,
        submission_id: 11,
        hotkey: "5B",
        role: "challenger" as const,
        status: "score_drift" as const,
        final_score: 0.0,
        quality_score: 0.0,
      },
      {
        entry_id: 3,
        submission_id: 12,
        hotkey: "5C",
        role: "challenger" as const,
        status: "failed" as const,
        final_score: 0.0,
        quality_score: 0.0,
      },
      {
        entry_id: 4,
        submission_id: 13,
        hotkey: "5D",
        role: "challenger" as const,
        status: "infra_failed" as const,
        final_score: null,
        quality_score: null,
      },
      {
        entry_id: 5,
        submission_id: 14,
        hotkey: "5E",
        role: "challenger" as const,
        status: "scored" as const,
        final_score: 0.0,
        quality_score: 0.0,
      },
    ];

    expect(
      entries.filter(isScoredProgressEntry).map((e) => e.entry_id)
    ).toEqual([1, 5]);
    const summary = summarizeProgressPointEntries(entries);
    expect(summary.scored.map((e) => e.entry_id)).toEqual([1, 5]);
    expect(summary.driftCount).toBe(1);
    expect(summary.failedCount).toBe(1);
    expect(summary.infraFailedCount).toBe(1);
    expect(summary.otherNonScoredCount).toBe(0);
  });

  it("describes non-scored audit entries instead of plotting inverted ROC curves", () => {
    expect(
      describeNonScoredAuditEntry({ status: "scored", reason_code: null })
    ).toBeNull();

    const drift = describeNonScoredAuditEntry({
      status: "score_drift",
      reason_code: "SCORE_DRIFT",
    });
    expect(drift).not.toBeNull();
    expect(drift?.tone).toBe("danger");
    expect(drift?.title).toContain("SCORE_DRIFT");
    expect(drift?.description).toContain("3 independently shuffled");

    const failed = describeNonScoredAuditEntry({
      status: "failed",
      reason_code: "EVAL_TIMEOUT",
    });
    expect(failed?.tone).toBe("danger");
    expect(failed?.title).toContain("EVAL_TIMEOUT");

    const infra = describeNonScoredAuditEntry({
      status: "infra_failed",
      reason_code: "SANDBOX_INFRA_ERROR",
    });
    expect(infra?.tone).toBe("warn");
    expect(infra?.title).toContain("SANDBOX_INFRA_ERROR");

    const running = describeNonScoredAuditEntry({
      status: "running",
      reason_code: null,
    });
    expect(running?.tone).toBe("neutral");
  });

  it("picks highest finite scored entry regardless of order and suppresses non-scored leader_score", () => {
    const unsorted = [
      {
        entry_id: 1,
        submission_id: 10,
        hotkey: "5A",
        role: "challenger" as const,
        status: "scored" as const,
        final_score: 0.42,
        quality_score: 0.4,
      },
      {
        entry_id: 2,
        submission_id: 11,
        hotkey: "5B",
        role: "challenger" as const,
        status: "score_drift" as const,
        final_score: 0.0,
        quality_score: 0.0,
      },
      {
        entry_id: 3,
        submission_id: 12,
        hotkey: "5C",
        role: "leader" as const,
        status: "scored" as const,
        final_score: 0.81,
        quality_score: 0.78,
      },
    ];
    expect(pickTopScoredEntry(unsorted)?.entry_id).toBe(3);
    expect(
      pickTopScoredEntry([
        { status: "score_drift" as const, final_score: 0.0 },
        { status: "failed" as const, final_score: 0.0 },
      ])
    ).toBeNull();

    // Retained drifted leader with persisted 0.0 must not plot as winning score
    expect(
      effectiveLeaderScore({
        leader_score: 0.0,
        winner_submission_id: 11,
        entries: unsorted,
      })
    ).toBeNull();

    // Vacant round where every entry failed/drifted must not plot as winning score
    expect(
      effectiveLeaderScore({
        leader_score: 0.0,
        winner_submission_id: null,
        entries: [unsorted[1]],
      })
    ).toBeNull();

    // Scored winner retains its leader_score
    expect(
      effectiveLeaderScore({
        leader_score: 0.81,
        winner_submission_id: 12,
        entries: unsorted,
      })
    ).toBe(0.81);
  });

  it("preserves efficiency_scaling: log_ratio across parsers, audit-math, and audit-summary (RADiant-subnet#80 parity)", () => {
    const camp = parseCampaign({
      campaign_id: "testnet-cxr-002",
      title: "CXR 002",
      status: "open",
      manifest_hash: "sha256:abc",
      manifest: {
        manifest_version: 1,
        campaign_id: "testnet-cxr-002",
        labels: ["tuberculosis"],
        scoring_rule: {
          name: "weighted_quality_speed_cost_v2",
          metric: "auroc_fbeta",
          metric_aggregation: "geometric",
          label_aggregation: "geometric",
          efficiency_scaling: "log_ratio",
          pricing_version: "modal-sandbox-v2",
          overtake_epsilon: 0.05,
          min_overtake_pauroc_gain: 0.01,
          min_crown_quality: 0.4,
          weights: { quality: 0.7, speed: 0.15, cost: 0.15 },
        },
      },
    });
    expect(camp.manifest.scoring_rule.efficiency_scaling).toBe("log_ratio");
    expect(camp.manifest.scoring_rule.pricing_version).toBe("modal-sandbox-v2");

    // Exact match with round/score.py:_efficiency_score
    expect(efficiencyScore(10, 10, "log_ratio")).toBe(1);
    expect(efficiencyScore(5, 10, "log_ratio")).toBe(1);
    expect(efficiencyScore(20, 10, "log_ratio")).toBeCloseTo(
      1 / (1 + Math.log(2)),
      12
    );
    expect(efficiencyScore(100, 1, "log_ratio")).toBeCloseTo(
      1 / (1 + Math.log(100)),
      12
    );
    expect(efficiencyScore(20, 10, "linear")).toBeCloseTo(0.5, 12);
    expect(efficiencyScore(10, null, "log_ratio")).toBe(1);

    // Full round composite score recomputation honoring min_crown_quality anchor gate + log_ratio
    const evidence = parseRoundEvidence({
      evidence_version: 1,
      round_id: 99,
      campaign_id: "testnet-cxr-002",
      round_ordinal: 1,
      status: "completed",
      seed_block: 8550000,
      manifest_hash: "sha256:abc",
      labels: ["tuberculosis"],
      prediction_decimals: 3,
      overtake_epsilon: 0.05,
      min_overtake_pauroc_gain: 0.01,
      scoring_rule: {
        name: "weighted_quality_speed_cost_v2",
        metric: "auroc_fbeta",
        metric_aggregation: "geometric",
        label_aggregation: "geometric",
        efficiency_scaling: "log_ratio",
        overtake_epsilon: 0.05,
        min_crown_quality: 0.4,
        weights: { quality: 0.7, speed: 0.15, cost: 0.15 },
      },
      items: [
        { opaque_item_id: "i1", item_index: 0, labels: { tuberculosis: true } },
        {
          opaque_item_id: "i2",
          item_index: 1,
          labels: { tuberculosis: false },
        },
      ],
      entries: [
        {
          entry_id: 1,
          submission_id: 10,
          sha256: "sha256:a",
          hotkey: "5A",
          role: "leader",
          status: "scored",
          sandbox_wall_s: 20,
          cost_usd: 0.04,
          quality_score: 0.75,
          predictions: {
            i1: { tuberculosis: 0.9 },
            i2: { tuberculosis: 0.1 },
          },
        },
        {
          entry_id: 2,
          submission_id: 11,
          sha256: "sha256:b",
          hotkey: "5B",
          role: "challenger",
          status: "scored",
          sandbox_wall_s: 10,
          cost_usd: 0.01,
          quality_score: 0.65,
          predictions: {
            i1: { tuberculosis: 0.8 },
            i2: { tuberculosis: 0.2 },
          },
        },
        {
          // Below min_crown_quality (0.4): must NOT set min_t / min_c anchor
          entry_id: 3,
          submission_id: 12,
          sha256: "sha256:c",
          hotkey: "5C",
          role: "challenger",
          status: "scored",
          sandbox_wall_s: 1,
          cost_usd: 0.0001,
          quality_score: 0.2,
          predictions: {
            i1: { tuberculosis: 0.5 },
            i2: { tuberculosis: 0.5 },
          },
        },
      ],
    });

    expect(evidence.scoring_rule.efficiency_scaling).toBe("log_ratio");
    const scores = recomputeRoundCompositeScores(evidence);
    // Entry 2 is the qualified anchor (t=10, c=0.01) -> S=1, C=1
    expect(scores[2].speed).toBe(1);
    expect(scores[2].cost).toBe(1);
    // Entry 1 has 2x wall, 4x cost vs Entry 2 -> log_ratio S = 1/(1+ln 2), C = 1/(1+ln 4)
    const expS1 = 1 / (1 + Math.log(2));
    const expC1 = 1 / (1 + Math.log(4));
    expect(scores[1].speed).toBeCloseTo(expS1, 6);
    expect(scores[1].cost).toBeCloseTo(expC1, 6);
    expect(scores[1].finalScore).toBeCloseTo(
      0.75 * (0.7 + 0.15 * expS1 + 0.15 * expC1),
      6
    );
    // Entry 3 is faster than qualified anchor -> clamped to 1.0
    expect(scores[3].speed).toBe(1);
    expect(scores[3].cost).toBe(1);

    // Server audit summary & markdown expose efficiency_scaling
    const summary = buildRoundAuditSummary(evidence);
    expect(summary.scoring_rule.efficiency_scaling).toBe("log_ratio");
    const md = formatRoundAuditMarkdown(summary);
    expect(md).toContain("efficiency=log_ratio");
  });

  it("enforces dynamic anchor_quality_margin, parses efficiency_overtake, and formats fractional weights", () => {
    expect(formatWeightPercent(0.85)).toBe("85%");
    expect(formatWeightPercent(0.075)).toBe("7.5%");
    expect(formatWeightPercent(0.15)).toBe("15%");
    expect(formatAnchorMargin(0.05)).toBe("0.05");
    expect(formatAnchorMargin(0.004)).toBe("0.004");
    expect(formatAnchorMargin(0)).toBe("0.00");

    const baseScoringRule = {
      name: "weighted_quality_speed_cost_v2",
      metric: "auroc_fbeta",
      metric_aggregation: "geometric",
      label_aggregation: "geometric",
      efficiency_scaling: "log_ratio",
      overtake_epsilon: 0.03,
      min_overtake_pauroc_gain: 0.025,
      require_non_regressing_quality: true,
      anchor_quality_margin: 0.05,
      efficiency_overtake: {
        min_speedup_ratio: 2.0,
        min_cost_reduction_ratio: 2.0,
        max_quality_drop: 0.003,
        max_pauroc_drop: 0.003,
        max_label_pauroc_drop: 0.005,
        max_label_q_drop: 0.015,
      },
      min_crown_quality: 0.4,
      weights: { quality: 0.9, speed: 0.05, cost: 0.05 },
    };

    // Case 1: Active leader (Q=0.72) + fast low-Q decoy (Q=0.405 < 0.72 - 0.05 = 0.67).
    // Decoy must NOT anchor min_t / min_c, so leader keeps S=1, C=1, final=0.72.
    const leaderEv = parseRoundEvidence({
      evidence_version: 1,
      round_id: 101,
      campaign_id: "testnet-cxr-002",
      round_ordinal: 2,
      status: "completed",
      seed_block: 8551000,
      manifest_hash: "sha256:def",
      labels: ["tuberculosis"],
      prediction_decimals: 3,
      overtake_epsilon: 0.05,
      min_overtake_pauroc_gain: 0.025,
      scoring_rule: baseScoringRule,
      items: [
        { opaque_item_id: "i1", item_index: 0, labels: { tuberculosis: true } },
        {
          opaque_item_id: "i2",
          item_index: 1,
          labels: { tuberculosis: false },
        },
      ],
      entries: [
        {
          entry_id: 1,
          submission_id: 10,
          sha256: "sha256:a",
          hotkey: "5Leader",
          role: "leader",
          status: "scored",
          sandbox_wall_s: 25,
          cost_usd: 0.017,
          quality_score: 0.72,
          predictions: {
            i1: { tuberculosis: 0.9 },
            i2: { tuberculosis: 0.1 },
          },
        },
        {
          entry_id: 2,
          submission_id: 11,
          sha256: "sha256:b",
          hotkey: "5Decoy",
          role: "challenger",
          status: "scored",
          sandbox_wall_s: 1.5,
          cost_usd: 0.0001,
          quality_score: 0.405,
          predictions: {
            i1: { tuberculosis: 0.6 },
            i2: { tuberculosis: 0.4 },
          },
        },
      ],
    });

    expect(leaderEv.scoring_rule.anchor_quality_margin).toBe(0.05);
    expect(leaderEv.scoring_rule.efficiency_overtake).toEqual({
      min_speedup_ratio: 2.0,
      min_cost_reduction_ratio: 2.0,
      max_quality_drop: 0.003,
      max_pauroc_drop: 0.003,
      max_label_pauroc_drop: 0.005,
      max_label_q_drop: 0.015,
    });
    const leaderScores = recomputeRoundCompositeScores(leaderEv);
    expect(leaderScores[1].speed).toBe(1);
    expect(leaderScores[1].cost).toBe(1);
    expect(leaderScores[1].finalScore).toBeCloseTo(0.72, 6);
    expect(leaderScores[2].speed).toBe(1);
    expect(leaderScores[2].cost).toBe(1);
    expect(leaderScores[2].finalScore).toBeCloseTo(0.405, 6);

    // Case 2: Vacant crown (no leader) — ref_Q = max(qualified Q) = 0.72,
    // so Q=0.58 fast CPU challenger is excluded from anchor pool.
    const vacantEv = parseRoundEvidence({
      ...leaderEv,
      round_id: 102,
      entries: [
        { ...leaderEv.entries[0], entry_id: 10, role: "challenger" },
        {
          ...leaderEv.entries[1],
          entry_id: 11,
          role: "challenger",
          quality_score: 0.58,
          sandbox_wall_s: 2.0,
          cost_usd: 0.0002,
        },
      ],
    });
    const vacantScores = recomputeRoundCompositeScores(vacantEv);
    expect(vacantScores[10].speed).toBe(1);
    expect(vacantScores[10].cost).toBe(1);
    expect(vacantScores[10].finalScore).toBeCloseTo(0.72, 6);

    const summary = buildRoundAuditSummary(leaderEv);
    expect(summary.scoring_rule.require_non_regressing_quality).toBe(true);
    expect(summary.scoring_rule.anchor_quality_margin).toBe(0.05);
    expect(summary.scoring_rule.efficiency_overtake).toEqual(
      baseScoringRule.efficiency_overtake
    );
    const md = formatRoundAuditMarkdown(summary);
    expect(md).toContain("anchor margin=0.05");
    expect(md).toContain("overtake ε=+5.00%");
    expect(md).toContain("min ΔAUROC>=+0.025");
    expect(md).toContain("non-regressing Q");
    expect(md).toContain("efficiency overtake>=2x speed/2x cost");
    expect(md).toContain("per-label ΔAUROC>=-0.005");
    expect(md).toContain("per-label Δq>=-0.015");

    // P1-3 parity: a fast spoiler within anchor_quality_margin that fails a per-label
    // efficiency_overtake drop guard must NOT anchor min_t / min_c against an active leader.
    const spoilerEv = parseRoundEvidence({
      ...leaderEv,
      round_id: 103,
      labels: ["fibrosis", "tuberculosis"],
      scoring_rule: { ...baseScoringRule, anchor_quality_margin: 0.003 },
      entries: [
        {
          ...leaderEv.entries[0],
          entry_id: 20,
          submission_id: 20,
          role: "leader",
          sandbox_wall_s: 20,
          cost_usd: 0.015,
          quality_score: 0.7,
          per_label_metrics: {
            fibrosis: { included: true, auroc: 0.85, q: 0.7 },
            tuberculosis: { included: true, auroc: 0.85, q: 0.7 },
          },
        },
        {
          ...leaderEv.entries[1],
          entry_id: 21,
          submission_id: 21,
          role: "challenger",
          sandbox_wall_s: 10,
          cost_usd: 0.0075,
          quality_score: 0.7,
          per_label_metrics: {
            fibrosis: { included: true, auroc: 0.85, q: 0.7 },
            tuberculosis: { included: true, auroc: 0.85, q: 0.7 },
          },
        },
        {
          ...leaderEv.entries[1],
          entry_id: 22,
          submission_id: 22,
          role: "challenger",
          sandbox_wall_s: 0.5,
          cost_usd: 0.0001,
          quality_score: 0.6971,
          per_label_metrics: {
            fibrosis: { included: true, auroc: 0.855, q: 0.7 },
            tuberculosis: { included: true, auroc: 0.84, q: 0.694 },
          },
        },
      ],
    });
    const spoilerScores = recomputeRoundCompositeScores(spoilerEv);
    expect(spoilerScores[21].speed).toBe(1);
    expect(spoilerScores[21].cost).toBe(1);
    expect(spoilerScores[21].finalScore).toBeGreaterThan(
      spoilerScores[20].finalScore * 1.03
    );

    // Fallback: when top-level min_overtake_pauroc_gain is omitted on evidence, inherit from scoring_rule.
    const noTopGainEv = parseRoundEvidence({
      ...leaderEv,
      min_overtake_pauroc_gain: undefined,
    });
    expect(
      buildRoundAuditSummary(noTopGainEv).scoring_rule.min_overtake_pauroc_gain
    ).toBe(0.025);

    // Small non-zero anchor margins (e.g. 0.004) must remain visibly non-zero in Markdown.
    const smallMarginEv = parseRoundEvidence({
      ...leaderEv,
      scoring_rule: { ...baseScoringRule, anchor_quality_margin: 0.004 },
    });
    expect(
      formatRoundAuditMarkdown(buildRoundAuditSummary(smallMarginEv))
    ).toContain("anchor margin=0.004");
  });

  it("uses Python banker's rounding (round-half-to-even) at 6-decimal midpoints", () => {
    // 5 / 128 = 0.0390625 is an exact IEEE-754 6-decimal midpoint:
    // Python round(0.0390625, 6) == 0.039062, whereas JS toFixed(6) produces 0.039063
    // (a 1e-6 discrepancy that previously triggered false verified=false alerts).
    expect(roundHalfToEven(0.0390625, 6)).toBe(0.039062);
    expect(roundHalfToEven(0.0390635, 6)).toBe(0.039064);
    // Double-rounding traps where naive (value * 10**d) shifts an exact binary64 value onto .5:
    expect(roundHalfToEven(0.2005, 3)).toBe(0.201);
    expect(roundHalfToEven(0.9332234999999999, 6)).toBe(0.933223);

    // Construct an exact AUROC-only round where rawQuality = 0.0390625:
    // curve: chance=0.5, knee=1.0, knee_value=1.0, lower_curvature=1.0 => q = (auroc - 0.5) / 0.5
    // With 16 pos, 16 neg (256 pairs), 133 concordant pairs => auroc = 133/256 = 0.51953125
    // => rawQuality = (133/256 - 0.5) / 0.5 = 5 / 128 = 0.0390625 exactly.
    const items = [];
    const preds: Record<string, Record<string, number>> = {};
    // 16 positives & 16 negatives: give 8 positives score 0.9, 8 positives score 0.1;
    // give 5 negatives score 0.5 (below high pos, above low pos -> 8*5=40 concordant)
    // wait: simpler exact count: put all 16 negs at 0.5; put 8 pos at 0.9 (128 concordant),
    // 1 pos at 0.5 (8 half-ties = +4? wait 128+5=133). Instead: 16 negs with scores 0.01..0.16,
    // 8 pos at 0.90 (8*16=128), 1 pos at 0.055 (beats 5 negs: 0.01..0.05 -> +5 = 133), 7 pos at 0.001 (0).
    for (let i = 0; i < 16; i++) {
      const id = `n${i}`;
      items.push({ opaque_item_id: id, labels: { tuberculosis: 0 } });
      preds[id] = { tuberculosis: Number(((i + 1) * 0.01).toFixed(3)) };
    }
    for (let i = 0; i < 16; i++) {
      const id = `p${i}`;
      items.push({ opaque_item_id: id, labels: { tuberculosis: 1 } });
      const score = i < 8 ? 0.9 : i === 8 ? 0.055 : 0.001;
      preds[id] = { tuberculosis: score };
    }

    const ev = parseRoundEvidence({
      evidence_version: 1,
      round_id: 276,
      round_ordinal: 1,
      campaign_id: "midpoint-test",
      status: "completed",
      seed_block: 1000,
      manifest_hash: "sha256:" + "0".repeat(64),
      labels: ["tuberculosis"],
      eligible_labels: ["tuberculosis"],
      skipped_labels: [],
      prediction_decimals: 3,
      scoring_rule: {
        name: "weighted_quality_speed_cost_v2",
        metric: "auroc",
        weights: { quality: 0.9, speed: 0.05, cost: 0.05 },
        overtake_epsilon: 0.03,
        label_weights: { tuberculosis: 1.0 },
        curve: {
          chance: 0.5,
          knee: 1.0,
          knee_value: 1.0,
          lower_curvature: 1.0,
          curvature: 1.0,
        },
      },
      items,
      entries: [
        {
          entry_id: 1,
          submission_id: 10,
          hotkey: "5Test",
          role: "challenger",
          status: "scored",
          sandbox_wall_s: 10,
          cost_usd: 0.01,
          quality_score: 0.039062,
          speed_score: 1.0,
          cost_score: 1.0,
          final_score: 0.039062,
          failed_items: 0,
          per_label_metrics: {},
          predictions: preds,
        },
      ],
    });

    const audited = auditRoundEntry(ev, ev.entries[0]);
    expect(audited.recomputedQuality).toBe(0.039062);
    expect(audited.qualityDelta).toBe(0);

    const composite = recomputeRoundCompositeScores(ev);
    expect(composite[1].quality).toBe(0.039062);
    expect(composite[1].finalScore).toBe(0.039062);

    const summary = buildRoundAuditSummary(ev);
    expect(summary.entries[0].verified).toBe(true);
  });

  it("enforces min_overtake_error_reduction and clinical_overtake_quality_only parity with RADiant-subnet PR #97", () => {
    const camp = parseCampaign({
      id: "testnet-cxr-002",
      title: "Testnet CXR 002",
      status: "open",
      manifest_version: 1,
      manifest_hash: "sha256:abc",
      manifest: {
        campaign_id: "testnet-cxr-002",
        labels: ["fibrosis", "pneumonia", "silicosis", "tuberculosis"],
        scoring_rule: {
          name: "weighted_quality_speed_cost_v2",
          metric: "auroc_fbeta",
          weights: { quality: 0.9, speed: 0.05, cost: 0.05 },
          overtake_epsilon: 0.03,
          min_overtake_pauroc_gain: 0.05,
          min_overtake_error_reduction: 0.7,
          clinical_overtake_quality_only: true,
          require_non_regressing_quality: true,
          anchor_quality_margin: 0.003,
          min_crown_quality: 0.4,
        },
      },
    });
    expect(camp.manifest.scoring_rule.min_overtake_pauroc_gain).toBe(0.05);
    expect(camp.manifest.scoring_rule.min_overtake_error_reduction).toBe(0.7);
    expect(camp.manifest.scoring_rule.clinical_overtake_quality_only).toBe(
      true
    );

    // 1. Near-ceiling headroom cap: leader pAUROC=0.96 -> effective_gain = min(0.05, 0.7*0.04) = 0.028.
    //    Fast challenger at pAUROC=0.985 (+0.025 < 0.028) must NOT anchor; challenger at 0.988 (+0.028)
    //    with Q=0.87 > 0.85 DOES clear Path 1 and anchors min_t/min_c.
    const baseRule = {
      name: "weighted_quality_speed_cost_v2",
      metric: "auroc_fbeta",
      metric_aggregation: "geometric",
      label_aggregation: "geometric",
      efficiency_scaling: "linear",
      weights: { quality: 0.7, speed: 0.15, cost: 0.15 },
      overtake_epsilon: 0.03,
      min_overtake_pauroc_gain: 0.05,
      min_overtake_error_reduction: 0.7,
      clinical_overtake_quality_only: true,
      require_non_regressing_quality: true,
      anchor_quality_margin: 0.1,
      min_crown_quality: 0.4,
      auroc: { weight: 0.6, max_fpr: 0.3 },
      efficiency_overtake: {
        min_speedup_ratio: 2.0,
        min_cost_reduction_ratio: 2.0,
        max_quality_drop: 0.003,
        max_pauroc_drop: 0.003,
        max_label_pauroc_drop: 0.01,
        max_label_q_drop: 0.01,
      },
    };
    const mkEntry = (
      id: number,
      role: "leader" | "challenger",
      q: number,
      wall: number,
      cost: number,
      labelAucs: Record<string, number>,
      labelQs?: Record<string, number>
    ) => ({
      entry_id: id,
      submission_id: id,
      sha256: `sha256:${id}`,
      hotkey: `5HK${id}`,
      role,
      status: "scored",
      sandbox_wall_s: wall,
      cost_usd: cost,
      quality_score: q,
      per_label_metrics: Object.fromEntries(
        Object.entries(labelAucs).map(([lbl, auc]) => [
          lbl,
          { included: true, auroc: auc, q: labelQs ? labelQs[lbl] : q },
        ])
      ),
      predictions: {},
    });

    const lbls = ["fibrosis", "pneumonia", "silicosis", "tuberculosis"];
    const sameLbl = (v: number) => Object.fromEntries(lbls.map((l) => [l, v]));

    const nearMissEv = parseRoundEvidence({
      evidence_version: 1,
      round_id: 201,
      campaign_id: "testnet-cxr-002",
      round_ordinal: 1,
      status: "completed",
      seed_block: 9000000,
      manifest_hash: "sha256:abc",
      labels: lbls,
      prediction_decimals: 3,
      overtake_epsilon: 0.03,
      min_overtake_pauroc_gain: 0.05,
      scoring_rule: baseRule,
      items: [],
      entries: [
        mkEntry(1, "leader", 0.85, 20, 0.02, sameLbl(0.96)),
        mkEntry(2, "challenger", 0.87, 10.5, 0.011, sameLbl(0.985)), // +0.025 < 0.028 and <2x faster
      ],
    });
    const nearMissScores = recomputeRoundCompositeScores(nearMissEv);
    expect(nearMissScores[1].speed).toBe(1);
    expect(nearMissScores[1].cost).toBe(1);

    const headroomPassEv = parseRoundEvidence({
      ...nearMissEv,
      round_id: 202,
      entries: [
        mkEntry(1, "leader", 0.85, 20, 0.02, sameLbl(0.96)),
        mkEntry(2, "challenger", 0.87, 10.5, 0.011, sameLbl(0.988)), // +0.028 >= 0.028 & Q > leader.Q -> anchors!
      ],
    });
    const headroomPassScores = recomputeRoundCompositeScores(headroomPassEv);
    expect(headroomPassScores[2].speed).toBe(1);
    expect(headroomPassScores[1].speed).toBeCloseTo(10.5 / 20, 6);

    // 2. Equal-Q anchor-pool exclusion (CodeRabbit parity with round/score.py):
    //    Equal-Q challenger clears headroom mean pAUROC (+0.04225) but fails per-label Path-2
    //    drop guard (fibrosis 0.929 vs 0.940, drop 0.011 > 0.01) -> excluded from anchor pool!
    const equalQSpoilerEv = parseRoundEvidence({
      ...nearMissEv,
      round_id: 203,
      entries: [
        mkEntry(30, "leader", 0.72, 30, 0.02, sameLbl(0.94)),
        mkEntry(31, "challenger", 0.718, 10, 0.003, sameLbl(0.938)),
        mkEntry(32, "challenger", 0.72, 1, 0.0001, {
          fibrosis: 0.929,
          pneumonia: 1.0,
          silicosis: 1.0,
          tuberculosis: 1.0,
        }),
      ],
    });
    const spoilerScores = recomputeRoundCompositeScores(equalQSpoilerEv);
    expect(spoilerScores[31].speed).toBe(1);
    expect(spoilerScores[31].cost).toBe(1);
    expect(spoilerScores[31].finalScore).toBeCloseTo(0.718, 6);

    // 3. Equal-Q valid efficiency challenger falls through strict Path-1 to Path-2 and anchors.
    const equalQEffEv = parseRoundEvidence({
      ...nearMissEv,
      round_id: 204,
      entries: [
        mkEntry(40, "leader", 0.85, 10, 0.002, sameLbl(0.96)),
        mkEntry(41, "challenger", 0.85, 5, 0.001, sameLbl(0.988)),
      ],
    });
    const equalQEffScores = recomputeRoundCompositeScores(equalQEffEv);
    expect(equalQEffScores[41].speed).toBe(1);
    expect(equalQEffScores[40].speed).toBeCloseTo(0.5, 6);

    // 4. Audit summary & Markdown expose both new pins cleanly.
    const summary = buildRoundAuditSummary(nearMissEv);
    expect(summary.scoring_rule.min_overtake_error_reduction).toBe(0.7);
    expect(summary.scoring_rule.clinical_overtake_quality_only).toBe(true);
    const md = formatRoundAuditMarkdown(summary);
    expect(md).toContain(
      "min ΔpAUROC>=+0.05 (capped at 70% error reduction, Δ>0)"
    );
    expect(md).toContain("Path-1 Q>leader.Q (quality-only)");

    // 5. Fractional error-reduction percentages (e.g. 0.004 -> 0.4%) must not round to 0%,
    //    and quality-only display must require v2 + min_overtake_pauroc_gain > 0.
    const fractionalEv = parseRoundEvidence({
      ...nearMissEv,
      scoring_rule: { ...baseRule, min_overtake_error_reduction: 0.004 },
    });
    expect(
      formatRoundAuditMarkdown(buildRoundAuditSummary(fractionalEv))
    ).toContain("min ΔpAUROC>=+0.05 (capped at 0.4% error reduction, Δ>0)");

    const noGainQualityOnlyEv = parseRoundEvidence({
      ...nearMissEv,
      min_overtake_pauroc_gain: undefined,
      scoring_rule: {
        ...baseRule,
        min_overtake_pauroc_gain: 0,
        clinical_overtake_quality_only: true,
        require_non_regressing_quality: true,
      },
    });
    const noGainMd = formatRoundAuditMarkdown(
      buildRoundAuditSummary(noGainQualityOnlyEv)
    );
    expect(noGainMd).not.toContain("Path-1 Q>leader.Q (quality-only)");
    expect(noGainMd).toContain("non-regressing Q");
  });
});
