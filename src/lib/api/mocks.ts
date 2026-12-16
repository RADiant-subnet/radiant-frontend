import { auditRoundEntry, fbetaChanceBaseline } from "@/lib/api/audit-math";
import { ApiError } from "@/lib/api/errors";
import type {
  Campaign,
  CampaignLeader,
  CampaignSubmissionDetail,
  HealthResponse,
  InfoResponse,
  LeaderHistoryResponse,
  PerLabelMetric,
  QualityBreakdown,
  RoundDetail,
  RoundEntry,
  RoundEntryReport,
  RoundEvidence,
  RoundEvidenceEntry,
  RoundsPage,
  ScoreProgressSeries,
  SolutionReveal,
  SubmissionLogsResponse,
  SubmissionLookup,
  SubmissionsPage,
  WeightSet,
} from "@/lib/api/types";

export function apiMocksEnabled(): boolean {
  const raw = process.env.RADIANT_USE_MOCKS?.trim().toLowerCase();
  return raw === "1" || raw === "true" || raw === "yes";
}

const LABELS = ["fibrosis", "pneumonia", "silicosis", "tuberculosis"] as const;

const SHA_WINNER =
  "sha256:a1b2c3d4e5f60718293a4b5c6d7e8f90123456789abcdef0123456789abcdef0";
const CODE_SHA_WINNER =
  "sha256:c1d2e3f4a5b60718293a4b5c6d7e8f90123456789abcdef0123456789abcdef1";
const SHA_INCUMBENT =
  "sha256:b2c3d4e5f60718293a4b5c6d7e8f90123456789abcdef0123456789abcdef123";
const CODE_SHA_INCUMBENT =
  "sha256:d2e3f4a5b60718293a4b5c6d7e8f90123456789abcdef0123456789abcdef456";
const SHA_SEED =
  "sha256:00112233445566778899aabbccddeeff00112233445566778899aabbccddeeff";
const SHA_CHALLENGER_R2 =
  "sha256:778899aabbccddeeff00112233445566778899aabbccddeeff00112233445566";
const SHA_QUEUED =
  "sha256:e3f4a5b60718293a4b5c6d7e8f90123456789abcdef0123456789abcdef7890a";
const CODE_SHA_QUEUED =
  "sha256:e5f60718293a4b5c6d7e8f90123456789abcdef0123456789abcdef01237890b";
const SHA_REJECTED =
  "sha256:f4a5b60718293a4b5c6d7e8f90123456789abcdef0123456789abcdef0123456";

const HK_WINNER = "5GZ9S5qgBrHCMr3kdvQ8hXdpZqz9D4eW7xvYxpRQHoVUuGKi";
const HK_INCUMBENT = "5HK123456789012345678901234567890123456789012xyz";
const HK_QUEUED = "5FJ892345678901234567890123456789012345678901abc";
const HK_REJECTED = "5DR781234567890123456789012345678901234567890def";

