import { Eye, Layers, Lock } from "lucide-react";
import Link from "next/link";
import { Panel } from "@/components/dashboard/panel";
import { PipelineChip } from "@/components/dashboard/status-chip";
import { SubmissionsToolbar } from "@/components/dashboard/submissions-toolbar";
import { TablePageControls } from "@/components/dashboard/table-page-controls";
import { EmptyState } from "@/components/ui/empty-state";
import {
  formatScore,
  formatSubmissionGpu,
  formatUtcShort,
  truncateDigest,
  truncateMiddle,
} from "@/lib/api/format";
import type {
  PageSize,
  SubmissionSort,
  SubmissionsView,
} from "@/lib/api/submissions-view";
import { submissionHref } from "@/lib/routes";
import type { CampaignStatus } from "@/lib/api/types";

export function EmptySubmissions({ status }: { status: CampaignStatus }) {
  return (
    <EmptyState
      tone="accent"
      title="No submissions yet"
      message={
        status === "open"
          ? "No miner solutions have been ingested on chain for this campaign yet."
          : "This campaign has no recorded submissions."
      }
    />
  );
}

export function SubmissionsTable({
  campaignId,
  view,
  sort,
  size,
  outcome,
  search,
  pageHref,
  resetHref,
}: {
  campaignId: string;
  view: SubmissionsView;
  sort: SubmissionSort;
  size: PageSize;
  outcome: string;
  search: string;
  pageHref: (nextPage: number) => string;
  resetHref: string;
}) {
  return (
    <Panel
      icon={Layers}
      tone="accent"
      title="Submissions"
      meta={
        view.total === view.unfilteredTotal
          ? `${view.total} total`
          : `${view.total} of ${view.unfilteredTotal}`
      }
      bodyClassName=""
    >
      <SubmissionsToolbar
        campaignId={campaignId}
        sort={sort}
        outcome={outcome}
        search={search}
        size={size}
        resetHref={resetHref}
      />

      {view.rows.length === 0 ? (
        <p className="px-5 py-10 text-center text-body text-muted">
          No submissions match the current filter.
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-body-sm">
            <thead>
              <tr className="border-b border-border bg-surface-subtle/50 text-label font-semibold tracking-label text-muted uppercase">
                <th className="px-5 py-3">Solution</th>
                <th className="px-5 py-3">Hotkey</th>
                <th className="px-5 py-3">State</th>
                <th className="px-5 py-3">GPU</th>
                <th className="px-5 py-3">Quality</th>
                <th className="px-5 py-3">Score</th>
                <th className="px-5 py-3">Reveal</th>
                <th className="px-5 py-3">Created (UTC)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border font-mono">
              {view.rows.map((row) => (
                <tr
                  key={row.submission_id}
                  className="transition-colors hover:bg-surface-elevated/45"
                >
                  <td className="px-5 py-3.5 whitespace-nowrap">
                    <Link
                      href={submissionHref(campaignId, row.sha256)}
                      className="text-foreground underline decoration-border-strong underline-offset-4 transition-colors hover:text-accent hover:decoration-accent"
                    >
                      {truncateDigest(row.sha256, 8, 6)}
                    </Link>
                    {row.reason_code ? (
                      <p className="mt-1 text-label text-rust">
                        {row.reason_code}
                      </p>
                    ) : null}
                  </td>
                  <td
                    className="px-5 py-3.5 whitespace-nowrap text-secondary"
                    title={row.hotkey}
                  >
                    {truncateMiddle(row.hotkey, 8, 6)}
                  </td>
                  <td className="px-5 py-3.5 whitespace-nowrap">
                    <PipelineChip state={row.state} />
                  </td>
                  <td className="px-5 py-3.5 whitespace-nowrap text-secondary">
                    {formatSubmissionGpu(row)}
                  </td>
                  <td className="px-5 py-3.5 whitespace-nowrap tabular-nums text-secondary">
                    {row.latest_quality !== null
                      ? formatScore(row.latest_quality)
                      : "—"}
                  </td>
                  <td className="px-5 py-3.5 font-semibold whitespace-nowrap tabular-nums text-foreground">
                    {row.latest_score !== null
                      ? formatScore(row.latest_score)
                      : "—"}
                  </td>
                  <td className="px-5 py-3.5 font-sans whitespace-nowrap">
                    {row.revealed ? (
                      <span className="inline-flex items-center gap-1.5 text-caption font-medium text-emerald">
                        <Eye className="size-3.5" aria-hidden />
                        Public
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 text-caption text-muted">
                        <Lock className="size-3" aria-hidden />
                        Private
                      </span>
                    )}
                  </td>
                  <td className="px-5 py-3.5 whitespace-nowrap text-muted">
                    {formatUtcShort(row.created_at)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <TablePageControls
        page={view.page}
        totalPages={view.totalPages}
        pageHref={pageHref}
        label="Submissions pagination"
      />
    </Panel>
  );
}
