import type {
  CampaignManifest,
  EntryStatus,
  RoundDetail,
  RoundSummary,
  ScoreProgressEntry,
  ScoreProgressPoint,
  StateTone,
} from "@/lib/api/types";

export type RoundOutcomeKind =
  "void" | "running" | "overtaken" | "defended" | "vacant";

export type RoundOutcomeInfo = {
  kind: RoundOutcomeKind;
  label: string;
  tableLabel: string;
  hint: string;
  /** True when a completed round stayed vacant (no winner) with a quality floor in force. */
  belowQualityFloor: boolean;
  /** True when an incumbent leader crashed and retained the crown because no challenger qualified. */
  crashedIncumbentHeld: boolean;
};

/**
 * Format a quality floor cleanly for inline UI labels (e.g. `0.25` -> `"0.25"`, `0.3` -> `"0.30"`).
 */
export function formatQualityFloor(floor: number): string {
  return Number.isFinite(floor) ? floor.toFixed(2) : "0.00";
}

/**
 * Format a composite weight fraction cleanly as a percentage, preserving a
 * single decimal place for fractional weights like `0.075` (`"7.5%"`) while
 * keeping whole percentages compact (`0.85` -> `"85%"`).
 */
export function formatWeightPercent(weight: number): string {
  if (!Number.isFinite(weight)) return "—";
  const pct = weight * 100;
  return Math.abs(pct - Math.round(pct)) < 1e-6
    ? `${Math.round(pct)}%`
    : `${Number(pct.toFixed(1))}%`;
}

/**
 * Format a ratio in `(0, 1]` as a compact percentage without rounding small
 * positive values (e.g. `0.004` -> `"0.4%"`, `0.0004` -> `"0.04%"`) down to `"0%"`,
 * while keeping whole percentages compact (`0.7` -> `"70%"`).
 */
export function formatCompactPercent(ratio: number): string {
  if (!Number.isFinite(ratio)) return "—";
  const pct = ratio * 100;
  if (Math.abs(pct - Math.round(pct)) < 1e-6) {
    return `${Math.round(pct)}%`;
  }
  const fixed = Number(pct.toFixed(4));
  return `${fixed > 0 ? fixed : Number(pct.toPrecision(2))}%`;
}

/**
 * Format an `anchor_quality_margin` cleanly without rounding small non-zero
 * margins (e.g. `0.004`) to `"0.00"`, while keeping standard values like
 * `0.05` readable as `"0.05"`.
 */
export function formatAnchorMargin(margin: number): string {
  if (!Number.isFinite(margin)) return "0.00";
  const scaled = margin * 100;
  if (Math.abs(scaled - Math.round(scaled)) < 1e-6) {
    return margin.toFixed(2);
  }
  return String(Number(margin.toFixed(6)));
}

/**
 * Return the active minimum crown quality floor for a scoring rule, or `null` when none applies.
 */
export function minCrownQualityFor(
  rule?: CampaignManifest["scoring_rule"] | null
): number | null {
  if (!rule) return null;
  if (
    rule.name !== undefined &&
    rule.name !== "weighted_quality_speed_cost_v2"
  ) {
    return null;
  }
  const q = rule.min_crown_quality;
  return typeof q === "number" && Number.isFinite(q) && q > 0 ? q : null;
}

export function isQualityGatedScoringRule(
  rule?: CampaignManifest["scoring_rule"] | null
): boolean {
  return rule?.name === "weighted_quality_speed_cost_v2";
}

/**
 * Classify a round's crown outcome, distinguishing vacant completed rounds
 * (e.g. no challenger met `min_crown_quality`) from an active leader defending.
 */
