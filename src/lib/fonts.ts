import { Azeret_Mono, Bricolage_Grotesque, Fraunces } from "next/font/google";

export const dashboardSans = Bricolage_Grotesque({
  subsets: ["latin"],
  variable: "--font-dashboard-sans",
  display: "swap",
});

export const dashboardSerif = Fraunces({
  subsets: ["latin"],
  style: ["normal", "italic"],
  variable: "--font-dashboard-serif",
  display: "swap",
});

export const dashboardMono = Azeret_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-dashboard-mono",
  display: "swap",
});

export const dashboardFontClassName = [
  dashboardSans.variable,
  dashboardSerif.variable,
  dashboardMono.variable,
].join(" ");
