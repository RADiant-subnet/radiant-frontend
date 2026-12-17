import type {
  CampaignStatus,
  EntryStatus,
  RoundStatus,
  StateTone,
} from "@/lib/api/types";
import { getSubmissionStateMeta } from "@/lib/api/types";

const TONE_CLASS: Record<StateTone, string> = {
  neutral: "border-border-strong bg-surface-elevated/60 text-secondary",
  progress: "border-accent/35 bg-accent-dim text-accent",
  success: "border-emerald/35 bg-emerald-dim text-emerald",
  danger: "border-rust/35 bg-rust-dim text-rust",
  warn: "border-gold/35 bg-gold-dim text-gold",
};

const DOT_CLASS: Record<StateTone, string> = {
  neutral: "bg-muted",
  progress: "bg-accent",
  success: "bg-emerald",
  danger: "bg-rust",
  warn: "bg-gold",
};

function Chip({
  tone,
  label,
  title,
  pulse = false,
}: {
  tone: StateTone;
  label: string;
  title?: string;
  pulse?: boolean;
}) {
  return (
    <span
      title={title}
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-label font-semibold tracking-badge capitalize ${TONE_CLASS[tone]}`}
    >
      <span
        className={`size-1.5 shrink-0 rounded-full ${DOT_CLASS[tone]} ${
          pulse ? "motion-safe:animate-pulse" : ""
        }`}
        aria-hidden
      />
      {label}
    </span>
  );
}

export function CampaignStatusChip({ status }: { status: CampaignStatus }) {
  const tone: StateTone =
    status === "open"
      ? "success"
      : status === "closed" || status === "archived"
        ? "neutral"
        : "warn";
  return (
    <Chip
      tone={tone}
      label={status.replaceAll("_", " ")}
      pulse={status === "open"}
    />
  );
}

export function RoundStatusChip({ status }: { status: RoundStatus }) {
  const tone: StateTone =
    status === "running"
      ? "progress"
      : status === "completed"
        ? "success"
        : status === "void"
          ? "danger"
          : "neutral";
  return (
    <Chip
      tone={tone}
      label={status.replaceAll("_", " ")}
      pulse={status === "running"}
    />
  );
}

export function EntryStatusChip({ status }: { status: EntryStatus }) {
  if (status === "score_drift") {
    return (
      <Chip
        tone="danger"
        label="Score Drift"
        title="Disqualified (0.0): predictions drifted across 3 independently shuffled evaluation passes"
      />
    );
  }
  const tone: StateTone =
    status === "running"
      ? "progress"
      : status === "scored"
        ? "success"
        : status === "failed"
          ? "danger"
          : status === "infra_failed"
            ? "warn"
            : "neutral";
  return (
    <Chip
      tone={tone}
      label={status.replaceAll("_", " ")}
      pulse={status === "running"}
    />
  );
}

export function PipelineChip({ state }: { state: string }) {
  const meta = getSubmissionStateMeta(state);
  return (
    <Chip
      tone={meta.tone}
      label={meta.label}
      title={meta.description}
      pulse={meta.tone === "progress"}
    />
  );
}

export function EmissionStatusChip({ status }: { status: string }) {
  const tone: StateTone =
    status === "active"
      ? "success"
      : status === "vacant"
        ? "neutral"
        : status.startsWith("burned")
          ? "warn"
          : "neutral";
  return <Chip tone={tone} label={status.replaceAll("_", " ")} />;
}
