import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ShieldCheck } from "lucide-react";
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
import { parseRoundOrdinal, roundHref } from "@/lib/routes";

type PageProps = {
  params: Promise<{ id: string; ordinal: string }>;
};

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { ordinal: raw } = await params;
  const ordinal = parseRoundOrdinal(raw);
  return {
    title: ordinal === null ? "Round Audit" : `Round ${ordinal} Audit`,
    description:
      "Deterministic per-item audit evidence, ROC curves, confusion matrices, and live score verification.",
  };
}

async function AuditSections({
  campaignId,
  ordinal,
}: {
  campaignId: string;
  ordinal: number;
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

  return <AuditExplorer evidence={evidence} />;
}

export default async function RoundAuditPage({ params }: PageProps) {
  const { id: campaignId, ordinal: rawOrdinal } = await params;
  const ordinal = parseRoundOrdinal(rawOrdinal);
  if (ordinal === null) notFound();

  return (
    <div className="space-y-7">
      <div className="space-y-4">
        <BackLink href={roundHref(campaignId, ordinal)} label="Back to round" />
        <header className="space-y-3">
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
        </header>
      </div>

      <Suspense
        fallback={
          <div className="h-96 animate-pulse rounded-2xl border border-border bg-surface/50" />
        }
      >
        <AuditSections campaignId={campaignId} ordinal={ordinal} />
      </Suspense>
    </div>
  );
}
