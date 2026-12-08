import type { Metadata } from "next";
import { dashboardFontClassName } from "@/lib/fonts";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "RADiant Dashboard",
    template: "%s · RADiant",
  },
  description:
    "Public campaigns, rounds, submissions, emissions, and audit explorer for the RADiant Bittensor chest X-ray subnet.",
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
