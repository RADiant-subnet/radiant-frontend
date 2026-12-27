import type {
  Campaign,
  CampaignLeader,
  CampaignManifest,
  CampaignStatus,
  CampaignSubmissionDetail,
  FeeEntry,
  HealthResponse,
  InfoResponse,
  IntakeRejection,
  LeaderHistoryEntry,
  LeaderHistoryResponse,
  PerLabelMetric,
  QualityBreakdown,
  RoundDetail,
  RoundEntry,
  RoundEntryReport,
  RoundEvidence,
  RoundEvidenceEntry,
  RoundEvidenceItem,
  RoundsPage,
  RoundSummary,
  ScoreProgressEntry,
  ScoreProgressPoint,
  ScoreProgressSeries,
  SolutionReveal,
  SubmissionEvent,
  SubmissionLogItem,
  SubmissionLogsResponse,
  SubmissionLookup,
  SubmissionRecord,
  SubmissionRoundEntry,
  SubmissionRow,
  SubmissionsPage,
  VisibilityPolicy,
  WeightBreakdownItem,
  WeightSet,
} from "@/lib/api/types";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function asString(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

function asNullableString(value: unknown): string | null {
  return typeof value === "string" ? value : null;
}

function asNumber(value: unknown, fallback = 0): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

function asNullableNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function asBoolean(value: unknown, fallback = false): boolean {
  return typeof value === "boolean" ? value : fallback;
}

function asStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === "string");
}

function asNullableStringArray(value: unknown): string[] | null {
  if (value === null) return null;
  return asStringArray(value);
}

function asCampaignStatus(value: unknown): CampaignStatus {
  if (
    value === "draft" ||
    value === "open" ||
    value === "submissions_closed" ||
    value === "closed" ||
    value === "archived"
  ) {
    return value;
  }
  return "draft";
}

export function parseHealth(raw: unknown): HealthResponse {
  const obj = isRecord(raw) ? raw : {};
  return {
    ok: asBoolean(obj.ok, false),
    migrations: asNumber(obj.migrations, 0),
  };
}

export function parseInfo(raw: unknown): InfoResponse {
  const obj = isRecord(raw) ? raw : {};
  const network =
    obj.network === "finney" || obj.network === "local" ? obj.network : "test";
  const feeCurrency =
    obj.fee_currency === "TAO" || obj.fee_currency === "testTAO"
      ? obj.fee_currency
      : network === "test"
        ? "testTAO"
        : "TAO";
  return {
    network,
    netuid: asNumber(obj.netuid, network === "test" ? 706 : 0),
    sdk_versions: asStringArray(obj.sdk_versions),
    fee_currency: feeCurrency,
  };
}

function parseFeeEntry(raw: unknown): FeeEntry {
  const obj = isRecord(raw) ? raw : {};
  return {
    amount_tao: asString(obj.amount_tao, "0"),
    recipient: asString(obj.recipient, ""),
    effective_from_block: asNumber(obj.effective_from_block, 0),
  };
}

function parseVisibility(raw: unknown): VisibilityPolicy {
  const obj = isRecord(raw) ? raw : {};
  const mode = obj.mode === "private" ? "private" : "public_after_reveal";
  return {
    mode,
    reveal_delay_s:
      typeof obj.reveal_delay_s === "number" ? obj.reveal_delay_s : undefined,
    fast_reveal_quality_threshold: asNullableNumber(
      obj.fast_reveal_quality_threshold
    ),
    fast_reveal_delay_s: asNullableNumber(obj.fast_reveal_delay_s),
  };
}

function parseCurve(raw: unknown) {
  const obj = isRecord(raw) ? raw : {};
  const lowerCurvature = asNullableNumber(obj.lower_curvature);
  return {
    chance: asNumber(obj.chance, 0.5),
    knee: asNumber(obj.knee, 0.8),
    knee_value: asNumber(obj.knee_value, 0.8),
    ...(lowerCurvature !== null ? { lower_curvature: lowerCurvature } : {}),
    curvature: asNumber(obj.curvature, 2.0),
  };
}

