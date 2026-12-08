import type {
  CampaignStatus,
  EntryStatus,
  RoundStatus,
  StateTone,
} from "@/lib/api/types";
import { getSubmissionStateMeta } from "@/lib/api/types";

const TONE_CLASS: Record<StateTone, string> = {
  neutral: "border-border text-muted",
  progress: "border-accent/40 text-accent",
  success: "border-accent/50 bg-accent/15 text-foreground",
  danger: "border-rust/50 text-rust",
  warn: "border-rust/40 bg-rust/10 text-rust",
};

function Chip({
  tone,
  label,
  title,
}: {
  tone: StateTone;
  label: string;
  title?: string;
}) {
  return (
    <span
      title={title}
      className={`inline-flex shrink-0 border px-2 py-0.5 font-mono text-caption uppercase tracking-caps ${TONE_CLASS[tone]}`}
    >
      {label}
    </span>
  );
}

export function CampaignStatusChip({ status }: { status: CampaignStatus }) {
  const tone: StateTone =
    status === "open"
      ? "progress"
      : status === "closed" || status === "archived"
        ? "neutral"
        : "warn";
  return <Chip tone={tone} label={status} />;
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
  return <Chip tone={tone} label={status.replaceAll("_", " ")} />;
}

export function EntryStatusChip({ status }: { status: EntryStatus }) {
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
  return <Chip tone={tone} label={status.replaceAll("_", " ")} />;
}

export function PipelineChip({ state }: { state: string }) {
  const meta = getSubmissionStateMeta(state);
  return <Chip tone={meta.tone} label={meta.label} title={meta.description} />;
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
