"use client";
import Link from "next/link";
import { BizPage, card, money, primary, quiet, useBiz, when } from "@/components/biz";

type H = { sales: number; revenue: number; todo: number; reviews: number; items: number; customers: number; allSales: number;
  bookings: { id: number; starts_at: string; staff: string | null; customer: string | null; service: string | null }[]; low: { name: string; stock: number }[] };

export default function Home() {
  const { data, error } = useBiz<H>("home");
  if (!data) return <BizPage active="home" title="Overview" hint="Loading…" error={error}>{null}</BizPage>;
  const fmt = (n: number) => money(n, data.settings.currency);
  const steps = [
    { done: data.items > 0, label: "Add what you sell", href: "/catalog" },
    { done: data.allSales > 0, label: "Record your first sale", href: "/pos" },
    { done: data.customers > 0, label: "Save a customer", href: "/customers" },
    { done: data.settings.booking_open, label: "Open online booking", href: "/business" },
    { done: data.reviews > 0, label: "Collect your first review", href: "/business" },
  ];
  const left = steps.filter((s) => !s.done).length;
  const stats = [
    { label: "Sales today", value: fmt(data.revenue), note: `${data.sales} ${data.sales === 1 ? "sale" : "sales"}`, href: "/reports" },
    { label: "Bookings today", value: String(data.bookings.length), note: "still to come or in progress", href: "/bookings" },
    { label: "Reviews waiting for you", value: String(data.todo), note: "to escalate or reply", href: "/inbox" },
  ];
  return (
    <BizPage active="home" title="Overview" hint={`Today at ${data.settings.business_name}.`} error={error}
      actions={data.role !== "viewer" && <Link href="/pos" className={primary}>New sale</Link>}>
      <section className="grid gap-3 sm:grid-cols-3">
        {stats.map((s) => (
          <Link key={s.label} href={s.href} className={`${card} hover:border-brand`}>
            <div className="text-xs text-muted">{s.label}</div><div className="mt-1 font-display text-3xl font-bold break-words">{s.value}</div><div className="text-xs text-muted">{s.note}</div>
          </Link>
        ))}
      </section>
      {left > 0 && (
        <section className={card}>
          <h2 className="font-bold">Set up your business · {steps.length - left} of {steps.length}</h2>
          <ul className="mt-2 grid gap-2 sm:grid-cols-2">
            {steps.map((s) => (
              <li key={s.label}><Link href={s.href} className={`flex min-h-11 items-center gap-2 rounded-xl border px-3 text-sm ${s.done ? "border-green-200 bg-green-50 text-muted" : "border-line hover:border-brand"}`}>
                <span aria-hidden="true">{s.done ? "✓" : "○"}</span><span className={s.done ? "line-through" : "font-medium"}>{s.label}</span></Link></li>
            ))}
          </ul>
        </section>
      )}
      <div className="grid gap-4 md:grid-cols-2">
        <section className={card}>
          <h2 className="font-bold">Today&apos;s bookings</h2>
          {data.bookings.length === 0 ? <p className="mt-2 text-sm text-muted">Nothing booked today. <Link href="/bookings" className="text-brand underline">Add a booking</Link></p> : (
            <ul className="mt-2 divide-y divide-line text-sm">{data.bookings.map((b) => <li key={b.id} className="py-2"><b>{when(b.starts_at, data.settings.timezone)}</b> · {b.customer ?? "No name"}{b.service && ` · ${b.service}`}{b.staff && ` · ${b.staff}`}</li>)}</ul>
          )}
        </section>
        <section className={card}>
          <h2 className="font-bold">Running low</h2>
          {data.low.length === 0 ? <p className="mt-2 text-sm text-muted">No tracked product is at 5 or fewer.</p> : (
            <ul className="mt-2 space-y-1 text-sm">{data.low.map((x) => <li key={x.name} className="flex justify-between gap-2"><span>{x.name}</span><b className="text-red-700">{x.stock} left</b></li>)}</ul>
          )}
          <Link href="/catalog" className={`${quiet} mt-3`}>Update stock</Link>
        </section>
      </div>
    </BizPage>
  );
}
