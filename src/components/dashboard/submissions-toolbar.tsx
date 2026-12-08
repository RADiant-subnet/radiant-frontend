"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Search, X } from "lucide-react";
import {
  ALL_OUTCOMES,
  OUTCOME_FILTERS,
  PAGE_SIZES,
  type PageSize,
  type SubmissionSort,
} from "@/lib/api/submissions-view";
import { campaignListHref } from "@/lib/routes";

export function SubmissionsToolbar({
  campaignId,
  sort,
  outcome,
  search,
  size,
  resetHref,
}: {
  campaignId: string;
  sort: SubmissionSort;
  outcome: string;
  search: string;
  size: PageSize;
  resetHref: string;
}) {
  const router = useRouter();
  const [draft, setDraft] = useState(search);

  function pushNext(next: {
    sort?: SubmissionSort;
    outcome?: string;
    search?: string;
    size?: PageSize;
  }) {
    router.push(
      campaignListHref(campaignId, {
        tab: "submissions",
        submissions: 1,
        sort: next.sort ?? sort,
        outcome: next.outcome ?? outcome,
        search: next.search !== undefined ? next.search : search,
        size: next.size ?? size,
      }),
      { scroll: false }
    );
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    pushNext({ search: draft.trim() });
  }

  const hasFilters = outcome !== ALL_OUTCOMES || Boolean(search);

  return (
    <div className="flex flex-wrap items-center gap-3 border-b border-border bg-surface-subtle/40 px-5 py-3.5">
      <form
        onSubmit={onSubmit}
        className="flex min-w-0 flex-1 items-center gap-2 rounded-xl border border-border bg-surface-subtle px-3 py-2 transition-colors focus-within:border-accent"
      >
        <Search className="size-3.5 shrink-0 text-muted" aria-hidden />
        <input
          type="search"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Filter by hotkey, sha256, GPU, or reason…"
          aria-label="Search submissions"
          className="w-full min-w-36 bg-transparent text-body-sm text-foreground outline-none placeholder:text-muted"
        />
        {draft ? (
          <button
            type="button"
            onClick={() => {
              setDraft("");
              pushNext({ search: "" });
            }}
            aria-label="Clear search"
            className="rounded p-0.5 text-muted hover:bg-surface-elevated hover:text-foreground"
          >
            <X className="size-3.5" aria-hidden />
          </button>
        ) : null}
      </form>

      <label className="flex items-center gap-2 text-caption font-medium text-muted">
        State
        <select
          value={outcome}
          onChange={(e) => pushNext({ outcome: e.target.value })}
          className="rounded-xl border border-border bg-surface-subtle px-3 py-2 text-body-sm text-foreground outline-none focus:border-accent"
        >
          {OUTCOME_FILTERS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </label>

      <label className="flex items-center gap-2 text-caption font-medium text-muted">
        Sort
        <select
          value={sort}
          onChange={(e) => pushNext({ sort: e.target.value as SubmissionSort })}
          className="rounded-xl border border-border bg-surface-subtle px-3 py-2 text-body-sm text-foreground outline-none focus:border-accent"
        >
          <option value="newest">Newest</option>
          <option value="score_desc">Highest score</option>
          <option value="quality_desc">Highest quality</option>
          <option value="commit_desc">Commit block</option>
        </select>
      </label>

      <label className="flex items-center gap-2 text-caption font-medium text-muted">
        Rows
        <select
          value={size}
          onChange={(e) =>
            pushNext({ size: Number(e.target.value) as PageSize })
          }
          className="rounded-xl border border-border bg-surface-subtle px-2.5 py-2 font-mono text-body-sm text-foreground outline-none focus:border-accent"
        >
          {PAGE_SIZES.map((n) => (
            <option key={n} value={n}>
              {n}
            </option>
          ))}
        </select>
      </label>

      {hasFilters ? (
        <button
          type="button"
          onClick={() => {
            setDraft("");
            router.push(resetHref, { scroll: false });
          }}
          className="rounded-xl border border-border bg-surface px-3 py-2 text-caption font-medium text-secondary transition-colors hover:border-border-strong hover:text-foreground"
        >
          Reset
        </button>
      ) : null}
    </div>
  );
}
