"use client";

import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import { formatScore } from "@/lib/api/format";
import {
  effectiveLeaderScore,
  formatQualityFloor,
  isScoredProgressEntry,
  summarizeProgressPointEntries,
} from "@/lib/api/scoring";
import type { ScoreProgressPoint } from "@/lib/api/types";

const PAD = { top: 20, right: 18, bottom: 32, left: 50 };
const LEADER_HALO_R = 8;
const HEIGHT = 300;
const COMPACT_HEIGHT = 240;
const SSR_WIDTH = 900;
const COMPACT_BELOW = 560;
const MAX_X_LABELS = 7;

type Domain = { min: number; max: number; ticks: number[] };

function niceDomain(values: readonly number[], tickCount = 4): Domain {
  const min = 0;
  const max = Math.max(1, ...values);
  const span = max - min || 1;
  const rawStep = span / tickCount;
  const magnitude = 10 ** Math.floor(Math.log10(rawStep));
  const normalized = rawStep / magnitude;
  const step =
    (normalized <= 1 ? 1 : normalized <= 2 ? 2 : normalized <= 5 ? 5 : 10) *
    magnitude;

  const niceMin = Math.floor(min / step) * step;
  const niceMax = Math.ceil(max / step) * step;
  const ticks: number[] = [];
  const count = Math.round((niceMax - niceMin) / step);
  for (let i = 0; i <= count; i += 1) {
    ticks.push(Number((niceMin + i * step).toPrecision(12)));
  }
  return { min: niceMin, max: niceMax, ticks };
}

function labelledOrdinals(count: number): Set<number> {
  const shown = new Set<number>();
  if (count === 0) return shown;
  const stride = Math.max(1, Math.ceil(count / MAX_X_LABELS));
  for (let i = 0; i < count - 1; i += stride) shown.add(i);
  if (stride > 1) shown.delete(count - 2);
  shown.add(count - 1);
  return shown;
}

const useBeforePaint =
  typeof window === "undefined" ? useEffect : useLayoutEffect;

