/**
 * Domain types and lifecycle metadata for the RADiant public HTTP API
 * (`docs/api-reference.md` + `api/server.py`).
 */

export type NetworkName = "local" | "test" | "finney";
export type FeeCurrency = "testTAO" | "TAO";

export type HealthResponse = {
  ok: boolean;
  migrations: number;
};

export type InfoResponse = {
  network: NetworkName;
  netuid: number;
  sdk_versions: string[];
  fee_currency: FeeCurrency;
};

export type CampaignStatus =
  "draft" | "open" | "submissions_closed" | "closed" | "archived";

export function isActiveCampaignStatus(status: string): boolean {
  return status === "open" || status === "submissions_closed";
}

export type FeeEntry = {
  amount_tao: string;
  recipient: string;
  effective_from_block: number;
};

export type VisibilityPolicy = {
  mode: "private" | "public_after_reveal";
  reveal_delay_s?: number;
  fast_reveal_quality_threshold?: number | null;
  fast_reveal_delay_s?: number | null;
};

export type EfficiencyOvertakeRule = {
  min_speedup_ratio: number;
  min_cost_reduction_ratio: number;
  max_quality_drop: number;
  max_pauroc_drop: number;
  max_label_q_drop?: number;
  max_label_pauroc_drop?: number;
};

export type QualityCurve = {
  chance: number;
  knee: number;
  knee_value: number;
  lower_curvature?: number;
  curvature: number;
};

export type CampaignManifest = {
  manifest_version: number;
  campaign_id: string;
  labels: string[];
  solution: {
    base_class: string;
    sdk_version: string;
    format?: string;
  };
  data_pool: {
    source?: string;
    api_version?: string;
    countries: string[];
    positive_certainty: string[];
  };
  hardware: {
    allowed_gpus: string[] | null;
    max_cpus: number;
    max_memory_mib: number;
  };
  limits: {
    max_solution_zip_mb: number;
    max_solution_unzipped_mb: number;
    max_weights_mb: number;
    image_cap_gb: number;
    modal_build_timeout_s: number;
    model_load_timeout_s: number;
    eval_timeout_min_s: number;
    eval_timeout_per_megapixel_s: number;
  };
  harness: {
    input_dtype?: string;
    max_batch_size?: number;
    prediction_decimals: number;
  };
  rounds: {
    round_size: number;
    round_max_size: number;
    round_max_wait_s: number;
    round_sample_size: number;
    min_positives_per_label: number;
    min_negatives_per_label: number;
    sampling?: {
      policy: string;
      normal_reserve_share: number;
      single_label_share: number;
      multi_label_share: number;
      fill_mode: string;
      min_normal_studies?: number;
    };
  };
  scoring_rule: {
    name?: string;
    metric: "auroc" | "fbeta" | "auroc_fbeta" | string;
    metric_aggregation?: "arithmetic" | "geometric" | string;
    label_aggregation?: "arithmetic" | "geometric" | string;
    efficiency_scaling?: "linear" | "log_ratio" | string;
    pricing_version?: string;
    healthy_negative_weight?: number;
    weights: {
      quality: number;
      speed: number;
      cost: number;
    };
    overtake_epsilon: number;
    min_overtake_pauroc_gain?: number;
    min_overtake_error_reduction?: number;
    clinical_overtake_quality_only?: boolean;
    require_non_regressing_quality?: boolean;
    anchor_quality_margin?: number;
    efficiency_overtake?: EfficiencyOvertakeRule;
    min_crown_quality?: number;
    label_weights?: Record<string, number>;
    max_fpr?: number;
    curve?: QualityCurve;
    auroc?: {
      weight: number;
      max_fpr?: number;
      curve?: QualityCurve;
    };
    fbeta?: {
      weight: number;
      beta: number;
      threshold: number;
      target_prevalence?: number;
      curve?: QualityCurve;
    };
  };
  gates: {
    weights_formats: string[];
    obfuscation_rules?: string;
  };
  emission_rule: {
    name: string;
    start_weight: number;
    floor_weight: number;
    decay_blocks: number;
  };
};

