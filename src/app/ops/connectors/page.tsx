import { sql } from "drizzle-orm";
import { Table, requireOps, when } from "@/components/OpsUi";
import { db, ensureSchema } from "@/db";

export const dynamic = "force-dynamic";
type S = { id: number; workspace: string; type: string; name: string; enabled: boolean; last_status: string | null; last_error: string | null; last_run_at: string | null; total_new: number };
const TYPE: Record<string, string> = { feed_url: "Sheet or CSV link", appstore_connect: "App Store", google_play: "Google Play", trustpilot: "Trustpilot", woocommerce: "WooCommerce" };

export default async function Connectors() {
  const gate = await requireOps();
  if (gate) return gate;
  await ensureSchema();
  const list = (await db.execute(sql`SELECT s.id, w.name AS workspace, s.type, s.name, s.enabled, s.last_status, s.last_error, s.last_run_at, s.total_new
    FROM source_conn s JOIN workspace w ON w.id = s.workspace_id ORDER BY (s.last_status = 'error') DESC NULLS LAST, s.id DESC LIMIT 500`)).rows as S[];
  const votes = (await db.execute(sql`SELECT connector, count(*)::int AS n FROM connector_vote GROUP BY connector ORDER BY n DESC`)).rows as { connector: string; n: number }[];
  return (
    <>
      <h1 className="font-display text-3xl font-bold">Connectors</h1>
      <Table empty="No source has been connected yet." head={["Workspace", "Type", "Name", "State", "Reviews pulled", "Last run", "Error"]}
        rows={list.map((s) => [s.workspace, TYPE[s.type] ?? s.type, s.name, <span key="s" className={s.last_status === "error" ? "font-semibold text-red-700" : ""}>{!s.enabled ? "Stopped" : s.last_status === "error" ? "Failing" : "OK"}</span>, s.total_new, when(s.last_run_at), s.last_error ?? "-"])} />
      <h2 className="font-display text-xl font-bold">What customers asked for</h2>
      <Table empty="No requests yet." head={["Connector", "Votes"]} rows={votes.map((v) => [v.connector, v.n])} />
    </>
  );
}
