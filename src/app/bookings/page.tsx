"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { BizPage, CustomerPicker, type Pick, card, input, primary, quiet, useBiz, waLink, when } from "@/components/biz";
import { api } from "@/lib/client";
import { Fab, Skeleton } from "@/components/Mobile";
import { Sheet } from "@/components/Sheet";

type B = { id: number; starts_at: string; duration_min: number; status: string; staff: string | null; note: string | null; source: string; customer: string | null; phone: string | null; service: string | null };
type Opt = { id: number; name: string; kind?: string; duration_min?: number | null; active?: boolean };
const STATUS: Record<string, string> = { booked: "Booked", done: "Done", cancelled: "Cancelled", no_show: "No show" };
const empty = { itemId: "", staff: "", starts: "", duration: "60", note: "" };

export default function Bookings() {
  const [day, setDay] = useState("");
  const { data, error, busy, act, setError } = useBiz<{ bookings: B[] }>(`bookings${day ? `?day=${day}` : ""}`);
  const [f, setF] = useState(empty);
  const [open, setOpen] = useState(false);
  const [customer, setCustomer] = useState<Pick | null>(null);
  const [services, setServices] = useState<Opt[]>([]);
  useEffect(() => {
    let live = true;
    api<{ items: Opt[] }>("/api/biz/items").then((r) => { if (live && r.ok) setServices(r.data.items.filter((i) => i.kind === "service" && i.active)); });
    return () => { live = false; };
  }, []);
  const canEdit = data?.role === "editor" || data?.role === "admin";
  async function save(e: React.FormEvent, force = false) {
    e.preventDefault();
    const r = await act({ action: "booking.create", customerId: customer?.id ?? null, itemId: Number(f.itemId) || null, staff: f.staff, starts: f.starts, duration: Number(f.duration) || 60, note: f.note, force });
    if (r?.clash) { if (confirm("That time overlaps another booking. Save it anyway?")) { setError(""); await save(e, true); } return; }
    if (r) { setF(empty); setCustomer(null); setOpen(false); }
  }
  return (
    <BizPage active="bookings" title="Bookings" hint={day ? "Everything on this day." : "Upcoming bookings."} error={error}
      actions={canEdit && <button className={`${primary} max-lg:hidden`} onClick={() => setOpen(!open)}>{open ? "Close" : "New booking"}</button>}>
      {open && (
        <Sheet title="New booking" onClose={() => setOpen(false)}>
        <form onSubmit={save} className={`${card} pop grid gap-3 sm:grid-cols-2`}>
          <div className="text-xs text-muted">Customer<CustomerPicker value={customer} onChange={setCustomer} none="Not recorded" /></div>
          <label className="text-xs text-muted">Service<select className={input} value={f.itemId} onChange={(e) => { const s = services.find((x) => String(x.id) === e.target.value); setF({ ...f, itemId: e.target.value, duration: String(s?.duration_min ?? f.duration) }); }}><option value="">Not specified</option>{services.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
          <label className="text-xs text-muted">Date and time<input required type="datetime-local" className={input} value={f.starts} onChange={(e) => setF({ ...f, starts: e.target.value })} /></label>
          <label className="text-xs text-muted">Duration (minutes)<input inputMode="numeric" className={input} value={f.duration} onChange={(e) => setF({ ...f, duration: e.target.value.replace(/\D/g, "") })} /></label>
          <label className="text-xs text-muted">Staff<input maxLength={60} className={input} value={f.staff} onChange={(e) => setF({ ...f, staff: e.target.value })} /></label>
          <label className="text-xs text-muted">Note<input maxLength={500} className={input} value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} /></label>
          <div><button className={primary} disabled={busy}>Save booking</button></div>
        </form>
        </Sheet>
      )}
      {canEdit && !open && <Fab label="New booking" onClick={() => setOpen(true)} />}
      <div className="flex snap-x gap-2 overflow-x-auto pb-1 [&>*]:shrink-0 [&>*]:snap-start" role="group" aria-label="Pick a day">
        {data && Array.from({ length: 7 }, (_, i) => new Date(Date.now() + i * 86_400_000)).map((d, i) => {
          const tz = data.settings.timezone;
          const key = d.toLocaleDateString("en-CA", { timeZone: tz });
          return <button key={key} aria-pressed={day === key} onClick={() => setDay(day === key ? "" : key)} className={`min-h-14 min-w-16 rounded-xl border px-3 text-sm ${day === key ? "border-brand bg-brand text-white" : "border-line bg-white hover:border-brand"}`}>
            <span className="block text-xs opacity-80">{i === 0 ? "Today" : d.toLocaleDateString("en-GB", { timeZone: tz, weekday: "short" })}</span><b>{d.toLocaleDateString("en-GB", { timeZone: tz, day: "numeric", month: "short" })}</b></button>;
        })}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <input type="date" aria-label="Show one day" className={`${input} !w-auto`} value={day} onChange={(e) => setDay(e.target.value)} />
        {day && <button className={quiet} onClick={() => setDay("")}>Show upcoming</button>}
        {data && (data.settings.booking_open ? <span className="text-sm text-green-700">Online booking is open</span> : <Link href="/business" className="text-sm text-brand underline">Open online booking</Link>)}
      </div>
      {!data && !error && <Skeleton />}
      <ul className="space-y-2">
        {data?.bookings.length === 0 && (
          <li className={`${card} p-6`}>
            <h2 className="font-bold">No bookings {day ? "on this day" : "coming up"}</h2>
            <p className="mt-1 text-sm text-muted">Add one for a customer who calls or walks in, or let customers book themselves from your link.</p>
            <div className="mt-3 flex flex-wrap gap-2">{canEdit && <button className={primary} onClick={() => setOpen(true)}>New booking</button>}<Link href="/business" className={quiet}>{data.settings.booking_open ? "Share booking link" : "Turn on online booking"}</Link></div>
          </li>
        )}
        {data?.bookings.map((b) => (
          <li key={b.id} className={`${card} flex flex-wrap items-center gap-3 ${b.status === "booked" ? "" : "opacity-60"}`}>
            <div className="grow">
              <div className="font-semibold">{when(b.starts_at, data.settings.timezone)} · {b.duration_min} min{b.source === "online" && <span className="ml-2 rounded-full bg-brand-soft px-2 py-0.5 text-xs text-brand">Online</span>}</div>
              <div className="text-sm">{b.customer ?? "No name"}{b.service && ` · ${b.service}`}{b.staff && ` · with ${b.staff}`}</div>
              {b.note && <div className="text-xs text-muted">{b.note}</div>}
            </div>
            {b.phone && b.status === "booked" && <a className={quiet} target="_blank" rel="noopener noreferrer" href={waLink(b.phone, data.settings.currency === "IDR" ? `Halo ${b.customer}, mengingatkan jadwal Anda di ${data.settings.business_name}: ${when(b.starts_at, data.settings.timezone)}.` : `Hi ${b.customer}, a reminder of your booking at ${data.settings.business_name}: ${when(b.starts_at, data.settings.timezone)}.`, data.settings.timezone)}>Remind on WhatsApp</a>}
            {/* Every finished visit gets the same request, whatever the customer thought of it. */}
            {b.phone && b.status === "done" && <a className={quiet} target="_blank" rel="noopener noreferrer" href={waLink(b.phone, data.settings.currency === "IDR" ? `Terima kasih ${b.customer} sudah datang ke ${data.settings.business_name}. Bagaimana pelayanan kami? ${location.origin}/r/${data.settings.public_id}` : `Thank you for visiting ${data.settings.business_name}, ${b.customer}. How did we do? ${location.origin}/r/${data.settings.public_id}`, data.settings.timezone)}>Ask for a review</a>}
            {canEdit && b.status === "booked" && <Link className={primary} href={`/pos?booking=${b.id}`}>Charge</Link>}
            {canEdit && <select aria-label="Status" className={`${input} !w-auto`} value={b.status} onChange={(e) => act({ action: "booking.status", id: b.id, status: e.target.value })}>{Object.entries(STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>}
          </li>
        ))}
      </ul>
    </BizPage>
  );
}
