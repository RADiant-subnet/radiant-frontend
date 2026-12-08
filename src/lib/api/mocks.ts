import type {
  Campaign,
  CampaignLeader,
  CampaignSubmissionDetail,
  HealthResponse,
  InfoResponse,
  LeaderHistoryResponse,
  RoundDetail,
  RoundEntryReport,
  RoundEvidence,
  RoundsPage,
  ScoreProgressSeries,
  SolutionReveal,
  SubmissionLogsResponse,
  SubmissionLookup,
  SubmissionsPage,
  WeightSet,
} from "@/lib/api/types";
import { ApiError } from "@/lib/api/errors";

export function apiMocksEnabled(): boolean {
  const raw = process.env.RADIANT_USE_MOCKS?.trim().toLowerCase();
  return raw === "1" || raw === "true" || raw === "yes";
}

const SHA_WINNER =
  "sha256:a1b2c3d4e5f60718293a4b5c6d7e8f90123456789abcdef0123456789abcdef0";
const CODE_SHA_WINNER =
  "sha256:c1d2e3f4a5b60718293a4b5c6d7e8f90123456789abcdef0123456789abcdef1";
const SHA_INCUMBENT =
  "sha256:b2c3d4e5f60718293a4b5c6d7e8f90123456789abcdef0123456789abcdef123";
const CODE_SHA_INCUMBENT =
  "sha256:d2e3f4a5b60718293a4b5c6d7e8f90123456789abcdef0123456789abcdef456";
