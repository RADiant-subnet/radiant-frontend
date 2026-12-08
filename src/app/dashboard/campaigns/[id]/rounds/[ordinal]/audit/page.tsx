import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AuditExplorer } from "@/components/dashboard/audit-explorer";
import { BackLink } from "@/components/dashboard/back-link";
import { SectionUnavailable } from "@/components/dashboard/section-unavailable";
import { EmptyState } from "@/components/ui/empty-state";
import { getRoundByOrdinal, getRoundEvidence } from "@/lib/api/endpoints";
import { isConflict, isNotFound, isUnavailable } from "@/lib/api/errors";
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
  let round;
  try {
    round = await getRoundByOrdinal(campaignId, ordinal);
    if (!round) notFound();
  } catch (error) {
    if (isNotFound(error)) notFound();
    return (
      <SectionUnavailable
        message={
          isUnavailable(error)
            ? "Round audit evidence is temporarily unavailable."
            : "Could not load this round."
        }
      />
    );
  }

  let evidence = null;
  let evidenceError: unknown = null;
  try {
    evidence = await getRoundEvidence(round.round_id);
  } catch (error) {
    evidenceError = error;
  }

  if (evidenceError || !evidence) {
    if (isConflict(evidenceError)) {
      return (
        <EmptyState
          tone="accent"
          title="Evidence not published yet"
          message={`Round ${ordinal} has status "${round.status}". Audit evidence (opaque item IDs, true labels, and 3-decimal predictions) is only published once a round reaches completed status.`}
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
    <div className="space-y-8">
      <div className="flex items-start gap-4">
        <BackLink
          href={roundHref(campaignId, ordinal)}
          label="Back to round"
        />
        <header>
          <h1 className="font-mono text-display-section font-medium leading-display tracking-tight text-foreground">
            Round {ordinal} Audit Explorer
          </h1>
          <p className="mt-2 max-w-[60ch] text-body leading-relaxed text-secondary">
            Client-side verification of settled round evidence (opaque IDs,
            binary ground-truth labels, and 3-decimal rounded predictions). No
            medical images, filenames, or clinical findings ever enter the API.
          </p>
        </header>
      </div>

      <Suspense
        fallback={
          <div className="h-96 animate-pulse border border-border bg-border/10" />
        }
      >
        <AuditSections campaignId={campaignId} ordinal={ordinal} />
      </Suspense>
    </div>
  );
}
