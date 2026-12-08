import Link from "next/link";
import { Logo } from "@/components/dashboard/logo";
import { SiteNav } from "@/components/dashboard/site-nav";
import type { HealthResponse, InfoResponse } from "@/lib/api/types";

export function SiteHeader({
  info,
  health,
}: {
  info: InfoResponse | null;
  health: HealthResponse | null;
}) {
  const networkLabel = info
    ? info.network === "finney"
      ? `Mainnet · SN${info.netuid}`
      : info.network === "test"
        ? `Testnet · SN${info.netuid}`
        : `Local · SN${info.netuid}`
    : null;

  return (
    <header className="sticky top-0 z-30 flex flex-wrap items-center justify-between gap-x-3 gap-y-2 border-b border-border bg-background/85 px-4 py-4 backdrop-blur-md sm:px-12 sm:py-5">
      <div className="flex shrink-0 items-center gap-4">
        <Link
          href="/dashboard"
          className="shrink-0 transition-opacity hover:opacity-90"
        >
          <Logo />
        </Link>
        {networkLabel ? (
          <span className="hidden items-center gap-2 border border-border px-2.5 py-0.5 font-mono text-caption uppercase tracking-caps text-secondary md:inline-flex">
            <span
              className={`size-1.5 ${health?.ok ? "bg-accent" : "bg-rust"}`}
              aria-hidden
            />
            {networkLabel}
            {info?.sdk_versions?.[0] ? ` · SDK ${info.sdk_versions[0]}` : ""}
          </span>
        ) : null}
      </div>

      <SiteNav />
    </header>
  );
}
