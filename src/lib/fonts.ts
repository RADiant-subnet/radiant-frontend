import { JetBrains_Mono, Plus_Jakarta_Sans } from "next/font/google";

export const dashboardSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-dashboard-sans",
  display: "swap",
});

export const dashboardMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-dashboard-mono",
  display: "swap",
});

export const dashboardFontClassName = [
  dashboardSans.variable,
  dashboardMono.variable,
].join(" ");