function parseScoringRule(raw: unknown): CampaignManifest["scoring_rule"] {
  const obj = isRecord(raw) ? raw : {};
  const weights = isRecord(obj.weights) ? obj.weights : {};
  const labelWeightsRaw = isRecord(obj.label_weights)
    ? obj.label_weights
    : undefined;
  const labelWeights: Record<string, number> | undefined = labelWeightsRaw
    ? Object.fromEntries(
        Object.entries(labelWeightsRaw)
          .filter(([, v]) => typeof v === "number" && Number.isFinite(v))
          .map(([k, v]) => [k, v as number])
      )
    : undefined;

  const aurocMaxFpr = isRecord(obj.auroc)
    ? asNullableNumber(obj.auroc.max_fpr)
    : null;
  const auroc = isRecord(obj.auroc)
    ? {
        weight: asNumber(obj.auroc.weight, 0.8),
        ...(aurocMaxFpr !== null ? { max_fpr: aurocMaxFpr } : {}),
        ...(isRecord(obj.auroc.curve)
          ? { curve: parseCurve(obj.auroc.curve) }
          : {}),
      }
    : undefined;

  const fbetaTargetPrev = isRecord(obj.fbeta)
    ? asNullableNumber(obj.fbeta.target_prevalence)
    : null;
  const fbeta = isRecord(obj.fbeta)
    ? {
        weight: asNumber(obj.fbeta.weight, 0.2),
        beta: asNumber(obj.fbeta.beta, 2.0),
        threshold: asNumber(obj.fbeta.threshold, 0.5),
        ...(fbetaTargetPrev !== null
          ? { target_prevalence: fbetaTargetPrev }
          : {}),
        ...(isRecord(obj.fbeta.curve)
          ? { curve: parseCurve(obj.fbeta.curve) }
          : {}),
      }
    : undefined;

  const healthyNegWeight = asNullableNumber(obj.healthy_negative_weight);
  const topMaxFpr = asNullableNumber(obj.max_fpr);
  const minOvertakePaurocGain = asNullableNumber(obj.min_overtake_pauroc_gain);
  const minOvertakeErrorReduction = asNullableNumber(
    obj.min_overtake_error_reduction
  );
  const clinicalOvertakeQualityOnly =
    obj.clinical_overtake_quality_only === true;
  const requireNonRegressingQuality =
    obj.require_non_regressing_quality === true;
  const anchorQualityMargin = asNullableNumber(obj.anchor_quality_margin);
  const effOvertakeRaw = isRecord(obj.efficiency_overtake)
    ? obj.efficiency_overtake
    : null;
  const effSpeedup = effOvertakeRaw
    ? asNullableNumber(effOvertakeRaw.min_speedup_ratio)
    : null;
  const effCostRed = effOvertakeRaw
    ? asNullableNumber(effOvertakeRaw.min_cost_reduction_ratio)
    : null;
  const effLabelQDrop = effOvertakeRaw
    ? asNullableNumber(effOvertakeRaw.max_label_q_drop)
    : null;
  const effLabelPaurocDrop = effOvertakeRaw
    ? asNullableNumber(effOvertakeRaw.max_label_pauroc_drop)
    : null;
  const efficiencyOvertake =
    effOvertakeRaw && effSpeedup !== null && effCostRed !== null
      ? {
          min_speedup_ratio: effSpeedup,
          min_cost_reduction_ratio: effCostRed,
          max_quality_drop: asNumber(effOvertakeRaw.max_quality_drop, 0),
          max_pauroc_drop: asNumber(effOvertakeRaw.max_pauroc_drop, 0),
          ...(effLabelQDrop !== null
            ? { max_label_q_drop: effLabelQDrop }
            : {}),
          ...(effLabelPaurocDrop !== null
            ? { max_label_pauroc_drop: effLabelPaurocDrop }
            : {}),
        }
      : undefined;
  const efficiencyScaling = asNullableString(obj.efficiency_scaling);
  const pricingVersion = asNullableString(obj.pricing_version);

  return {
    name: asNullableString(obj.name) ?? undefined,
    metric: asString(obj.metric, "auroc_fbeta"),
    metric_aggregation: asNullableString(obj.metric_aggregation) ?? undefined,
    label_aggregation: asNullableString(obj.label_aggregation) ?? undefined,
    ...(efficiencyScaling !== null
      ? { efficiency_scaling: efficiencyScaling }
      : {}),
    ...(pricingVersion !== null ? { pricing_version: pricingVersion } : {}),
    ...(healthyNegWeight !== null
      ? { healthy_negative_weight: healthyNegWeight }
      : {}),
    weights: {
      quality: asNumber(weights.quality, 0.7),
      speed: asNumber(weights.speed, 0.15),
      cost: asNumber(weights.cost, 0.15),
    },
    overtake_epsilon: asNumber(obj.overtake_epsilon, 0.01),
    ...(minOvertakePaurocGain !== null
      ? { min_overtake_pauroc_gain: minOvertakePaurocGain }
      : {}),
    ...(minOvertakeErrorReduction !== null && minOvertakeErrorReduction > 0
      ? { min_overtake_error_reduction: minOvertakeErrorReduction }
      : {}),
    ...(clinicalOvertakeQualityOnly
      ? { clinical_overtake_quality_only: true }
      : {}),
    ...(requireNonRegressingQuality
      ? { require_non_regressing_quality: true }
      : {}),
    ...(anchorQualityMargin !== null
      ? { anchor_quality_margin: anchorQualityMargin }
      : {}),
    ...(efficiencyOvertake ? { efficiency_overtake: efficiencyOvertake } : {}),
    min_crown_quality: asNullableNumber(obj.min_crown_quality) ?? undefined,
    label_weights: labelWeights,
    ...(topMaxFpr !== null ? { max_fpr: topMaxFpr } : {}),
    ...(isRecord(obj.curve) ? { curve: parseCurve(obj.curve) } : {}),
    auroc,
    fbeta,
  };
}

