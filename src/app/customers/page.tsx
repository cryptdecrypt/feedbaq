"use client";
import { useDeferredValue, useRef, useState } from "react";
import { BizPage, amount, card, input, money, primary, quiet, useBiz, waLink, when } from "@/components/biz";
import { Fab, Skeleton } from "@/components/Mobile";
import { Sheet } from "@/components/Sheet";

type C = { id: number; name: string; phone: string | null; email: string | null; notes: string | null; spent: number; owed: number; visits: number; last_booking: string | null };
type Hist = { sales: { id: number; number: number; total: number; created_at: string; voided_at: string | null; items: string | null; owed: number }[]; bookings: { id: number; starts_at: string; status: string; service: string | null }[] };

function History({ id, onPaid }: { id: number; onPaid: () => void }) {
  const { data, error, busy, act } = useBiz<Hist>(`history?id=${id}`);
  const canPay = data?.role === "editor" || data?.role === "admin";
  const [method, setMethod] = useState("cash");
  const ref = useRef<Record<string, string>>({}); // one reference per attempt, so a retry records once
  async function collect(s: Hist["sales"][number]) {
    const typed = prompt(`Amount received by ${method} for sale #${s.number} (still owed ${money(s.owed, data!.settings.currency)})`, String(s.owed));
    const value = Number(amount(typed ?? "", data!.settings.currency));
    if (!(value > 0)) return;
    const key = `${s.id}:${value}:${method}:${s.owed}`;
    ref.current[key] ||= `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    if (await act({ action: "payment.add", ref: ref.current[key], saleId: s.id, amount: value, method })) onPaid();
  }
  if (!data) return <Skeleton rows={1} />;
  if (!data.sales.length && !data.bookings.length) return <p className="w-full text-sm text-muted">No purchases or bookings yet.</p>;
  return (
    <ul className="pop w-full divide-y divide-line border-t border-line text-sm">
      {data.sales.map((s) => <li key={`s${s.id}`} className={`py-1.5 ${s.voided_at ? "line-through text-muted" : ""}`}>{when(s.created_at, data.settings.timezone)} · sale #{s.number} · {s.items} · <b>{money(s.total, data.settings.currency)}</b>{s.owed > 0 && <> · <span className="font-semibold text-red-700">owes {money(s.owed, data.settings.currency)}</span>{canPay && <button className={`${quiet} ml-2`} disabled={busy} onClick={() => collect(s)}>Record payment</button>}</>}</li>)}
      {canPay && data.sales.some((s) => s.owed > 0) && <li className="py-1.5">Payments are made by <select aria-label="Payment method" className="min-h-11 rounded-lg border border-line bg-white px-2" value={method} onChange={(e) => setMethod(e.target.value)}><option value="cash">Cash</option><option value="qris">{data.settings.currency === "IDR" ? "QRIS" : "QR"}</option><option value="transfer">Transfer</option><option value="card">Card</option></select></li>}
      {error && <li role="alert" className="py-1.5 text-red-700">{error}</li>}
      {data.bookings.map((b) => <li key={`b${b.id}`} className="py-1.5">{when(b.starts_at, data.settings.timezone)} · booking{b.service && ` · ${b.service}`} · {b.status.replace("_", " ")}</li>)}
    </ul>
  );
}

const empty = { id: 0, name: "", phone: "", email: "", notes: "" };

export default function Customers() {
  const [q, setQ] = useState("");
  const query = useDeferredValue(q);
  const { data, error, busy, act, reload } = useBiz<{ customers: C[] }>(`customers?q=${encodeURIComponent(query)}`);
  const [f, setF] = useState(empty);
  const [open, setOpen] = useState(false);
  const [shown, setShown] = useState(0);
  const canEdit = data?.role === "editor" || data?.role === "admin";
  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (await act({ action: "customer.save", id: f.id || undefined, name: f.name, phone: f.phone, email: f.email, notes: f.notes })) { setF(empty); setOpen(false); }
  }
  return (
    <BizPage active="customers" title="Customers" hint="Contacts, what they spent and when they last booked." error={error}
      actions={<div className="flex flex-wrap gap-2">{data?.role === "admin" && <a download className={quiet} href="/api/biz/export?kind=customers">Download (CSV)</a>}{canEdit && <button className={`${primary} max-lg:hidden`} onClick={() => { setF(empty); setOpen(!open); }}>{open ? "Close" : "Add customer"}</button>}</div>}>
      {open && (
        <Sheet title={f.id ? "Edit customer" : "Add customer"} onClose={() => setOpen(false)}>
        <form onSubmit={save} className={`${card} pop grid gap-3 sm:grid-cols-2`}>
          <label className="text-xs text-muted">Name<input required maxLength={80} className={input} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></label>
          <label className="text-xs text-muted">Phone / WhatsApp<input inputMode="tel" maxLength={30} className={input} value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></label>
          <label className="text-xs text-muted">Email<input type="email" maxLength={120} className={input} value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></label>
          <label className="text-xs text-muted">Notes<input maxLength={1000} className={input} value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} /></label>
          <div><button className={primary} disabled={busy}>Save</button></div>
        </form>
        </Sheet>
      )}
      <div className="under-bar"><input className={input} placeholder="Search name or phone…" aria-label="Search customers" value={q} onChange={(e) => setQ(e.target.value)} /></div>
      {!data && !error && <Skeleton />}
      {canEdit && !open && <Fab label="Add customer" onClick={() => { setF(empty); setOpen(true); }} />}
      <ul className="space-y-2">
        {data?.customers.length === 0 && <li className={`${card} text-sm text-muted`}>{q ? "No customer matches." : "No customers yet. Add one, or they appear from online bookings."}</li>}
        {data?.customers.map((c) => (
          <li key={c.id} className={`${card} flex flex-wrap items-center gap-3`}>
            <div className="grow">
              <div className="font-semibold">{c.name}</div>
              <div className="text-sm text-muted">{[c.phone, c.email].filter(Boolean).join(" · ") || "No contact"}</div>
              <div className="text-sm">{c.visits} {c.visits === 1 ? "purchase" : "purchases"} · {money(c.spent, data.settings.currency)}{c.last_booking && ` · last booking ${when(c.last_booking, data.settings.timezone)}`}{c.owed > 0 && <span className="font-semibold text-red-700"> · owes {money(c.owed, data.settings.currency)}</span>}</div>
              {c.notes && <div className="text-xs text-muted">{c.notes}</div>}
            </div>
            <button className={quiet} aria-expanded={shown === c.id} onClick={() => setShown(shown === c.id ? 0 : c.id)}>History</button>
            {c.phone && <a className={quiet} target="_blank" rel="noopener noreferrer" href={waLink(c.phone, data.settings.currency === "IDR" ? `Halo ${c.name}, ini ${data.settings.business_name}.` : `Hi ${c.name}, this is ${data.settings.business_name}.`, data.settings.timezone)}>WhatsApp</a>}
            {canEdit && <button className={quiet} onClick={() => { setF({ id: c.id, name: c.name, phone: c.phone ?? "", email: c.email ?? "", notes: c.notes ?? "" }); setOpen(true); window.scrollTo({ top: 0, behavior: "smooth" }); }}>Edit</button>}
            {data.role === "admin" && <button className="min-h-11 px-2 text-xs text-red-700" onClick={() => { if (confirm(`Delete ${c.name}? Past sales are kept without the name.`)) act({ action: "customer.delete", id: c.id }); }}>Delete</button>}
            {shown === c.id && <History id={c.id} onPaid={reload} />}
          </li>
        ))}
      </ul>
    </BizPage>
  );
}
