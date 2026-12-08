import Link from "next/link";
import { Logo } from "@/components/dashboard/logo";
import { monoLinkClassName } from "@/components/ui/mono-link";
import type { HealthResponse, InfoResponse } from "@/lib/api/types";

const NAV_LINKS = [
  { label: "Campaigns", href: "/dashboard", key: "dashboard" },
  { label: "Emissions", href: "/dashboard/emissions", key: "emissions" },
  {
    label: "GitHub",
    href: "https://github.com/RADiant-subnet",
    key: null,
  },
] as const;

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
    <header className="sticky top-0 z-30 flex flex-wrap items-center justify-between gap-x-4 gap-y-3 border-b border-border bg-background/85 px-6 py-5 backdrop-blur-md sm:px-12">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <Link href="/dashboard" className="transition-opacity hover:opacity-90">
          <Logo />
        </Link>
        {networkLabel ? (
          <span className="inline-flex items-center gap-2 border border-border px-2.5 py-0.5 font-mono text-caption uppercase tracking-caps text-secondary">
            <span
              className={`size-1.5 ${
                health?.ok ? "bg-accent" : "bg-rust"
              }`}
              aria-hidden
            />
            {networkLabel}
            {info?.sdk_versions?.[0] ? ` · SDK ${info.sdk_versions[0]}` : ""}
          </span>
        ) : null}
      </div>

      <nav className="flex min-w-0 flex-wrap items-center justify-end gap-x-5 gap-y-2 sm:gap-8">
        {NAV_LINKS.map((link) => {
          const external = link.href.startsWith("http");
          return (
            <Link
              key={link.label}
              href={link.href}
              {...(external
                ? { target: "_blank", rel: "noopener noreferrer" }
                : {})}
              className={monoLinkClassName({ tone: "muted" })}
            >
              {link.label}
            </Link>
          );
        })}
      </nav>
    </header>
  );
}
