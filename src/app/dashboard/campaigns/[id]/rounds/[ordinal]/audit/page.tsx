import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Code2, FileText, ShieldCheck } from "lucide-react";
import { AuditExplorer } from "@/components/dashboard/audit-explorer";
import { BackLink } from "@/components/dashboard/back-link";
import { SectionUnavailable } from "@/components/dashboard/section-unavailable";
import { EmptyState } from "@/components/ui/empty-state";
import { getRoundEvidenceByOrdinal } from "@/lib/api/endpoints";
import {
  ApiError,
  isConflict,
  isNotFound,
  isUnavailable,
} from "@/lib/api/errors";
import {
  parseEntryId,
  parseRoundOrdinal,
  roundAuditApiHref,
  roundHref,
} from "@/lib/routes";

type PageProps = {
  params: Promise<{ id: string; ordinal: string }>;
  searchParams: Promise<{
    entry?: string;
    label?: string;
    threshold?: string;
  }>;
};

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { id, ordinal: raw } = await params;
  const ordinal = parseRoundOrdinal(raw);
  return {
    title: ordinal === null ? "Round Audit" : `Round ${ordinal} Audit`,
    description:
      "Deterministic per-item audit evidence, ROC curves, confusion matrices, and live score verification.",
    ...(ordinal !== null
      ? {
          alternates: {
            types: {
              "application/json": roundAuditApiHref(id, ordinal),
              "text/markdown": roundAuditApiHref(id, ordinal, {
                format: "markdown",
              }),
            },
          },
        }
      : {}),
  };
}

async function AuditSections({
  campaignId,
  ordinal,
  initialEntryId,
  initialLabel,
  initialThreshold,
}: {
  campaignId: string;
  ordinal: number;
  initialEntryId?: number;
  initialLabel?: string;
  initialThreshold?: number;
}) {
  let evidence = null;
  let evidenceError: unknown = null;
  try {
    evidence = await getRoundEvidenceByOrdinal(campaignId, ordinal);
  } catch (error) {
    evidenceError = error;
  }

  if (evidenceError || !evidence) {
    if (isConflict(evidenceError)) {
      const statusMatch =
        evidenceError instanceof ApiError &&
        typeof evidenceError.detail === "string"
          ? /\(status=([a-z0-9_]+)\)/i.exec(evidenceError.detail)?.[1]
          : null;
      return (
        <EmptyState
          tone="accent"
          title="Evidence not published yet"
          message={
            statusMatch
              ? `Round ${ordinal} has status "${statusMatch}". Audit evidence (opaque item IDs, true labels, and 3-decimal predictions) is only published once a round reaches completed status.`
              : `Round ${ordinal} is not completed yet. Audit evidence (opaque item IDs, true labels, and 3-decimal predictions) is only published once a round reaches completed status.`
          }
        />
      );
    }
    if (isNotFound(evidenceError)) notFound();
    return (
      <SectionUnavailable
        message={
          isUnavailable(evidenceError)
            ? "Audit evidence is temporarily unavailable (validator API unreachable)."
            : "Could not load round evidence."
        }
      />
    );
  }

  return (
    <AuditExplorer
      evidence={evidence}
      initialEntryId={initialEntryId}
      initialLabel={initialLabel}
      initialThreshold={initialThreshold}
    />
  );
}

export default async function RoundAuditPage({
  params,
  searchParams,
}: PageProps) {
  const { id: campaignId, ordinal: rawOrdinal } = await params;
  const ordinal = parseRoundOrdinal(rawOrdinal);
  if (ordinal === null) notFound();

  const sp = await searchParams;
  const initialEntryId = sp.entry
    ? (parseEntryId(sp.entry) ?? undefined)
    : undefined;
  const initialLabel = sp.label?.trim() || undefined;
  let initialThreshold: number | undefined;
  if (sp.threshold && sp.threshold.trim() !== "") {
    const parsed = Number(sp.threshold.trim());
    if (Number.isFinite(parsed) && parsed >= 0 && parsed <= 1) {
      initialThreshold = parsed;
    }
  }

  return (
    <div className="space-y-7">
      <div className="space-y-4">
        <BackLink href={roundHref(campaignId, ordinal)} label="Back to round" />
        <header className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-3">
            <div className="inline-flex items-center gap-2 rounded-full border border-emerald/30 bg-emerald-dim px-3 py-1 text-label font-semibold tracking-caps text-emerald uppercase">
              <ShieldCheck className="size-3.5" aria-hidden />
              In-Browser Verification
            </div>
            <h1 className="text-display-section font-bold leading-display tracking-display text-foreground">
              Round {ordinal} Audit Explorer
            </h1>
            <p className="max-w-[64ch] text-body leading-relaxed text-secondary">
              Deterministic client-side verification of settled round evidence
              (opaque IDs, binary ground-truth labels, and 3-decimal rounded
              predictions). No medical images, filenames, or clinical findings
              ever enter the API.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <a
              href={roundAuditApiHref(campaignId, ordinal)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-surface-subtle px-3 py-1.5 font-mono text-caption font-medium text-secondary transition-colors hover:border-border-strong hover:text-foreground"
            >
              <Code2 className="size-3.5 text-muted" aria-hidden />
              JSON API
            </a>
            <a
              href={roundAuditApiHref(campaignId, ordinal, {
                format: "markdown",
              })}
              className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-surface-subtle px-3 py-1.5 font-mono text-caption font-medium text-secondary transition-colors hover:border-border-strong hover:text-foreground"
            >
              <FileText className="size-3.5 text-muted" aria-hidden />
              Markdown
            </a>
          </div>
        </header>
      </div>

      <Suspense
        fallback={
          <div className="h-96 animate-pulse rounded-2xl border border-border bg-surface/50" />
        }
      >
        <AuditSections
          campaignId={campaignId}
          ordinal={ordinal}
          initialEntryId={initialEntryId}
          initialLabel={initialLabel}
          initialThreshold={initialThreshold}
        />
      </Suspense>
    </div>
  );
}