export type Campaign = {
  campaign_id: string;
  title: string;
  status: CampaignStatus;
  accepting_submissions: boolean;
  manifest_hash: string;
  manifest: CampaignManifest;
  labels: string[];
  allowed_gpus: string[] | null;
  submission_fee: { amount_tao: string; recipient: string };
  submission_fee_history: FeeEntry[];
  visibility: VisibilityPolicy;
  opened_at_block: number | null;
  created_at: string;
  updated_at: string;
};

export type LeaderEvent = "seeded" | "overtaken" | "defended" | "vacated";

export type CampaignLeader = {
  submission_id: number;
  hotkey: string;
  round_id: number | null;
  event: LeaderEvent | string;
  won_at_block: number;
  is_seed_leader: boolean;
  score: number | null;
  quality: number | null;
  sha256: string | null;
  code_sha256: string | null;
  revealed: boolean;
  revealed_at: string | null;
  pin_repo: string | null;
  pin_revision: string | null;
  pin_public: boolean;
};

export type LeaderHistoryEntry = {
  id: number;
  round_id: number | null;
  round_ordinal: number | null;
  submission_id: number | null;
  sha256: string | null;
  hotkey: string | null;
  event: LeaderEvent | string;
  won_at_block: number;
  is_seed_leader: boolean;
  score: number | null;
  quality: number | null;
  created_at: string;
};

export type LeaderHistoryResponse = {
  campaign_id: string;
  has_more: boolean;
  next_before_id: number | null;
  history: LeaderHistoryEntry[];
};

export type QualityBreakdown = {
  metric: "auroc_fbeta";
  metric_aggregation?: "arithmetic" | "geometric" | string;
  label_aggregation?: string;
  healthy_negative_weight?: number;
  auroc: {
    weight: number | null;
    max_fpr?: number;
    mean_raw: number | null;
    quality_score: number | null;
  };
  fbeta: {
    weight: number | null;
    beta: number | null;
    threshold: number | null;
    target_prevalence?: number;
    mean_raw: number | null;
    mean_adjusted: number | null;
    quality_score: number | null;
  };
};

export type PerLabelMetric = {
  included: boolean;
  reason?: string;
  metric?: string;
  raw_metric?: number;
  weight?: number;
  positives: number;
  negatives: number;
  auroc?: number;
  max_fpr?: number;
  q_auroc?: number;
  fbeta?: number;
  target_prevalence?: number;
  chance_baseline?: number;
  adjusted_fbeta?: number;
  q_fbeta?: number;
  healthy_negative_weight?: number;
  healthy_negatives?: number;
  other_disease_negatives?: number;
  q?: number;
};

export type RoundStatus = "running" | "completed" | "void" | string;
export type EntryRole = "leader" | "challenger" | string;
export type EntryStatus =
  | "pending"
  | "running"
  | "scored"
  | "failed"
  | "score_drift"
  | "infra_failed"
  | string;

export type RoundEntry = {
  entry_id: number;
  round_id: number;
  submission_id: number;
  sha256: string;
  hotkey: string;
  role: EntryRole;
  status: EntryStatus;
  reason_code: string | null;
  gpu_requested: string | null;
  gpu_observed: string | null;
  cpus_requested?: number | null;
  memory_mib_requested?: number | null;
  host_load_s: number | null;
  host_eval_s: number | null;
  sandbox_wall_s: number | null;
  cost_usd: number | null;
  quality_score: number | null;
  quality_breakdown: QualityBreakdown | null;
  speed_score: number | null;
  cost_score: number | null;
  final_score: number | null;
  per_label_metrics: Record<string, PerLabelMetric>;
  failed_items: number;
  completed_at: string | null;
};

export type RoundSummary = {
  round_id: number;
  round_ordinal: number;
  status: RoundStatus;
  void_reason: string | null;
  seed_block: number;
  leader_submission_id: number | null;
  winner_submission_id: number | null;
  leader_quality: number | null;
  overtaken: boolean;
  eligible_labels: string[];
  skipped_labels: string[];
  entry_count: number;
  started_at: string | null;
  heartbeat_at: string | null;
  settled_at: string | null;
};

export type RoundsPage = {
  campaign_id: string;
  total: number;
  limit: number;
  offset: number;
  round_size: number;
  round_max_size: number;
  round_max_wait_s: number;
  queued_challengers: number;
  rounds: RoundSummary[];
};

export type RoundDetail = Omit<RoundSummary, "entry_count"> & {
  campaign_id: string;
  entries: RoundEntry[];
};

