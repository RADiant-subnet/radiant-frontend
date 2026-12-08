import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { BackLink } from "@/components/dashboard/back-link";
import {
  LivePoll,
  LivePollHost,
  ROUND_POLL_INTERVAL_MS,
} from "@/components/dashboard/live-poll";
import {
  RoundMetadata,
  RoundStats,
  RoundTitle,
  RoundVoidNotice,
} from "@/components/dashboard/round-detail";
import { RoundEntries } from "@/components/dashboard/round-entries";
import { SectionUnavailable } from "@/components/dashboard/section-unavailable";
import {
  getCampaign,
  getInfo,
  getRoundByOrdinal,
} from "@/lib/api/endpoints";
import { isNotFound, isUnavailable } from "@/lib/api/errors";
import { isLiveRound } from "@/lib/api/types";
import { campaignHref, parseRoundOrdinal } from "@/lib/routes";

type PageProps = {
  params: Promise<{ id: string; ordinal: string }>;
};

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { ordinal: raw } = await params;
  const ordinal = parseRoundOrdinal(raw);
  return {
    title: ordinal === null ? "Round" : `Round ${ordinal}`,
    description:
      "Ranked contenders, quality/speed/cost scores, and audit link for one RADiant evaluation round.",
  };
}

async function RoundSections({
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
      <div className="space-y-8">
        <LivePoll enabled />
        <div className="flex items-start gap-4">
          <BackLink
            href={campaignHref(campaignId)}
            label="Back to campaign"
          />
          <h1 className="font-mono text-display-section text-foreground">
            Round {ordinal}
          </h1>
        </div>
        <SectionUnavailable
          message={
            isUnavailable(error)
              ? "This round is temporarily unavailable (validator API unreachable)."
              : "Could not load this round."
          }
        />
      </div>
    );
  }

  const [campaign, info] = await Promise.all([
    getCampaign(campaignId).catch(() => null),
    getInfo().catch(() => null),
  ]);
  const now = new Date().toISOString();

  return (
    <div className="space-y-8">
      <LivePoll enabled={isLiveRound(round.status)} />

      <div className="flex items-start gap-4">
        <BackLink href={campaignHref(campaignId)} label="Back to campaign" />
        <RoundTitle round={round} campaign={campaign} />
      </div>

      {round.status === "void" ? <RoundVoidNotice round={round} /> : null}

      <RoundStats round={round} now={now} />

      <div className="grid gap-8 xl:grid-cols-[minmax(0,1fr)_18rem] xl:items-start">
        <div className="min-w-0">
          <RoundEntries round={round} />
        </div>
        <RoundMetadata round={round} network={info?.network ?? "test"} />
      </div>
    </div>
  );
}

export default async function RoundPage({ params }: PageProps) {
  const { id: campaignId, ordinal: rawOrdinal } = await params;
  const ordinal = parseRoundOrdinal(rawOrdinal);
  if (ordinal === null) notFound();

  return (
    <LivePollHost intervalMs={ROUND_POLL_INTERVAL_MS}>
      <Suspense
        fallback={
          <div className="space-y-8" aria-busy="true">
            <div className="h-10 w-64 animate-pulse bg-border/40" />
            <div className="h-28 animate-pulse border border-border bg-border/10" />
            <div className="h-72 animate-pulse border border-border bg-border/10" />
          </div>
        }
      >
        <RoundSections campaignId={campaignId} ordinal={ordinal} />
      </Suspense>
    </LivePollHost>
  );
}
