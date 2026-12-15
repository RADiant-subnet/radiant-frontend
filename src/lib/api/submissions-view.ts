import { formatSubmissionGpu } from "@/lib/api/format";
import type { SubmissionRow } from "@/lib/api/types";

export const PAGE_SIZES = [10, 25, 50] as const;
export type PageSize = (typeof PAGE_SIZES)[number];
export const DEFAULT_PAGE_SIZE: PageSize = 25;

export const SUBMISSION_SORTS = [
  "newest",
  "score_desc",
  "quality_desc",
  "commit_desc",
] as const;
export type SubmissionSort = (typeof SUBMISSION_SORTS)[number];
export const DEFAULT_SUBMISSION_SORT: SubmissionSort = "newest";

export const ALL_OUTCOMES = "all";

export const OUTCOME_FILTERS = [
  { value: "all", label: "All states" },
  { value: "scored", label: "Scored" },
  { value: "in_round", label: "In round" },
  { value: "queued", label: "Queued" },
  { value: "gating", label: "Gating" },
  { value: "pending", label: "Pending" },
  { value: "infra_failed", label: "Infra failed" },
  { value: "rejected", label: "Rejected" },
  { value: "rejected_duplicate", label: "Duplicate" },
] as const;

export function parsePageSize(value: string | undefined): PageSize {
  const n = Number.parseInt(value ?? "", 10);
  return PAGE_SIZES.find((size) => size === n) ?? DEFAULT_PAGE_SIZE;
}

export function parseSubmissionSort(value: string | undefined): SubmissionSort {
  return (
    SUBMISSION_SORTS.find((sort) => sort === value) ?? DEFAULT_SUBMISSION_SORT
  );
}

export function parseOutcome(value: string | undefined): string {
  const trimmed = (value ?? "").trim().toLowerCase();
  if (!trimmed) return ALL_OUTCOMES;
  return OUTCOME_FILTERS.some((f) => f.value === trimmed)
    ? trimmed
    : ALL_OUTCOMES;
}

export function parseSearch(value: string | undefined): string {
  return (value ?? "").trim().slice(0, 128);
}

export type SubmissionsView = {
  rows: SubmissionRow[];
  total: number;
  unfilteredTotal: number;
  page: number;
  totalPages: number;
  size: PageSize;
};

function compareRows(
  a: SubmissionRow,
  b: SubmissionRow,
  sort: SubmissionSort
): number {
  if (sort === "score_desc") {
    const sa = a.latest_score ?? -Infinity;
    const sb = b.latest_score ?? -Infinity;
    if (sb !== sa) return sb - sa;
  } else if (sort === "quality_desc") {
    const qa = a.latest_quality ?? -Infinity;
    const qb = b.latest_quality ?? -Infinity;
    if (qb !== qa) return qb - qa;
  } else if (sort === "commit_desc") {
    if (b.commit_block !== a.commit_block)
      return b.commit_block - a.commit_block;
  }
  return b.submission_id - a.submission_id;
}

export function buildSubmissionsView(
  allRows: readonly SubmissionRow[],
  query: {
    page: number;
    size: PageSize;
    sort: SubmissionSort;
    outcome: string;
    search: string;
  }
): SubmissionsView {
  const needle = query.search.toLowerCase();
  const filtered = allRows.filter((row) => {
    if (query.outcome !== ALL_OUTCOMES && row.state !== query.outcome) {
      return false;
    }
    if (!needle) return true;
    return (
      row.sha256.toLowerCase().includes(needle) ||
      (row.code_sha256 ?? "").toLowerCase().includes(needle) ||
      row.hotkey.toLowerCase().includes(needle) ||
      formatSubmissionGpu(row).toLowerCase().includes(needle) ||
      (row.reason_code ?? "").toLowerCase().includes(needle) ||
      String(row.submission_id).includes(needle)
    );
  });

  const sorted = [...filtered].sort((a, b) => compareRows(a, b, query.sort));
  const total = sorted.length;
  const totalPages = Math.max(1, Math.ceil(total / query.size));
  const page = Math.min(Math.max(1, Math.floor(query.page)), totalPages);
  const start = (page - 1) * query.size;

  return {
    rows: sorted.slice(start, start + query.size),
    total,
    unfilteredTotal: allRows.length,
    page,
    totalPages,
    size: query.size,
  };
}