function parseManifest(raw: unknown, campaignId: string): CampaignManifest {
  const obj = isRecord(raw) ? raw : {};
  const solution = isRecord(obj.solution) ? obj.solution : {};
  const dataPool = isRecord(obj.data_pool) ? obj.data_pool : {};
  const hardware = isRecord(obj.hardware) ? obj.hardware : {};
  const limits = isRecord(obj.limits) ? obj.limits : {};
  const harness = isRecord(obj.harness) ? obj.harness : {};
  const rounds = isRecord(obj.rounds) ? obj.rounds : {};
  const gates = isRecord(obj.gates) ? obj.gates : {};
  const emission = isRecord(obj.emission_rule) ? obj.emission_rule : {};

  return {
    manifest_version: asNumber(obj.manifest_version, 1),
    campaign_id: asString(obj.campaign_id, campaignId),
    labels: asStringArray(obj.labels),
    solution: {
      base_class: asString(
        solution.base_class,
        "radiant_sdk.models.v1:ChestXRayClassifier"
      ),
      sdk_version: asString(solution.sdk_version, "1.0.0"),
      format: asNullableString(solution.format) ?? undefined,
    },
    data_pool: {
      source: asNullableString(dataPool.source) ?? "datahive",
      api_version: asNullableString(dataPool.api_version) ?? "v1",
      countries: asStringArray(dataPool.countries),
      positive_certainty: asStringArray(dataPool.positive_certainty),
    },
    hardware: {
      allowed_gpus: asNullableStringArray(hardware.allowed_gpus),
      max_cpus: asNumber(hardware.max_cpus, 8),
      max_memory_mib: asNumber(hardware.max_memory_mib, 32768),
    },
    limits: {
      max_solution_zip_mb: asNumber(limits.max_solution_zip_mb, 10),
      max_solution_unzipped_mb: asNumber(limits.max_solution_unzipped_mb, 50),
      max_weights_mb: asNumber(limits.max_weights_mb, 2048),
      image_cap_gb: asNumber(limits.image_cap_gb, 10),
      modal_build_timeout_s: asNumber(limits.modal_build_timeout_s, 1800),
      model_load_timeout_s: asNumber(limits.model_load_timeout_s, 120),
      eval_timeout_min_s: asNumber(
        limits.eval_timeout_min_s ?? limits.eval_min_timeout_s,
        300
      ),
      eval_timeout_per_megapixel_s: asNumber(
        limits.eval_timeout_per_megapixel_s ?? limits.eval_s_per_megapixel,
        0.05
      ),
    },
    harness: {
      input_dtype: asNullableString(harness.input_dtype) ?? "uint16",
      ...(harness.max_batch_size !== undefined &&
      harness.max_batch_size !== null
        ? { max_batch_size: asNumber(harness.max_batch_size, 5) }
        : {}),
      prediction_decimals: asNumber(harness.prediction_decimals, 3),
    },
    rounds: {
      round_size: asNumber(rounds.round_size, 10),
      round_max_size: asNumber(rounds.round_max_size, 15),
      round_max_wait_s: asNumber(rounds.round_max_wait_s, 129600),
      round_sample_size: asNumber(rounds.round_sample_size, 100),
      min_positives_per_label: asNumber(rounds.min_positives_per_label, 15),
      min_negatives_per_label: asNumber(rounds.min_negatives_per_label, 20),
      ...(isRecord(rounds.sampling)
        ? {
            sampling: {
              policy: asString(rounds.sampling.policy, "balanced-v2"),
              normal_reserve_share: asNumber(
                rounds.sampling.normal_reserve_share,
                0.15
              ),
              single_label_share: asNumber(
                rounds.sampling.single_label_share,
                0.5
              ),
              multi_label_share: asNumber(
                rounds.sampling.multi_label_share,
                0.2
              ),
              fill_mode: asString(rounds.sampling.fill_mode, "uniform"),
              ...(asNullableNumber(rounds.sampling.min_normal_studies) !== null
                ? {
                    min_normal_studies: asNumber(
                      rounds.sampling.min_normal_studies,
                      0
                    ),
                  }
                : {}),
            },
          }
        : {}),
    },
    scoring_rule: parseScoringRule(obj.scoring_rule),
    gates: {
      weights_formats: asStringArray(gates.weights_formats),
      obfuscation_rules:
        asNullableString(
          gates.obfuscation_rules ?? gates.obfuscation_ruleset
        ) ?? "radiant-v1",
    },
    emission_rule: {
      name: asString(emission.name, "linear_decay"),
      start_weight: asNumber(emission.start_weight, 0.1),
      floor_weight: asNumber(emission.floor_weight, 0.02),
      decay_blocks: asNumber(emission.decay_blocks, 201600),
    },
  };
}

