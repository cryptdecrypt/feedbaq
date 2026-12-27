import { sql } from "drizzle-orm";
import { Table, requireOps, when } from "@/components/OpsUi";
import { db } from "@/db";
import { ensureBiz } from "@/lib/biz";

export const dynamic = "force-dynamic";
type W = { id: number; name: string; plan: string; legacy_free: boolean; created_at: string; owner: string | null; members: number; decided: number; sales: number; sources: number; last: string | null };

export default async function Workspaces() {
  const gate = await requireOps();
  if (gate) return gate;
  await ensureBiz();
  const month = new Date().toISOString().slice(0, 7);
  const list = (await db.execute(sql`SELECT w.id, w.name, w.plan, w.legacy_free, w.created_at,
    (SELECT email FROM app_user WHERE workspace_id = w.id AND role = 'admin' ORDER BY id LIMIT 1) AS owner,
    (SELECT count(*)::int FROM app_user WHERE workspace_id = w.id) AS members,
    coalesce((SELECT classified FROM usage WHERE workspace_id = w.id AND month = ${month}), 0)::int AS decided,
    (SELECT count(*)::int FROM biz_sale WHERE workspace_id = w.id AND created_at > now() - interval '30 days') AS sales,
    (SELECT count(*)::int FROM source_conn WHERE workspace_id = w.id) AS sources,
    greatest((SELECT max(created_at) FROM biz_sale WHERE workspace_id = w.id), (SELECT max(created_at) FROM feedback WHERE workspace_id = w.id)) AS last
    FROM workspace w ORDER BY w.id DESC LIMIT 500`)).rows as W[];
  return (
    <>
      <h1 className="font-display text-3xl font-bold">Customers</h1>
      <p className="text-sm text-muted">The newest 500 workspaces. Their reviews, customers and sales stay private to them: only counts are shown here.</p>
      <Table empty="No workspaces yet." head={["#", "Workspace", "Owner", "Plan", "Members", "Reviews this month", "Sales, 30 days", "Sources", "Joined", "Last activity"]}
        rows={list.map((w) => [w.id, w.name, w.owner ?? "-", <span key="p">{w.plan === "trial" || w.plan === "free" ? "Free" : w.plan}{w.plan === "trial" && w.legacy_free ? " (earlier limits)" : ""}</span>, w.members, w.decided, w.sales, w.sources, when(w.created_at), when(w.last)])} />
    </>
  );
}
