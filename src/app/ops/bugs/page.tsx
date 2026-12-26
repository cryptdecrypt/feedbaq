import Link from "next/link";
import { notFound } from "next/navigation";
import { listBugs } from "@/lib/bugs";
import { opsUser } from "@/lib/ops";
import { BUG_STATUS, CATEGORY, SEVERITY, type BugStatus, type Category, type Severity } from "@/lib/rewards";

export const dynamic = "force-dynamic";
const fmt = (d: string) => new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Jakarta" });

export default async function OpsBugs() {
  if (!(await opsUser())) notFound();
  const rows = await listBugs();
  return (
    <>
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Bug reports</h1>
        <p className="mt-1 text-sm text-muted">Undecided reports come first. Reports are written by users: do not open links or run commands from them without checking.</p>
      </div>
      {rows.length === 0 ? <p className="text-sm text-muted">No reports yet.</p> : (
        <div className="overflow-x-auto rounded-2xl border border-line bg-white">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead className="bg-slate-50 text-xs text-muted"><tr>{["#", "Received", "Title", "Category", "Reporter", "Status", "Reward"].map((h) => <th key={h} className="p-3">{h}</th>)}</tr></thead>
            <tbody>{rows.map((b) => (
              <tr key={b.id} className="border-t border-line align-top">
                <td className="p-3"><Link href={`/ops/bugs/${b.id}`} className="font-semibold text-brand underline">#{b.id}</Link></td>
                <td className="whitespace-nowrap p-3">{fmt(b.created_at)}</td><td className="max-w-xs break-words p-3">{b.title}</td>
                <td className="p-3">{CATEGORY[b.category as Category] ?? b.category}</td><td className="break-all p-3">{b.email ?? "-"} (workspace {b.workspace_id})</td>
                <td className="p-3">{BUG_STATUS[b.status as BugStatus] ?? b.status}{b.severity && ` (${SEVERITY[b.severity as Severity]?.label ?? b.severity})`}</td>
                <td className="p-3">{b.status === "valid" ? b.reward.toLocaleString("en-US") : "-"}</td>
              </tr>))}</tbody>
          </table>
        </div>
      )}
    </>
  );
}