export function parseCampaign(raw: unknown): Campaign {
  const obj = isRecord(raw) ? raw : {};
  const campaignId = asString(obj.campaign_id);
  const feeObj = isRecord(obj.submission_fee) ? obj.submission_fee : {};
  const history = Array.isArray(obj.submission_fee_history)
    ? obj.submission_fee_history.map(parseFeeEntry)
    : [];
  const manifest = parseManifest(obj.manifest, campaignId);
  const status = asCampaignStatus(obj.status);

  return {
    campaign_id: campaignId,
    title: asString(obj.title, campaignId),
    status,
    accepting_submissions: asBoolean(
      obj.accepting_submissions,
      status === "open"
    ),
    manifest_hash: asString(obj.manifest_hash),
    manifest,
    labels: asStringArray(obj.labels).length
      ? asStringArray(obj.labels)
      : manifest.labels,
    allowed_gpus:
      obj.allowed_gpus === null
        ? null
        : asStringArray(obj.allowed_gpus).length
          ? asStringArray(obj.allowed_gpus)
          : manifest.hardware.allowed_gpus,
    submission_fee: {
      amount_tao: asString(feeObj.amount_tao, "0"),
      recipient: asString(feeObj.recipient, ""),
    },
    submission_fee_history: history,
    visibility: parseVisibility(obj.visibility),
    opened_at_block: asNullableNumber(obj.opened_at_block),
    created_at: asString(obj.created_at),
    updated_at: asString(obj.updated_at),
  };
}

export function parseCampaigns(raw: unknown): Campaign[] {
  if (Array.isArray(raw)) return raw.map(parseCampaign);
  if (isRecord(raw) && Array.isArray(raw.campaigns)) {
    return raw.campaigns.map(parseCampaign);
  }
  return [];
}

export function parseCampaignLeader(raw: unknown): CampaignLeader | null {
  if (!isRecord(raw)) return null;
  const leader = isRecord(raw.leader) ? raw.leader : null;
  if (!leader) return null;
  return {
    submission_id: asNumber(leader.submission_id),
    hotkey: asString(leader.hotkey),
    round_id: asNullableNumber(leader.round_id),
    event: asString(leader.event, "overtaken"),
    won_at_block: asNumber(leader.won_at_block),
    is_seed_leader: asBoolean(leader.is_seed_leader),
    score: asNullableNumber(leader.score),
    quality: asNullableNumber(leader.quality),
    sha256: asNullableString(leader.sha256),
    code_sha256: asNullableString(leader.code_sha256),
    revealed: asBoolean(leader.revealed),
    revealed_at: asNullableString(leader.revealed_at),
    pin_repo: asNullableString(leader.pin_repo),
    pin_revision: asNullableString(leader.pin_revision),
    pin_public: asBoolean(leader.pin_public),
  };
}

export function parseLeaderHistory(
  raw: unknown,
  campaignId: string
): LeaderHistoryResponse {
  const obj = isRecord(raw) ? raw : {};
  const list = Array.isArray(obj.history) ? obj.history : [];
  const history: LeaderHistoryEntry[] = list.map((item) => {
    const r = isRecord(item) ? item : {};
    return {
      id: asNumber(r.id),
      round_id: asNullableNumber(r.round_id),
      round_ordinal: asNullableNumber(r.round_ordinal),
      submission_id: asNullableNumber(r.submission_id),
      sha256: asNullableString(r.sha256),
      hotkey: asNullableString(r.hotkey),
      event: asString(r.event, "overtaken"),
      won_at_block: asNumber(r.won_at_block),
      is_seed_leader: asBoolean(r.is_seed_leader),
      score: asNullableNumber(r.score),
      quality: asNullableNumber(r.quality),
      created_at: asString(r.created_at),
    };
  });
  return {
    campaign_id: asString(obj.campaign_id, campaignId),
    has_more: asBoolean(obj.has_more, false),
    next_before_id: asNullableNumber(obj.next_before_id),
    history,
  };
}

function parseQualityBreakdown(raw: unknown): QualityBreakdown | null {
  if (!isRecord(raw)) return null;
  const auroc = isRecord(raw.auroc) ? raw.auroc : {};
  const fbeta = isRecord(raw.fbeta) ? raw.fbeta : {};
  const auMaxFpr = asNullableNumber(auroc.max_fpr);
  const fbTargetPrev = asNullableNumber(fbeta.target_prevalence);
  const metricAgg = asNullableString(raw.metric_aggregation);
  const labelAgg = asNullableString(raw.label_aggregation);
  const healthyNegWeight = asNullableNumber(raw.healthy_negative_weight);
  return {
    metric: "auroc_fbeta",
    ...(metricAgg !== null ? { metric_aggregation: metricAgg } : {}),
    ...(labelAgg !== null ? { label_aggregation: labelAgg } : {}),
    ...(healthyNegWeight !== null
      ? { healthy_negative_weight: healthyNegWeight }
      : {}),
    auroc: {
      weight: asNullableNumber(auroc.weight),
      ...(auMaxFpr !== null ? { max_fpr: auMaxFpr } : {}),
      mean_raw: asNullableNumber(auroc.mean_raw),
      quality_score: asNullableNumber(auroc.quality_score),
    },
    fbeta: {
      weight: asNullableNumber(fbeta.weight),
      beta: asNullableNumber(fbeta.beta),
      threshold: asNullableNumber(fbeta.threshold),
      ...(fbTargetPrev !== null ? { target_prevalence: fbTargetPrev } : {}),
      mean_raw: asNullableNumber(fbeta.mean_raw),
      mean_adjusted: asNullableNumber(fbeta.mean_adjusted),
      quality_score: asNullableNumber(fbeta.quality_score),
    },
  };
}

