"use client";
import { useState } from "react";
import Link from "next/link";
import { BizPage, amount, card, input, money, primary, quiet, useBiz } from "@/components/biz";
import { Skeleton } from "@/components/Mobile";

type R = { sales: number; revenue: number; cost: number; expenses: number; tax: number; service: number; owed: number; byBranch: { name: string; n: number; amount: number }[]; byStaff: { staff: string; n: number; amount: number }[]; shifts: { id: number; opened_at: string; closed_at: string; counted: number; expected: number; by: string | null }[]; daily: { day: string; revenue: number }[]; top: { name: string; qty: number; amount: number }[]; low: { name: string; stock: number }[]; byMethod: { method: string; n: number; amount: number }[]; expenseList: { id: number; label: string; amount: number; date: string }[] };
const today = () => new Date().toLocaleDateString("en-CA");

export default function Reports() {
  const [days, setDays] = useState(7);
  const { data, error, busy, act } = useBiz<R>(`report?days=${days}`);
  const [f, setF] = useState({ label: "", amount: "", date: today() });
  const fmt = (n: number) => money(n, data?.settings.currency ?? "USD");
  const max = Math.max(1, ...(data?.daily.map((d) => d.revenue) ?? []));
  async function add(e: React.FormEvent) {
    e.preventDefault();
    if (await act({ action: "expense.add", label: f.label, amount: Number(f.amount), date: f.date })) setF({ label: "", amount: "", date: today() });
  }
  return (
    <BizPage active="reports" title="Reports" hint="Sales, expenses and an estimate of profit." error={error}
      actions={<div className="flex flex-wrap gap-2">{data?.role === "admin" && !data.free && <a download className={quiet} href="/api/biz/export?kind=sales">Download sales (CSV)</a>}<select aria-label="Period" className={`${input} !w-auto`} value={days} onChange={(e) => setDays(Number(e.target.value))}><option value={1}>Today</option><option value={7}>Last 7 days</option><option value={30} disabled={data?.free}>Last 30 days</option><option value={365} disabled={data?.free}>Last 12 months</option></select></div>}>
      {!data && !error && <Skeleton />}
      {data && (
        <>
          {data.free && <p className="rounded-xl border border-line bg-brand-soft p-3 text-sm">The Free plan shows the last 7 days. Your older sales are kept. <Link href="/billing" className="font-semibold text-brand underline">Upgrade to see them and download your sales</Link>.</p>}
          <section className="snap-row grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[["Revenue", fmt(data.revenue)], ["Sales", String(data.sales)], ["Expenses", fmt(data.expenses)], ["Estimated profit", fmt(data.revenue - data.tax - data.cost - data.expenses)]].map(([l, v]) => (
              <div key={l} className={card}><div className="text-xs text-muted">{l}</div><div className="mt-1 font-display text-2xl font-bold break-words">{v}</div></div>
            ))}
          </section>
          <p className="text-xs text-muted">Estimated profit is revenue minus tax, the cost of items sold and recorded expenses. It is not an accounting statement.</p>
          {(data.tax > 0 || data.service > 0 || data.owed > 0) && (
            <p className="flex flex-wrap gap-4 text-sm">{data.tax > 0 && <span>Tax collected <b>{fmt(data.tax)}</b></span>}{data.service > 0 && <span>Service charges <b>{fmt(data.service)}</b></span>}{data.owed > 0 && <Link href="/customers" className="text-red-700">Customers still owe <b>{fmt(data.owed)}</b></Link>}</p>
          )}
          {data.sales === 0 && (
            <section className={`${card} p-6`}><h2 className="font-bold">No sales in this period yet</h2><p className="mt-1 text-sm text-muted">Sales recorded at the till appear here with a daily chart and payment totals.</p><Link href="/pos" className={`${primary} mt-3`}>Record a sale</Link></section>
          )}
          {data.byMethod.length > 0 && (
            <section className={card}>
              <h2 className="font-bold">Money by payment method</h2>
              <p className="text-xs text-muted">Sales by how they were paid. For the drawer itself, use the shift on the Point of sale page.</p>
              <ul className="mt-2 divide-y divide-line text-sm">{data.byMethod.map((m) => <li key={m.method} className="flex justify-between gap-2 py-2"><span>{({ cash: "Cash", qris: data.settings.currency === "IDR" ? "QRIS" : "QR", transfer: "Transfer", card: "Card", debt: "Pay later" } as Record<string, string>)[m.method] ?? m.method} · {m.n} {m.n === 1 ? "sale" : "sales"}</span><b>{fmt(m.amount)}</b></li>)}</ul>
            </section>
          )}
          {data.daily.length > 0 && (
            <section className={card}>
              <h2 className="font-bold">Revenue per day with sales</h2>
              <div className="mt-3 flex h-36 items-end gap-1 overflow-x-auto">
                {data.daily.map((d) => <div key={d.day} title={`${d.day}: ${fmt(d.revenue)}`} className="min-w-2 max-w-10 flex-1 rounded-t bg-brand" style={{ height: `${Math.max(4, (d.revenue / max) * 100)}%` }}><span className="sr-only">{d.day}: {fmt(d.revenue)}</span></div>)}
              </div>
              <div className="mt-1 flex justify-between text-xs text-muted"><span>{data.daily[0].day}</span><span>{data.daily.at(-1)!.day}</span></div>
            </section>
          )}
          <div className="grid gap-4 md:grid-cols-2">
            <section className={card}><h2 className="font-bold">Best sellers</h2>{data.top.length === 0 ? <p className="mt-2 text-sm text-muted">No sales in this period.</p> : <ul className="mt-2 space-y-1 text-sm">{data.top.map((t) => <li key={t.name} className="flex justify-between gap-2"><span>{t.name} × {t.qty}</span><b>{fmt(t.amount)}</b></li>)}</ul>}</section>
            <section className={card}><h2 className="font-bold">Low stock</h2>{data.low.length === 0 ? <p className="mt-2 text-sm text-muted">Nothing is running low.</p> : <ul className="mt-2 space-y-1 text-sm">{data.low.map((t) => <li key={t.name} className="flex justify-between gap-2"><span>{t.name}</span><b className="text-red-700">{t.stock} left</b></li>)}</ul>}</section>
          </div>
          {(data.byStaff.length > 0 || data.shifts.length > 0) && (
            <div className="grid gap-4 md:grid-cols-2">
              {data.byBranch.length > 0 && <section className={card}><h2 className="font-bold">Sales by branch</h2><ul className="mt-2 space-y-1 text-sm">{data.byBranch.map((x) => <li key={x.name} className="flex justify-between gap-2"><span>{x.name} · {x.n}</span><b>{fmt(x.amount)}</b></li>)}</ul></section>}
              {data.byStaff.length > 0 && <section className={card}><h2 className="font-bold">Sales by staff</h2><ul className="mt-2 space-y-1 text-sm">{data.byStaff.map((x) => <li key={x.staff} className="flex justify-between gap-2"><span>{x.staff} · {x.n}</span><b>{fmt(x.amount)}</b></li>)}</ul></section>}
              {data.shifts.length > 0 && <section className={card}><h2 className="font-bold">Closed shifts</h2><ul className="mt-2 divide-y divide-line text-sm">{data.shifts.map((x) => { const d = x.counted - x.expected; return <li key={x.id} className="flex justify-between gap-2 py-1"><span>{new Date(x.closed_at).toLocaleDateString("en-GB", { timeZone: data.settings.timezone, day: "numeric", month: "short" })}{x.by ? ` · ${x.by}` : ""} · counted {fmt(x.counted)}</span><b className={d === 0 ? "text-green-700" : "text-red-700"}>{d === 0 ? "matches" : `${d > 0 ? "over" : "short"} ${fmt(Math.abs(d))}`}</b></li>; })}</ul></section>}
            </div>
          )}
          <section className={card}>
            <h2 className="font-bold">Expenses</h2>
            {data.role === "admin" && (
              <form onSubmit={add} className="mt-2 grid gap-2 sm:grid-cols-[2fr_1fr_1fr_auto]">
                <input required maxLength={80} placeholder="What for? e.g. rent" aria-label="Expense description" className={input} value={f.label} onChange={(e) => setF({ ...f, label: e.target.value })} />
                <input required inputMode="numeric" placeholder="Amount" aria-label="Amount" className={input} value={f.amount} onChange={(e) => setF({ ...f, amount: amount(e.target.value, data.settings.currency) })} />
                <input required type="date" aria-label="Date" className={input} value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} />
                <button className={primary} disabled={busy}>Add</button>
              </form>
            )}
            <ul className="mt-2 divide-y divide-line text-sm">
              {data.expenseList.map((x) => <li key={x.id} className="flex items-center gap-2 py-1"><span className="text-muted">{x.date}</span><span className="grow">{x.label}</span><b>{fmt(x.amount)}</b>{data.role === "admin" && <button className="min-h-11 px-2 text-xs text-red-700" onClick={() => { if (confirm(`Delete expense "${x.label}"?`)) act({ action: "expense.delete", id: x.id }); }}>Delete</button>}</li>)}
            </ul>
          </section>
        </>
      )}
    </BizPage>
  );
}
