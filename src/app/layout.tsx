import type { Metadata } from "next";
import { getSiteBaseUrl } from "@/lib/api/config";
import { dashboardFontClassName } from "@/lib/fonts";
import "./globals.css";

function resolveMetadataBase(): URL | undefined {
  try {
    return new URL(getSiteBaseUrl());
  } catch {
    return undefined;
  }
}

export const metadata: Metadata = {
  metadataBase: resolveMetadataBase(),
  title: {
    default: "RADiant Dashboard",
    template: "%s · RADiant",
  },
  description:
    "Public campaigns, rounds, submissions, emissions, and audit explorer for the RADiant Bittensor chest X-ray subnet.",
  alternates: {
    types: {
      "text/plain": "/llms.txt",
    },
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={`dark ${dashboardFontClassName}`}>
      <body className="min-h-screen bg-background text-foreground antialiased">
        {children}
      </body>
    </html>
  );
}