export type RoundEntryReport = RoundEntry & {
  campaign_id: string;
  round_ordinal: number;
  round_status: RoundStatus;
  eligible_labels: string[];
  skipped_labels: string[];
  settled_at: string | null;
};

export type RoundEvidenceItem = {
  opaque_item_id: string;
  labels: Record<string, 0 | 1>;
};

export type RoundEvidenceEntry = RoundEntry & {
  commit_block: number;
  predictions: Record<string, Record<string, number> | null>;
};

export type RoundEvidence = {
  evidence_version: number;
  round_id: number;
  campaign_id: string;
  round_ordinal: number;
  status: RoundStatus;
  seed_block: number;
  manifest_hash: string;
  labels: string[];
  prediction_decimals: number;
  overtake_epsilon: number;
  min_overtake_pauroc_gain?: number;
  scoring_rule: CampaignManifest["scoring_rule"];
  leader_submission_id: number | null;
  winner_submission_id: number | null;
  leader_quality: number | null;
  overtaken: boolean;
  eligible_labels: string[];
  skipped_labels: string[];
  started_at: string | null;
  settled_at: string | null;
  items: RoundEvidenceItem[];
  entries: RoundEvidenceEntry[];
};

export type ScoreProgressEntry = {
  entry_id: number;
  submission_id: number;
  hotkey: string;
  role: EntryRole;
  status: EntryStatus;
  final_score: number | null;
  quality_score: number | null;
};

export type ScoreProgressPoint = {
  round_id: number;
  round_ordinal: number;
  status: RoundStatus;
  overtaken: boolean;
  leader_submission_id: number | null;
  winner_submission_id: number | null;
  leader_score: number | null;
  leader_quality: number | null;
  settled_at: string | null;
  entries: ScoreProgressEntry[];
};

export type ScoreProgressSeries = {
  campaign_id: string;
  points: ScoreProgressPoint[];
};

export type SubmissionRow = {
  submission_id: number;
  hotkey: string;
  sha256: string;
  code_sha256: string | null;
  state: string;
  gpu: string | null;
  cpus?: number | null;
  memory_mib?: number | null;
  commit_block: number;
  reason_code: string | null;
  revealed: boolean;
  latest_round_id: number | null;
  latest_score: number | null;
  latest_quality: number | null;
  created_at: string;
  updated_at: string;
};

export type SubmissionsPage = {
  campaign_id: string;
  total: number;
  limit: number;
  offset: number;
  submissions: SubmissionRow[];
};

export type SubmissionEvent = {
  state: string;
  at: string;
};

export type SubmissionRoundEntry = {
  entry_id: number;
  round_id: number;
  round_ordinal: number;
  round_status: RoundStatus;
  role: EntryRole;
  status: EntryStatus;
  reason_code: string | null;
  gpu_requested: string | null;
  gpu_observed: string | null;
  cpus_requested?: number | null;
  memory_mib_requested?: number | null;
  host_load_s: number | null;
  host_eval_s: number | null;
  sandbox_wall_s: number | null;
  cost_usd: number | null;
  quality_score: number | null;
  quality_breakdown: QualityBreakdown | null;
  speed_score: number | null;
  cost_score: number | null;
  final_score: number | null;
  per_label_metrics: Record<string, PerLabelMetric>;
  failed_items: number;
  settled_at: string | null;
};

export type SubmissionRecord = {
  submission_id: number;
  campaign_id: string;
  hotkey: string;
  code_sha256: string | null;
  gpu: string | null;
  cpus?: number | null;
  memory_mib?: number | null;
  size_bytes: number | null;
  state: string;
  commit_block: number;
  reason_code: string | null;
  reason_detail: string | null;
  pin_repo: string | null;
  pin_revision: string | null;
  pin_public: boolean;
  revealed: boolean;
  revealed_at: string | null;
  payment: string | null;
  created_at: string | null;
  updated_at: string | null;
  events: SubmissionEvent[];
  round_entries: SubmissionRoundEntry[];
};

export type IntakeRejection = {
  hotkey: string;
  commit_block: number;
  campaign_id: string | null;
  reason: string;
  last_seen: string;
};

export type SubmissionLookup = {
  sha256: string;
  submissions: SubmissionRecord[];
  rejections: IntakeRejection[];
};