function parsePerLabelMetrics(raw: unknown): Record<string, PerLabelMetric> {
  if (!isRecord(raw)) return {};
  const out: Record<string, PerLabelMetric> = {};
  for (const [label, value] of Object.entries(raw)) {
    if (!isRecord(value)) continue;
    out[label] = {
      included: asBoolean(value.included, true),
      reason: asNullableString(value.reason) ?? undefined,
      metric: asNullableString(value.metric) ?? undefined,
      raw_metric: asNullableNumber(value.raw_metric) ?? undefined,
      weight: asNullableNumber(value.weight) ?? undefined,
      positives: asNumber(value.positives, 0),
      negatives: asNumber(value.negatives, 0),
      auroc: asNullableNumber(value.auroc) ?? undefined,
      max_fpr: asNullableNumber(value.max_fpr) ?? undefined,
      q_auroc: asNullableNumber(value.q_auroc) ?? undefined,
      fbeta: asNullableNumber(value.fbeta) ?? undefined,
      target_prevalence: asNullableNumber(value.target_prevalence) ?? undefined,
      chance_baseline: asNullableNumber(value.chance_baseline) ?? undefined,
      adjusted_fbeta: asNullableNumber(value.adjusted_fbeta) ?? undefined,
      q_fbeta: asNullableNumber(value.q_fbeta) ?? undefined,
      healthy_negative_weight:
        asNullableNumber(value.healthy_negative_weight) ?? undefined,
      healthy_negatives: asNullableNumber(value.healthy_negatives) ?? undefined,
      other_disease_negatives:
        asNullableNumber(value.other_disease_negatives) ?? undefined,
      q: asNullableNumber(value.q ?? value.quality) ?? undefined,
    };
  }
  return out;
}

function parseRoundEntry(raw: unknown): RoundEntry {
  const obj = isRecord(raw) ? raw : {};
  return {
    entry_id: asNumber(obj.entry_id),
    round_id: asNumber(obj.round_id),
    submission_id: asNumber(obj.submission_id),
    sha256: asString(obj.sha256),
    hotkey: asString(obj.hotkey),
    role: asString(obj.role, "challenger"),
    status: asString(obj.status, "pending"),
    reason_code: asNullableString(obj.reason_code),
    gpu_requested: asNullableString(obj.gpu_requested),
    gpu_observed: asNullableString(obj.gpu_observed),
    cpus_requested: asNullableNumber(obj.cpus_requested),
    memory_mib_requested: asNullableNumber(obj.memory_mib_requested),
    host_load_s: asNullableNumber(obj.host_load_s),
    host_eval_s: asNullableNumber(obj.host_eval_s),
    sandbox_wall_s: asNullableNumber(obj.sandbox_wall_s),
    cost_usd: asNullableNumber(obj.cost_usd),
    quality_score: asNullableNumber(obj.quality_score),
    quality_breakdown: parseQualityBreakdown(obj.quality_breakdown),
    speed_score: asNullableNumber(obj.speed_score),
    cost_score: asNullableNumber(obj.cost_score),
    final_score: asNullableNumber(obj.final_score),
    per_label_metrics: parsePerLabelMetrics(obj.per_label_metrics),
    failed_items: asNumber(obj.failed_items, 0),
    completed_at: asNullableString(obj.completed_at),
  };
}

function parseRoundSummary(raw: unknown): RoundSummary {
  const obj = isRecord(raw) ? raw : {};
  return {
    round_id: asNumber(obj.round_id),
    round_ordinal: asNumber(obj.round_ordinal),
    status: asString(obj.status, "running"),
    void_reason: asNullableString(obj.void_reason),
    seed_block: asNumber(obj.seed_block),
    leader_submission_id: asNullableNumber(obj.leader_submission_id),
    winner_submission_id: asNullableNumber(obj.winner_submission_id),
    leader_quality: asNullableNumber(obj.leader_quality),
    overtaken: asBoolean(obj.overtaken),
    eligible_labels: asStringArray(obj.eligible_labels),
    skipped_labels: asStringArray(obj.skipped_labels),
    entry_count: asNumber(obj.entry_count, 0),
    started_at: asNullableString(obj.started_at),
    heartbeat_at: asNullableString(obj.heartbeat_at),
    settled_at: asNullableString(obj.settled_at),
  };
}

export function parseRoundsPage(
  raw: unknown,
  fallback: { campaign_id: string; limit: number; offset: number }
): RoundsPage {
  const obj = isRecord(raw) ? raw : {};
  const rounds = Array.isArray(obj.rounds)
    ? obj.rounds.map(parseRoundSummary)
    : [];
  return {
    campaign_id: asString(obj.campaign_id, fallback.campaign_id),
    total: asNumber(obj.total, rounds.length + fallback.offset),
    limit: asNumber(obj.limit, fallback.limit),
    offset: asNumber(obj.offset, fallback.offset),
    round_size: asNumber(obj.round_size, 10),
    round_max_size: asNumber(obj.round_max_size, 15),
    round_max_wait_s: asNumber(obj.round_max_wait_s, 129600),
    queued_challengers: asNumber(obj.queued_challengers, 0),
    rounds,
  };
}

