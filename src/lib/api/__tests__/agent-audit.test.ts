import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { GET as getAuditRoute } from "@/app/api/campaigns/[id]/rounds/[ordinal]/audit/route";
import { GET as getLlmsTxtRoute } from "@/app/llms.txt/route";
import {
  buildRoundAuditSummary,
  formatRoundAuditMarkdown,
} from "@/lib/api/audit-summary";
import {
  mockGetInfo,
  mockGetRoundEvidenceByOrdinal,
  mockListCampaigns,
} from "@/lib/api/mocks";
import type { RoundEvidence } from "@/lib/api/types";
import { renderLlmsTxt } from "@/lib/llms";
import { roundAuditApiHref, roundAuditHref } from "@/lib/routes";

describe("audit-summary", () => {
  it("builds verified full-round summary for all entries and omits ROC points by default", () => {
    const evidence = mockGetRoundEvidenceByOrdinal("testnet-cxr-01", 3);
    const summary = buildRoundAuditSummary(evidence);

    expect(summary.campaign_id).toBe("testnet-cxr-01");
    expect(summary.round_ordinal).toBe(3);
    expect(summary.items_count).toBe(100);
    expect(summary.entries).toHaveLength(evidence.entries.length);

    const winner = summary.entries.find((e) => e.is_winner);
    expect(winner).toBeDefined();
    expect(winner?.verified).toBe(true);
    expect(winner?.quality_delta).toBeLessThanOrEqual(1e-6);
    expect(Object.keys(winner!.labels)).toEqual(evidence.labels);
    for (const lbl of Object.values(winner!.labels)) {
      expect(lbl.roc).toBeUndefined();
      expect(
        lbl.confusion.tp +
          lbl.confusion.fp +
          lbl.confusion.fn +
          lbl.confusion.tn
      ).toBe(100);
    }
    expect(winner?.head_similarities.length).toBeGreaterThan(0);
  });

  it("supports entry, label, custom threshold, and includeRoc filters while preserving rule verification", () => {
    const evidence = mockGetRoundEvidenceByOrdinal("testnet-cxr-01", 3);
    const target = evidence.entries[0];
    const summary = buildRoundAuditSummary(evidence, {
      entryId: target.entry_id,
      label: "tuberculosis",
      threshold: 0.25,
      includeRoc: true,
    });

    expect(summary.entries).toHaveLength(1);
    expect(summary.scoring_rule.rule_threshold).toBe(0.5);
    expect(summary.scoring_rule.evaluated_threshold).toBe(0.25);

    const entry = summary.entries[0];
    expect(entry.entry_id).toBe(target.entry_id);
    expect(entry.verified).toBe(true);
    expect(entry.recomputed_quality_at_rule).toBeCloseTo(
      target.quality_score ?? 0,
      6
    );
    expect(Object.keys(entry.labels)).toEqual(["tuberculosis"]);
    expect(entry.labels.tuberculosis.roc?.length).toBeGreaterThan(2);
  });

  it("handles non-scored entries cleanly without synthesizing fake per-label confusion matrices", () => {
    const base = mockGetRoundEvidenceByOrdinal("testnet-cxr-01", 3);
    const evidence: RoundEvidence = {
      ...base,
      entries: [
        ...base.entries,
        {
          ...base.entries[0],
          entry_id: 999,
          submission_id: 999,
          status: "score_drift",
          reason_code: "SCORE_DRIFT",
          quality_score: null,
          final_score: 0,
          predictions: {},
        },
      ],
    };

    const summary = buildRoundAuditSummary(evidence);
    const drifted = summary.entries.find((e) => e.entry_id === 999);
    expect(drifted).toBeDefined();
    expect(drifted?.status).toBe("score_drift");
    expect(drifted?.reason_code).toBe("SCORE_DRIFT");
    expect(drifted?.verified).toBeNull();
    expect(drifted?.labels).toEqual({});
    expect(drifted?.head_similarities).toEqual([]);
  });

  it("renders compact Markdown with overview table, per-label breakdown, and head independence", () => {
    const evidence = mockGetRoundEvidenceByOrdinal("testnet-cxr-01", 3);
    const summary = buildRoundAuditSummary(evidence, { threshold: 0.3 });
    const md = formatRoundAuditMarkdown(summary);

    expect(md).toContain("# RADiant Round 3 Audit — testnet-cxr-01");
    expect(md).toContain("## Entries Overview");
    expect(md).toContain("Healthy OR-FPR");
    expect(md).toContain("Head Collapse");
    expect(md).toContain("F2 @ 0.30 (rule: 0.50)");
    expect(md).toContain("tuberculosis");
    expect(md).toContain("Head independence:");
  });
});

describe("llms.txt renderer & route URL helpers", () => {
  it("renders live active campaigns, audit API docs, and validator API mappings", () => {
    const md = renderLlmsTxt({
      siteUrl: "https://www.joinradiant.app",
      apiUrl: "https://api.joinradiant.app",
      info: mockGetInfo(),
      campaigns: mockListCampaigns(),
    });

    expect(md).toContain("# RADiant Dashboard");
    expect(md).toContain("testnet-cxr-01");
    expect(md).toContain(
      "GET https://www.joinradiant.app/api/campaigns/{campaign_id}/rounds/{round_ordinal}/audit?format=markdown"
    );
    expect(md).toContain("https://api.joinradiant.app/openapi.json");
    expect(md).toContain(
      "GET https://api.joinradiant.app/v1/campaigns/{campaign_id}/rounds/latest"
    );
  });

  it("degrades gracefully when live validator metadata is unavailable", () => {
    const md = renderLlmsTxt({
      siteUrl: "https://www.joinradiant.app",
      apiUrl: "https://api.joinradiant.app",
      info: null,
      campaigns: null,
    });

    expect(md).toContain("# RADiant Dashboard");
    expect(md).not.toContain("## Live Network & Active Campaigns");
    expect(md).toContain("Round Audit Explorer API");
  });

  it("builds roundAuditHref and roundAuditApiHref with optional filters", () => {
    expect(
      roundAuditHref("testnet-cxr-01", 3, { entry: 201, label: "tuberculosis" })
    ).toBe(
      "/dashboard/campaigns/testnet-cxr-01/rounds/3/audit?entry=201&label=tuberculosis"
    );
    expect(
      roundAuditApiHref("testnet-cxr-01", 3, {
        entry: 201,
        threshold: 0.2,
        format: "markdown",
      })
    ).toBe(
      "/api/campaigns/testnet-cxr-01/rounds/3/audit?entry=201&threshold=0.2&format=markdown"
    );
  });
});

