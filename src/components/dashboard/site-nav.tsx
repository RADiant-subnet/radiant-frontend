"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { monoLinkClassName } from "@/components/ui/mono-link";

const NAV_LINKS = [
  { label: "Campaigns", href: "/dashboard", key: "campaigns" },
  { label: "Emissions", href: "/dashboard/emissions", key: "emissions" },
  {
    label: "GitHub",
    href: "https://github.com/RADiant-subnet",
    key: null,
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
    <nav
      aria-label="Primary"
      className="flex shrink-0 items-center justify-end gap-3.5 sm:gap-8"
    >
      {NAV_LINKS.map((link) => {
        const external = link.href.startsWith("http");
        const active = link.key ? isNavActive(pathname, link.key) : false;

        return (
          <Link
            key={link.label}
            href={link.href}
            aria-current={active ? "page" : undefined}
            {...(external
              ? { target: "_blank", rel: "noopener noreferrer" }
              : {})}
            className={monoLinkClassName(
              { tone: active ? "foreground" : "muted" },
              [
                "text-caption sm:text-body",
                external ? "hidden sm:inline" : "",
                active
                  ? "underline decoration-accent decoration-2 underline-offset-8"
                  : "",
              ]
                .filter(Boolean)
                .join(" ")
            )}
          >
            {link.label}
          </Link>
        );
      })}
    </nav>
  );
}