export function parseRoundDetail(raw: unknown): RoundDetail {
  const obj = isRecord(raw) ? raw : {};
  return {
    round_id: asNumber(obj.round_id),
    campaign_id: asString(obj.campaign_id),
    round_ordinal: asNumber(obj.round_ordinal),
    status: asString(obj.status, "running"),
    void_reason: asNullableString(obj.void_reason),
    seed_block: asNumber(obj.seed_block),
    leader_submission_id: asNullableNumber(obj.leader_submission_id),
    winner_submission_id: asNullableNumber(obj.winner_submission_id),
    leader_quality: asNullableNumber(obj.leader_quality),
    overtaken: asBoolean(obj.overtaken),
    eligible_labels: asStringArray(obj.eligible_labels),
    skipped_labels: asStringArray(obj.skipped_labels),
    started_at: asNullableString(obj.started_at),
    heartbeat_at: asNullableString(obj.heartbeat_at),
    settled_at: asNullableString(obj.settled_at),
    entries: Array.isArray(obj.entries) ? obj.entries.map(parseRoundEntry) : [],
  };
}

export function parseRoundEntryReport(raw: unknown): RoundEntryReport {
  const obj = isRecord(raw) ? raw : {};
  const base = parseRoundEntry(obj);
  return {
    ...base,
    campaign_id: asString(obj.campaign_id),
    round_ordinal: asNumber(obj.round_ordinal),
    round_status: asString(obj.round_status, "completed"),
    eligible_labels: asStringArray(obj.eligible_labels),
    skipped_labels: asStringArray(obj.skipped_labels),
    settled_at: asNullableString(obj.settled_at),
  };
}

export function parseRoundEvidence(raw: unknown): RoundEvidence {
  const obj = isRecord(raw) ? raw : {};
  const labels = asStringArray(obj.labels);
  const rawItems = Array.isArray(obj.items) ? obj.items : [];
  const items: RoundEvidenceItem[] = rawItems.map((it) => {
    const rec = isRecord(it) ? it : {};
    const lblMap = isRecord(rec.labels) ? rec.labels : {};
    const cleanLabels: Record<string, 0 | 1> = {};
    for (const lbl of labels) {
      cleanLabels[lbl] = lblMap[lbl] ? 1 : 0;
    }
    return {
      opaque_item_id: asString(rec.opaque_item_id),
      labels: cleanLabels,
    };
  });

  const rawEntries = Array.isArray(obj.entries) ? obj.entries : [];
  const entries: RoundEvidenceEntry[] = rawEntries.map((ent) => {
    const rec = isRecord(ent) ? ent : {};
    const base = parseRoundEntry(rec);
    const rawPreds = isRecord(rec.predictions) ? rec.predictions : {};
    const predictions: Record<string, Record<string, number> | null> = {};
    for (const [oid, pred] of Object.entries(rawPreds)) {
      if (pred === null) {
        predictions[oid] = null;
      } else if (isRecord(pred)) {
        const cleanPred: Record<string, number> = {};
        for (const [lbl, val] of Object.entries(pred)) {
          if (typeof val === "number" && Number.isFinite(val)) {
            cleanPred[lbl] = val;
          }
        }
        predictions[oid] = cleanPred;
      }
    }
    return {
      ...base,
      commit_block: asNumber(rec.commit_block, 0),
      predictions,
    };
  });

  const minOvertakePaurocGain = asNullableNumber(obj.min_overtake_pauroc_gain);

  return {
    evidence_version: asNumber(obj.evidence_version, 1),
    round_id: asNumber(obj.round_id),
    campaign_id: asString(obj.campaign_id),
    round_ordinal: asNumber(obj.round_ordinal),
    status: asString(obj.status, "completed"),
    seed_block: asNumber(obj.seed_block),
    manifest_hash: asString(obj.manifest_hash),
    labels,
    prediction_decimals: asNumber(obj.prediction_decimals, 3),
    overtake_epsilon: asNumber(obj.overtake_epsilon, 0.01),
    ...(minOvertakePaurocGain !== null
      ? { min_overtake_pauroc_gain: minOvertakePaurocGain }
      : {}),
    scoring_rule: parseScoringRule(obj.scoring_rule),
    leader_submission_id: asNullableNumber(obj.leader_submission_id),
    winner_submission_id: asNullableNumber(obj.winner_submission_id),
    leader_quality: asNullableNumber(obj.leader_quality),
    overtaken: asBoolean(obj.overtaken),
    eligible_labels: asStringArray(obj.eligible_labels),
    skipped_labels: asStringArray(obj.skipped_labels),
    started_at: asNullableString(obj.started_at),
    settled_at: asNullableString(obj.settled_at),
    items,
    entries,
  };
}

