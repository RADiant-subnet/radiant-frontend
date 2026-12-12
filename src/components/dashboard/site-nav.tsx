"use client";

import { ArrowUpRight, Flame, ScanSearch } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const PRIMARY_LINKS = [
  {
    label: "Campaigns",
    href: "/dashboard",
    key: "campaigns" as const,
    icon: ScanSearch,
  },
  {
    label: "Emissions",
    href: "/dashboard/emissions",
    key: "emissions" as const,
    icon: Flame,
  },
] as const;

function isNavActive(
  pathname: string,
  key: "campaigns" | "emissions"
): boolean {
  if (key === "emissions") {
    return (
      pathname === "/dashboard/emissions" ||
      pathname.startsWith("/dashboard/emissions/")
    );
  }
  return (
    pathname === "/dashboard" || pathname.startsWith("/dashboard/campaigns")
  );
}

export function SiteNav() {
  const pathname = usePathname() ?? "";

  return (
    <div className="flex shrink-0 items-center gap-2.5">
      <nav
        aria-label="Primary"
        className="flex items-center gap-1 rounded-full border border-border bg-surface/85 p-1 shadow-inner"
      >
        {PRIMARY_LINKS.map((link) => {
          const Icon = link.icon;
          const active = isNavActive(pathname, link.key);

          return (
            <Link
              key={link.key}
              href={link.href}
              aria-current={active ? "page" : undefined}
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-body-sm font-medium transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
                active
                  ? "bg-surface-elevated text-foreground shadow-xs ring-1 ring-border-strong"
                  : "text-muted hover:text-foreground"
              }`}
            >
              <Icon
                className={`size-3.5 shrink-0 ${
                  active ? "text-accent" : "text-muted"
                }`}
                aria-hidden
              />
              {link.label}
            </Link>
          );
        })}
      </nav>

      <Link
        href="https://github.com/RADiant-subnet/RADiant-subnet"
        target="_blank"
        rel="noopener noreferrer"
        className="hidden items-center gap-1 rounded-full border border-border bg-surface/60 px-3 py-1.5 text-body-sm font-medium text-muted transition-colors hover:border-border-strong hover:text-foreground sm:inline-flex"
      >
        GitHub
        <ArrowUpRight className="size-3.5" aria-hidden />
      </Link>
    </div>
  );
}
