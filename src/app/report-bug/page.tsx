import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { AppHeader } from "@/components/AppHeader";
import { BugForm } from "@/components/BugForm";
import { currentUser } from "@/lib/auth";
import { myBugs } from "@/lib/bugs";
import { HOSTED } from "@/lib/plans";
import { BUG, BUG_STATUS, CATEGORY, SEVERITIES, SEVERITY, type BugStatus, type Category, type Severity } from "@/lib/rewards";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Report a bug", robots: { index: false } };
const fmt = (d: string) => new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Jakarta" });
const num = (n: number) => n.toLocaleString("en-US");

export default async function ReportBug() {
  if (!HOSTED) notFound();
  const user = await currentUser();
  if (!user) redirect("/login");
  const mine = await myBugs(user.workspaceId, user.id);
  return (
    <main className="mx-auto w-full max-w-3xl space-y-6 p-6">
      <AppHeader active="bugs" />
      <div>
        <h1 className="font-display text-3xl font-bold">Report a bug</h1>
        <p className="mt-1 text-sm text-muted">Found something wrong in Feedbaq? Every report we confirm earns your workspace bonus decisions, which are used after your monthly limit.</p>
      </div>

      <section className="grid gap-3 sm:grid-cols-2">
        {SEVERITIES.map((s) => (
          <div key={s} className="rounded-2xl border border-line bg-white p-4 text-sm">
            <div className="font-semibold">{SEVERITY[s].label}: {num(SEVERITY[s].bonus)} bonus decisions</div>
            <p className="mt-1 text-muted">{SEVERITY[s].example}</p>
          </div>))}
      </section>

      <section className="rounded-2xl border border-line bg-white p-5 text-sm">
        <h2 className="font-semibold">Rules</h2>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-muted">
          <li>One reward per bug, for the first report. Bugs we already know count as duplicates.</li>
          <li>We decide the severity from the real impact. The reward is added only after we confirm the report.</li>
          <li>Rewards are only for bugs in Feedbaq. They never depend on reviews: not on their text, rating or number, and not on what you say about us.</li>
          <li>Do not open, change or keep other people&apos;s data. If you see it by accident, stop and report it.</li>
          <li>No load tests, denial of service, spam or automated scanning.</li>
          <li>Keep security problems private until we have fixed them.</li>
          <li>At most {BUG.perDay} reports in 24 hours and {num(BUG.yearCap)} bonus decisions in 365 days per workspace.</li>
        </ul>
        <p className="mt-2 text-muted">Ideas, and results where you disagree with the AI, are welcome by email but are not bugs. See the <Link href="/legal/terms" className="text-brand underline">Terms</Link>.</p>
      </section>

      <BugForm />

      <section className="rounded-2xl border border-line bg-white p-5 text-sm">
        <h2 className="font-semibold">Your reports</h2>
        {mine.length === 0 ? <p className="mt-2 text-muted">No reports yet.</p> : (
          <ul className="mt-2 divide-y divide-line">{mine.map((b) => (
            <li key={b.id} className="py-3">
              <p className="break-words font-medium">#{b.id} {b.title}</p>
              <p className="text-muted">{fmt(b.created_at)}, {CATEGORY[b.category as Category] ?? b.category}. Status: {BUG_STATUS[b.status as BugStatus] ?? b.status}</p>
              {b.status === "valid" && b.severity && <p className="text-emerald-700">{SEVERITY[b.severity as Severity]?.label ?? b.severity}: {b.reward ? `${num(b.reward)} bonus decisions added.` : "yearly reward limit reached."}</p>}
              {b.note && <p className="mt-1 whitespace-pre-wrap break-words">Our note: {b.note}</p>}
            </li>))}</ul>)}
      </section>
    </main>
  );
}
