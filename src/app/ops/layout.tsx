import type { Metadata } from "next";
import Link from "next/link";
import { AppHeader } from "@/components/AppHeader";

export const metadata: Metadata = { title: "Operator panel", robots: { index: false } };

/** Layout only. Every page and API under /ops checks the operator itself, because a layout does not protect its pages. */
export default function OpsLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="mx-auto w-full max-w-5xl space-y-6 p-6">
      <AppHeader active="ops" />
      <nav className="flex gap-4 text-sm font-medium"><Link href="/ops/bugs" className="text-brand underline">Bug reports</Link><Link href="/ops/orders" className="text-brand underline">Rupiah orders</Link></nav>
      {children}
    </main>
  );
}
