import "server-only";

import { apiFetch, apiFetchRaw } from "@/lib/api/client";
import { isNotFound } from "@/lib/api/errors";
import {
  apiMocksEnabled,
  mockGetCampaign,
  mockGetCampaignLeader,
  mockGetCampaignSubmissionDetail,
  mockGetHealth,
  mockGetInfo,
  mockGetLeaderHistory,
  mockGetRound,
  mockGetRoundByOrdinal,
  mockGetRoundEntryReport,
  mockGetRoundEvidence,
  mockGetRoundEvidenceByOrdinal,
  mockGetScoreProgress,
  mockGetSolutionReveal,
  mockGetSubmissionLogs,
  mockGetSubmissionLookup,
  mockGetWeights,
  mockListCampaigns,
  mockListRounds,
  mockListSubmissions,
} from "@/lib/api/mocks";
import {
  parseCampaign,
  parseCampaignLeader,
  parseCampaigns,
  parseCampaignSubmissionDetail,
  parseHealth,
  parseInfo,
  parseLeaderHistory,
  parseRoundDetail,
  parseRoundEntryReport,
  parseRoundEvidence,
  parseRoundsPage,
  parseScoreProgress,
  parseSolutionReveal,
  parseSubmissionLogs,
  parseSubmissionLookup,
  parseSubmissionsPage,
  parseWeightSet,
} from "@/lib/api/parse";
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
  SubmissionRow,
  SubmissionsPage,
  WeightSet,
} from "@/lib/api/types";

const SHORT_REVALIDATE = 30;
const LIVE_REVALIDATE = 0;

export async function getHealth(): Promise<HealthResponse> {
  if (apiMocksEnabled()) return mockGetHealth();
  const data = await apiFetch<unknown>("/health", {
    revalidate: SHORT_REVALIDATE,
    tags: ["health"],
  });
  return parseHealth(data);
}

export async function getInfo(): Promise<InfoResponse> {
  if (apiMocksEnabled()) return mockGetInfo();
  const data = await apiFetch<unknown>("/v1/info", {
    revalidate: SHORT_REVALIDATE,
    tags: ["info"],
  });
  return parseInfo(data);
}

export async function getCampaigns(opts?: {
  includeDrafts?: boolean;
}): Promise<Campaign[]> {
  if (apiMocksEnabled()) return mockListCampaigns();
  const data = await apiFetch<unknown>("/v1/campaigns", {
    revalidate: SHORT_REVALIDATE,
    tags: ["campaigns"],
    searchParams: opts?.includeDrafts ? { include_drafts: true } : undefined,
  });
  return parseCampaigns(data);
}

export async function getCampaign(campaignId: string): Promise<Campaign> {
  if (apiMocksEnabled()) return mockGetCampaign(campaignId);
  const data = await apiFetch<unknown>(
    `/v1/campaigns/${encodeURIComponent(campaignId)}`,
    {
      revalidate: SHORT_REVALIDATE,
      tags: ["campaigns", `campaign:${campaignId}`],
    }
  );
  return parseCampaign(data);
}

export async function getCampaignLeader(
  campaignId: string
): Promise<CampaignLeader | null> {
  if (apiMocksEnabled()) return mockGetCampaignLeader(campaignId);
  const data = await apiFetch<unknown>(
    `/v1/campaigns/${encodeURIComponent(campaignId)}/leader`,
    {
      revalidate: SHORT_REVALIDATE,
      tags: ["leader", `campaign-leader:${campaignId}`],
    }
  );
  return parseCampaignLeader(data);
}

export async function getLeaderHistory(
  campaignId: string,
  opts?: { limit?: number; beforeId?: number; maxId?: number }
): Promise<LeaderHistoryResponse> {
  if (apiMocksEnabled()) return mockGetLeaderHistory(campaignId);
  const data = await apiFetch<unknown>(
    `/v1/campaigns/${encodeURIComponent(campaignId)}/leader-history`,
    {
      revalidate: SHORT_REVALIDATE,
      tags: ["leader-history", `campaign-leader-history:${campaignId}`],
      searchParams: {
        limit: opts?.limit ?? 50,
        before_id: opts?.beforeId,
        max_id: opts?.maxId,
      },
    }
  );
  return parseLeaderHistory(data, campaignId);
}