describe("agent HTTP route handlers (mock mode)", () => {
  const prevMocks = process.env.RADIANT_USE_MOCKS;
  const prevSiteUrl = process.env.NEXT_PUBLIC_SITE_URL;
  const prevPublicApi = process.env.RADIANT_PUBLIC_API_URL;

  beforeEach(() => {
    process.env.RADIANT_USE_MOCKS = "1";
    process.env.NEXT_PUBLIC_SITE_URL = "https://www.joinradiant.app";
    process.env.RADIANT_PUBLIC_API_URL = "https://api.joinradiant.app";
  });

  afterEach(() => {
    if (prevMocks === undefined) delete process.env.RADIANT_USE_MOCKS;
    else process.env.RADIANT_USE_MOCKS = prevMocks;
    if (prevSiteUrl === undefined) delete process.env.NEXT_PUBLIC_SITE_URL;
    else process.env.NEXT_PUBLIC_SITE_URL = prevSiteUrl;
    if (prevPublicApi === undefined) delete process.env.RADIANT_PUBLIC_API_URL;
    else process.env.RADIANT_PUBLIC_API_URL = prevPublicApi;
  });

  it("serves JSON by default and Markdown via ?format=markdown or Accept header", async () => {
    const jsonRes = await getAuditRoute(
      new Request(
        "https://www.joinradiant.app/api/campaigns/testnet-cxr-01/rounds/3/audit"
      ),
      { params: Promise.resolve({ id: "testnet-cxr-01", ordinal: "3" }) }
    );
    expect(jsonRes.status).toBe(200);
    expect(jsonRes.headers.get("content-type")).toContain("application/json");
    const json = await jsonRes.json();
    expect(json.round_ordinal).toBe(3);
    expect(json.entries).toHaveLength(2);

    const mdRes = await getAuditRoute(
      new Request(
        "https://www.joinradiant.app/api/campaigns/testnet-cxr-01/rounds/3/audit?format=markdown&entry=201"
      ),
      { params: Promise.resolve({ id: "testnet-cxr-01", ordinal: "3" }) }
    );
    expect(mdRes.status).toBe(200);
    expect(mdRes.headers.get("content-type")).toContain("text/markdown");
    const mdText = await mdRes.text();
    expect(mdText).toContain("## Entry 201");
    expect(mdText).not.toContain("## Entry 200");

    const acceptMdRes = await getAuditRoute(
      new Request(
        "https://www.joinradiant.app/api/campaigns/testnet-cxr-01/rounds/3/audit",
        { headers: { Accept: "text/markdown" } }
      ),
      { params: Promise.resolve({ id: "testnet-cxr-01", ordinal: "3" }) }
    );
    expect(acceptMdRes.status).toBe(200);
    expect(acceptMdRes.headers.get("content-type")).toContain("text/markdown");
  });

  it("validates query parameters and returns 400 / 404 on bad requests", async () => {
    const badOrdinal = await getAuditRoute(
      new Request(
        "https://www.joinradiant.app/api/campaigns/testnet-cxr-01/rounds/0/audit"
      ),
      { params: Promise.resolve({ id: "testnet-cxr-01", ordinal: "0" }) }
    );
    expect(badOrdinal.status).toBe(400);

    const badThreshold = await getAuditRoute(
      new Request(
        "https://www.joinradiant.app/api/campaigns/testnet-cxr-01/rounds/3/audit?threshold=1.5"
      ),
      { params: Promise.resolve({ id: "testnet-cxr-01", ordinal: "3" }) }
    );
    expect(badThreshold.status).toBe(400);

    const badLabel = await getAuditRoute(
      new Request(
        "https://www.joinradiant.app/api/campaigns/testnet-cxr-01/rounds/3/audit?label=not-a-disease"
      ),
      { params: Promise.resolve({ id: "testnet-cxr-01", ordinal: "3" }) }
    );
    expect(badLabel.status).toBe(400);

    const missingEntry = await getAuditRoute(
      new Request(
        "https://www.joinradiant.app/api/campaigns/testnet-cxr-01/rounds/3/audit?entry=999999"
      ),
      { params: Promise.resolve({ id: "testnet-cxr-01", ordinal: "3" }) }
    );
    expect(missingEntry.status).toBe(404);
  });

  it("serves /llms.txt as text/markdown with configured URLs", async () => {
    const res = await getLlmsTxtRoute(
      new Request("https://www.joinradiant.app/llms.txt")
    );
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("text/markdown");
    const body = await res.text();
    expect(body).toContain("# RADiant Dashboard");
    expect(body).toContain("https://api.joinradiant.app/v1/campaigns");
    expect(body).toContain("testnet-cxr-01");
  });
});
