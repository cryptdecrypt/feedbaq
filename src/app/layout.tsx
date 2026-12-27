import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Instrument_Sans } from "next/font/google";
import { AssistantWidget } from "@/components/AssistantWidget";
import "./globals.css";

const display = Bricolage_Grotesque({ variable: "--font-bricolage", subsets: ["latin"], axes: ["opsz", "wdth"] });
const sans = Instrument_Sans({ variable: "--font-body", subsets: ["latin"] });

const SITE = process.env.APP_URL || "https://feedbaq.my.id";
const TITLE = "Feedbaq — AI review assistant, cashier and bookings for small businesses";

export const viewport: Viewport = { themeColor: "#ffffff", viewportFit: "cover" };

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: { default: TITLE, template: "%s · Feedbaq" },
  openGraph: { type: "website", siteName: "Feedbaq", title: TITLE, url: "/", description: "AI reads every customer review, flags the urgent ones and drafts your reply." },
  twitter: { card: "summary_large_image", title: TITLE, description: "AI reads every customer review, flags the urgent ones and drafts your reply." },
  description:
    "Feedbaq reads every customer review and assigns one clear action: escalate, reply, thank or ignore. Plans from $7/month. Start free.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${display.variable} ${sans.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">{children}<AssistantWidget /></body>
    </html>
  );
}