export async function getScoreProgress(
  campaignId: string,
  opts?: { limit?: number }
): Promise<ScoreProgressSeries> {
  if (apiMocksEnabled()) return mockGetScoreProgress(campaignId);
  const data = await apiFetch<unknown>(
    `/v1/campaigns/${encodeURIComponent(campaignId)}/score-progress`,
    {
      revalidate: LIVE_REVALIDATE,
      tags: ["score-progress", `campaign-score-progress:${campaignId}`],
      searchParams: { limit: opts?.limit ?? 200 },
    }
  );
  return parseScoreProgress(data, campaignId);
}

export async function getCampaignSubmissions(
  campaignId: string,
  opts?: { limit?: number; offset?: number; hotkey?: string; state?: string }
): Promise<SubmissionsPage> {
  if (apiMocksEnabled()) return mockListSubmissions(campaignId, opts);
  const limit = opts?.limit ?? 50;
  const offset = opts?.offset ?? 0;
  const data = await apiFetch<unknown>(
    `/v1/campaigns/${encodeURIComponent(campaignId)}/submissions`,
    {
      revalidate: LIVE_REVALIDATE,
      tags: ["submissions", `campaign-submissions:${campaignId}`],
      searchParams: {
        limit,
        offset,
        hotkey: opts?.hotkey,
        state: opts?.state,
      },
    }
  );
  return parseSubmissionsPage(data, {
    campaign_id: campaignId,
    limit,
    offset,
  });
}

const SUBMISSIONS_FETCH_LIMIT = 200;
const SUBMISSIONS_FETCH_CEILING = 1000;

export async function getAllCampaignSubmissions(
  campaignId: string
): Promise<{ rows: SubmissionRow[]; total: number }> {
  const rows: SubmissionRow[] = [];
  let offset = 0;
  let total = 0;

  for (;;) {
    const page = await getCampaignSubmissions(campaignId, {
      limit: SUBMISSIONS_FETCH_LIMIT,
      offset,
    });
    total = page.total;
    rows.push(...page.submissions);
    offset += page.submissions.length;

    if (page.submissions.length === 0) break;
    if (offset >= page.total) break;
    if (offset >= SUBMISSIONS_FETCH_CEILING) break;
  }

  return { rows, total };
}

export async function getSubmissionLookup(
  sha256: string,
  opts?: { timeoutMs?: number }
): Promise<SubmissionLookup> {
  if (apiMocksEnabled()) return mockGetSubmissionLookup(sha256);
  const data = await apiFetch<unknown>(
    `/v1/submissions/${encodeURIComponent(sha256)}`,
    {
      timeoutMs: opts?.timeoutMs,
      revalidate: LIVE_REVALIDATE,
      tags: ["submissions", `submission:${sha256}`],
    }
  );
  return parseSubmissionLookup(data);
}

/**
 * Campaign-scoped 1-hop submission detail (`GET /v1/campaigns/{id}/submissions/{sha256}`).
 */
export async function getCampaignSubmission(
  campaignId: string,
  sha256: string,
  opts?: { timeoutMs?: number }
): Promise<CampaignSubmissionDetail> {
  if (apiMocksEnabled()) {
    return mockGetCampaignSubmissionDetail(campaignId, sha256);
  }
  const data = await apiFetch<unknown>(
    `/v1/campaigns/${encodeURIComponent(campaignId)}/submissions/${encodeURIComponent(sha256)}`,
    {
      timeoutMs: opts?.timeoutMs,
      revalidate: LIVE_REVALIDATE,
      tags: ["submissions", `submission:${campaignId}:${sha256}`],
    }
  );
  return parseCampaignSubmissionDetail(data, {
    campaign_id: campaignId,
    sha256,
  });
}

export async function getSubmissionLogs(
  sha256: string
): Promise<SubmissionLogsResponse> {
  if (apiMocksEnabled()) return mockGetSubmissionLogs(sha256);
  const data = await apiFetch<unknown>(
    `/v1/submissions/${encodeURIComponent(sha256)}/logs`,
    {
      revalidate: LIVE_REVALIDATE,
      tags: [`submission-logs:${sha256}`],
    }
  );
  return parseSubmissionLogs(data);
}

export async function getSolutionReveal(
  campaignId: string,
  sha256: string,
  opts?: { timeoutMs?: number }
): Promise<SolutionReveal> {
  if (apiMocksEnabled()) return mockGetSolutionReveal(campaignId, sha256);
  const data = await apiFetch<unknown>(
    `/v1/campaigns/${encodeURIComponent(campaignId)}/submissions/${encodeURIComponent(sha256)}/solution`,
    {
      timeoutMs: opts?.timeoutMs,
      revalidate: LIVE_REVALIDATE,
      tags: [`solution:${campaignId}:${sha256}`],
    }
  );
  return parseSolutionReveal(data);
}