const SHA_QUEUED =
  "sha256:e3f4a5b60718293a4b5c6d7e8f90123456789abcdef0123456789abcdef7890a";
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
  manifest_hash:
    "sha256:11223344556677889900aabbccddeeff11223344556677889900aabbccddeeff",
  manifest: {
    manifest_version: 1,
    campaign_id: "testnet-cxr-01",
    labels: ["fibrosis", "pneumonia", "silicosis", "tuberculosis"],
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
  labels: ["fibrosis", "pneumonia", "silicosis", "tuberculosis"],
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

const MOCK_ROUND_DETAIL: RoundDetail = {
  round_id: 12,
  campaign_id: "testnet-cxr-01",
  round_ordinal: 3,
  status: "completed",
  void_reason: null,
  seed_block: 8549100,
  leader_submission_id: 31,
  winner_submission_id: 42,
  leader_quality: 0.8421,
  overtaken: true,
  eligible_labels: ["fibrosis", "pneumonia", "silicosis", "tuberculosis"],
  skipped_labels: [],
  started_at: "2026-12-05T20:00:00+00:00",
  heartbeat_at: "2026-12-05T20:59:10+00:00",
  settled_at: "2026-12-05T21:00:00+00:00",
  entries: [
    {
      entry_id: 201,
      round_id: 12,
      submission_id: 42,
      sha256: SHA_WINNER,
      hotkey: HK_WINNER,
      role: "challenger",
      status: "scored",
      reason_code: null,
      gpu_requested: "T4",
      gpu_observed: "T4",
      host_load_s: 11.2,
      host_eval_s: 8.34,
      sandbox_wall_s: 19.54,
      cost_usd: 0.00444,
      quality_score: 0.8421,
      quality_breakdown: {
        metric: "auroc_fbeta",
        auroc: { weight: 0.8, mean_raw: 0.8725, quality_score: 0.854 },
        fbeta: {
          weight: 0.2,
          beta: 2.0,
          threshold: 0.5,
          mean_raw: 0.805,
          mean_adjusted: 0.618,
          quality_score: 0.7945,
        },
      },
      speed_score: 0.918,
      cost_score: 1.0,
      final_score: 0.8772,
      per_label_metrics: {
        fibrosis: {
          included: true,
          metric: "auroc_fbeta",
          weight: 1.0,
          positives: 24,
          negatives: 76,
          auroc: 0.89,
          q_auroc: 0.882,
          fbeta: 0.82,
          chance_baseline: 0.612245,
          adjusted_fbeta: 0.535789,
          q_fbeta: 0.752,
          q: 0.856,
        },
        pneumonia: {
          included: true,
          metric: "auroc_fbeta",
          weight: 1.0,
          positives: 28,
          negatives: 72,
          auroc: 0.86,
          q_auroc: 0.845,
          fbeta: 0.79,
          chance_baseline: 0.660377,
          adjusted_fbeta: 0.381668,
          q_fbeta: 0.612,
          q: 0.7984,
        },
        silicosis: {
          included: true,
          metric: "auroc_fbeta",
          weight: 1.0,
          positives: 18,
          negatives: 82,
          auroc: 0.85,
          q_auroc: 0.835,
          fbeta: 0.77,
          chance_baseline: 0.523256,
          adjusted_fbeta: 0.517561,
          q_fbeta: 0.74,
          q: 0.816,
        },
        tuberculosis: {
          included: true,
          metric: "auroc_fbeta",
          weight: 1.0,
          positives: 22,
          negatives: 78,
          auroc: 0.89,
          q_auroc: 0.882,
          fbeta: 0.84,
          chance_baseline: 0.585106,
          adjusted_fbeta: 0.61436,
          q_fbeta: 0.811,
          q: 0.8678,
        },
      },
      failed_items: 0,
      completed_at: "2026-12-05T20:55:12+00:00",
    },
    {
      entry_id: 200,
      round_id: 12,
      submission_id: 31,
      sha256: SHA_INCUMBENT,
      hotkey: HK_INCUMBENT,
      role: "leader",
      status: "scored",
      reason_code: null,
      gpu_requested: "L40S",
      gpu_observed: "L40S",
      host_load_s: 9.8,
      host_eval_s: 8.13,
      sandbox_wall_s: 17.93,
      cost_usd: 0.00912,
      quality_score: 0.8012,
      quality_breakdown: {
        metric: "auroc_fbeta",
        auroc: { weight: 0.8, mean_raw: 0.835, quality_score: 0.816 },
        fbeta: {
          weight: 0.2,
          beta: 2.0,
          threshold: 0.5,
          mean_raw: 0.752,
          mean_adjusted: 0.495,
          quality_score: 0.742,
        },
      },
      speed_score: 1.0,
      cost_score: 0.4868,
      final_score: 0.7839,
      per_label_metrics: {
        fibrosis: {
          included: true,
          metric: "auroc_fbeta",
          weight: 1.0,
          positives: 24,
          negatives: 76,
          auroc: 0.84,
          q_auroc: 0.822,
          fbeta: 0.76,
          chance_baseline: 0.612245,
          adjusted_fbeta: 0.381053,
          q_fbeta: 0.608,
          q: 0.7792,
        },
        pneumonia: {
          included: true,
          metric: "auroc_fbeta",
          weight: 1.0,
          positives: 28,
          negatives: 72,
          auroc: 0.83,
          q_auroc: 0.812,
          fbeta: 0.74,
          chance_baseline: 0.660377,
          adjusted_fbeta: 0.234444,
          q_fbeta: 0.448,
          q: 0.7392,
        },
        silicosis: {
          included: true,
          metric: "auroc_fbeta",
          weight: 1.0,
          positives: 18,
          negatives: 82,
          auroc: 0.82,
          q_auroc: 0.805,
          fbeta: 0.73,
          chance_baseline: 0.523256,
          adjusted_fbeta: 0.433658,
          q_fbeta: 0.665,
          q: 0.777,
        },
        tuberculosis: {
          included: true,
          metric: "auroc_fbeta",
          weight: 1.0,
          positives: 22,
          negatives: 78,
          auroc: 0.85,
          q_auroc: 0.835,
          fbeta: 0.78,
          chance_baseline: 0.585106,
          adjusted_fbeta: 0.469744,
          q_fbeta: 0.696,
          q: 0.8072,
        },
      },
      failed_items: 0,
      completed_at: "2026-12-05T20:51:44+00:00",
    },
  ],
};

function buildMockEvidence(): RoundEvidence {
  const labels = [
    "fibrosis",
    "pneumonia",
    "silicosis",
    "tuberculosis",
  ] as const;
  const items = Array.from({ length: 24 }, (_, idx) => {
    const hex = idx.toString(16).padStart(2, "0");
    return {
      opaque_item_id: `${hex}`.repeat(32),
      labels: {
        fibrosis: (idx % 4 === 0 ? 1 : 0) as 0 | 1,
        pneumonia: (idx % 3 === 0 ? 1 : 0) as 0 | 1,
        silicosis: (idx % 5 === 0 ? 1 : 0) as 0 | 1,
        tuberculosis: (idx % 4 === 1 ? 1 : 0) as 0 | 1,
      },
    };
  });

  const makePreds = (bias: number) =>
    Object.fromEntries(
      items.map((it, idx) => [
        it.opaque_item_id,
        Object.fromEntries(
          labels.map((lbl, li) => {
            const truth = it.labels[lbl];
            const jitter = ((idx * 7 + li * 13) % 19) * 0.014;
            const raw = truth ? bias - jitter : 1 - bias + jitter;
            return [
              lbl,
              Number(Math.max(0.01, Math.min(0.99, raw)).toFixed(3)),
            ];
          })
        ),
      ])
    );

  return {
    evidence_version: 1,
    round_id: MOCK_ROUND_DETAIL.round_id,
    campaign_id: MOCK_ROUND_DETAIL.campaign_id,
    round_ordinal: MOCK_ROUND_DETAIL.round_ordinal,
    status: "completed",
    seed_block: MOCK_ROUND_DETAIL.seed_block,
    manifest_hash: MOCK_CAMPAIGN.manifest_hash,
    labels: [...labels],
    prediction_decimals: 3,
    overtake_epsilon: 0.01,
    scoring_rule: MOCK_CAMPAIGN.manifest.scoring_rule,
    leader_submission_id: MOCK_ROUND_DETAIL.leader_submission_id,
    winner_submission_id: MOCK_ROUND_DETAIL.winner_submission_id,
    leader_quality: MOCK_ROUND_DETAIL.leader_quality,
    overtaken: MOCK_ROUND_DETAIL.overtaken,
    eligible_labels: MOCK_ROUND_DETAIL.eligible_labels,
    skipped_labels: [],
    started_at: MOCK_ROUND_DETAIL.started_at,
    settled_at: MOCK_ROUND_DETAIL.settled_at,
    items,
    entries: [
      {
        ...MOCK_ROUND_DETAIL.entries[0],
        commit_block: 8549050,
        predictions: makePreds(0.91),
      },
      {
        ...MOCK_ROUND_DETAIL.entries[1],
        commit_block: 8541200,
        predictions: makePreds(0.84),
      },
    ],
  };
}

export function mockGetHealth(): HealthResponse {
  return { ok: true, migrations: 3 };
}

export function mockGetInfo(): InfoResponse {
  return {
    network: "test",
    netuid: 292,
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
    round_id: 12,
    event: "overtaken",
    won_at_block: 8549100,
    is_seed_leader: false,
    score: 0.8772,
    quality: 0.8421,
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
        round_id: 12,
        round_ordinal: 3,
        submission_id: 42,
        sha256: SHA_WINNER,
        hotkey: HK_WINNER,
        event: "overtaken",
        won_at_block: 8549100,
        is_seed_leader: false,
        score: 0.8772,
        quality: 0.8421,
        created_at: "2026-12-05T21:00:00+00:00",
      },
      {
        id: 6,
        round_id: 10,
        round_ordinal: 2,
        submission_id: 31,
        sha256: SHA_INCUMBENT,
        hotkey: HK_INCUMBENT,
        event: "defended",
        won_at_block: 8531000,
        is_seed_leader: false,
        score: 0.7912,
        quality: 0.7945,
        created_at: "2026-12-03T18:00:00+00:00",
      },
      {
        id: 3,
        round_id: 8,
        round_ordinal: 1,
        submission_id: 31,
        sha256: SHA_INCUMBENT,
        hotkey: HK_INCUMBENT,
        event: "overtaken",
        won_at_block: 8531000,
        is_seed_leader: false,
        score: 0.7854,
        quality: 0.788,
        created_at: "2026-12-02T12:00:00+00:00",
      },
    ],
  };
}

