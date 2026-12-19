import type { Metadata } from "next";
import { Bricolage_Grotesque, Instrument_Sans } from "next/font/google";
import "./globals.css";

const display = Bricolage_Grotesque({ variable: "--font-bricolage", subsets: ["latin"], axes: ["opsz", "wdth"] });
const sans = Instrument_Sans({ variable: "--font-body", subsets: ["latin"] });

const SITE = process.env.APP_URL || "https://feedbaq.my.id";
const TITLE = "Feedbaq — every review decided: escalate, reply, thank or ignore";

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: { default: TITLE, template: "%s · Feedbaq" },
  openGraph: { type: "website", siteName: "Feedbaq", title: TITLE, url: "/", description: "One clear action for every customer review: escalate, reply, thank or ignore." },
  twitter: { card: "summary_large_image", title: TITLE, description: "One clear action for every customer review: escalate, reply, thank or ignore." },
  description:
    "Feedbaq reads every customer review and assigns one clear action: escalate, reply, thank or ignore. Plans from $7/month. Free to self-host.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${display.variable} ${sans.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
