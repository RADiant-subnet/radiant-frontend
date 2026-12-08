import { Workflow } from "lucide-react";
import { Panel } from "@/components/dashboard/panel";
import { Eyebrow } from "@/components/ui/eyebrow";
import {
  elapsedBetween,
  formatDuration,
  formatUtc,
  formatUtcTime,
} from "@/lib/api/format";
import {
  firstEventByState,
  getSubmissionStateMeta,
  happyPathIndex,
  isFailedState,
  isInfraReasonCode,
  isTerminalState,
  SUBMISSION_PHASES,
  type SubmissionEvent,
} from "@/lib/api/types";

type StepStatus = "done" | "current" | "halted" | "pending";

function markerClassName(status: StepStatus, failed: boolean): string {
  if (status === "done") return failed ? "bg-muted" : "bg-emerald";
  if (status === "current") {
    return "bg-accent ring-4 ring-accent/25 motion-safe:animate-pulse";
  }
  return "border border-border-strong bg-surface-subtle";
}

export function PipelineTimeline({
  events,
  latestState,
  reasonCode,
  reasonDetail,
}: {
  events: SubmissionEvent[];
  latestState: string;
  reasonCode: string | null;
  reasonDetail: string | null;
}) {
  const firstByState = firstEventByState(events);
  const failed = isFailedState(latestState);
  const infraFailed =
    latestState === "infra_failed" || isInfraReasonCode(reasonCode);

  const reachedIndex = Math.max(
    happyPathIndex(latestState),
    ...events.map((e) => happyPathIndex(e.state)),
    -1
  );

  const previousOf = new Map<SubmissionEvent, SubmissionEvent | null>();
  events.forEach((event, idx) => {
    previousOf.set(event, idx > 0 ? events[idx - 1] : null);
  });

  function sincePrev(event: SubmissionEvent | null): number | null {
    if (!event) return null;
    const prev = previousOf.get(event) ?? null;
    return prev ? elapsedBetween(prev.at, event.at) : null;
  }

  function statusFor(state: string): StepStatus {
    const ev = firstByState.get(state);
    const idx = happyPathIndex(state);
    if (ev) return "done";
    if (!isTerminalState(latestState) && idx === reachedIndex + 1) {
      return "current";
    }
    if (idx !== -1 && idx <= reachedIndex) return "done";
    if (failed || infraFailed) return "halted";
    return "pending";
  }

  const phaseStates = new Set<string>(
    SUBMISSION_PHASES.flatMap((phase) => [...phase.states])
  );
  const offPath = events.filter((e) => !phaseStates.has(e.state));

  const allStates = SUBMISSION_PHASES.flatMap((phase) => [...phase.states]);
  const doneCount = allStates.filter((state) => {
    const st = statusFor(state);
    return st === "done";
  }).length;

  return (
    <Panel
      icon={Workflow}
      tone={failed ? "rust" : "accent"}
      title="Gate & Round Pipeline"
      meta={`${doneCount}/${allStates.length} stages`}
    >
      {reasonCode || reasonDetail ? (
        <div className="bg-rust-dim/55 px-5 py-4">
          <Eyebrow size="caption" tone="rust">
            {infraFailed
              ? "Infrastructure Failure (Retryable)"
              : "Gate Failure"}
          </Eyebrow>
          {reasonCode ? (
            <p className="mt-2 font-mono text-body-sm font-medium text-rust">
              {reasonCode}
            </p>
          ) : null}
          {reasonDetail ? (
            <pre className="mt-2 max-h-48 overflow-auto rounded-xl border border-rust/30 bg-surface-subtle px-3.5 py-2.5 font-mono text-caption leading-relaxed text-secondary">
              {reasonDetail}
            </pre>
          ) : null}
        </div>
      ) : null}

      {SUBMISSION_PHASES.map((phase) => {
        const steps = phase.states.map((state) => {
          const ev = firstByState.get(state) ?? null;
          return {
            state,
            status: statusFor(state),
            event: ev,
            deltaMs: sincePrev(ev),
          };
        });
        const done = steps.filter((s) => s.status === "done").length;
        const active = steps.some((s) => s.status === "current");

        return (
          <div key={phase.id} className="px-5 py-4">
            <div className="mb-3.5 flex items-center justify-between gap-4">
              <Eyebrow
                size="caption"
                tone={
                  active
                    ? "accent"
                    : done === steps.length
                      ? "secondary"
                      : "muted"
                }
              >
                {phase.label}
              </Eyebrow>
              <span className="rounded-full border border-border bg-surface-subtle px-2 py-0.5 font-mono text-label text-muted tabular-nums">
                {done}/{steps.length}
              </span>
            </div>

            <ol>
              {steps.map((step, index) => {
                const meta = getSubmissionStateMeta(step.state);
                const isLast = index === steps.length - 1;
                return (
                  <li key={step.state} className="relative flex gap-3.5">
                    <div className="relative flex w-2.5 flex-none justify-center">
                      {isLast ? null : (
                        <span
                          aria-hidden
                          className={`absolute bottom-0 top-3 w-px ${
                            step.status === "done"
                              ? "bg-emerald/40"
                              : "bg-border"
                          }`}
                        />
                      )}
                      <span
                        aria-hidden
                        className={`mt-1.5 size-2.5 flex-none rounded-full ${markerClassName(step.status, failed)}`}
                      />
                    </div>
                    <div
                      className={`flex min-w-0 flex-1 items-baseline justify-between gap-4 ${
                        isLast ? "" : "pb-3.5"
                      }`}
                    >
                      <div className="min-w-0">
                        <p
                          className={`text-body-sm font-medium ${
                            step.status === "done"
                              ? "text-foreground"
                              : step.status === "current"
                                ? "text-accent"
                                : "text-muted"
                          }`}
                        >
                          {meta.label}
                          {step.status === "current" ? (
                            <span className="ml-2 rounded-full border border-accent/30 bg-accent-dim px-2 py-0.5 text-micro font-semibold text-accent uppercase">
                              in progress
                            </span>
                          ) : null}
                        </p>
                        {step.status === "done" || step.status === "current" ? (
                          <p className="mt-0.5 text-caption text-muted">
                            {meta.description}
                          </p>
                        ) : null}
                      </div>
                      <span className="flex shrink-0 items-baseline gap-2 font-mono text-label tabular-nums">
                        {step.event ? (
                          <time
                            dateTime={step.event.at}
                            title={formatUtc(step.event.at)}
                            className="text-muted"
                          >
                            {formatUtcTime(step.event.at)}
                          </time>
                        ) : null}
                        {step.deltaMs !== null && step.deltaMs > 0 ? (
                          <span className="text-secondary">
                            +{formatDuration(step.deltaMs)}
                          </span>
                        ) : null}
                      </span>
                    </div>
                  </li>
                );
              })}
            </ol>
          </div>
        );
      })}

      {offPath.length > 0 ? (
        <div className="px-5 py-4">
          <Eyebrow size="caption" tone="secondary" className="mb-3">
            Additional Events
          </Eyebrow>
          <ol className="space-y-2">
            {offPath.map((ev, idx) => {
              const meta = getSubmissionStateMeta(ev.state);
              return (
                <li
                  key={`${ev.state}-${ev.at}-${idx}`}
                  className="flex items-baseline justify-between gap-4 text-body-sm"
                >
                  <span
                    className={
                      meta.tone === "danger" || meta.tone === "warn"
                        ? "font-medium text-rust"
                        : meta.tone === "success"
                          ? "font-medium text-emerald"
                          : "text-secondary"
                    }
                  >
                    {meta.label}
                  </span>
                  <time
                    dateTime={ev.at}
                    className="font-mono text-caption text-muted tabular-nums"
                  >
                    {formatUtc(ev.at)}
                  </time>
                </li>
              );
            })}
          </ol>
        </div>
      ) : null}
    </Panel>
  );
}