export function mockGetScoreProgress(campaignId: string): ScoreProgressSeries {
  mockGetCampaign(campaignId);
  return {
    campaign_id: campaignId,
    points: [
      {
        round_id: 8,
        round_ordinal: 1,
        status: "completed",
        overtaken: true,
        leader_submission_id: 1,
        winner_submission_id: 31,
        leader_score: 0.7854,
        leader_quality: 0.788,
        settled_at: "2026-12-02T12:00:00+00:00",
        entries: [
          {
            entry_id: 101,
            submission_id: 31,
            hotkey: HK_INCUMBENT,
            role: "challenger",
            status: "scored",
            final_score: 0.7854,
            quality_score: 0.788,
          },
          {
            entry_id: 100,
            submission_id: 1,
            hotkey: HK_QUEUED,
            role: "leader",
            status: "scored",
            final_score: 0.642,
            quality_score: 0.625,
          },
        ],
      },
      {
        round_id: 10,
        round_ordinal: 2,
        status: "completed",
        overtaken: false,
        leader_submission_id: 31,
        winner_submission_id: 31,
        leader_score: 0.7912,
        leader_quality: 0.7945,
        settled_at: "2026-12-03T18:00:00+00:00",
        entries: [
          {
            entry_id: 150,
            submission_id: 31,
            hotkey: HK_INCUMBENT,
            role: "leader",
            status: "scored",
            final_score: 0.7912,
            quality_score: 0.7945,
          },
          {
            entry_id: 151,
            submission_id: 34,
            hotkey: HK_QUEUED,
            role: "challenger",
            status: "scored",
            final_score: 0.742,
            quality_score: 0.731,
          },
        ],
      },
      {
        round_id: 12,
        round_ordinal: 3,
        status: "completed",
        overtaken: true,
        leader_submission_id: 31,
        winner_submission_id: 42,
        leader_score: 0.8772,
        leader_quality: 0.8421,
        settled_at: "2026-12-05T21:00:00+00:00",
        entries: MOCK_ROUND_DETAIL.entries.map((e) => ({
          entry_id: e.entry_id,
          submission_id: e.submission_id,
          hotkey: e.hotkey,
          role: e.role,
          status: e.status,
          final_score: e.final_score,
          quality_score: e.quality_score,
        })),
      },
    ],
  };
}