export async function fetchRawSolutionZip(
  campaignId: string,
  sha256: string
): Promise<Response> {
  return await apiFetchRaw(
    `/v1/campaigns/${encodeURIComponent(campaignId)}/submissions/${encodeURIComponent(sha256)}/solution`,
    {
      searchParams: { raw: 1 },
      timeoutMs: 60_000,
    }
  );
}

export async function getRounds(
  campaignId: string,
  opts?: { limit?: number; offset?: number }
): Promise<RoundsPage> {
  if (apiMocksEnabled()) return mockListRounds(campaignId, opts);
  const limit = opts?.limit ?? 20;
  const offset = opts?.offset ?? 0;
  const data = await apiFetch<unknown>(
    `/v1/campaigns/${encodeURIComponent(campaignId)}/rounds`,
    {
      revalidate: LIVE_REVALIDATE,
      tags: ["rounds", `campaign-rounds:${campaignId}`],
      searchParams: { limit, offset },
    }
  );
  return parseRoundsPage(data, {
    campaign_id: campaignId,
    limit,
    offset,
  });
}

/**
 * Direct 1-hop round scorecard lookup by campaign and 1-based ordinal
 * (`GET /v1/campaigns/{campaign_id}/rounds/{round_ordinal}`).
 */
export async function getRoundByOrdinal(
  campaignId: string,
  ordinal: number
): Promise<RoundDetail | null> {
  if (apiMocksEnabled()) return mockGetRoundByOrdinal(campaignId, ordinal);
  try {
    const data = await apiFetch<unknown>(
      `/v1/campaigns/${encodeURIComponent(campaignId)}/rounds/${encodeURIComponent(String(ordinal))}`,
      {
        revalidate: LIVE_REVALIDATE,
        tags: ["rounds", `campaign-round:${campaignId}:${ordinal}`],
      }
    );
    return parseRoundDetail(data);
  } catch (error) {
    if (isNotFound(error)) return null;
    throw error;
  }
}

export async function getRound(roundId: number): Promise<RoundDetail> {
  if (apiMocksEnabled()) return mockGetRound(roundId);
  const data = await apiFetch<unknown>(
    `/v1/rounds/${encodeURIComponent(String(roundId))}`,
    {
      revalidate: LIVE_REVALIDATE,
      tags: ["rounds", `round:${roundId}`],
    }
  );
  return parseRoundDetail(data);
}

export async function getRoundEntryReport(
  roundId: number,
  entryId: number
): Promise<RoundEntryReport> {
  if (apiMocksEnabled()) return mockGetRoundEntryReport(roundId, entryId);
  const data = await apiFetch<unknown>(
    `/v1/rounds/${encodeURIComponent(String(roundId))}/entries/${encodeURIComponent(String(entryId))}/report`,
    {
      revalidate: LIVE_REVALIDATE,
      tags: ["rounds", `round:${roundId}`],
    }
  );
  return parseRoundEntryReport(data);
}

/**
 * Direct 1-hop settled round evidence lookup by campaign and 1-based ordinal
 * (`GET /v1/campaigns/{campaign_id}/rounds/{round_ordinal}/evidence`).
 */
export async function getRoundEvidenceByOrdinal(
  campaignId: string,
  ordinal: number
): Promise<RoundEvidence> {
  if (apiMocksEnabled()) {
    return mockGetRoundEvidenceByOrdinal(campaignId, ordinal);
  }
  const data = await apiFetch<unknown>(
    `/v1/campaigns/${encodeURIComponent(campaignId)}/rounds/${encodeURIComponent(String(ordinal))}/evidence`,
    {
      revalidate: SHORT_REVALIDATE,
      tags: ["evidence", `campaign-round-evidence:${campaignId}:${ordinal}`],
    }
  );
  return parseRoundEvidence(data);
}

export async function getRoundEvidence(
  roundId: number
): Promise<RoundEvidence> {
  if (apiMocksEnabled()) return mockGetRoundEvidence(roundId);
  const data = await apiFetch<unknown>(
    `/v1/rounds/${encodeURIComponent(String(roundId))}/evidence`,
    {
      revalidate: SHORT_REVALIDATE,
      tags: ["evidence", `round-evidence:${roundId}`],
    }
  );
  return parseRoundEvidence(data);
}

export async function getWeights(): Promise<WeightSet> {
  if (apiMocksEnabled()) return mockGetWeights();
  const data = await apiFetch<unknown>("/v1/weights", {
    revalidate: SHORT_REVALIDATE,
    tags: ["weights"],
  });
  return parseWeightSet(data);
}
