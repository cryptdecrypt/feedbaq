import Link from "next/link";
import { sql } from "drizzle-orm";
import { Card, requireOps } from "@/components/OpsUi";
import { db } from "@/db";
import { ensureBiz } from "@/lib/biz";
import { enabledConnectors } from "@/lib/connectors";
import { mailConfigured } from "@/lib/mail";

export const dynamic = "force-dynamic";

export default async function Ops() {
  const gate = await requireOps();
  if (gate) return gate;
  await ensureBiz();
  const month = new Date().toISOString().slice(0, 7);
  // Counts only across workspaces: money in different currencies is never added together.
  const [n] = (await db.execute(sql`SELECT
    (SELECT count(*)::int FROM workspace) AS workspaces,
    (SELECT count(*)::int FROM workspace WHERE created_at > now() - interval '7 days') AS new7,
    (SELECT count(*)::int FROM app_user) AS users,
    (SELECT count(*)::int FROM workspace WHERE plan IN ('starter','pro','business')) AS paid,
    (SELECT count(*)::int FROM workspace WHERE paddle_status = 'active') AS subs,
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
  const max = Math.max(1, ...daily.map((d) => d.n));
  const todo = [[n.bugs, "new bug reports", "/ops/bugs"], [n.held, "payments on hold", "/ops/orders"], [n.broken, "sources failing", "/ops/connectors"], [n.stuck, "reviews waiting over a day", "/ops/workspaces"]].filter((t) => Number(t[0]) > 0);
  const system = [["Database size", n.dbsize], ["Email", mailConfigured ? "set up" : "not set up"], ["Card payments", process.env.PADDLE_ENV === "production" ? "live" : "test mode"], ["Rupiah payments", process.env.MIDTRANS_ENV === "production" ? "live" : "test mode"], ["Connectors on", enabledConnectors().join(", ") || "none"]];
  return (
    <>
      <h1 className="font-display text-3xl font-bold">Overview</h1>
      {todo.length > 0 && <p className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm font-semibold">Needs attention: {todo.map(([c, t, h], i) => <span key={String(t)}>{i > 0 && " · "}<Link className="underline" href={String(h)}>{c} {t}</Link></span>)}</p>}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Card title="Workspaces" value={n.workspaces} note={`+${n.new7} in 7 days`} href="/ops/workspaces" />
        <Card title="Users" value={n.users} href="/ops/workspaces" />
        <Card title="On a paid plan" value={n.paid} note={`${n.subs} card subscriptions, includes promo plans`} />
        <Card title="Rupiah received, 30 days" value={`Rp ${Number(n.rupiah).toLocaleString("id-ID")}`} note="Card payments are in the Paddle dashboard" href="/ops/orders" />
        <Card title="Reviews decided this month" value={n.decided} />
        <Card title="Reply drafts this month" value={n.drafts} />
        <Card title="Sales recorded, 30 days" value={n.sales} note="all customers' tills" />
        <Card title="Bookings, 30 days" value={n.bookings} />
      </div>
      <section>
        <h2 className="font-display text-xl font-bold">New workspaces, last 14 days</h2>
        <div className="mt-3 flex h-36 items-end gap-1.5 rounded-2xl border border-line bg-white p-3" role="img" aria-label={`New workspaces per day: ${daily.map((d) => d.n).join(", ")}`}>
          {daily.map((d) => <div key={d.day} className="flex flex-1 flex-col items-center justify-end gap-1"><span className="text-[10px] text-muted">{d.n}</span><div className="w-full rounded-sm bg-brand" style={{ height: `${Math.max(3, (d.n / max) * 80)}px` }} /><span className="text-[10px] text-muted">{d.day.slice(0, 2)}</span></div>)}
        </div>
      </section>
      <section className="rounded-2xl border border-line bg-white p-5">
        <h2 className="font-display text-xl font-bold">System</h2>
        <dl className="mt-2 grid gap-2 text-sm sm:grid-cols-2">{system.map(([k, v]) => <div key={k} className="flex justify-between gap-3 border-b border-line py-1"><dt className="text-muted">{k}</dt><dd className="text-right font-semibold">{v}</dd></div>)}</dl>
      </section>
    </>
  );
}
