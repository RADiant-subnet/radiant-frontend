import type { Metadata } from "next";
import { SiteHeader } from "@/components/dashboard/site-header";
import { getHealth, getInfo } from "@/lib/api/endpoints";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Dashboard",
  description:
    "Live RADiant chest X-ray campaigns, evaluation rounds, miner submissions, emissions, and audit evidence.",
};

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [info, health] = await Promise.all([
    getInfo().catch(() => null),
    getHealth().catch(() => null),
  ]);

  return (
    <div className="dashboard-shell bg-radiant-canvas flex min-h-screen min-w-0 flex-col">
      <SiteHeader info={info} health={health} />
      <main className="mx-auto w-full min-w-0 max-w-7xl flex-1 px-4 py-8 sm:px-8 sm:py-10 lg:px-10 lg:py-12">
        {children}
      </main>
      <footer className="mt-10 border-t border-border bg-surface-subtle/60">
        <div className="mx-auto flex w-full max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-5 text-caption text-muted sm:px-8 lg:px-10">
          <div className="flex items-center gap-2.5">
            <span
              className="inline-block size-1.5 rounded-full bg-gold"
              aria-hidden
            />
            <span className="font-medium text-secondary">RADiant Subnet</span>
            <span className="text-border-strong">·</span>
            <span>© {new Date().getFullYear()}</span>
          </div>
          <div className="flex items-center gap-3 text-caption text-muted">
            <span>
              Verifiable clinical chest X-ray classification on Bittensor
            </span>
            <span className="text-border-strong" aria-hidden>
              ·
            </span>
            <a
              href="/llms.txt"
              className="font-mono text-secondary underline decoration-border-strong underline-offset-4 transition-colors hover:text-accent hover:decoration-accent"
            >
              llms.txt
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