const MOCK_CAMPAIGN: Campaign = {
  campaign_id: "testnet-cxr-01",
  title: "Testnet Chest X-Ray 01: TB, Silicosis, Pneumonia, Fibrosis",
  status: "open",
  accepting_submissions: true,
  manifest_hash:
    "sha256:11223344556677889900aabbccddeeff11223344556677889900aabbccddeeff",
  manifest: {
    manifest_version: 1,
    campaign_id: "testnet-cxr-01",
    labels: [...LABELS],
    solution: {
      base_class: "radiant_sdk.models.v1:ChestXRayClassifier",
      sdk_version: "1.0.0",
      format: "r1",
    },
    data_pool: {
      source: "datahive",
      api_version: "v1",
      countries: [],
      positive_certainty: ["definite", "probable"],
    },
    hardware: {
      allowed_gpus: ["L40S", "T4"],
      max_cpus: 8,
      max_memory_mib: 32768,
    },
    limits: {
      max_solution_zip_mb: 10,
      max_solution_unzipped_mb: 50,
      max_weights_mb: 2048,
      image_cap_gb: 10,
      modal_build_timeout_s: 1800,
      model_load_timeout_s: 120,
      eval_timeout_min_s: 300,
      eval_timeout_per_megapixel_s: 0.05,
    },
    harness: {
      input_dtype: "uint16",
      max_batch_size: 64,
      prediction_decimals: 3,
    },
    rounds: {
      round_size: 10,
      round_max_size: 15,
      round_max_wait_s: 129600,
      round_sample_size: 100,
      min_positives_per_label: 15,
      min_negatives_per_label: 20,
    },
    scoring_rule: {
      name: "weighted_quality_speed_cost_v1",
      metric: "auroc_fbeta",
      weights: { quality: 0.7, speed: 0.15, cost: 0.15 },
      overtake_epsilon: 0.01,
      label_weights: {
        fibrosis: 1.0,
        pneumonia: 1.0,
        silicosis: 1.0,
        tuberculosis: 1.0,
      },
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
    gates: {
      weights_formats: ["safetensors"],
      obfuscation_rules: "radiant-v1",
    },
    emission_rule: {
      name: "linear_decay",
      start_weight: 0.1,
      floor_weight: 0.02,
      decay_blocks: 201600,
    },
  },
  labels: [...LABELS],
  allowed_gpus: ["L40S", "T4"],
  submission_fee: {
    amount_tao: "0.01",
    recipient: "5GYfPfFRQPaLytjCyT78X769ZU9xm5tL43dN11sknTiZx34a",
  },
  submission_fee_history: [
    {
      amount_tao: "0.01",
      recipient: "5GYfPfFRQPaLytjCyT78X769ZU9xm5tL43dN11sknTiZx34a",
      effective_from_block: 0,
    },
  ],
  visibility: {
    mode: "public_after_reveal",
    reveal_delay_s: 172800,
    fast_reveal_quality_threshold: 0.5,
    fast_reveal_delay_s: 21600,
  },
  opened_at_block: 8500000,
  created_at: "2026-12-01T00:00:00+00:00",
  updated_at: "2026-12-08T12:00:00+00:00",
};

/** Deterministic PRNG (Mulberry32) so mock round evidence is reproducible across SSR and CSR. */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function approxNormal(rng: () => number): number {
  return (rng() + rng() + rng() + rng() - 2) * 0.866;
}

type SyntheticEntrySpec = {
  entry_id: number;
  submission_id: number;
  sha256: string;
  hotkey: string;
  role: "leader" | "challenger";
  commit_block: number;
  gpu: string;
  host_load_s: number;
  host_eval_s: number;
  cost_usd: number;
  completed_at: string;
  /** Separation between positive and negative score distributions (higher => higher AUROC/F2). */
  separation: number;
  seedOffset: number;
};

type SynthesizedRound = {
  detail: RoundDetail;
  evidence: RoundEvidence;
};

/**
 * Build a complete mock round + evidence bundle whose validator-reported
 * `quality_score`, `quality_breakdown`, `per_label_metrics`, and `final_score`
 * are derived directly from `auditRoundEntry()` so the Audit Explorer verifies
 * to Δ = 0.000000 on every entry.
 */
function buildMockRound(spec: {
  round_id: number;
  round_ordinal: number;
  seed_block: number;
  leader_submission_id: number;
  winner_submission_id: number;
  overtaken: boolean;
  started_at: string;
  heartbeat_at: string;
  settled_at: string;
  entries: [SyntheticEntrySpec, SyntheticEntrySpec];
}): SynthesizedRound {
  const rule = MOCK_CAMPAIGN.manifest.scoring_rule;
  const rngItems = mulberry32(spec.seed_block);

  const prevalences: Record<(typeof LABELS)[number], number> = {
    fibrosis: 0.24,
    pneumonia: 0.28,
    silicosis: 0.19,
    tuberculosis: 0.22,
  };

  const items: RoundEvidence["items"] = Array.from(
    { length: 100 },
    (_, idx) => {
      const idHex = ((spec.round_id << 8) + idx).toString(16).padStart(4, "0");
      return {
        opaque_item_id: idHex.repeat(16),
        labels: {
          fibrosis: (rngItems() < prevalences.fibrosis ? 1 : 0) as 0 | 1,
          pneumonia: (rngItems() < prevalences.pneumonia ? 1 : 0) as 0 | 1,
          silicosis: (rngItems() < prevalences.silicosis ? 1 : 0) as 0 | 1,
          tuberculosis: (rngItems() < prevalences.tuberculosis ? 1 : 0) as
            0 | 1,
        },
      };
    }
  );

  const minEval = Math.min(...spec.entries.map((e) => e.host_eval_s));
  const minCost = Math.min(...spec.entries.map((e) => e.cost_usd));

  const evidenceEntries: RoundEvidenceEntry[] = [];
  const detailEntries: RoundEntry[] = [];

  for (const ent of spec.entries) {
    const rngPred = mulberry32(spec.seed_block * 31 + ent.seedOffset);
    const predictions: Record<string, Record<string, number>> = {};

    for (const item of items) {
      const row: Record<string, number> = {};
      for (const lbl of LABELS) {
        const truth = item.labels[lbl];
        const center = truth
          ? 0.5 + ent.separation * 0.24
          : 0.5 - ent.separation * 0.2;
        const raw = center + approxNormal(rngPred) * 0.28;
        row[lbl] = Number(Math.max(0.01, Math.min(0.99, raw)).toFixed(3));
      }
      predictions[item.opaque_item_id] = row;
    }

    const tempEvidence: RoundEvidence = {
      evidence_version: 1,
      round_id: spec.round_id,
      campaign_id: MOCK_CAMPAIGN.campaign_id,
      round_ordinal: spec.round_ordinal,
      status: "completed",
      seed_block: spec.seed_block,
      manifest_hash: MOCK_CAMPAIGN.manifest_hash,
      labels: [...LABELS],
      prediction_decimals: 3,
      overtake_epsilon: rule.overtake_epsilon,
      scoring_rule: rule,
      leader_submission_id: spec.leader_submission_id,
      winner_submission_id: spec.winner_submission_id,
      leader_quality: null,
      overtaken: spec.overtaken,
      eligible_labels: [...LABELS],
      skipped_labels: [],
      started_at: spec.started_at,
      settled_at: spec.settled_at,
      items,
      entries: [],
    };

    const tempEntry: RoundEvidenceEntry = {
      entry_id: ent.entry_id,
      round_id: spec.round_id,
      submission_id: ent.submission_id,
      sha256: ent.sha256,
      hotkey: ent.hotkey,
      role: ent.role,
      status: "scored",
      reason_code: null,
      gpu_requested: ent.gpu,
      gpu_observed: ent.gpu,
      cpus_requested: 4,
      memory_mib_requested: 4096,
      host_load_s: ent.host_load_s,
      host_eval_s: ent.host_eval_s,
      sandbox_wall_s: Number((ent.host_load_s + ent.host_eval_s).toFixed(2)),
      cost_usd: ent.cost_usd,
      quality_score: null,
      quality_breakdown: null,
      speed_score: null,
      cost_score: null,
      final_score: null,
      per_label_metrics: {},
      failed_items: 0,
      completed_at: ent.completed_at,
      commit_block: ent.commit_block,
      predictions,
    };

    const audit = auditRoundEntry(tempEvidence, tempEntry);
    const qualityScore = audit.recomputedQuality ?? 0;
    const speedScore = Number((minEval / ent.host_eval_s).toFixed(4));
    const costScore = Number((minCost / ent.cost_usd).toFixed(4));
    const finalScore = Number(
      (
        rule.weights.quality * qualityScore +
        rule.weights.speed * speedScore +
        rule.weights.cost * costScore
      ).toFixed(4)
    );

    const perLabel: Record<string, PerLabelMetric> = {};
    let aurocRawSum = 0;
    let qAurocSum = 0;
    let fbetaRawSum = 0;
    let fbetaAdjSum = 0;
    let qFbetaSum = 0;

    for (const lbl of LABELS) {
      const res = audit.labels[lbl];
      const auroc = res.auroc ?? 0;
      const qAuroc = res.qAuroc ?? 0;
      const adjF = res.adjustedFbeta ?? 0;
      const qF = res.qFbeta ?? 0;
      const q = res.q ?? 0;
      const chanceBase =
        fbetaChanceBaseline(
          res.positives,
          res.negatives,
          rule.fbeta?.beta ?? 2.0
        ) ?? 0;

      aurocRawSum += auroc;
      qAurocSum += qAuroc;
      fbetaRawSum += res.fbeta;
      fbetaAdjSum += adjF;
      qFbetaSum += qF;

      perLabel[lbl] = {
        included: true,
        metric: rule.metric,
        weight: rule.label_weights?.[lbl] ?? 1.0,
        positives: res.positives,
        negatives: res.negatives,
        auroc: Number(auroc.toFixed(4)),
        q_auroc: Number(qAuroc.toFixed(4)),
        fbeta: Number(res.fbeta.toFixed(4)),
        chance_baseline: Number(chanceBase.toFixed(6)),
        adjusted_fbeta: Number(adjF.toFixed(6)),
        q_fbeta: Number(qF.toFixed(4)),
        q: Number(q.toFixed(4)),
      };
    }

    const n = LABELS.length;
    const qualityBreakdown: QualityBreakdown = {
      metric: "auroc_fbeta",
      auroc: {
        weight: rule.auroc?.weight ?? 0.8,
        mean_raw: Number((aurocRawSum / n).toFixed(4)),
        quality_score: Number((qAurocSum / n).toFixed(4)),
      },
      fbeta: {
        weight: rule.fbeta?.weight ?? 0.2,
        beta: rule.fbeta?.beta ?? 2.0,
        threshold: rule.fbeta?.threshold ?? 0.5,
        mean_raw: Number((fbetaRawSum / n).toFixed(4)),
        mean_adjusted: Number((fbetaAdjSum / n).toFixed(4)),
        quality_score: Number((qFbetaSum / n).toFixed(4)),
      },
    };

    const fullEntry: RoundEntry = {
      entry_id: ent.entry_id,
      round_id: spec.round_id,
      submission_id: ent.submission_id,
      sha256: ent.sha256,
      hotkey: ent.hotkey,
      role: ent.role,
      status: "scored",
      reason_code: null,
      gpu_requested: ent.gpu,
      gpu_observed: ent.gpu,
      cpus_requested: 4,
      memory_mib_requested: 4096,
      host_load_s: ent.host_load_s,
      host_eval_s: ent.host_eval_s,
      sandbox_wall_s: Number((ent.host_load_s + ent.host_eval_s).toFixed(2)),
      cost_usd: ent.cost_usd,
      quality_score: Number(qualityScore.toFixed(6)),
      quality_breakdown: qualityBreakdown,
      speed_score: speedScore,
      cost_score: costScore,
      final_score: finalScore,
      per_label_metrics: perLabel,
      failed_items: 0,
      completed_at: ent.completed_at,
    };

    detailEntries.push(fullEntry);
    evidenceEntries.push({
      ...fullEntry,
      commit_block: ent.commit_block,
      predictions,
    });
  }

  detailEntries.sort((a, b) => (b.final_score ?? 0) - (a.final_score ?? 0));
  evidenceEntries.sort((a, b) => (b.final_score ?? 0) - (a.final_score ?? 0));

  const winner =
    detailEntries.find((e) => e.submission_id === spec.winner_submission_id) ??
    detailEntries[0];

  const detail: RoundDetail = {
    round_id: spec.round_id,
    campaign_id: MOCK_CAMPAIGN.campaign_id,
    round_ordinal: spec.round_ordinal,
    status: "completed",
    void_reason: null,
    seed_block: spec.seed_block,
    leader_submission_id: spec.leader_submission_id,
    winner_submission_id: spec.winner_submission_id,
    leader_quality: winner?.quality_score ?? null,
    overtaken: spec.overtaken,
    eligible_labels: [...LABELS],
    skipped_labels: [],
    started_at: spec.started_at,
    heartbeat_at: spec.heartbeat_at,
    settled_at: spec.settled_at,
    entries: detailEntries,
  };

  const evidence: RoundEvidence = {
    evidence_version: 1,
    round_id: spec.round_id,
    campaign_id: MOCK_CAMPAIGN.campaign_id,
    round_ordinal: spec.round_ordinal,
    status: "completed",
    seed_block: spec.seed_block,
    manifest_hash: MOCK_CAMPAIGN.manifest_hash,
    labels: [...LABELS],
    prediction_decimals: 3,
    overtake_epsilon: rule.overtake_epsilon,
    scoring_rule: rule,
    leader_submission_id: spec.leader_submission_id,
    winner_submission_id: spec.winner_submission_id,
    leader_quality: detail.leader_quality,
    overtaken: spec.overtaken,
    eligible_labels: [...LABELS],
    skipped_labels: [],
    started_at: spec.started_at,
    settled_at: spec.settled_at,
    items,
    entries: evidenceEntries,
  };

  return { detail, evidence };
}

const ROUND_3 = buildMockRound({
  round_id: 12,
  round_ordinal: 3,
  seed_block: 8549100,
  leader_submission_id: 31,
  winner_submission_id: 42,
  overtaken: true,
  started_at: "2026-12-05T20:00:00+00:00",
  heartbeat_at: "2026-12-05T20:59:10+00:00",
  settled_at: "2026-12-05T21:00:00+00:00",
  entries: [
    {
      entry_id: 201,
      submission_id: 42,
      sha256: SHA_WINNER,
      hotkey: HK_WINNER,
      role: "challenger",
      commit_block: 8549050,
      gpu: "T4",
      host_load_s: 11.2,
      host_eval_s: 8.34,
      cost_usd: 0.00444,
      completed_at: "2026-12-05T20:55:12+00:00",
      separation: 0.78,
      seedOffset: 101,
    },
    {
      entry_id: 200,
      submission_id: 31,
      sha256: SHA_INCUMBENT,
      hotkey: HK_INCUMBENT,
      role: "leader",
      commit_block: 8530500,
      gpu: "L40S",
      host_load_s: 9.8,
      host_eval_s: 8.13,
      cost_usd: 0.00912,
      completed_at: "2026-12-05T20:51:44+00:00",
      separation: 0.62,
      seedOffset: 202,
    },
  ],
});

const ROUND_2 = buildMockRound({
  round_id: 10,
  round_ordinal: 2,
  seed_block: 8539400,
  leader_submission_id: 31,
  winner_submission_id: 31,
  overtaken: false,
  started_at: "2026-12-03T17:10:00+00:00",
  heartbeat_at: "2026-12-03T17:58:00+00:00",
  settled_at: "2026-12-03T18:00:00+00:00",
  entries: [
    {
      entry_id: 150,
      submission_id: 31,
      sha256: SHA_INCUMBENT,
      hotkey: HK_INCUMBENT,
      role: "leader",
      commit_block: 8530500,
      gpu: "L40S",
      host_load_s: 9.9,
      host_eval_s: 8.21,
      cost_usd: 0.00918,
      completed_at: "2026-12-03T17:52:10+00:00",
      separation: 0.64,
      seedOffset: 303,
    },
    {
      entry_id: 151,
      submission_id: 34,
      sha256: SHA_CHALLENGER_R2,
      hotkey: HK_QUEUED,
      role: "challenger",
      commit_block: 8538900,
      gpu: "L40S",
      host_load_s: 12.1,
      host_eval_s: 9.45,
      cost_usd: 0.0108,
      completed_at: "2026-12-03T17:55:30+00:00",
      separation: 0.5,
      seedOffset: 404,
    },
  ],
});

const ROUND_1 = buildMockRound({
  round_id: 8,
  round_ordinal: 1,
  seed_block: 8531000,
  leader_submission_id: 1,
  winner_submission_id: 31,
  overtaken: true,
  started_at: "2026-12-02T11:15:00+00:00",
  heartbeat_at: "2026-12-02T11:58:30+00:00",
  settled_at: "2026-12-02T12:00:00+00:00",
  entries: [
    {
      entry_id: 101,
      submission_id: 31,
      sha256: SHA_INCUMBENT,
      hotkey: HK_INCUMBENT,
      role: "challenger",
      commit_block: 8530500,
      gpu: "L40S",
      host_load_s: 9.7,
      host_eval_s: 8.18,
      cost_usd: 0.00905,
      completed_at: "2026-12-02T11:53:40+00:00",
      separation: 0.6,
      seedOffset: 505,
    },
    {
      entry_id: 100,
      submission_id: 1,
      sha256: SHA_SEED,
      hotkey: HK_QUEUED,
      role: "leader",
      commit_block: 8500001,
      gpu: "L40S",
      host_load_s: 10.4,
      host_eval_s: 10.12,
      cost_usd: 0.0112,
      completed_at: "2026-12-02T11:56:05+00:00",
      separation: 0.34,
      seedOffset: 606,
    },
  ],
});

const MOCK_ROUNDS: readonly SynthesizedRound[] = [ROUND_3, ROUND_2, ROUND_1];

const WINNER_ENTRY_R3 = ROUND_3.detail.entries.find(
  (e) => e.submission_id === 42
)!;
const INCUMBENT_ENTRY_R3 = ROUND_3.detail.entries.find(
  (e) => e.submission_id === 31
)!;
const INCUMBENT_ENTRY_R2 = ROUND_2.detail.entries.find(
  (e) => e.submission_id === 31
)!;
const INCUMBENT_ENTRY_R1 = ROUND_1.detail.entries.find(
  (e) => e.submission_id === 31
)!;

export function mockGetHealth(): HealthResponse {
  return { ok: true, migrations: 3 };
}

export function mockGetInfo(): InfoResponse {
  return {
    network: "test",
    netuid: 706,
    sdk_versions: ["1.0.0"],
    fee_currency: "testTAO",
  };
}

export function mockListCampaigns(): Campaign[] {
  return [MOCK_CAMPAIGN];
}

export function mockGetCampaign(campaignId: string): Campaign {
  if (campaignId !== MOCK_CAMPAIGN.campaign_id) {
    throw new ApiError({
      status: 404,
      path: `/v1/campaigns/${campaignId}`,
      detail: "no such campaign",
    });
  }
  return MOCK_CAMPAIGN;
}

export function mockGetCampaignLeader(
  campaignId: string
): CampaignLeader | null {
  mockGetCampaign(campaignId);
  return {
    submission_id: 42,
    hotkey: HK_WINNER,
    round_id: ROUND_3.detail.round_id,
    event: "overtaken",
    won_at_block: ROUND_3.detail.seed_block,
    is_seed_leader: false,
    score: WINNER_ENTRY_R3.final_score ?? 0,
    quality: WINNER_ENTRY_R3.quality_score ?? 0,
    sha256: SHA_WINNER,
    code_sha256: CODE_SHA_WINNER,
    revealed: true,
    revealed_at: "2026-12-07T21:00:00+00:00",
    pin_repo: "radiant-bittensor/rad-testnet-cxr-01-5GZ9S5qg-s42",
    pin_revision: "6b79d7136dfda1234567890abcdef1234567890a",
    pin_public: true,
  };
}

export function mockGetLeaderHistory(
  campaignId: string
): LeaderHistoryResponse {
  mockGetCampaign(campaignId);
  return {
    campaign_id: campaignId,
    has_more: false,
    next_before_id: null,
    history: [
      {
        id: 9,
        round_id: ROUND_3.detail.round_id,
        round_ordinal: 3,
        submission_id: 42,
        sha256: SHA_WINNER,
        hotkey: HK_WINNER,
        event: "overtaken",
        won_at_block: ROUND_3.detail.seed_block,
        is_seed_leader: false,
        score: WINNER_ENTRY_R3.final_score ?? 0,
        quality: WINNER_ENTRY_R3.quality_score ?? 0,
        created_at: ROUND_3.detail.settled_at!,
      },
      {
        id: 6,
        round_id: ROUND_2.detail.round_id,
        round_ordinal: 2,
        submission_id: 31,
        sha256: SHA_INCUMBENT,
        hotkey: HK_INCUMBENT,
        event: "defended",
        won_at_block: ROUND_1.detail.seed_block,
        is_seed_leader: false,
        score: INCUMBENT_ENTRY_R2.final_score ?? 0,
        quality: INCUMBENT_ENTRY_R2.quality_score ?? 0,
        created_at: ROUND_2.detail.settled_at!,
      },
      {
        id: 3,
        round_id: ROUND_1.detail.round_id,
        round_ordinal: 1,
        submission_id: 31,
        sha256: SHA_INCUMBENT,
        hotkey: HK_INCUMBENT,
        event: "overtaken",
        won_at_block: ROUND_1.detail.seed_block,
        is_seed_leader: false,
        score: INCUMBENT_ENTRY_R1.final_score ?? 0,
        quality: INCUMBENT_ENTRY_R1.quality_score ?? 0,
        created_at: ROUND_1.detail.settled_at!,
      },
    ],
  };
}

export function mockGetScoreProgress(campaignId: string): ScoreProgressSeries {
  mockGetCampaign(campaignId);
  return {
    campaign_id: campaignId,
    points: [ROUND_1, ROUND_2, ROUND_3].map(({ detail }) => {
      const winner =
        detail.entries.find(
          (e) => e.submission_id === detail.winner_submission_id
        ) ?? detail.entries[0];
      return {
        round_id: detail.round_id,
        round_ordinal: detail.round_ordinal,
        status: detail.status,
        overtaken: detail.overtaken,
        leader_submission_id: detail.leader_submission_id,
        winner_submission_id: detail.winner_submission_id,
        leader_score: winner?.final_score ?? null,
        leader_quality: detail.leader_quality,
        settled_at: detail.settled_at,
        entries: detail.entries.map((e) => ({
          entry_id: e.entry_id,
          submission_id: e.submission_id,
          hotkey: e.hotkey,
          role: e.role,
          status: e.status,
          final_score: e.final_score,
          quality_score: e.quality_score,
        })),
      };
    }),
  };
}

export function mockListRounds(
  campaignId: string,
  opts?: { limit?: number; offset?: number }
): RoundsPage {
  mockGetCampaign(campaignId);
  const all = MOCK_ROUNDS.map(({ detail }) => ({
    round_id: detail.round_id,
    round_ordinal: detail.round_ordinal,
    status: detail.status,
    void_reason: detail.void_reason,
    seed_block: detail.seed_block,
    leader_submission_id: detail.leader_submission_id,
    winner_submission_id: detail.winner_submission_id,
    leader_quality: detail.leader_quality,
    overtaken: detail.overtaken,
    eligible_labels: detail.eligible_labels,
    skipped_labels: detail.skipped_labels,
    entry_count: detail.entries.length,
    started_at: detail.started_at,
    heartbeat_at: detail.heartbeat_at,
    settled_at: detail.settled_at,
  }));
  const limit = opts?.limit ?? 20;
  const offset = opts?.offset ?? 0;
  return {
    campaign_id: campaignId,
    total: all.length,
    limit,
    offset,
    round_size: 10,
    round_max_size: 15,
    round_max_wait_s: 129600,
    queued_challengers: 1,
    rounds: all.slice(offset, offset + limit),
  };
}

export function mockGetRound(roundId: number): RoundDetail {
  const match = MOCK_ROUNDS.find((r) => r.detail.round_id === roundId);
  if (match) return match.detail;
  throw new ApiError({
    status: 404,
    path: `/v1/rounds/${roundId}`,
    detail: "no such round",
  });
}

export function mockGetRoundByOrdinal(
  campaignId: string,
  ordinal: number
): RoundDetail | null {
  mockGetCampaign(campaignId);
  const match = MOCK_ROUNDS.find((r) => r.detail.round_ordinal === ordinal);
  return match ? match.detail : null;
}

export function mockGetRoundEntryReport(
  roundId: number,
  entryId: number
): RoundEntryReport {
  const round = mockGetRound(roundId);
  const entry = round.entries.find((e) => e.entry_id === entryId);
  if (!entry) {
    throw new ApiError({
      status: 404,
      path: `/v1/rounds/${roundId}/entries/${entryId}/report`,
      detail: "no such round entry",
    });
  }
  return {
    ...entry,
    campaign_id: round.campaign_id,
    round_ordinal: round.round_ordinal,
    round_status: round.status,
    eligible_labels: round.eligible_labels,
    skipped_labels: round.skipped_labels,
    settled_at: round.settled_at,
  };
}

export function mockGetRoundEvidence(roundId: number): RoundEvidence {
  const match = MOCK_ROUNDS.find((r) => r.detail.round_id === roundId);
  if (match) return match.evidence;
  throw new ApiError({
    status: 404,
    path: `/v1/rounds/${roundId}/evidence`,
    detail: "no such round",
  });
}

export function mockGetRoundEvidenceByOrdinal(
  campaignId: string,
  ordinal: number
): RoundEvidence {
  mockGetCampaign(campaignId);
  const path = `/v1/campaigns/${campaignId}/rounds/${ordinal}/evidence`;
  if (ordinal < 1) {
    throw new ApiError({ status: 404, path, detail: "no such round" });
  }
  const match = MOCK_ROUNDS.find((r) => r.detail.round_ordinal === ordinal);
  if (!match) {
    throw new ApiError({ status: 404, path, detail: "no such round" });
  }
  if (match.detail.status !== "completed") {
    throw new ApiError({
      status: 409,
      path,
      detail: `round evidence is only published for completed rounds (status=${match.detail.status})`,
    });
  }
  return match.evidence;
}

export function mockListSubmissions(
  campaignId: string,
  opts?: { limit?: number; offset?: number; hotkey?: string; state?: string }
): SubmissionsPage {
  mockGetCampaign(campaignId);
  const rows = [
    {
      submission_id: 45,
      hotkey: HK_QUEUED,
      sha256: SHA_QUEUED,
      code_sha256: CODE_SHA_QUEUED,
      state: "queued",
      gpu: "T4",
      commit_block: 8598120,
      reason_code: null,
      revealed: false,
      latest_round_id: null,
      latest_score: null,
      latest_quality: null,
      created_at: "2026-12-08T10:15:00+00:00",
      updated_at: "2026-12-08T10:21:00+00:00",
    },
    {
      submission_id: 44,
      hotkey: HK_REJECTED,
      sha256: SHA_REJECTED,
      code_sha256: null,
      state: "rejected",
      gpu: "T4",
      commit_block: 8591200,
      reason_code: "LOCK_MISSING_HASH",
      revealed: false,
      latest_round_id: null,
      latest_score: null,
      latest_quality: null,
      created_at: "2026-12-07T14:20:00+00:00",
      updated_at: "2026-12-07T14:20:14+00:00",
    },
    {
      submission_id: 42,
      hotkey: HK_WINNER,
      sha256: SHA_WINNER,
      code_sha256: CODE_SHA_WINNER,
      state: "scored",
      gpu: "T4",
      commit_block: 8549050,
      reason_code: null,
      revealed: true,
      latest_round_id: ROUND_3.detail.round_id,
      latest_score: WINNER_ENTRY_R3.final_score,
      latest_quality: WINNER_ENTRY_R3.quality_score,
      created_at: "2026-12-05T18:00:00+00:00",
      updated_at: "2026-12-07T21:00:00+00:00",
    },
    {
      submission_id: 31,
      hotkey: HK_INCUMBENT,
      sha256: SHA_INCUMBENT,
      code_sha256: CODE_SHA_INCUMBENT,
      state: "scored",
      gpu: "L40S",
      commit_block: 8530500,
      reason_code: null,
      revealed: true,
      latest_round_id: ROUND_3.detail.round_id,
      latest_score: INCUMBENT_ENTRY_R3.final_score,
      latest_quality: INCUMBENT_ENTRY_R3.quality_score,
      created_at: "2026-12-02T09:00:00+00:00",
      updated_at: "2026-12-05T21:00:00+00:00",
    },
  ].filter((row) => {
    if (opts?.hotkey && row.hotkey !== opts.hotkey) return false;
    if (opts?.state && row.state !== opts.state) return false;
    return true;
  });

  const limit = opts?.limit ?? 50;
  const offset = opts?.offset ?? 0;
  return {
    campaign_id: campaignId,
    total: rows.length,
    limit,
    offset,
    submissions: rows.slice(offset, offset + limit),
  };
}

export function mockGetSubmissionLookup(sha256: string): SubmissionLookup {
  if (sha256 === SHA_WINNER) {
    return {
      sha256,
      submissions: [
        {
          submission_id: 42,
          campaign_id: "testnet-cxr-01",
          hotkey: HK_WINNER,
          code_sha256: CODE_SHA_WINNER,
          gpu: "T4",
          size_bytes: 451230,
          state: "scored",
          commit_block: 8549050,
          reason_code: null,
          reason_detail: null,
          pin_repo: "radiant-bittensor/rad-testnet-cxr-01-5GZ9S5qg-s42",
          pin_revision: "6b79d7136dfda1234567890abcdef1234567890a",
          pin_public: true,
          revealed: true,
          revealed_at: "2026-12-07T21:00:00+00:00",
          payment: "8549049-3",
          created_at: "2026-12-05T18:00:00+00:00",
          updated_at: "2026-12-07T21:00:00+00:00",
          events: [
            { state: "pending", at: "2026-12-05T18:00:01+00:00" },
            { state: "identity_ok", at: "2026-12-05T18:00:08+00:00" },
            { state: "fetched", at: "2026-12-05T18:00:12+00:00" },
            { state: "static_ok", at: "2026-12-05T18:00:15+00:00" },
            { state: "weights_ok", at: "2026-12-05T18:01:02+00:00" },
            { state: "stripped", at: "2026-12-05T18:01:05+00:00" },
            { state: "unique", at: "2026-12-05T18:01:06+00:00" },
            { state: "built", at: "2026-12-05T18:03:22+00:00" },
            { state: "qualified", at: "2026-12-05T18:04:01+00:00" },
            { state: "pinned", at: "2026-12-05T18:04:29+00:00" },
            { state: "queued", at: "2026-12-05T18:04:33+00:00" },
            { state: "in_round", at: "2026-12-05T20:00:00+00:00" },
            { state: "scored", at: "2026-12-05T21:00:00+00:00" },
            { state: "revealed", at: "2026-12-07T21:00:00+00:00" },
          ],
          round_entries: [
            {
              ...WINNER_ENTRY_R3,
              round_ordinal: 3,
              round_status: "completed",
              settled_at: ROUND_3.detail.settled_at,
            },
          ],
        },
      ],
      rejections: [],
    };
  }

  if (sha256 === SHA_QUEUED) {
    return {
      sha256,
      submissions: [
        {
          submission_id: 45,
          campaign_id: "testnet-cxr-01",
          hotkey: HK_QUEUED,
          code_sha256: CODE_SHA_QUEUED,
          gpu: "T4",
          size_bytes: 382910,
          state: "queued",
          commit_block: 8598120,
          reason_code: null,
          reason_detail: null,
          pin_repo: null,
          pin_revision: null,
          pin_public: false,
          revealed: false,
          revealed_at: null,
          payment: "8598119-1",
          created_at: "2026-12-08T10:15:00+00:00",
          updated_at: "2026-12-08T10:21:00+00:00",
          events: [
            { state: "pending", at: "2026-12-08T10:15:01+00:00" },
            { state: "identity_ok", at: "2026-12-08T10:15:08+00:00" },
            { state: "fetched", at: "2026-12-08T10:15:11+00:00" },
            { state: "static_ok", at: "2026-12-08T10:15:14+00:00" },
            { state: "weights_ok", at: "2026-12-08T10:16:12+00:00" },
            { state: "stripped", at: "2026-12-08T10:16:14+00:00" },
            { state: "unique", at: "2026-12-08T10:16:15+00:00" },
            { state: "built", at: "2026-12-08T10:19:40+00:00" },
            { state: "qualified", at: "2026-12-08T10:20:32+00:00" },
            { state: "pinned", at: "2026-12-08T10:20:58+00:00" },
            { state: "queued", at: "2026-12-08T10:21:00+00:00" },
          ],
          round_entries: [],
        },
      ],
      rejections: [],
    };
  }

  if (sha256 === SHA_REJECTED) {
    return {
      sha256,
      submissions: [
        {
          submission_id: 44,
          campaign_id: "testnet-cxr-01",
          hotkey: HK_REJECTED,
          code_sha256: null,
          gpu: "T4",
          size_bytes: 198400,
          state: "rejected",
          commit_block: 8591200,
          reason_code: "LOCK_MISSING_HASH",
          reason_detail:
            "requirements.lock line 14: package torch==2.5.1 is missing --hash=sha256:...",
          pin_repo: null,
          pin_revision: null,
          pin_public: false,
          revealed: false,
          revealed_at: null,
          payment: "8591199-2",
          created_at: "2026-12-07T14:20:00+00:00",
          updated_at: "2026-12-07T14:20:14+00:00",
          events: [
            { state: "pending", at: "2026-12-07T14:20:01+00:00" },
            { state: "identity_ok", at: "2026-12-07T14:20:08+00:00" },
            { state: "fetched", at: "2026-12-07T14:20:11+00:00" },
            { state: "rejected", at: "2026-12-07T14:20:14+00:00" },
          ],
          round_entries: [],
        },
      ],
      rejections: [],
    };
  }

  if (sha256 === SHA_INCUMBENT) {
    return {
      sha256,
      submissions: [
        {
          submission_id: 31,
          campaign_id: "testnet-cxr-01",
          hotkey: HK_INCUMBENT,
          code_sha256: CODE_SHA_INCUMBENT,
          gpu: "L40S",
          size_bytes: 412000,
          state: "scored",
          commit_block: 8530500,
          reason_code: null,
          reason_detail: null,
          pin_repo: "radiant-bittensor/rad-testnet-cxr-01-5HK12345-s31",
          pin_revision: "9a8b7c6d5e4f3a2b1c0d9e8f7a6b5c4d3e2f1a0b",
          pin_public: true,
          revealed: true,
          revealed_at: "2026-12-04T12:00:00+00:00",
          payment: "8530499-4",
          created_at: "2026-12-02T09:00:00+00:00",
          updated_at: "2026-12-05T21:00:00+00:00",
          events: [
            { state: "pending", at: "2026-12-02T09:00:01+00:00" },
            { state: "identity_ok", at: "2026-12-02T09:00:09+00:00" },
            { state: "fetched", at: "2026-12-02T09:00:13+00:00" },
            { state: "static_ok", at: "2026-12-02T09:00:15+00:00" },
            { state: "weights_ok", at: "2026-12-02T09:01:20+00:00" },
            { state: "stripped", at: "2026-12-02T09:01:22+00:00" },
            { state: "unique", at: "2026-12-02T09:01:23+00:00" },
            { state: "built", at: "2026-12-02T09:04:01+00:00" },
            { state: "qualified", at: "2026-12-02T09:04:42+00:00" },
            { state: "pinned", at: "2026-12-02T09:05:10+00:00" },
            { state: "queued", at: "2026-12-02T09:05:12+00:00" },
            { state: "in_round", at: "2026-12-02T11:15:00+00:00" },
            { state: "scored", at: "2026-12-02T12:00:00+00:00" },
            { state: "revealed", at: "2026-12-04T12:00:00+00:00" },
          ],
          round_entries: [
            {
              ...INCUMBENT_ENTRY_R3,
              round_ordinal: 3,
              round_status: "completed",
              settled_at: ROUND_3.detail.settled_at,
            },
            {
              ...INCUMBENT_ENTRY_R2,
              round_ordinal: 2,
              round_status: "completed",
              settled_at: ROUND_2.detail.settled_at,
            },
            {
              ...INCUMBENT_ENTRY_R1,
              round_ordinal: 1,
              round_status: "completed",
              settled_at: ROUND_1.detail.settled_at,
            },
          ],
        },
      ],
      rejections: [],
    };
  }

  if (sha256 === SHA_CHALLENGER_R2) {
    const entry = ROUND_2.detail.entries.find((e) => e.submission_id === 34)!;
    return {
      sha256,
      submissions: [
        {
          submission_id: 34,
          campaign_id: "testnet-cxr-01",
          hotkey: HK_QUEUED,
          code_sha256:
            "sha256:8899aabbccddeeff00112233445566778899aabbccddeeff0011223344556677",
          gpu: "L40S",
          size_bytes: 394120,
          state: "scored",
          commit_block: 8538900,
          reason_code: null,
          reason_detail: null,
          pin_repo: "radiant-bittensor/rad-testnet-cxr-01-5FJ89234-s34",
          pin_revision: "3f2e1d0c9b8a7654321fedcba9876543210abcde",
          pin_public: true,
          revealed: true,
          revealed_at: "2026-12-05T18:00:00+00:00",
          payment: "8538899-1",
          created_at: "2026-12-03T15:20:00+00:00",
          updated_at: "2026-12-05T18:00:00+00:00",
          events: [
            { state: "pending", at: "2026-12-03T15:20:01+00:00" },
            { state: "identity_ok", at: "2026-12-03T15:20:07+00:00" },
            { state: "fetched", at: "2026-12-03T15:20:11+00:00" },
            { state: "static_ok", at: "2026-12-03T15:20:14+00:00" },
            { state: "weights_ok", at: "2026-12-03T15:21:05+00:00" },
            { state: "stripped", at: "2026-12-03T15:21:08+00:00" },
            { state: "unique", at: "2026-12-03T15:21:09+00:00" },
            { state: "built", at: "2026-12-03T15:23:30+00:00" },
            { state: "qualified", at: "2026-12-03T15:24:12+00:00" },
            { state: "pinned", at: "2026-12-03T15:24:40+00:00" },
            { state: "queued", at: "2026-12-03T15:24:43+00:00" },
            { state: "in_round", at: "2026-12-03T17:10:00+00:00" },
            { state: "scored", at: "2026-12-03T18:00:00+00:00" },
            { state: "revealed", at: "2026-12-05T18:00:00+00:00" },
          ],
          round_entries: [
            {
              ...entry,
              round_ordinal: 2,
              round_status: "completed",
              settled_at: ROUND_2.detail.settled_at,
            },
          ],
        },
      ],
      rejections: [],
    };
  }

  if (sha256 === SHA_SEED) {
    const entry = ROUND_1.detail.entries.find((e) => e.submission_id === 1)!;
    return {
      sha256,
      submissions: [
        {
          submission_id: 1,
          campaign_id: "testnet-cxr-01",
          hotkey: HK_QUEUED,
          code_sha256:
            "sha256:11002233445566778899aabbccddeeff00112233445566778899aabbccddeeff",
          gpu: "L40S",
          size_bytes: 285400,
          state: "scored",
          commit_block: 8500001,
          reason_code: null,
          reason_detail: null,
          pin_repo: "radiant-bittensor/rad-testnet-cxr-01-seed-s1",
          pin_revision: "1a2b3c4d5e6f708192a3b4c5d6e7f8091a2b3c4d",
          pin_public: true,
          revealed: true,
          revealed_at: "2026-12-02T12:00:00+00:00",
          payment: null,
          created_at: "2026-12-01T00:05:00+00:00",
          updated_at: "2026-12-02T12:00:00+00:00",
          events: [
            { state: "pending", at: "2026-12-01T00:05:01+00:00" },
            { state: "identity_ok", at: "2026-12-01T00:05:05+00:00" },
            { state: "fetched", at: "2026-12-01T00:05:09+00:00" },
            { state: "static_ok", at: "2026-12-01T00:05:12+00:00" },
            { state: "weights_ok", at: "2026-12-01T00:06:00+00:00" },
            { state: "stripped", at: "2026-12-01T00:06:02+00:00" },
            { state: "unique", at: "2026-12-01T00:06:03+00:00" },
            { state: "built", at: "2026-12-01T00:08:15+00:00" },
            { state: "qualified", at: "2026-12-01T00:08:55+00:00" },
            { state: "pinned", at: "2026-12-01T00:09:20+00:00" },
            { state: "queued", at: "2026-12-01T00:09:22+00:00" },
            { state: "in_round", at: "2026-12-02T11:15:00+00:00" },
            { state: "scored", at: "2026-12-02T12:00:00+00:00" },
            { state: "revealed", at: "2026-12-02T12:00:00+00:00" },
          ],
          round_entries: [
            {
              ...entry,
              round_ordinal: 1,
              round_status: "completed",
              settled_at: ROUND_1.detail.settled_at,
            },
          ],
        },
      ],
      rejections: [],
    };
  }

  throw new ApiError({
    status: 404,
    path: `/v1/submissions/${sha256}`,
    detail: "not seen on chain yet",
  });
}

export function mockGetSubmissionLogs(sha256: string): SubmissionLogsResponse {
  const lookup = mockGetSubmissionLookup(sha256);
  const sub = lookup.submissions[0];
  if (!sub || sub.state === "rejected") {
    throw new ApiError({
      status: 404,
      path: `/v1/submissions/${sha256}/logs`,
      detail: "no logs for that submission",
    });
  }
  return {
    sha256,
    logs: [
      {
        submission_id: sub.submission_id,
        kind: "build",
        body: [
          "[g7] Starting Modal image build (python 3.12, --only-binary=:all:, --require-hashes)",
          "[g7] Installing locked wheels from requirements.lock ...",
          "[g7] Verified safetensors weights digest (28.4 MB)",
          "[g7] Image built successfully in 136.2s (size: 4.18 GB / 10 GB cap)",
        ].join("\n"),
      },
      {
        submission_id: sub.submission_id,
        kind: "qualification",
        body: [
          `[g8] Starting offline warmup sandbox (GPU: ${sub.gpu ?? "T4"}, network: disabled)`,
          "[g8] Loaded ChestXRayClassifier subclass in 11.18s",
          "[g8] Warmup batch (4 synthetic uint16 images) -> finite probabilities in [0.0, 1.0]",
          "[g8] Qualification passed.",
        ].join("\n"),
      },
    ],
  };
}

export function mockGetSolutionReveal(
  campaignId: string,
  sha256: string
): SolutionReveal {
  mockGetCampaign(campaignId);
  const lookup = mockGetSubmissionLookup(sha256);
  const sub = lookup.submissions.find((s) => s.campaign_id === campaignId);
  if (!sub) {
    throw new ApiError({
      status: 404,
      path: `/v1/campaigns/${campaignId}/submissions/${sha256}/solution`,
      detail: "no such submission in campaign",
    });
  }
  const scoredOrRevealed = sub.revealed || sub.state === "scored";
  return {
    submission_id: sub.submission_id,
    campaign_id: campaignId,
    sha256,
    code_sha256: sub.code_sha256 ?? "",
    revealed: sub.revealed,
    revealed_at: sub.revealed_at,
    eligible_at: sub.revealed
      ? sub.revealed_at
      : scoredOrRevealed
        ? "2026-12-10T21:00:00+00:00"
        : null,
    delay_s: scoredOrRevealed ? 172800 : null,
    fast_reveal: false,
    public_object_key: sub.revealed
      ? `radiant/public/campaigns/${campaignId}/solutions/${sub.submission_id}.code.zip`
      : null,
    download_url: sub.revealed
      ? `https://s3.hippius.com/radiant-solutions/mock/${sub.submission_id}.code.zip`
      : null,
    pin_repo: sub.pin_repo,
    pin_revision: sub.pin_revision,
    pin_public: sub.pin_public,
  };
}

export function mockGetCampaignSubmissionDetail(
  campaignId: string,
  sha256: string
): CampaignSubmissionDetail {
  mockGetCampaign(campaignId);
  const lookup = mockGetSubmissionLookup(sha256);
  const submission =
    lookup.submissions.find((s) => s.campaign_id === campaignId) ?? null;
  const rejections = lookup.rejections.filter(
    (r) => !r.campaign_id || r.campaign_id === campaignId
  );
  if (!submission && rejections.length === 0) {
    throw new ApiError({
      status: 404,
      path: `/v1/campaigns/${campaignId}/submissions/${sha256}`,
      detail: "no such submission in campaign",
    });
  }
  return {
    campaign_id: campaignId,
    sha256,
    submission,
    rejections,
  };
}

export function mockGetWeights(): WeightSet {
  return {
    weight_set_id: 14,
    block_number: 8600400,
    burn_uid: 0,
    weights: {
      "0": 0.920381,
      "7": 0.079619,
    },
    breakdown: [
      {
        campaign_id: "testnet-cxr-01",
        status: "active",
        leader_history_id: 9,
        submission_id: 42,
        hotkey: HK_WINNER,
        uid: 7,
        won_at_block: ROUND_3.detail.seed_block,
        blocks_held: 51300,
        emission_share: 0.079619,
      },
    ],
    set_on_chain: true,
    tx_hash: "8600401-2",
    created_at: "2026-12-08T12:00:00+00:00",
  };
}
