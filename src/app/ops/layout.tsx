import type { Metadata } from "next";
import { OpsNav } from "@/components/OpsUi";

export const metadata: Metadata = { title: "Feedbaq Ops", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/** Layout only. Every page and API under /ops checks the operator itself, because a layout does not protect its pages. */
export default function OpsLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="mx-auto w-full max-w-6xl space-y-6 p-4 sm:p-6">
      <OpsNav />
      {children}
    </main>
  );
}