export type CampaignSubmissionDetail = {
  campaign_id: string;
  sha256: string;
  submission: SubmissionRecord | null;
  rejections: IntakeRejection[];
};

export type SubmissionLogItem = {
  submission_id: number;
  kind: "build" | "qualification" | string;
  body: string;
};

export type SubmissionLogsResponse = {
  sha256: string;
  logs: SubmissionLogItem[];
};

export type SolutionReveal = {
  submission_id: number;
  campaign_id: string;
  sha256: string;
  code_sha256: string;
  revealed: boolean;
  revealed_at: string | null;
  eligible_at: string | null;
  delay_s: number | null;
  fast_reveal: boolean;
  public_object_key: string | null;
  download_url: string | null;
  pin_repo: string | null;
  pin_revision: string | null;
  pin_public: boolean;
};

export type WeightBreakdownItem = {
  campaign_id: string;
  status:
    | "active"
    | "vacant"
    | "burned_seed_leader"
    | "burned_disqualified"
    | "burned_deregistered"
    | string;
  leader_history_id?: number | null;
  submission_id?: number;
  hotkey?: string;
  uid?: number;
  won_at_block?: number;
  blocks_held?: number;
  emission_share: number;
  reason?: string;
};

export type WeightSet = {
  weight_set_id: number;
  block_number: number;
  burn_uid: number;
  weights: Record<string, number>;
  breakdown: WeightBreakdownItem[];
  set_on_chain: boolean;
  tx_hash: string | null;
  created_at: string;
};

// ── Pipeline vocabulary (matches worker/pipeline.py & round/runner.py) ──────

export const SUBMISSION_PHASES = [
  {
    id: "intake",
    label: "Intake & Static Gates (g0–g4)",
    states: ["pending", "identity_ok", "fetched", "static_ok"],
  },
  {
    id: "weights",
    label: "Weights & Dedup (g5–g6)",
    states: ["weights_ok", "stripped", "unique"],
  },
  {
    id: "build",
    label: "Build, Qualify & Pin (g7–g9)",
    states: ["built", "qualified", "pinned"],
  },
  {
    id: "round",
    label: "Round Evaluation",
    states: ["queued", "in_round", "scored"],
  },
] as const;

export const SUBMISSION_HAPPY_PATH: readonly string[] =
  SUBMISSION_PHASES.flatMap((phase) => [...phase.states]);

export type StateTone = "neutral" | "progress" | "success" | "danger" | "warn";

export type SubmissionStateMeta = {
  state: string;
  label: string;
  description: string;
  tone: StateTone;
};