export function describeRoundOutcome(
  round: Pick<
    RoundSummary | RoundDetail,
    "status" | "overtaken" | "winner_submission_id" | "void_reason"
  > & {
    entries?: RoundDetail["entries"];
  },
  minCrownQuality: number | null
): RoundOutcomeInfo {
  const floorStr =
    minCrownQuality !== null ? formatQualityFloor(minCrownQuality) : null;

  if (round.status === "void") {
    return {
      kind: "void",
      label: "Void",
      tableLabel: round.void_reason ?? "void",
      hint: round.void_reason ?? "Round voided",
      belowQualityFloor: false,
      crashedIncumbentHeld: false,
    };
  }

  if (round.status !== "completed") {
    return {
      kind: "running",
      label: "Running",
      tableLabel: "In progress",
      hint: "Awaiting settlement",
      belowQualityFloor: false,
      crashedIncumbentHeld: false,
    };
  }

  if (round.overtaken) {
    return {
      kind: "overtaken",
      label: "Overtaken",
      tableLabel: "Overtaken",
      hint: "New crown holder",
      belowQualityFloor: false,
      crashedIncumbentHeld: false,
    };
  }

  if (round.winner_submission_id === null) {
    const scoredChallengers = round.entries
      ? round.entries.filter(
          (e) => e.role === "challenger" && e.status === "scored"
        )
      : null;
    const hasScoredChallengers =
      scoredChallengers === null || scoredChallengers.length > 0;
    const belowFloor = floorStr !== null && hasScoredChallengers;
    return {
      kind: "vacant",
      label: "No winner",
      tableLabel: belowFloor ? `Vacant (Q < ${floorStr})` : "Vacant",
      hint: belowFloor
        ? `No challenger met Q ≥ ${floorStr}`
        : "No challenger completed scoring",
      belowQualityFloor: belowFloor,
      crashedIncumbentHeld: false,
    };
  }

  const winnerEntry = round.entries?.find(
    (e) => e.submission_id === round.winner_submission_id
  );
  const crashedIncumbentHeld =
    winnerEntry?.status === "failed" || winnerEntry?.status === "score_drift";
  if (crashedIncumbentHeld) {
    return {
      kind: "defended",
      label: "Retained",
      tableLabel: "Retained",
      hint:
        floorStr !== null
          ? `Leader ${winnerEntry?.status === "score_drift" ? "drifted" : "failed"}; no challenger met Q ≥ ${floorStr}`
          : `Leader ${winnerEntry?.status === "score_drift" ? "drifted" : "failed"}; no surviving challenger`,
      belowQualityFloor: floorStr !== null,
      crashedIncumbentHeld: true,
    };
  }

  return {
    kind: "defended",
    label: "Defended",
    tableLabel: "Defended",
    hint: "Incumbent kept crown",
    belowQualityFloor: false,
    crashedIncumbentHeld: false,
  };
}

export type ScoredProgressEntry = ScoreProgressEntry & {
  status: "scored";
  final_score: number;
};

/**
 * True only when a progress-chart entry actually completed scoring with a finite score.
 * Excludes `score_drift` and `failed` entries whose persisted `final_score` is `0.0`.
 */
export function isScoredProgressEntry(
  entry: ScoreProgressEntry
): entry is ScoredProgressEntry {
  return (
    entry.status === "scored" &&
    entry.final_score !== null &&
    Number.isFinite(entry.final_score)
  );
}

/**
 * Select the highest-scoring entry whose status is `"scored"` with a finite `final_score`,
 * without relying on upstream array sort order.
 */
export function pickTopScoredEntry<
  T extends { status: EntryStatus; final_score: number | null },
>(entries: readonly T[]): T | null {
  let best: T | null = null;
  let bestScore = -Infinity;
  for (const entry of entries) {
    if (
      entry.status === "scored" &&
      entry.final_score !== null &&
      Number.isFinite(entry.final_score) &&
      entry.final_score > bestScore
    ) {
      best = entry;
      bestScore = entry.final_score;
    }
  }
  return best;
}

