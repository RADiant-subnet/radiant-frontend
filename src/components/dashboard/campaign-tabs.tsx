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
    <nav aria-label="Campaign sections" className="border-b border-border">
      <ul className="-mb-px flex min-w-0 gap-px overflow-x-auto">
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
                className={`group flex h-11 items-center gap-2 border-b-2 px-4 font-mono text-caption uppercase tracking-caps transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent ${
                  isActive
                    ? "border-accent bg-accent-dim text-foreground"
                    : "border-transparent text-muted hover:border-border-strong hover:bg-border/20 hover:text-foreground"
                }`}
              >
                <Icon
                  className={`size-3.5 shrink-0 ${
                    isActive
                      ? "text-accent"
                      : "text-muted group-hover:text-secondary"
                  }`}
                  aria-hidden
                />
                {label}
                {typeof count === "number" ? (
                  <span
                    className={`tabular-nums ${
                      isActive ? "text-secondary" : "text-muted"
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