export const SUBMISSION_STATE_META: Record<string, SubmissionStateMeta> = {
  pending: {
    state: "pending",
    label: "Pending",
    description: "Commitment ingested on chain; awaiting gate worker claim.",
    tone: "neutral",
  },
  gating: {
    state: "gating",
    label: "Gating",
    description: "Claimed by gate worker; executing gates g0 through g9.",
    tone: "progress",
  },
  identity_ok: {
    state: "identity_ok",
    label: "Identity OK (g0)",
    description:
      "Hotkey registered on subnet, campaign open, not disqualified.",
    tone: "progress",
  },
  fetched: {
    state: "fetched",
    label: "Fetched (g1)",
    description: "Solution archive fetched from S3 and SHA-256 verified.",
    tone: "progress",
  },
  static_ok: {
    state: "static_ok",
    label: "Static OK (g2–g4)",
    description:
      "Descriptor, lockfile, contract subclass, and obfuscation checks passed.",
    tone: "progress",
  },
  weights_ok: {
    state: "weights_ok",
    label: "Weights OK (g5)",
    description:
      "Hugging Face safetensors weights downloaded and checksum-verified.",
    tone: "progress",
  },
  stripped: {
    state: "stripped",
    label: ".env Stripped",
    description:
      "Miner .env credentials removed from stored archive and code_sha256 verified.",
    tone: "progress",
  },
  unique: {
    state: "unique",
    label: "Unique (g6)",
    description: "No duplicate (code_sha256, weights_repo, revision) found.",
    tone: "progress",
  },
  built: {
    state: "built",
    label: "Built (g7)",
    description: "Modal container image built cleanly from locked wheels.",
    tone: "progress",
  },
  qualified: {
    state: "qualified",
    label: "Qualified (g8)",
    description:
      "Offline warmup smoke-test sandbox loaded model and returned valid probabilities.",
    tone: "progress",
  },
  pinned: {
    state: "pinned",
    label: "Pinned (g9)",
    description: "Weights pinned to private validator Hugging Face repository.",
    tone: "progress",
  },
  queued: {
    state: "queued",
    label: "Queued",
    description: "Passed all gates and pinned; waiting for the next round.",
    tone: "progress",
  },
  in_round: {
    state: "in_round",
    label: "In Round",
    description: "Currently evaluating in an isolated offline round sandbox.",
    tone: "progress",
  },
  scored: {
    state: "scored",
    label: "Scored",
    description: "Evaluated in a completed round with official scores.",
    tone: "success",
  },
  infra_failed: {
    state: "infra_failed",
    label: "Infra Failed",
    description:
      "Validator, GPU, or Modal infrastructure error (not miner's fault; auto-requeued once).",
    tone: "warn",
  },
  rejected: {
    state: "rejected",
    label: "Rejected",
    description: "Failed a static, HF, build, or qualification gate.",
    tone: "danger",
  },
  rejected_duplicate: {
    state: "rejected_duplicate",
    label: "Duplicate",
    description:
      "Identical (code_sha256, weights_repo, weights_revision) was submitted earlier.",
    tone: "danger",
  },
  seeded_leader: {
    state: "seeded_leader",
    label: "Seeded Leader",
    description:
      "Promoted as initial campaign seed baseline (emissions burned).",
    tone: "neutral",
  },
  round_infra_requeued: {
    state: "round_infra_requeued",
    label: "Round Infra Requeued",
    description: "Requeued automatically after a round infrastructure failure.",
    tone: "warn",
  },
  round_void_requeued: {
    state: "round_void_requeued",
    label: "Round Void Requeued",
    description: "Returned to queue after its round was voided.",
    tone: "warn",
  },
  revealed: {
    state: "revealed",
    label: "Revealed",
    description: "Stripped code archive and HF weights pin published publicly.",
    tone: "success",
  },
};

export function getSubmissionStateMeta(state: string): SubmissionStateMeta {
  if (Object.hasOwn(SUBMISSION_STATE_META, state)) {
    return SUBMISSION_STATE_META[state];
  }
  return {
    state,
    label: state.replaceAll("_", " ") || "unknown",
    description: "Pipeline state reported by the RADiant validator.",
    tone: "neutral",
  };
}

export function happyPathIndex(state: string): number {
  return SUBMISSION_HAPPY_PATH.indexOf(state);
}

export function isTerminalState(state: string): boolean {
  return (
    state === "scored" ||
    state === "rejected" ||
    state === "rejected_duplicate" ||
    state === "infra_failed"
  );
}

export function isFailedState(state: string): boolean {
  return state === "rejected" || state === "rejected_duplicate";
}

export function isLiveRound(status: RoundStatus): boolean {
  return status === "running";
}

export function isLiveSubmissionState(state: string): boolean {
  return !isTerminalState(state);
}

export function isLiveCampaignPage(args: {
  campaignStatus: string;
  submissions: readonly { state: string }[] | null;
  rounds: readonly { status: RoundStatus }[] | null;
}): boolean {
  if (isActiveCampaignStatus(args.campaignStatus)) return true;
  if (args.submissions === null || args.rounds === null) return true;
  if (args.submissions.some((row) => isLiveSubmissionState(row.state))) {
    return true;
  }
  return args.rounds.some((row) => isLiveRound(row.status));
}

export function firstEventByState(
  events: readonly SubmissionEvent[]
): Map<string, SubmissionEvent> {
  const byState = new Map<string, SubmissionEvent>();
  for (const event of events) {
    if (!byState.has(event.state)) byState.set(event.state, event);
  }
  return byState;
}

export const INFRA_REASON_CODES = new Set([
  "GPU_UNAVAILABLE",
  "SANDBOX_START_FAILED",
  "HF_INFRA_ERROR",
  "BUILD_INFRA_ERROR",
  "STORAGE_UNAVAILABLE",
  "WORKER_ERROR",
]);

export function isInfraReasonCode(code: string | null | undefined): boolean {
  return Boolean(code && INFRA_REASON_CODES.has(code));
}
