import type { Metadata } from "next";
import Link from "next/link";
import { SiteHeader } from "@/components/SiteHeader";
import { ProCta } from "@/components/ProCta";
import { Sticker } from "@/components/Sticker";
import { TriageBoard } from "@/components/TriageBoard";

export const metadata: Metadata = {
  title: "Pro on all three products, free for 30 days",
  description: "Echora, Kasora and Crewora Pro free for 30 days, no card needed.",
};
const primary = "inline-flex rounded-full bg-brand px-7 py-3.5 text-base font-semibold text-white shadow-lg shadow-indigo-500/25 hover:bg-brand-dark";

export default function ProOffer() {
  return (
    <div className="mesh min-h-screen">
      <SiteHeader />
      <main className="mx-auto grid max-w-6xl items-center gap-12 px-6 pb-20 pt-12 lg:grid-cols-[1fr_1.1fr]">
        <div>
          <span className="rounded-full bg-brand-soft px-3 py-1 text-sm font-semibold text-brand">New user offer</span>
          <h1 className="mt-5 text-[clamp(2.6rem,6vw,4.6rem)] font-bold leading-[0.98]">Pro plan.<br />Free for 30 days.</h1>
          <p className="mt-5 max-w-md text-lg leading-relaxed text-muted">
            Connect your reviews once. Echora pulls new ones automatically, AI reads each one and tells you what to do, and you hear about urgent ones first. No card, no contract.
          </p>
          <ul className="mt-6 space-y-2 text-[15px]">
            {["AI analysis of up to 15,000 reviews a month", "Automatic scheduled pulls from Google Forms and Sheets, plus the API", "Urgent reviews sent to Telegram, Slack or Discord", "AI-drafted replies in the customer's language", "Kasora Pro (cashier and booking) and Crewora Pro (staff and pay) included", "After 30 days your workspace moves to the Free plan. Nothing is charged automatically."].map((t) => (
              <li key={t} className="flex gap-2"><span className="text-green-600">✓</span><span>{t}</span></li>
            ))}
          </ul>
          <div className="mt-8"><ProCta className={primary}>Claim free Pro</ProCta></div>
          <p className="mt-4 text-sm text-muted">No card needed. After 30 days your workspace moves to the Free plan. Limited to the first 500 workspaces. <Link href="/" className="underline">See how it works</Link></p>
        </div>
        <div className="relative">
          <Sticker className="-top-8 left-6 z-20" arrow="down-left">Sorted by AI</Sticker>
          <TriageBoard />
        </div>
      </main>
    </div>
  );
}
