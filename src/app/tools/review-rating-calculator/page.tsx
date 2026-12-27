import type { Metadata } from "next";
import Link from "next/link";
import { SiteHeader } from "@/components/SiteHeader";
import { Calculator } from "./Calculator";

export const metadata: Metadata = { title: "Review rating calculator", description: "Find out how many 5-star reviews you need to reach the average rating you want. Free, no sign-up." };

export default function Page() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto max-w-2xl px-6 py-16">
        <h1 className="text-4xl font-bold leading-[1.1] md:text-5xl">How many 5-star reviews do you need?</h1>
        <p className="mt-4 text-muted">Enter your current average and review count. Nothing you type leaves your browser.</p>
        <Calculator />
        <p className="mt-6 text-sm text-muted">This is a plain average of star ratings. Review sites may round or weigh reviews differently. Ask every customer for a review, not only the happy ones.</p>
        <p className="mt-10">Feedbaq reads the reviews you already have and shows which need you first. <Link href="/signup" className="link font-semibold text-brand">Start free</Link></p>
      </main>
    </>
  );
}
