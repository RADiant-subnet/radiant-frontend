/** Dashboard URL builders and param validators for RADiant. */

import {
  ALL_OUTCOMES,
  DEFAULT_PAGE_SIZE,
  DEFAULT_SUBMISSION_SORT,
  type PageSize,
  type SubmissionSort,
} from "@/lib/api/submissions-view";
import type { NetworkName } from "@/lib/api/types";

const SHA256_RE = /^sha256:[0-9a-f]{64}$/;

export function campaignHref(campaignId: string): string {
  return `/dashboard/campaigns/${encodeURIComponent(campaignId)}`;
}

export const CAMPAIGN_TABS = [
  "rounds",
  "submissions",
  "metadata",
  "leaders",
] as const;

export type CampaignTab = (typeof CAMPAIGN_TABS)[number];

export const DEFAULT_CAMPAIGN_TAB: CampaignTab = "rounds";

export function parseCampaignTab(value: string | undefined): CampaignTab {
  return CAMPAIGN_TABS.find((tab) => tab === value) ?? DEFAULT_CAMPAIGN_TAB;
}

export function campaignListHref(
  campaignId: string,
  query: {
    page?: number;
    submissions?: number;
    tab?: CampaignTab;
    sort?: SubmissionSort;
    outcome?: string;
    size?: PageSize;
    search?: string;
  } = {}
): string {
  const params = new URLSearchParams();
  if (query.tab != null && query.tab !== DEFAULT_CAMPAIGN_TAB) {
    params.set("tab", query.tab);
  }
  if (query.page != null && query.page > 1) {
    params.set("page", String(query.page));
  }
  if (query.submissions != null && query.submissions > 1) {
    params.set("submissions", String(query.submissions));
  }
  if (query.sort != null && query.sort !== DEFAULT_SUBMISSION_SORT) {
    params.set("sort", query.sort);
  }
  if (query.outcome != null && query.outcome !== ALL_OUTCOMES) {
    params.set("outcome", query.outcome);
  }
  if (query.size != null && query.size !== DEFAULT_PAGE_SIZE) {
    params.set("size", String(query.size));
  }
  if (query.search) {
    params.set("q", query.search);
  }
  const qs = params.toString();
  const base = campaignHref(campaignId);
  return qs ? `${base}?${qs}` : base;
}

function totalPages(total: number, pageSize: number): number {
  return Math.max(1, Math.ceil(total / pageSize));
}

export function clampedCampaignListHref(
  campaignId: string,
  query: {
    page: number;
    submissions: number;
    tab?: CampaignTab;
    sort?: SubmissionSort;
    outcome?: string;
    size?: PageSize;
    search?: string;
  },
  totals: {
    pageSize: number;
    roundsPageSize?: number;
    submissionsPageSize?: number;
    roundsTotal?: number | null;
    submissionsTotal?: number | null;
  }
): string | null {
  const page =
    query.page > 0 && Number.isFinite(query.page) ? Math.floor(query.page) : 1;
  const submissions =
    query.submissions > 0 && Number.isFinite(query.submissions)
      ? Math.floor(query.submissions)
      : 1;
  const nextPage =
    totals.roundsTotal == null
      ? page
      : Math.min(
          page,
          totalPages(
            totals.roundsTotal,
            totals.roundsPageSize ?? totals.pageSize
          )
        );
  const nextSubmissions =
    totals.submissionsTotal == null
      ? submissions
      : Math.min(
          submissions,
          totalPages(
            totals.submissionsTotal,
            totals.submissionsPageSize ?? totals.pageSize
          )
        );
  if (nextPage === page && nextSubmissions === submissions) return null;
  return campaignListHref(campaignId, {
    page: nextPage,
    submissions: nextSubmissions,
    tab: query.tab,
    sort: query.sort,
    outcome: query.outcome,
    size: query.size,
    search: query.search,
  });
}

export function roundHref(campaignId: string, ordinal: number): string {
  return `/dashboard/campaigns/${encodeURIComponent(campaignId)}/rounds/${ordinal}`;
}

export function roundAuditHref(
  campaignId: string,
  ordinal: number,
  query?: { entry?: number; label?: string; threshold?: number }
): string {
  const base = `${roundHref(campaignId, ordinal)}/audit`;
  if (!query) return base;
  const params = new URLSearchParams();
  if (query.entry !== undefined) params.set("entry", String(query.entry));
  if (query.label) params.set("label", query.label);
  if (query.threshold !== undefined) {
    params.set("threshold", String(query.threshold));
  }
  const qs = params.toString();
  return qs ? `${base}?${qs}` : base;
}

export function roundAuditApiHref(
  campaignId: string,
  ordinal: number,
  query?: {
    entry?: number;
    label?: string;
    threshold?: number;
    format?: "json" | "markdown";
    includeRoc?: boolean;
  }
): string {
  const base = `/api/campaigns/${encodeURIComponent(campaignId)}/rounds/${ordinal}/audit`;
  if (!query) return base;
  const params = new URLSearchParams();
  if (query.entry !== undefined) params.set("entry", String(query.entry));
  if (query.label) params.set("label", query.label);
  if (query.threshold !== undefined) {
    params.set("threshold", String(query.threshold));
  }
  if (query.format && query.format !== "json") {
    params.set("format", query.format);
  }
  if (query.includeRoc) {
    params.set("include_roc", "1");
  }
  const qs = params.toString();
  return qs ? `${base}?${qs}` : base;
}

export function roundEntryReportHref(
  campaignId: string,
  ordinal: number,
  entryId: number
): string {
  return `${roundHref(campaignId, ordinal)}/entries/${entryId}`;
}

export function submissionHref(campaignId: string, sha256: string): string {
  return `/dashboard/campaigns/${encodeURIComponent(campaignId)}/submissions/${encodeURIComponent(sha256)}`;
}

export function emissionsHref(): string {
  return "/dashboard/emissions";
}

export function parseEntryId(param: string): number | null {
  if (!/^[1-9][0-9]*$/.test(param)) return null;
  const entryId = Number.parseInt(param, 10);
  return Number.isSafeInteger(entryId) ? entryId : null;
}

export function parseRoundOrdinal(param: string): number | null {
  if (!/^[1-9][0-9]*$/.test(param)) return null;
  const ordinal = Number.parseInt(param, 10);
  return Number.isSafeInteger(ordinal) ? ordinal : null;
}

export function isSubmissionHash(value: string): boolean {
  return SHA256_RE.test(value);
}

export function decodeSubmissionHash(param: string): string {
  try {
    return decodeURIComponent(param);
  } catch {
    return param;
  }
}

/**
 * Public Bittensor explorer URL for a hotkey, driven by `/v1/info`.
 * Returns `null` on `local` where no public explorer exists.
 */
export function minerExplorerHref(
  hotkey: string,
  network: NetworkName = "test",
  netuid = 706
): string | null {
  if (network === "local") return null;
  if (network === "test") {
    return `https://taostats.io/account/${encodeURIComponent(hotkey)}?network=testnet`;
  }
  return `https://taostats.io/subnets/${netuid}/metagraph?search=${encodeURIComponent(hotkey)}`;
}

export function blockExplorerHref(
  block: number,
  network: NetworkName = "test"
): string | null {
  if (network === "local") return null;
  if (network === "test") {
    return `https://taostats.io/block/${block}?network=testnet`;
  }
  return `https://taostats.io/block/${block}`;
}
