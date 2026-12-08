"use client";

import { useEffect, useState } from "react";
import { Download, ExternalLink, Terminal } from "lucide-react";
import { CopyableMono } from "@/components/dashboard/copyable-mono";
import { formatDuration, formatUtc, truncateMiddle } from "@/lib/api/format";

export type SolutionAvailability = {
  revealed: boolean;
  revealedAt: string | null;
  eligibleAt: string | null;
  delaySeconds: number | null;
  fastReveal: boolean;
  ineligible?: boolean;
  downloadUrl: string | null;
  downloadable: boolean;
  rawProxyHref: string;
  pinRepo: string | null;
  pinRevision: string | null;
  hfHref: string | null;
  forkCommand: string;
};

export function SolutionArtifact({
  campaignId,
  sha256,
  initial,
}: {
  campaignId: string;
  sha256: string;
  initial: SolutionAvailability;
}) {
  const [state, setState] = useState(initial);

  useEffect(() => {
    if (state.revealed) return;
    if (!state.eligibleAt) return;

    const deadlineMs = Date.parse(state.eligibleAt);
    if (!Number.isFinite(deadlineMs)) return;

    let timer: number | undefined;
    let controller: AbortController | null = null;
    let cancelled = false;

    const refresh = async () => {
      if (cancelled || document.hidden) return;
      controller?.abort();
      controller = new AbortController();
      try {
        const res = await fetch(
          `/api/campaigns/${encodeURIComponent(campaignId)}/submissions/${encodeURIComponent(sha256)}/solution`,
          { cache: "no-store", signal: controller.signal }
        );
        if (!res.ok) return;
        const next = (await res.json()) as SolutionAvailability;
        if (!cancelled) setState(next);
      } catch {}
    };

    const schedule = () => {
      const waitMs = deadlineMs - Date.now();
      if (waitMs <= 0) {
        void refresh();
        timer = window.setTimeout(schedule, 30_000);
        return;
      }
      const chunk = Math.min(waitMs + 1000, 60 * 60 * 1000);
      timer = window.setTimeout(schedule, chunk);
    };

    schedule();
    const onVis = () => {
      if (!document.hidden && Date.now() >= deadlineMs) void refresh();
    };
    document.addEventListener("visibilitychange", onVis);

    return () => {
      cancelled = true;
      if (timer !== undefined) window.clearTimeout(timer);
      controller?.abort();
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [campaignId, sha256, state.revealed, state.eligibleAt]);

  if (!state.revealed) {
    if (state.ineligible) {
      return (
        <p className="font-sans text-body-sm text-muted">
          Not eligible for public reveal (submission did not complete a round).
        </p>
      );
    }
    return (
      <div className="space-y-1.5 font-sans text-body-sm">
        <p className="text-muted">
          {state.eligibleAt ? (
            <>
              Eligible for reveal{" "}
              <time
                dateTime={state.eligibleAt}
                className="font-mono text-secondary"
              >
                {formatUtc(state.eligibleAt)}
              </time>
            </>
          ) : (
            "Private until first completed round settles"
          )}
        </p>
        {state.delaySeconds !== null ? (
          <p className="text-caption text-muted">
            {state.fastReveal ? "Fast reveal" : "Standard reveal"} (
            {formatDuration(state.delaySeconds * 1000)} delay)
          </p>
        ) : null}
      </div>
    );
  }

  return (
    <div className="space-y-3.5 font-sans">
      <div className="flex flex-wrap items-center gap-2.5">
        <a
          href={state.rawProxyHref}
          className="inline-flex items-center gap-1.5 rounded-xl border border-accent/40 bg-accent-dim px-3.5 py-2 text-caption font-semibold text-accent transition-colors hover:border-accent hover:bg-accent/20 hover:text-foreground"
        >
          <Download className="size-3.5 shrink-0" aria-hidden />
          Download Code ZIP
        </a>

        {state.downloadable && state.downloadUrl ? (
          <a
            href={state.downloadUrl}
            target="_blank"
            rel="noreferrer nofollow"
            className="inline-flex items-center gap-1 rounded-xl border border-border bg-surface-subtle px-2.5 py-2 text-caption font-medium text-secondary transition-colors hover:border-border-strong hover:text-foreground"
          >
            Direct S3
            <ExternalLink className="size-3 shrink-0" aria-hidden />
          </a>
        ) : null}
      </div>

      {state.hfHref && state.pinRepo ? (
        <div>
          <p className="text-label font-semibold tracking-label text-muted uppercase">
            Public HF Weights
          </p>
          <a
            href={state.hfHref}
            target="_blank"
            rel="noreferrer"
            className="mt-1 inline-flex items-center gap-1.5 font-mono text-caption text-accent underline decoration-accent/30 underline-offset-4 hover:decoration-accent"
          >
            {truncateMiddle(state.pinRepo, 18, 12)}
            <ExternalLink className="size-3.5 shrink-0" aria-hidden />
          </a>
        </div>
      ) : null}

      <div>
        <p className="flex items-center gap-1.5 text-label font-semibold tracking-label text-muted uppercase">
          <Terminal className="size-3" aria-hidden />
          Fork with SDK
        </p>
        <div className="mt-1.5 rounded-xl border border-border bg-surface-subtle px-3 py-2">
          <CopyableMono
            value={state.forkCommand}
            display={truncateMiddle(state.forkCommand, 22, 12)}
            className="text-caption text-secondary"
          />
        </div>
      </div>
    </div>
  );
}