function useMeasuredWidth() {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(SSR_WIDTH);

  useBeforePaint(() => {
    const node = ref.current;
    if (!node) return;
    if (node.clientWidth > 0) setWidth(node.clientWidth);
    const observer = new ResizeObserver(([entry]) => {
      const next = entry?.contentRect.width;
      if (next && next > 0) setWidth(next);
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return { ref, width };
}

function statusNote(
  point: ScoreProgressPoint,
  leaderScore: number | null
): string {
  if (leaderScore !== null) return "";
  if (point.status === "void") return "voided, no score";
  if (point.status === "completed") {
    if (point.winner_submission_id !== null) {
      const winnerEntry = point.entries.find(
        (e) => e.submission_id === point.winner_submission_id
      );
      if (winnerEntry?.status === "score_drift") {
        return "leader drifted (0.000)";
      }
      if (winnerEntry?.status === "failed") {
        return "leader failed (0.000)";
      }
    } else if (
      point.entries.length > 0 &&
      point.entries.every((e) => !isScoredProgressEntry(e))
    ) {
      return "no scored entries";
    }
    return "no leader score";
  }
  return `${point.status}, not scored yet`;
}

export function ScoreProgressChart({
  points,
  scoringLabel,
  minCrownQuality = null,
}: {
  points: readonly ScoreProgressPoint[];
  scoringLabel: string;
  minCrownQuality?: number | null;
}) {
  const { ref, width } = useMeasuredWidth();
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const clipId = `score-plot-${uid}`;
  const areaGradId = `score-area-${uid}`;

  const compact = width < COMPACT_BELOW;
  const height = compact ? COMPACT_HEIGHT : HEIGHT;
  const plotLeft = compact ? PAD.left - 8 : PAD.left;
  const plotWidth = Math.max(1, width - plotLeft - PAD.right);
  const plotHeight = Math.max(1, height - PAD.top - PAD.bottom);
  const plotBottom = PAD.top + plotHeight;

  const leaderScores = points.map((point) => effectiveLeaderScore(point));

  const scores = points.flatMap((point, index) => [
    ...(leaderScores[index] !== null ? [leaderScores[index]] : []),
    ...point.entries.flatMap((entry) =>
      isScoredProgressEntry(entry) ? [entry.final_score] : []
    ),
  ]);
  const domain = niceDomain(scores);

  const xFor = (index: number) =>
    points.length <= 1
      ? plotLeft + plotWidth / 2
      : plotLeft + (index / (points.length - 1)) * plotWidth;

  const yFor = (score: number) =>
    plotBottom -
    ((score - domain.min) / (domain.max - domain.min || 1)) * plotHeight;

  const scored = points.flatMap((point, index) => {
    const leaderScore = leaderScores[index];
    return leaderScore !== null
      ? [
          {
            index,
            x: xFor(index),
            y: yFor(leaderScore),
            overtaken: point.overtaken,
          },
        ]
      : [];
  });

  const areaPath =
    scored.length >= 2
      ? [
          `M ${scored[0].x} ${plotBottom}`,
          ...scored.map((pt) => `L ${pt.x} ${pt.y}`),
          `L ${scored[scored.length - 1].x} ${plotBottom}`,
          "Z",
        ].join(" ")
      : "";

  const xLabels = labelledOrdinals(points.length);
  const active = activeIndex === null ? null : (points[activeIndex] ?? null);

  const pickNearest = useCallback(
    (clientX: number) => {
      const node = ref.current;
      if (!node || points.length === 0) return;
      const box = node.getBoundingClientRect();
      const local = clientX - box.left;
      const step = points.length <= 1 ? 1 : plotWidth / (points.length - 1);
      const index = Math.round((local - plotLeft) / step);
      setActiveIndex(Math.max(0, Math.min(points.length - 1, index)));
    },
    [plotLeft, plotWidth, points.length, ref]
  );

  const onKeyDown = (event: KeyboardEvent) => {
    const last = points.length - 1;
    const current = activeIndex ?? last;
    const next =
      event.key === "ArrowLeft"
        ? current - 1
        : event.key === "ArrowRight"
          ? current + 1
          : event.key === "Home"
            ? 0
            : event.key === "End"
              ? last
              : null;
    if (next === null) {
      if (event.key === "Escape") setActiveIndex(null);
      return;
    }
    event.preventDefault();
    setActiveIndex(Math.max(0, Math.min(last, next)));
  };

  const best = scored.length
    ? Math.max(...scored.map(({ index }) => leaderScores[index] ?? 0))
    : null;
  const summary =
    scored.length === 0
      ? `No round in this campaign has produced a leader score yet. ${points.length} rounds recorded.`
      : `Leader ${scoringLabel} across ${points.length} rounds, from round ${points[0].round_ordinal} to round ${points[points.length - 1].round_ordinal}. Best score ${formatScore(best ?? 0)}.`;

  return (
    <figure className="m-0">
      <div
        ref={ref}
        tabIndex={0}
        role="group"
        aria-label={`${summary} Use left and right arrow keys to inspect each round.`}
        onPointerMove={(event) => pickNearest(event.clientX)}
        onPointerDown={(event) => pickNearest(event.clientX)}
        onPointerLeave={() => setActiveIndex(null)}
        onKeyDown={onKeyDown}
        onBlur={() => setActiveIndex(null)}
        className="relative w-full touch-pan-y rounded-xl select-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent"
      >
        <svg
          width={width}
          height={height}
          viewBox={`0 0 ${width} ${height}`}
          role="img"
          aria-label={summary}
          className="block overflow-visible"
        >
          <defs>
            <clipPath id={clipId}>
              <rect
                x={0}
                y={0}
                width={width}
                height={plotBottom + LEADER_HALO_R}
              />
            </clipPath>
            <linearGradient id={areaGradId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.22" />
              <stop offset="100%" stopColor="var(--accent)" stopOpacity="0.0" />
            </linearGradient>
          </defs>

          {domain.ticks.map((tick) => (
            <g key={tick}>
              <line
                x1={plotLeft}
                x2={plotLeft + plotWidth}
                y1={yFor(tick)}
                y2={yFor(tick)}
                className={
                  tick === 0 ? "stroke-border-strong" : "stroke-border"
                }
                strokeWidth={1}
                strokeDasharray={tick === 0 ? undefined : "3 5"}
                shapeRendering="crispEdges"
              />
              <text
                x={plotLeft - 10}
                y={yFor(tick)}
                textAnchor="end"
                dominantBaseline="middle"
                className="fill-muted font-mono text-label tabular-nums"
              >
                {formatScore(tick, 2)}
              </text>
            </g>
          ))}

          {points.map((point, index) =>
            xLabels.has(index) ? (
              <text
                key={point.round_id}
                x={xFor(index)}
                y={plotBottom + 20}
                textAnchor={
                  index === 0
                    ? "start"
                    : index === points.length - 1
                      ? "end"
                      : "middle"
                }
                className="fill-muted font-mono text-label tabular-nums"
              >
                R{point.round_ordinal}
              </text>
            ) : null
          )}

          {points.map((point, index) =>
            point.status === "void" ? (
              <line
                key={`void-${point.round_id}`}
                x1={xFor(index)}
                x2={xFor(index)}
                y1={plotBottom}
                y2={plotBottom + 6}
                className="stroke-rust"
                strokeWidth={2}
                strokeLinecap="round"
              />
            ) : null
          )}

          <g clipPath={`url(#${clipId})`}>
            {areaPath ? (
              <path d={areaPath} fill={`url(#${areaGradId})`} />
            ) : null}

            {scored.slice(0, -1).map((from, i) => {
              const to = scored[i + 1];
              const contiguous = to.index === from.index + 1;
              return (
                <line
                  key={`link-${from.index}`}
                  x1={from.x}
                  y1={from.y}
                  x2={to.x}
                  y2={to.y}
                  className="stroke-accent"
                  strokeWidth={2.2}
                  strokeDasharray={contiguous ? undefined : "4 4"}
                  strokeLinecap="round"
                />
              );
            })}

            {points.map((point, index) =>
              point.entries.map((entry) =>
                isScoredProgressEntry(entry) &&
                entry.final_score !== leaderScores[index] ? (
                  <circle
                    key={`${point.round_id}-${entry.entry_id}`}
                    cx={xFor(index)}
                    cy={yFor(entry.final_score)}
                    r={3}
                    className="fill-secondary/45"
                  />
                ) : null
              )
            )}

            {active && activeIndex !== null ? (
              <line
                x1={xFor(activeIndex)}
                x2={xFor(activeIndex)}
                y1={PAD.top}
                y2={plotBottom}
                className="stroke-accent/45"
                strokeWidth={1}
                strokeDasharray="3 3"
              />
            ) : null}

            {scored.map(({ index, x, y, overtaken }, i) => {
              const isLast = i === scored.length - 1;
              const isActive = index === activeIndex;
              return (
                <g key={`dot-${index}`}>
                  {isLast || overtaken ? (
                    <circle
                      cx={x}
                      cy={y}
                      r={isLast ? LEADER_HALO_R : 6}
                      className={overtaken ? "fill-gold/20" : "fill-accent/20"}
                    />
                  ) : null}
                  <circle
                    cx={x}
                    cy={y}
                    r={isActive ? 5 : 3.5}
                    className={overtaken ? "fill-gold" : "fill-accent"}
                  />
                  {isActive ? (
                    <circle
                      cx={x}
                      cy={y}
                      r={5}
                      className="fill-none stroke-background"
                      strokeWidth={1.75}
                    />
                  ) : null}
                </g>
              );
            })}
          </g>
        </svg>

        {active && activeIndex !== null ? (
          <Tooltip
            point={active}
            leaderScore={leaderScores[activeIndex]}
            x={xFor(activeIndex)}
            width={width}
            compact={compact}
            anchor={
              yFor(leaderScores[activeIndex] ?? domain.min) <
              PAD.top + plotHeight / 2
                ? "bottom"
                : "top"
            }
            bottomInset={height - plotBottom}
            minCrownQuality={minCrownQuality}
          />
        ) : null}
      </div>

      <figcaption className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-border pt-3 text-caption text-muted">
        <span className="inline-flex items-center gap-2">
          <span
            className="inline-block h-0.5 w-4 rounded-full bg-accent"
            aria-hidden
          />
          Winning score
        </span>
        <span className="inline-flex items-center gap-2">
          <span
            className="inline-block size-2 rounded-full bg-gold"
            aria-hidden
          />
          Crown overtaken
        </span>
        <span className="inline-flex items-center gap-2">
          <span
            className="inline-block size-2 rounded-full bg-secondary/45"
            aria-hidden
          />
          Other entries
        </span>
        <span className="inline-flex items-center gap-2">
          <span
            className="inline-block h-2.5 w-0.5 rounded-full bg-rust"
            aria-hidden
          />
          Void round
        </span>
        <span className="ml-auto font-mono text-label">{scoringLabel}</span>
      </figcaption>
    </figure>
  );
}

function Tooltip({
  point,
  leaderScore,
  x,
  width,
  compact,
  anchor,
  bottomInset,
  minCrownQuality,
}: {
  point: ScoreProgressPoint;
  leaderScore: number | null;
  x: number;
  width: number;
  compact: boolean;
  anchor: "top" | "bottom";
  bottomInset: number;
  minCrownQuality: number | null;
}) {
  const boxWidth = compact ? 204 : 248;
  const left = Math.max(0, Math.min(width - boxWidth, x - boxWidth / 2));
  const {
    scored,
    driftCount,
    failedCount,
    infraFailedCount,
    otherNonScoredCount,
  } = summarizeProgressPointEntries(point.entries);
  const nonScoredParts: string[] = [];
  if (driftCount > 0) nonScoredParts.push(`${driftCount} drift`);
  if (failedCount > 0) nonScoredParts.push(`${failedCount} failed`);
  if (infraFailedCount > 0) nonScoredParts.push(`${infraFailedCount} infra`);
  if (otherNonScoredCount > 0) {
    nonScoredParts.push(`${otherNonScoredCount} pending`);
  }

  return (
    <div
      role="status"
      aria-live="polite"
      style={{
        left,
        width: boxWidth,
        ...(anchor === "top" ? { top: PAD.top } : { bottom: bottomInset + 8 }),
      }}
      className="pointer-events-none absolute z-10 rounded-xl border border-border-strong bg-surface-elevated/95 px-3.5 py-2.5 shadow-xl backdrop-blur-md"
    >
      <p className="flex items-baseline justify-between gap-3 text-label font-semibold">
        <span className="text-foreground">Round {point.round_ordinal}</span>
        <span
          className={
            point.status === "void"
              ? "text-rust capitalize"
              : "text-muted capitalize"
          }
        >
          {point.status}
        </span>
      </p>
      <p className="mt-1.5 font-mono text-body-sm font-semibold text-foreground tabular-nums">
        {leaderScore === null ? (
          <span className="font-sans text-caption font-normal text-muted">
            {statusNote(point, leaderScore) || "no score"}
          </span>
        ) : (
          <>
            Score {formatScore(leaderScore)}
            {point.leader_quality !== null ? (
              <span className="text-accent">
                {" "}
                · Q {formatScore(point.leader_quality)}
              </span>
            ) : null}
          </>
        )}
      </p>
      {point.entries.length > 0 ? (
        <p className="mt-1 text-label text-muted">
          {scored.length} scored
          {nonScoredParts.length > 0 ? ` · ${nonScoredParts.join(" · ")}` : ""}
          {point.overtaken ? (
            <span className="font-medium text-gold"> · crown changed</span>
          ) : point.status === "completed" &&
            point.winner_submission_id === null ? (
            <span className="font-medium text-secondary">
              {" "}
              · crown vacant
              {minCrownQuality !== null && scored.length > 0
                ? ` (Q < ${formatQualityFloor(minCrownQuality)})`
                : ""}
            </span>
          ) : null}
        </p>
      ) : null}
    </div>
  );
}
