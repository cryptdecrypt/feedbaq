import { sql } from "drizzle-orm";
import { db } from "@/db";
import { ensureBiz } from "@/lib/biz";
import { enabledConnectors } from "@/lib/connectors";
import { mailConfigured } from "@/lib/mail";

/** Read-only operator views across workspaces, shared by the dashboard pages and the agent API. */
export async function overview() {
  await ensureBiz();
  const month = new Date().toISOString().slice(0, 7);
  // Counts only across workspaces: money in different currencies is never added together.
  const [n] = (await db.execute(sql`SELECT
    (SELECT count(*)::int FROM workspace) AS workspaces,
    (SELECT count(*)::int FROM workspace WHERE created_at > now() - interval '7 days') AS new7,
    (SELECT count(*)::int FROM app_user) AS users,
    (SELECT count(DISTINCT workspace_id)::int FROM product_plan WHERE plan IN ('starter','pro','business')) AS paid,
    (SELECT count(DISTINCT paddle_sub_id)::int FROM product_plan WHERE paddle_status = 'active') AS subs,
    (SELECT coalesce(sum(classified),0)::int FROM usage WHERE month = ${month}) AS decided,
    (SELECT coalesce(sum(drafts),0)::int FROM usage WHERE month = ${month}) AS drafts,
    (SELECT count(*)::int FROM biz_sale WHERE created_at > now() - interval '30 days' AND voided_at IS NULL) AS sales,
    (SELECT count(*)::int FROM biz_booking WHERE created_at > now() - interval '30 days') AS bookings,
    (SELECT coalesce(sum(amount),0)::float8 FROM payment_order WHERE fulfilled_at > now() - interval '30 days' AND status <> 'refunded') AS rupiah,
    (SELECT count(*)::int FROM bug_report WHERE status = 'new') AS bugs,
    (SELECT count(*)::int FROM payment_order WHERE hold_reason IS NOT NULL) AS held,
    (SELECT count(*)::int FROM source_conn WHERE last_status = 'error') AS broken,
    (SELECT count(*)::int FROM feedback WHERE status = 'pending' AND created_at < now() - interval '1 day') AS stuck,
    pg_size_pretty(pg_database_size(current_database())) AS dbsize`)).rows as Record<string, number & string>[];
  const daily = (await db.execute(sql`SELECT to_char(d, 'DD Mon') AS day, (SELECT count(*)::int FROM workspace WHERE created_at::date = d::date) AS n
    FROM generate_series(current_date - 13, current_date, interval '1 day') d ORDER BY d`)).rows as { day: string; n: number }[];
  return { n, daily };
}

export const system = (dbsize: string) => ({
  "Database size": dbsize, Email: mailConfigured ? "set up" : "not set up",
  "Card payments": process.env.PADDLE_ENV === "production" ? "live" : "test mode",
  "Rupiah payments": process.env.MIDTRANS_ENV === "production" ? "live" : "test mode",
  "Connectors on": enabledConnectors().join(", ") || "none",
});

export type Customer = { id: number; name: string; plan: string | null; created_at: string; owner: string | null; members: number; decided: number; sales: number; sources: number; last: string | null };
export async function customers(id?: number): Promise<Customer[]> {
  await ensureBiz();
  const month = new Date().toISOString().slice(0, 7);
  return (await db.execute(sql`SELECT w.id, w.name, w.created_at,
    (SELECT string_agg(initcap(product) || ' ' || plan, ', ' ORDER BY product) FROM product_plan WHERE workspace_id = w.id AND plan <> 'trial') AS plan,
    (SELECT email FROM app_user WHERE workspace_id = w.id AND role = 'admin' ORDER BY id LIMIT 1) AS owner,
    (SELECT count(*)::int FROM app_user WHERE workspace_id = w.id) AS members,
    coalesce((SELECT classified FROM usage WHERE workspace_id = w.id AND month = ${month}), 0)::int AS decided,
    (SELECT count(*)::int FROM biz_sale WHERE workspace_id = w.id AND created_at > now() - interval '30 days') AS sales,
    (SELECT count(*)::int FROM source_conn WHERE workspace_id = w.id) AS sources,
    greatest((SELECT max(created_at) FROM biz_sale WHERE workspace_id = w.id), (SELECT max(created_at) FROM feedback WHERE workspace_id = w.id)) AS last
    FROM workspace w ${id ? sql`WHERE w.id = ${id}` : sql``} ORDER BY w.id DESC LIMIT 500`)).rows as unknown as Customer[];
}
export const planName = (w: Pick<Customer, "plan">) => w.plan ?? "Free";

export type Source = { id: number; workspace_id: number; workspace: string; type: string; name: string; enabled: boolean; last_status: string | null; last_error: string | null; last_run_at: string | null; total_new: number };
export async function sources(workspaceId?: number): Promise<Source[]> {
  return (await db.execute(sql`SELECT s.id, s.workspace_id, w.name AS workspace, s.type, s.name, s.enabled, s.last_status, s.last_error, s.last_run_at, s.total_new
    FROM source_conn s JOIN workspace w ON w.id = s.workspace_id ${workspaceId ? sql`WHERE w.id = ${workspaceId}` : sql``}
    ORDER BY (s.last_status = 'error') DESC NULLS LAST, s.id DESC LIMIT 500`)).rows as unknown as Source[];
}

export async function orders() {
  return (await db.execute(sql`SELECT id, workspace_id, product, plan, cycle, amount, status, hold_reason, created_at, paid_at, fulfilled_at FROM payment_order ORDER BY created_at DESC LIMIT 200`)).rows;
}

export async function members(workspaceId: number) {
  return (await db.execute(sql`SELECT id, email, name, role, created_at FROM app_user WHERE workspace_id = ${workspaceId} ORDER BY id`)).rows as { id: number; email: string; name: string; role: string; created_at: string }[];
}
export async function internalNote(workspaceId: number): Promise<string> {
  const r = (await db.execute(sql`SELECT note FROM ops_note WHERE workspace_id = ${workspaceId}`)).rows[0] as { note: string } | undefined;
  return r?.note ?? "";
}