/**
 * Return the chartable leader score for a progress point, suppressing persisted
 * `0.0` scores when the retained winner (or every entry in a vacant round) was
 * non-scored (`failed`, `score_drift`, `infra_failed`).
 */
export function effectiveLeaderScore(
  point: Pick<
    ScoreProgressPoint,
    "leader_score" | "winner_submission_id" | "entries"
  >
): number | null {
  if (point.leader_score === null || !Number.isFinite(point.leader_score)) {
    return null;
  }
  if (point.entries.length > 0) {
    if (point.winner_submission_id !== null) {
      const winnerEntry = point.entries.find(
        (e) => e.submission_id === point.winner_submission_id
      );
      if (winnerEntry && !isScoredProgressEntry(winnerEntry)) {
        return null;
      }
    } else if (point.entries.every((e) => !isScoredProgressEntry(e))) {
      return null;
    }
  }
  return point.leader_score;
}

export type ProgressPointEntrySummary = {
  scored: ScoredProgressEntry[];
  driftCount: number;
  failedCount: number;
  infraFailedCount: number;
  otherNonScoredCount: number;
};

/**
 * Partition a round's progress-chart entries into scored vs non-scored buckets
 * so tooltips never count `score_drift` or `failed` (0.0) entries as scored.
 */
export function summarizeProgressPointEntries(
  entries: readonly ScoreProgressEntry[]
): ProgressPointEntrySummary {
  const scored: ScoredProgressEntry[] = [];
  let driftCount = 0;
  let failedCount = 0;
  let infraFailedCount = 0;
  let otherNonScoredCount = 0;

  for (const entry of entries) {
    if (isScoredProgressEntry(entry)) {
      scored.push(entry);
    } else if (entry.status === "score_drift") {
      driftCount += 1;
    } else if (entry.status === "failed") {
      failedCount += 1;
    } else if (entry.status === "infra_failed") {
      infraFailedCount += 1;
    } else {
      otherNonScoredCount += 1;
    }
  }

  return {
    scored,
    driftCount,
    failedCount,
    infraFailedCount,
    otherNonScoredCount,
  };
}

export type NonScoredAuditNotice = {
  tone: StateTone;
  title: string;
  description: string;
};

/**
 * Return a human-readable audit status notice for non-scored evidence entries
 * (`score_drift`, `failed`, `infra_failed`, etc.), or `null` when the entry was
 * scored and has per-study predictions to audit.
 */
export function describeNonScoredAuditEntry(entry: {
  status: EntryStatus;
  reason_code: string | null;
}): NonScoredAuditNotice | null {
  if (entry.status === "scored") return null;

  if (entry.status === "score_drift") {
    return {
      tone: "danger",
      title: entry.reason_code
        ? `Disqualified for score drift (${entry.reason_code})`
        : "Disqualified for score drift (SCORE_DRIFT)",
      description:
        "Predictions drifted beyond the determinism tolerance across the 3 independently shuffled evaluation passes. The submission received a final score of 0.000 and no per-study predictions were published for ROC or confusion-matrix audit.",
    };
  }

  if (entry.status === "failed") {
    return {
      tone: "danger",
      title: entry.reason_code
        ? `Evaluation failed (${entry.reason_code})`
        : "Evaluation failed",
      description:
        "This submission failed during sandbox evaluation and received a final score of 0.000. No per-study predictions were published for ROC or confusion-matrix audit.",
    };
  }

  if (entry.status === "infra_failed") {
    return {
      tone: "warn",
      title: entry.reason_code
        ? `Infrastructure failure (${entry.reason_code})`
        : "Infrastructure failure",
      description:
        "This entry hit a validator or sandbox infrastructure error and was excluded from scoring. No per-study predictions are available to audit.",
    };
  }

  return {
    tone: "neutral",
    title: `Entry not scored (${entry.status.replaceAll("_", " ")})`,
    description:
      "Per-study predictions are only available after an entry finishes scoring.",
  };
}
