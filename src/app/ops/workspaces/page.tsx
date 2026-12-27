import Link from "next/link";
import { Table, requireOps, when } from "@/components/OpsUi";
import { customers, planName } from "@/lib/ops-data";

export const dynamic = "force-dynamic";
export default async function Workspaces() {
  const gate = await requireOps();
  if (gate) return gate;
  const list = await customers();
  return (
    <>
      <h1 className="font-display text-3xl font-bold">Customers</h1>
      <p className="text-sm text-muted">The newest 500 workspaces. Their reviews, customers and sales stay private to them: only counts are shown here.</p>
      <Table empty="No workspaces yet." head={["#", "Workspace", "Owner", "Plan", "Members", "Reviews this month", "Sales, 30 days", "Sources", "Joined", "Last activity"]}
        rows={list.map((w) => [w.id, <Link key="n" className="text-brand underline" href={`/ops/workspaces/${w.id}`}>{w.name}</Link>, w.owner ?? "-", planName(w), w.members, w.decided, w.sales, w.sources, when(w.created_at), when(w.last)])} />
    </>
  );
}
