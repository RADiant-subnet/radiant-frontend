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
    <header className="sticky top-0 z-30 border-b border-border bg-background/75 backdrop-blur-xl">
      <div className="mx-auto flex w-full max-w-7xl flex-wrap items-center justify-between gap-x-4 gap-y-2.5 px-4 py-3.5 sm:px-8 lg:px-10">
        <div className="flex shrink-0 items-center gap-3.5">
          <Link
            href="/dashboard"
            className="shrink-0 rounded-xl outline-none transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-accent"
          >
            <Logo />
          </Link>

          {networkLabel ? (
            <span className="hidden items-center gap-2 rounded-full border border-border bg-surface/80 px-3 py-1 text-caption font-medium text-secondary md:inline-flex">
              <span className="relative flex size-2" aria-hidden>
                {health?.ok ? (
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald/60" />
                ) : null}
                <span
                  className={`relative inline-flex size-2 rounded-full ${
                    health?.ok ? "bg-emerald" : "bg-rust"
                  }`}
                />
              </span>
              <span className="font-mono text-label">{networkLabel}</span>
              {info?.sdk_versions?.[0] ? (
                <>
                  <span className="text-border-strong" aria-hidden>
                    |
                  </span>
                  <span className="font-mono text-label text-muted">
                    SDK {info.sdk_versions[0]}
                  </span>
                </>
              ) : null}
            </span>
          ) : null}
        </div>

        <SiteNav />
      </div>
    </header>
  );
}
