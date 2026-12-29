import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Instrument_Sans } from "next/font/google";
import { AssistantWidget } from "@/components/AssistantWidget";
import { SITE } from "@/lib/site";
import "./globals.css";

const display = Bricolage_Grotesque({ variable: "--font-bricolage", subsets: ["latin"], axes: ["opsz", "wdth"] });
const sans = Instrument_Sans({ variable: "--font-body", subsets: ["latin"] });

const TITLE = "Feedbaq — Echora reviews, Kasora cashier, Crewora staff";

export const viewport: Viewport = { themeColor: "#ffffff", viewportFit: "cover" };

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: { default: TITLE, template: "%s · Feedbaq" },
  openGraph: { type: "website", siteName: "Feedbaq", title: TITLE, url: "/", description: "Three tools for your shop. Buy only the one you need." },
  twitter: { card: "summary_large_image", title: TITLE, description: "Three tools for your shop. Buy only the one you need." },
  description:
    "Echora decides what each review needs, Kasora takes bookings and sales, Crewora handles staff and pay. Buy one or all. Free plans, paid from $7/month.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${display.variable} ${sans.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">{children}<AssistantWidget /></body>
    </html>
  );
}