export function mockListRounds(
  campaignId: string,
  opts?: { limit?: number; offset?: number }
): RoundsPage {
  mockGetCampaign(campaignId);
  const all = [
    {
      round_id: 12,
      round_ordinal: 3,
      status: "completed",
      void_reason: null,
      seed_block: 8549100,
      leader_submission_id: 31,
      winner_submission_id: 42,
      leader_quality: 0.8421,
      overtaken: true,
      eligible_labels: ["fibrosis", "pneumonia", "silicosis", "tuberculosis"],
      skipped_labels: [],
      entry_count: 2,
      started_at: "2026-12-05T20:00:00+00:00",
      heartbeat_at: "2026-12-05T20:59:10+00:00",
      settled_at: "2026-12-05T21:00:00+00:00",
    },
    {
      round_id: 10,
      round_ordinal: 2,
      status: "completed",
      void_reason: null,
      seed_block: 8539400,
      leader_submission_id: 31,
      winner_submission_id: 31,
      leader_quality: 0.7945,
      overtaken: false,
      eligible_labels: ["fibrosis", "pneumonia", "silicosis", "tuberculosis"],
      skipped_labels: [],
      entry_count: 2,
      started_at: "2026-12-03T17:10:00+00:00",
      heartbeat_at: "2026-12-03T17:58:00+00:00",
      settled_at: "2026-12-03T18:00:00+00:00",
    },
    {
      round_id: 8,
      round_ordinal: 1,
      status: "completed",
      void_reason: null,
      seed_block: 8531000,
      leader_submission_id: 1,
      winner_submission_id: 31,
      leader_quality: 0.788,
      overtaken: true,
      eligible_labels: ["fibrosis", "pneumonia", "silicosis", "tuberculosis"],
      skipped_labels: [],
      entry_count: 2,
      started_at: "2026-12-02T11:15:00+00:00",
      heartbeat_at: "2026-12-02T11:58:30+00:00",
      settled_at: "2026-12-02T12:00:00+00:00",
    },
  ];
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
    queued_challengers: 4,
    rounds: all.slice(offset, offset + limit),
  };
}

