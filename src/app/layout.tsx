import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Instrument_Sans } from "next/font/google";
import { AssistantWidget } from "@/components/AssistantWidget";
import "./globals.css";

const display = Bricolage_Grotesque({ variable: "--font-bricolage", subsets: ["latin"], axes: ["opsz", "wdth"] });
const sans = Instrument_Sans({ variable: "--font-body", subsets: ["latin"] });

const SITE = process.env.APP_URL || "https://feedbaq.my.id";
const TITLE = "Feedbaq — All-in-one shop app with AI review decisions";

export const viewport: Viewport = { themeColor: "#ffffff", viewportFit: "cover" };

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: { default: TITLE, template: "%s · Feedbaq" },
  openGraph: { type: "website", siteName: "Feedbaq", title: TITLE, url: "/", description: "Cashier, bookings, staff and payroll, plus AI that decides what each review needs." },
  twitter: { card: "summary_large_image", title: TITLE, description: "Cashier, bookings, staff and payroll, plus AI that decides what each review needs." },
  description:
    "One app for your shop: cashier, bookings, staff and payroll, plus AI that decides what each review needs. Start free, plans from $7/month.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${display.variable} ${sans.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">{children}<AssistantWidget /></body>
    </html>
  );
}