export function parseScoreProgress(
  raw: unknown,
  campaignId: string
): ScoreProgressSeries {
  const obj = isRecord(raw) ? raw : {};
  const rawPoints = Array.isArray(obj.points) ? obj.points : [];
  const points: ScoreProgressPoint[] = rawPoints.map((pt) => {
    const rec = isRecord(pt) ? pt : {};
    const rawEntries = Array.isArray(rec.entries) ? rec.entries : [];
    const entries: ScoreProgressEntry[] = rawEntries.map((ent) => {
      const e = isRecord(ent) ? ent : {};
      return {
        entry_id: asNumber(e.entry_id),
        submission_id: asNumber(e.submission_id),
        hotkey: asString(e.hotkey),
        role: asString(e.role, "challenger"),
        status: asString(e.status, "pending"),
        final_score: asNullableNumber(e.final_score),
        quality_score: asNullableNumber(e.quality_score),
      };
    });
    return {
      round_id: asNumber(rec.round_id),
      round_ordinal: asNumber(rec.round_ordinal),
      status: asString(rec.status, "running"),
      overtaken: asBoolean(rec.overtaken),
      leader_submission_id: asNullableNumber(rec.leader_submission_id),
      winner_submission_id: asNullableNumber(rec.winner_submission_id),
      leader_score: asNullableNumber(rec.leader_score),
      leader_quality: asNullableNumber(rec.leader_quality),
      settled_at: asNullableString(rec.settled_at),
      entries,
    };
  });
  return {
    campaign_id: asString(obj.campaign_id, campaignId),
    points,
  };
}

export function parseSubmissionsPage(
  raw: unknown,
  fallback: { campaign_id: string; limit: number; offset: number }
): SubmissionsPage {
  const obj = isRecord(raw) ? raw : {};
  const list = Array.isArray(obj.submissions) ? obj.submissions : [];
  const submissions: SubmissionRow[] = list.map((item) => {
    const r = isRecord(item) ? item : {};
    return {
      submission_id: asNumber(r.submission_id),
      hotkey: asString(r.hotkey),
      sha256: asString(r.sha256),
      code_sha256: asNullableString(r.code_sha256),
      state: asString(r.state, "pending"),
      gpu: asNullableString(r.gpu),
      cpus: asNullableNumber(r.cpus),
      memory_mib: asNullableNumber(r.memory_mib),
      commit_block: asNumber(r.commit_block),
      reason_code: asNullableString(r.reason_code),
      revealed: asBoolean(r.revealed),
      latest_round_id: asNullableNumber(r.latest_round_id),
      latest_score: asNullableNumber(r.latest_score),
      latest_quality: asNullableNumber(r.latest_quality),
      created_at: asString(r.created_at),
      updated_at: asString(r.updated_at),
    };
  });
  return {
    campaign_id: asString(obj.campaign_id, fallback.campaign_id),
    total: asNumber(obj.total, submissions.length + fallback.offset),
    limit: asNumber(obj.limit, fallback.limit),
    offset: asNumber(obj.offset, fallback.offset),
    submissions,
  };
}

function parseSubmissionRoundEntry(raw: unknown): SubmissionRoundEntry {
  const obj = isRecord(raw) ? raw : {};
  return {
    entry_id: asNumber(obj.entry_id),
    round_id: asNumber(obj.round_id),
    round_ordinal: asNumber(obj.round_ordinal),
    round_status: asString(obj.round_status, "completed"),
    role: asString(obj.role, "challenger"),
    status: asString(obj.status, "pending"),
    reason_code: asNullableString(obj.reason_code),
    gpu_requested: asNullableString(obj.gpu_requested),
    gpu_observed: asNullableString(obj.gpu_observed),
    cpus_requested: asNullableNumber(obj.cpus_requested),
    memory_mib_requested: asNullableNumber(obj.memory_mib_requested),
    host_load_s: asNullableNumber(obj.host_load_s),
    host_eval_s: asNullableNumber(obj.host_eval_s),
    sandbox_wall_s: asNullableNumber(obj.sandbox_wall_s),
    cost_usd: asNullableNumber(obj.cost_usd),
    quality_score: asNullableNumber(obj.quality_score),
    quality_breakdown: parseQualityBreakdown(obj.quality_breakdown),
    speed_score: asNullableNumber(obj.speed_score),
    cost_score: asNullableNumber(obj.cost_score),
    final_score: asNullableNumber(obj.final_score),
    per_label_metrics: parsePerLabelMetrics(obj.per_label_metrics),
    failed_items: asNumber(obj.failed_items, 0),
    settled_at: asNullableString(obj.settled_at),
  };
}

function parseSubmissionRecord(raw: unknown): SubmissionRecord {
  const r = isRecord(raw) ? raw : {};
  const events: SubmissionEvent[] = Array.isArray(r.events)
    ? r.events.map((e) => {
        const ev = isRecord(e) ? e : {};
        return {
          state: asString(ev.state),
          at: asString(ev.at),
        };
      })
    : [];
  const roundEntries: SubmissionRoundEntry[] = Array.isArray(r.round_entries)
    ? r.round_entries.map(parseSubmissionRoundEntry)
    : [];
  return {
    submission_id: asNumber(r.submission_id),
    campaign_id: asString(r.campaign_id),
    hotkey: asString(r.hotkey),
    code_sha256: asNullableString(r.code_sha256),
    gpu: asNullableString(r.gpu),
    cpus: asNullableNumber(r.cpus),
    memory_mib: asNullableNumber(r.memory_mib),
    size_bytes: asNullableNumber(r.size_bytes),
    state: asString(r.state, "pending"),
    commit_block: asNumber(r.commit_block),
    reason_code: asNullableString(r.reason_code),
    reason_detail: asNullableString(r.reason_detail),
    pin_repo: asNullableString(r.pin_repo),
    pin_revision: asNullableString(r.pin_revision),
    pin_public: asBoolean(r.pin_public),
    revealed: asBoolean(r.revealed),
    revealed_at: asNullableString(r.revealed_at),
    payment: asNullableString(r.payment),
    created_at: asNullableString(r.created_at),
    updated_at: asNullableString(r.updated_at),
    events,
    round_entries: roundEntries,
  };
}

