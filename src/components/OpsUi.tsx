import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { Logo } from "@/components/Logo";
import { currentUser } from "@/lib/auth";
import { isOps } from "@/lib/ops";

const NAV = [["/ops", "Overview"], ["/ops/workspaces", "Customers"], ["/ops/connectors", "Connectors"], ["/ops/agents", "AI agents"], ["/ops/bugs", "Bug reports"], ["/ops/orders", "Rupiah orders"]];
export const when = (d: string | Date | null) => (d ? new Date(d).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Jakarta" }) : "-");

export function OpsNav() {
  const app = process.env.DASHBOARD_URL ?? "";
  return (
    <header className="flex flex-wrap items-center gap-x-6 gap-y-2 border-b border-line pb-3">
      <Link href="/ops" className="flex items-center gap-2"><Logo size={26} /><span className="rounded-full bg-[var(--ink)] px-2 py-0.5 text-xs font-bold text-white">Ops</span></Link>
      <nav aria-label="Operator menu" className="flex flex-wrap gap-1 text-sm font-semibold">
        {NAV.map(([h, t]) => <Link key={h} href={h} className="inline-flex min-h-11 items-center rounded-full px-3 hover:bg-brand-soft hover:text-brand">{t}</Link>)}
      </nav>
      <a href={`${app}/inbox`} className="ml-auto inline-flex min-h-11 items-center text-sm text-muted hover:text-brand">Open the app →</a>
    </header>
  );
}

/** Each page under /ops calls this itself: signed out gets a way in, anyone who is not an operator gets a 404. */
export async function requireOps(): Promise<ReactNode | null> {
  const u = await currentUser();
  if (isOps(u)) return null;
  if (u) notFound();
  return <p className="text-sm">Please <a className="font-semibold text-brand underline" href={`${process.env.DASHBOARD_URL ?? ""}/login`}>sign in</a> with the operator account, then reload this page.</p>;
}

export const Card = ({ title, value, note, href, warn }: { title: string; value: string | number; note?: string; href?: string; warn?: boolean }) => {
  const body = <div className={`h-full rounded-2xl border p-4 ${warn ? "border-amber-300 bg-amber-50" : "border-line bg-white"}`}><div className="text-xs text-muted">{title}</div><div className="mt-1 font-display text-3xl font-bold break-words">{value}</div>{note && <div className="mt-1 text-xs text-muted">{note}</div>}</div>;
  return href ? <Link href={href} className="block hover:-translate-y-0.5">{body}</Link> : body;
};

export function Table({ head, rows, empty }: { head: string[]; rows: ReactNode[][]; empty: string }) {
  if (!rows.length) return <p className="rounded-2xl border border-line bg-white p-5 text-sm text-muted">{empty}</p>;
  return (
    <div className="overflow-x-auto rounded-2xl border border-line bg-white">
      <table className="w-full min-w-[42rem] text-left text-sm">
        <thead className="bg-slate-50 text-xs text-muted"><tr>{head.map((h) => <th key={h} className="p-3">{h}</th>)}</tr></thead>
        <tbody>{rows.map((r, i) => <tr key={i} className="border-t border-line align-top">{r.map((c, j) => <td key={j} className="p-3">{c}</td>)}</tr>)}</tbody>
      </table>
    </div>
  );
}
