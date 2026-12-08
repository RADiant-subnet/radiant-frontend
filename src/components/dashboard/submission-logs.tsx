"use client";

import { useEffect, useState } from "react";
import { RefreshCw, Terminal } from "lucide-react";
import { Panel } from "@/components/dashboard/panel";
import type { SubmissionLogItem } from "@/lib/api/types";

type LogsPayload = {
  available: boolean;
  logs: SubmissionLogItem[];
  error?: string;
};

export function SubmissionLogs({
  sha256,
  submissionId,
  live,
}: {
  sha256: string;
  submissionId: number;
  live: boolean;
}) {
  const [data, setData] = useState<LogsPayload | null>(null);
  const [activeKind, setActiveKind] = useState<string>("build");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    let controller: AbortController | null = null;

    const load = async () => {
      controller?.abort();
      controller = new AbortController();
      try {
        const res = await fetch(
          `/api/submissions/${encodeURIComponent(sha256)}/logs?submission_id=${submissionId}`,
          { cache: "no-store", signal: controller.signal }
        );
        const body = (await res.json()) as LogsPayload;
        if (!active) return;
        setData(body);
        if (body.logs.length > 0) {
          setActiveKind((prev) =>
            body.logs.some((item) => item.kind === prev)
              ? prev
              : body.logs[0].kind
          );
        }
      } catch {
        if (active) {
          setData(
            (prev) =>
              prev ?? {
                available: false,
                logs: [],
                error: "Could not load build/qualification logs.",
              }
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    void load();
    if (!live) {
      return () => {
        active = false;
        controller?.abort();
      };
    }

    const interval = window.setInterval(() => {
      if (!document.hidden) void load();
    }, 15_000);

    return () => {
      active = false;
      window.clearInterval(interval);
      controller?.abort();
    };
  }, [sha256, submissionId, live]);

  const logs = data?.logs ?? [];
  const current = logs.find((item) => item.kind === activeKind) ?? logs[0];

  return (
    <Panel
      icon={Terminal}
      tone="neutral"
      title="Build & Qualification Logs"
      meta={
        live ? (
          <span className="inline-flex items-center gap-1.5 text-accent">
            <RefreshCw className="size-3 animate-spin" aria-hidden />
            Live
          </span>
        ) : (
          "Data-free sandboxes only"
        )
      }
      bodyClassName=""
    >
      {loading ? (
        <p className="px-5 py-8 text-body-sm text-muted">
          Loading build and qualification logs…
        </p>
      ) : data?.error ? (
        <p className="px-5 py-8 text-body-sm text-rust">{data.error}</p>
      ) : logs.length === 0 ? (
        <p className="px-5 py-8 text-body-sm text-muted">
          No build or qualification logs recorded yet. Round evaluation sandbox
          output is never stored or exposed to protect clinical evaluation data.
        </p>
      ) : (
        <div>
          <div className="flex gap-1.5 border-b border-border bg-surface-subtle/40 px-5 py-2.5">
            {logs.map((item) => {
              const selected = item.kind === current?.kind;
              return (
                <button
                  key={`${item.submission_id}-${item.kind}`}
                  type="button"
                  onClick={() => setActiveKind(item.kind)}
                  className={`rounded-lg px-3 py-1.5 text-caption font-medium capitalize transition-colors ${
                    selected
                      ? "bg-surface-elevated text-foreground ring-1 ring-border-strong"
                      : "text-muted hover:text-foreground"
                  }`}
                >
                  {item.kind}
                </button>
              );
            })}
          </div>
          <pre className="max-h-96 overflow-auto bg-surface-subtle px-5 py-4 font-mono text-caption leading-relaxed whitespace-pre-wrap text-secondary">
            {current?.body || "(empty log)"}
          </pre>
        </div>
      )}
    </Panel>
  );
}
