import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { BackLink } from "@/components/dashboard/back-link";
import { LivePoll, LivePollHost } from "@/components/dashboard/live-poll";
import { PipelineTimeline } from "@/components/dashboard/pipeline-timeline";
import { SectionUnavailable } from "@/components/dashboard/section-unavailable";
import type { SolutionAvailability } from "@/components/dashboard/solution-artifact";
import {
  IntakeRejectionsPanel,
  SubmissionMetadata,
  SubmissionRoundsPanel,
  SubmissionStats,
  SubmissionTitle,
} from "@/components/dashboard/submission-detail";
import { SubmissionLogs } from "@/components/dashboard/submission-logs";
import { huggingFaceTreeHref, isSafeArtifactUrl } from "@/lib/api/artifacts";
import { getPublicApiDisplayUrl } from "@/lib/api/config";
import {
  getCampaign,
  getCampaignSubmission,
  getInfo,
  getSolutionReveal,
} from "@/lib/api/endpoints";
import { isNotFound, isUnavailable } from "@/lib/api/errors";
import { truncateHash } from "@/lib/api/format";
import { isFailedState, isTerminalState } from "@/lib/api/types";
import {
  campaignHref,
  decodeSubmissionHash,
  isSubmissionHash,
} from "@/lib/routes";

type PageProps = {
  params: Promise<{ id: string; sha256: string }>;
};

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { sha256: raw } = await params;
  return {
    title: `Submission ${truncateHash(decodeSubmissionHash(raw), 8, 6)}`,
    description:
      "Gate timeline, build & qualification logs, round scores, and reveal download for a RADiant miner submission.",
  };
}

async function SubmissionSections({
  campaignId,
  sha256,
}: {
  campaignId: string;
  sha256: string;
}) {
  let detail;
  try {
    detail = await getCampaignSubmission(campaignId, sha256);
  } catch (error) {
    if (isNotFound(error)) notFound();
    return (
      <div className="space-y-6">
        <LivePoll enabled />
        <BackLink href={campaignHref(campaignId)} label="Back to campaign" />
        <h1 className="font-mono text-display-section font-semibold text-foreground">
          {truncateHash(sha256, 8, 6)}
        </h1>
        <SectionUnavailable
          message={
            isUnavailable(error)
              ? "This submission is temporarily unavailable (validator API unreachable)."
              : "Could not load this submission."
          }
        />
      </div>
    );
  }

  const record = detail.submission;
  const campaignRejections = detail.rejections;

  if (!record) {
    if (campaignRejections.length > 0) {
      return (
        <div className="space-y-6">
          <BackLink href={campaignHref(campaignId)} label="Back to campaign" />
          <h1 className="font-mono text-display-section font-semibold text-foreground">
            {truncateHash(sha256, 8, 6)}
          </h1>
          <IntakeRejectionsPanel rejections={campaignRejections} />
        </div>
      );
    }
    notFound();
  }

  const [campaign, info, reveal] = await Promise.all([
    getCampaign(campaignId).catch(() => null),
    getInfo().catch(() => null),
    getSolutionReveal(campaignId, sha256).catch(() => null),
  ]);

  const publicApi = getPublicApiDisplayUrl();
  const solution: SolutionAvailability = {
    revealed: reveal?.revealed ?? record.revealed,
    revealedAt: reveal?.revealed_at ?? record.revealed_at,
    eligibleAt: reveal?.eligible_at ?? null,
    delaySeconds: reveal?.delay_s ?? null,
    fastReveal: reveal?.fast_reveal ?? false,
    ineligible: isFailedState(record.state) && !record.revealed,
    downloadUrl: reveal?.download_url ?? null,
    downloadable: isSafeArtifactUrl(reveal?.download_url),
    rawProxyHref: `/api/campaigns/${encodeURIComponent(campaignId)}/submissions/${encodeURIComponent(sha256)}/solution?raw=1`,
    pinRepo: reveal?.pin_repo ?? record.pin_repo,
    pinRevision: reveal?.pin_revision ?? record.pin_revision,
    hfHref:
      (reveal?.revealed ?? record.revealed) &&
      (reveal?.pin_repo ?? record.pin_repo)
        ? huggingFaceTreeHref(
            (reveal?.pin_repo ?? record.pin_repo)!,
            reveal?.pin_revision ?? record.pin_revision
          )
        : null,
    forkCommand: `radiant-sdk prepare --from ${sha256} --campaign ${campaignId} --api-url ${publicApi} --out my-fork`,
  };

  const live = !isTerminalState(record.state);

  return (
    <div className="space-y-7">
      <LivePoll enabled={live} />

      <div className="space-y-4">
        <BackLink href={campaignHref(campaignId)} label="Back to campaign" />
        <SubmissionTitle sha256={sha256} record={record} campaign={campaign} />
      </div>

      <SubmissionStats record={record} />

      <SubmissionRoundsPanel record={record} />
      <IntakeRejectionsPanel rejections={campaignRejections} />

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_20rem] xl:items-start">
        <div className="min-w-0">
          <PipelineTimeline
            events={record.events}
            latestState={record.state}
            reasonCode={record.reason_code}
            reasonDetail={record.reason_detail}
          />
        </div>
        <SubmissionMetadata
          sha256={sha256}
          record={record}
          solution={solution}
          network={info?.network ?? "test"}
          netuid={info?.netuid ?? 292}
        />
      </div>

      <SubmissionLogs
        sha256={sha256}
        submissionId={record.submission_id}
        live={live}
      />
    </div>
  );
}

export default async function SubmissionPage({ params }: PageProps) {
  const { id: campaignId, sha256: raw } = await params;
  const sha256 = decodeSubmissionHash(raw);
  if (!isSubmissionHash(sha256)) notFound();

  return (
    <LivePollHost>
      <Suspense
        fallback={
          <div className="space-y-6" aria-busy="true">
            <div className="h-28 animate-pulse rounded-2xl border border-border bg-surface/60" />
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
              <div className="h-28 animate-pulse rounded-2xl border border-border bg-surface/50" />
              <div className="h-28 animate-pulse rounded-2xl border border-border bg-surface/50" />
              <div className="h-28 animate-pulse rounded-2xl border border-border bg-surface/50" />
              <div className="h-28 animate-pulse rounded-2xl border border-border bg-surface/50" />
            </div>
            <div className="h-72 animate-pulse rounded-2xl border border-border bg-surface/50" />
          </div>
        }
      >
        <SubmissionSections campaignId={campaignId} sha256={sha256} />
      </Suspense>
    </LivePollHost>
  );
}
