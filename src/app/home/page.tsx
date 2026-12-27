"use client";
import Link from "next/link";
import { BizPage, card, money, primary, quiet, useBiz, when } from "@/components/biz";
import type { Overview } from "@/lib/overview";
import { Skeleton } from "@/components/Mobile";

type H = Overview & { sales: number; revenue: number; todo: number; reviews: number; items: number; customers: number; allSales: number;
  bookings: { id: number; starts_at: string; staff: string | null; customer: string | null; service: string | null }[]; low: { name: string; stock: number }[] };

/** "+12% vs yesterday". Says nothing when there is no earlier number to compare with. */
function change(now: number, then: number, than: string) {
  if (!then) return null;
  const p = Math.round(((now - then) / then) * 100);
  return p === 0 ? `same as ${than}` : `${p > 0 ? "▲" : "▼"} ${Math.abs(p)}% vs ${than}`;
}
const weekday = (day: string) => new Date(`${day}T00:00:00Z`).toLocaleDateString("en-US", { weekday: "short", timeZone: "UTC" });

export default function Home() {
  const { data, error } = useBiz<H>("home");
  if (!data) return <BizPage active="home" title="Overview" hint="Loading…" error={error}>{error ? null : <Skeleton />}</BizPage>;
  const fmt = (n: number) => money(n, data.settings.currency);
  const steps = [
    { done: data.items > 0, label: "Add what you sell", href: "/catalog" },
    { done: data.allSales > 0, label: "Record your first sale", href: "/pos" },
    { done: data.customers > 0, label: "Save a customer", href: "/customers" },
    { done: data.settings.booking_open, label: "Open online booking", href: "/business" },
    { done: data.reviews > 0, label: "Collect your first review", href: "/business" },
    { done: data.connected, label: "Connect a review source", href: "/connectors" },
    { done: data.alerts, label: "Get urgent reviews on your phone", href: "/integrations" },
    { done: !!data.settings.google_review_url, label: "Add your Google review link", href: "/business" },
  ];
  const left = steps.filter((s) => !s.done).length;
  const r = data.review;
  const rating = r.rating == null ? null : r.rating.toFixed(1);
  const ratingNote = r.rating == null ? "no star ratings in 30 days"
    : r.prevRating == null ? "last 30 days" : `${r.rating - r.prevRating >= 0 ? "▲" : "▼"} ${Math.abs(r.rating - r.prevRating).toFixed(1)} vs the 30 days before`;
  const stats = [
    { label: "Sales today", value: fmt(data.revenue), note: change(data.revenue, data.yesterday, "yesterday") ?? `${data.sales} ${data.sales === 1 ? "sale" : "sales"}`, href: "/reports" },
    { label: "Bookings today", value: String(data.bookings.length), note: "still to come or in progress", href: "/bookings" },
    { label: "Reviews waiting for you", value: String(data.todo), note: "to escalate or reply", href: "/inbox" },
    { label: "Average rating", value: rating ? `${rating} ★` : "–", note: ratingNote, href: "/inbox" },
  ];
  const top = Math.max(...data.week.map((d) => d.total), 0);
  const weekTotal = data.week.reduce((a, d) => a + d.total, 0);
  const none = (text: string, href: string, action: string) => <p className="mt-2 text-sm text-muted">{text} <Link href={href} className="text-brand underline">{action}</Link></p>;
  return (
    <BizPage active="home" title="Overview" hint={`Today at ${data.settings.business_name}.`} error={error}
      actions={data.role !== "viewer" && <Link href="/pos" className={primary}>New sale</Link>}>
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.map((s) => (
          <Link key={s.label} href={s.href} className={`${card} hover:border-brand`}>
            <div className="text-xs text-muted">{s.label}</div><div className="mt-1 break-words font-display text-2xl font-bold sm:text-3xl">{s.value}</div><div className="text-xs text-muted">{s.note}</div>
          </Link>
        ))}
      </section>

      {data.attention.length > 0 && (
        <section className={card}>
          <div className="flex items-baseline justify-between gap-2"><h2 className="font-bold">Needs you now</h2><Link href="/inbox" className="text-sm text-brand underline">Open inbox</Link></div>
          <ul className="mt-2 divide-y divide-line">
            {data.attention.map((a) => (
              <li key={a.id} className="flex items-start gap-3 py-2 text-sm">
                <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold ${a.decision === "escalate" ? "bg-red-100 text-red-800" : "bg-amber-100 text-amber-800"}`}>{a.decision === "escalate" ? "Escalate now" : "Reply"}</span>
                <span className="min-w-0 break-words">{a.text}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        <section className={card}>
          <h2 className="font-bold">Sales, last 7 days</h2>
          {weekTotal === 0 ? none("No sales in the last 7 days.", "/pos", "Record a sale") : (
            <>
              <p className="text-sm text-muted">{fmt(weekTotal)} in total</p>
              <ul className="mt-3 flex h-36 items-stretch gap-2">
                {data.week.map((d) => (
                  <li key={d.day} className="group relative flex min-w-0 flex-1 flex-col items-center gap-1" tabIndex={0} aria-label={`${weekday(d.day)} ${d.day}: ${fmt(d.total)}`}>
                    <span aria-hidden="true" className="pointer-events-none absolute -top-5 z-10 hidden whitespace-nowrap rounded-md bg-[var(--ink)] px-2 py-0.5 text-xs text-white group-hover:block group-focus-visible:block">{fmt(d.total)}</span>
                    <span className="flex w-full flex-1 items-end justify-center border-b border-line"><span className="w-full max-w-7 rounded-t bg-brand" style={{ height: `${top ? (d.total / top) * 100 : 0}%` }} /></span>
                    <span aria-hidden="true" className="text-xs text-muted">{weekday(d.day)}</span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
        <section className={card}>
          <h2 className="font-bold">Reviews, last 30 days</h2>
          {r.count === 0 ? none("No new reviews in the last 30 days.", "/connectors", "Connect a source") : (
            <>
              <dl className="mt-2 grid grid-cols-2 gap-3">
                <div><dt className="text-xs text-muted">New reviews</dt><dd className="font-display text-2xl font-bold">{r.count}</dd><dd className="text-xs text-muted">{change(r.count, r.prevCount, "the 30 days before")}</dd></div>
                <div><dt className="text-xs text-muted">Handled</dt><dd className="font-display text-2xl font-bold">{r.need ? `${Math.round((r.handled / r.need) * 100)}%` : "–"}</dd><dd className="text-xs text-muted">{r.need ? `${r.handled} of ${r.need} that needed you` : "none needed a reply"}</dd></div>
              </dl>
              {data.complaints.length > 0 && (
                <div className="mt-3 border-t border-line pt-3 text-sm">
                  <div className="text-xs text-muted">Most complaints are about</div>
                  <ul className="mt-1 space-y-1">{data.complaints.map((c) => <li key={c.label} className="flex justify-between gap-2"><span>{c.label}</span><b>{c.n}</b></li>)}</ul>
                </div>
              )}
            </>
          )}
        </section>
        <section className={card}>
          <h2 className="font-bold">Today&apos;s bookings</h2>
          {data.bookings.length === 0 ? none("Nothing booked today.", "/bookings", "Add a booking") : (
            <ul className="mt-2 divide-y divide-line text-sm">{data.bookings.map((b) => <li key={b.id} className="py-2"><b>{when(b.starts_at, data.settings.timezone)}</b> · {b.customer ?? "No name"}{b.service && ` · ${b.service}`}{b.staff && ` · ${b.staff}`}</li>)}</ul>
          )}
        </section>
        <section className={card}>
          <h2 className="font-bold">Best sellers, last 7 days</h2>
          {data.best.length === 0 ? <p className="mt-2 text-sm text-muted">Nothing sold yet.</p> : (
            <ul className="mt-2 space-y-1 text-sm">{data.best.map((x) => <li key={x.name} className="flex justify-between gap-2"><span>{x.name}</span><b>{x.qty} sold</b></li>)}</ul>
          )}
          <h3 className="mt-4 border-t border-line pt-3 text-sm font-bold">Running low</h3>
          {data.low.length === 0 ? <p className="mt-1 text-sm text-muted">No tracked product is at 5 or fewer.</p> : (
            <ul className="mt-1 space-y-1 text-sm">{data.low.map((x) => <li key={x.name} className="flex justify-between gap-2"><span>{x.name}</span><b className="text-red-700">{x.stock} left</b></li>)}</ul>
          )}
          <Link href="/catalog" className={`${quiet} mt-3`}>Update stock</Link>
        </section>
      </div>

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
    </BizPage>
  );
}
