import Link from "next/link";
import { Card, requireOps } from "@/components/OpsUi";
import { overview, system } from "@/lib/ops-data";

export const dynamic = "force-dynamic";

export default async function Ops() {
  const gate = await requireOps();
  if (gate) return gate;
  const { n, daily } = await overview();
  const max = Math.max(1, ...daily.map((d) => d.n));
  const todo = [[n.bugs, "new bug reports", "/ops/bugs"], [n.held, "payments on hold", "/ops/orders"], [n.broken, "sources failing", "/ops/connectors"], [n.stuck, "reviews waiting over a day", "/ops/workspaces"]].filter((t) => Number(t[0]) > 0);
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
        <dl className="mt-2 grid gap-2 text-sm sm:grid-cols-2">{Object.entries(system(n.dbsize)).map(([k, v]) => <div key={k} className="flex justify-between gap-3 border-b border-line py-1"><dt className="text-muted">{k}</dt><dd className="text-right font-semibold">{v}</dd></div>)}</dl>
      </section>
    </>
  );
}
