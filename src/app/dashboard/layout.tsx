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
    <div className="dashboard-shell bg-blueprint flex min-h-screen min-w-0 flex-col bg-background">
      <SiteHeader info={info} health={health} />
      <main className="mx-auto w-full min-w-0 max-w-7xl flex-1 px-6 py-12 sm:px-12 sm:py-16">
        {children}
      </main>
      <footer className="border-t border-border">
        <div className="mx-auto flex w-full max-w-7xl items-center justify-between px-6 py-5 sm:px-12">
          <p className="font-mono text-body uppercase tracking-caps text-muted">
            © {new Date().getFullYear()} RADiant Subnet
          </p>
          <p className="hidden font-mono text-body uppercase tracking-caps text-muted sm:block">
            Verifiable chest X-ray classification on Bittensor
          </p>
        </div>
      </footer>
    </div>
  );
}