export function mockGetRound(roundId: number): RoundDetail {
  if (roundId === 12) return MOCK_ROUND_DETAIL;
  if (roundId === 10 || roundId === 8) {
    return {
      ...MOCK_ROUND_DETAIL,
      round_id: roundId,
      round_ordinal: roundId === 10 ? 2 : 1,
      overtaken: roundId === 8,
    };
  }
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
  if (ordinal === 3) return mockGetRound(12);
  if (ordinal === 2) return mockGetRound(10);
  if (ordinal === 1) return mockGetRound(8);
  return null;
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
  mockGetRound(roundId);
  return {
    ...buildMockEvidence(),
    round_id: roundId,
  };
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
      code_sha256: CODE_SHA_WINNER,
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
      code_sha256: CODE_SHA_INCUMBENT,
      state: "rejected",
      gpu: "T4",
      commit_block: 8591200,
      reason_code: "LOCK_MISSING_HASH",
      revealed: false,
      latest_round_id: null,
      latest_score: null,
      latest_quality: null,
      created_at: "2026-12-07T14:20:00+00:00",
      updated_at: "2026-12-07T14:21:00+00:00",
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
      latest_round_id: 12,
      latest_score: 0.8772,
      latest_quality: 0.8421,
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
      latest_round_id: 12,
      latest_score: 0.7839,
      latest_quality: 0.8012,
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
              ...MOCK_ROUND_DETAIL.entries[0],
              round_ordinal: 3,
              round_status: "completed",
              settled_at: "2026-12-05T21:00:00+00:00",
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
          code_sha256: CODE_SHA_WINNER,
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
          code_sha256: CODE_SHA_INCUMBENT,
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
          updated_at: "2026-12-07T14:21:00+00:00",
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
            { state: "in_round", at: "2026-12-05T20:00:00+00:00" },
            { state: "scored", at: "2026-12-05T21:00:00+00:00" },
            { state: "revealed", at: "2026-12-04T12:00:00+00:00" },
          ],
          round_entries: [
            {
              ...MOCK_ROUND_DETAIL.entries[1],
              round_ordinal: 3,
              round_status: "completed",
              settled_at: "2026-12-05T21:00:00+00:00",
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
          "[g8] Starting offline warmup sandbox (GPU: T4, network: disabled)",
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
  return {
    submission_id: sub.submission_id,
    campaign_id: campaignId,
    sha256,
    code_sha256: sub.code_sha256 ?? CODE_SHA_WINNER,
    revealed: sub.revealed,
    revealed_at: sub.revealed_at,
    eligible_at: sub.revealed ? sub.revealed_at : "2026-12-10T21:00:00+00:00",
    delay_s: 172800,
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
        won_at_block: 8549100,
        blocks_held: 51300,
        emission_share: 0.079619,
      },
    ],
    set_on_chain: true,
    tx_hash: "8600401-2",
    created_at: "2026-12-08T12:00:00+00:00",
  };
}
