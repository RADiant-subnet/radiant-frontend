import type {
  CampaignManifest,
  RoundDetail,
  RoundSummary,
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
