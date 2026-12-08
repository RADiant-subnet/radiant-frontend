import { Crown, Layers, Repeat2, ScrollText } from "lucide-react";
import Link from "next/link";
import type { DashboardIcon } from "@/components/dashboard/panel";
import { CAMPAIGN_TABS, type CampaignTab } from "@/lib/routes";

const TAB_META: Record<
  CampaignTab,
  { label: string; icon: DashboardIcon; hint: string }
> = {
  rounds: {
    label: "Rounds",
    icon: Repeat2,
    hint: "Evaluated cohorts and queue progress",
  },
  submissions: {
    label: "Submissions",
    icon: Layers,
    hint: "Miner solutions across gate and round states",
  },
  metadata: {
    label: "Manifest",
    icon: ScrollText,
    hint: "Pinned clinical labels, scoring curve, limits, and fees",
  },
  leaders: {
    label: "Leaders",
    icon: Crown,
    hint: "Current crown holder, score progress, and crown history",
  },
};

export function CampaignTabs({
  active,
  hrefFor,
  counts,
}: {
  active: CampaignTab;
  hrefFor: (tab: CampaignTab) => string;
  counts?: Partial<Record<CampaignTab, number | null>>;
}) {
  return (
    <nav aria-label="Campaign sections" className="overflow-x-auto pb-1">
      <ul className="inline-flex min-w-0 items-center gap-1 rounded-xl border border-border bg-surface-subtle/90 p-1">
        {CAMPAIGN_TABS.map((tab) => {
          const { label, icon: Icon, hint } = TAB_META[tab];
          const isActive = tab === active;
          const count = counts?.[tab];

          return (
            <li key={tab} className="shrink-0">
              <Link
                href={hrefFor(tab)}
                aria-current={isActive ? "page" : undefined}
                title={hint}
                scroll={false}
                className={`group inline-flex h-9 items-center gap-2 rounded-lg px-3.5 text-body-sm font-medium transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
                  isActive
                    ? "bg-surface-elevated text-foreground shadow-xs ring-1 ring-border-strong"
                    : "text-muted hover:bg-surface/60 hover:text-foreground"
                }`}
              >
                <Icon
                  className={`size-3.5 shrink-0 ${
                    isActive
                      ? tab === "leaders"
                        ? "text-gold"
                        : "text-accent"
                      : "text-muted group-hover:text-secondary"
                  }`}
                  aria-hidden
                />
                <span>{label}</span>
                {typeof count === "number" ? (
                  <span
                    className={`rounded-full px-1.5 py-0.5 font-mono text-label leading-none tabular-nums ${
                      isActive
                        ? "bg-accent-dim text-accent"
                        : "bg-surface text-muted"
                    }`}
                  >
                    {count}
                  </span>
                ) : null}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