function parseIntakeRejection(raw: unknown): IntakeRejection {
  const r = isRecord(raw) ? raw : {};
  return {
    hotkey: asString(r.hotkey),
    commit_block: asNumber(r.commit_block),
    campaign_id: asNullableString(r.campaign_id),
    reason: asString(r.reason),
    last_seen: asString(r.last_seen),
  };
}

export function parseSubmissionLookup(raw: unknown): SubmissionLookup {
  const obj = isRecord(raw) ? raw : {};
  const rawSubs = Array.isArray(obj.submissions) ? obj.submissions : [];
  const rawRej = Array.isArray(obj.rejections) ? obj.rejections : [];
  return {
    sha256: asString(obj.sha256),
    submissions: rawSubs.map(parseSubmissionRecord),
    rejections: rawRej.map(parseIntakeRejection),
  };
}

export function parseCampaignSubmissionDetail(
  raw: unknown,
  fallback: { campaign_id: string; sha256: string }
): CampaignSubmissionDetail {
  const obj = isRecord(raw) ? raw : {};
  const rawRej = Array.isArray(obj.rejections) ? obj.rejections : [];
  return {
    campaign_id: asString(obj.campaign_id, fallback.campaign_id),
    sha256: asString(obj.sha256, fallback.sha256),
    submission: isRecord(obj.submission)
      ? parseSubmissionRecord(obj.submission)
      : null,
    rejections: rawRej.map(parseIntakeRejection),
  };
}

export function parseSubmissionLogs(raw: unknown): SubmissionLogsResponse {
  const obj = isRecord(raw) ? raw : {};
  const list = Array.isArray(obj.logs) ? obj.logs : [];
  const logs: SubmissionLogItem[] = list.map((item) => {
    const r = isRecord(item) ? item : {};
    return {
      submission_id: asNumber(r.submission_id),
      kind: asString(r.kind, "build"),
      body: asString(r.body),
    };
  });
  return {
    sha256: asString(obj.sha256),
    logs,
  };
}

export function parseSolutionReveal(raw: unknown): SolutionReveal {
  const obj = isRecord(raw) ? raw : {};
  return {
    submission_id: asNumber(obj.submission_id),
    campaign_id: asString(obj.campaign_id),
    sha256: asString(obj.sha256),
    code_sha256: asString(obj.code_sha256),
    revealed: asBoolean(obj.revealed),
    revealed_at: asNullableString(obj.revealed_at),
    eligible_at: asNullableString(obj.eligible_at),
    delay_s: asNullableNumber(obj.delay_s),
    fast_reveal: asBoolean(obj.fast_reveal),
    public_object_key: asNullableString(obj.public_object_key),
    download_url: asNullableString(obj.download_url),
    pin_repo: asNullableString(obj.pin_repo),
    pin_revision: asNullableString(obj.pin_revision),
    pin_public: asBoolean(obj.pin_public),
  };
}

export function parseWeightSet(raw: unknown): WeightSet {
  const obj = isRecord(raw) ? raw : {};
  const rawWeights = isRecord(obj.weights) ? obj.weights : {};
  const weights: Record<string, number> = {};
  for (const [uid, val] of Object.entries(rawWeights)) {
    if (typeof val === "number" && Number.isFinite(val)) {
      weights[uid] = val;
    }
  }
  const rawBreakdown = Array.isArray(obj.breakdown) ? obj.breakdown : [];
  const breakdown: WeightBreakdownItem[] = rawBreakdown.map((item) => {
    const r = isRecord(item) ? item : {};
    return {
      campaign_id: asString(r.campaign_id),
      status: asString(r.status, "vacant"),
      leader_history_id: asNullableNumber(r.leader_history_id),
      submission_id: asNullableNumber(r.submission_id) ?? undefined,
      hotkey: asNullableString(r.hotkey) ?? undefined,
      uid: asNullableNumber(r.uid) ?? undefined,
      won_at_block: asNullableNumber(r.won_at_block) ?? undefined,
      blocks_held: asNullableNumber(r.blocks_held) ?? undefined,
      emission_share: asNumber(r.emission_share, 0),
      reason: asNullableString(r.reason) ?? undefined,
    };
  });
  return {
    weight_set_id: asNumber(obj.weight_set_id),
    block_number: asNumber(obj.block_number),
    burn_uid: asNumber(obj.burn_uid, 0),
    weights,
    breakdown,
    set_on_chain: asBoolean(obj.set_on_chain),
    tx_hash: asNullableString(obj.tx_hash),
    created_at: asString(obj.created_at),
  };
}
