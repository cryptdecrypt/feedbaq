"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ShiftBar } from "@/components/ShiftBar";
import { BizPage, CustomerPicker, type Pick, amount, card, input, money, primary, quiet, useBiz, waLink, when } from "@/components/biz";
import { api } from "@/lib/client";
import { type Receipt, receiptMessage } from "@/lib/receipt";
import { totals } from "@/lib/totals";

type Item = { id: number; name: string; sku: string | null; kind: string; price: number; stock: number | null; active: boolean; photo: number | null };
type Sale = { id: number; number: number; total: number; method: string; voided_at: string | null; created_at: string; customer: string | null; owed: number };
type Line = { itemId: number; qty: number };
type Hold = { id: number; name: string; lines: Line[]; created_at: string; customer_id: number | null; customer: string | null; phone: string | null; discount: number; staff: string | null; booking_id: number | null };
const METHOD: Record<string, string> = { cash: "Cash", qris: "QR", transfer: "Transfer", card: "Card", debt: "Pay later" };
const chip = (on: boolean) => `min-h-11 rounded-lg border text-xs font-semibold ${on ? "border-brand bg-brand text-white" : "border-line"}`;

export default function Pos() {
  const items = useBiz<{ items: Item[]; salesCap: number | null; salesUsed: number }>("items");
  const sales = useBiz<{ sales: Sale[] }>("sales");
  const holds = useBiz<{ holds: Hold[] }>("holds");
  const [cart, setCart] = useState<Record<number, number>>({});
  const [q, setQ] = useState("");
  const [customer, setCustomer] = useState<Pick | null>(null);
  const [discount, setDiscount] = useState("");
  const [method, setMethod] = useState("cash");
  const [cash, setCash] = useState("");
  const [staff, setStaff] = useState("");
  const [bookingId, setBookingId] = useState<number | null>(null);
  const [receipt, setReceipt] = useState<Receipt | null>(null);
  const [tick, setTick] = useState(0);
  const [held, setHeld] = useState<{ id: number; name: string } | null>(null);
  const ref = useRef("");

  // "Charge" on a booking opens the till with its service, customer and staff filled in.
  useEffect(() => {
    const id = Number(new URLSearchParams(window.location.search).get("booking"));
    if (!id) return;
    api<{ booking: { id: number; item_id: number | null; customer_id: number | null; staff: string | null; status: string; customer: string | null; phone: string | null } }>(`/api/biz/booking?id=${id}`).then((r) => {
      if (!r.ok || r.data.booking.status !== "booked") return;
      const b = r.data.booking;
      setBookingId(b.id);
      if (b.item_id) setCart({ [b.item_id]: 1 });
      if (b.customer_id) setCustomer({ id: b.customer_id, name: b.customer ?? "", phone: b.phone });
      setStaff(b.staff ?? "");
    });
  }, []);

  const s = items.data?.settings;
  const cur = s?.currency ?? "USD";
  const fmt = (n: number) => money(n, cur);
  const all = items.data?.items.filter((i) => i.active) ?? [];
  const found = all.filter((i) => i.name.toLowerCase().includes(q.toLowerCase()) || (i.sku ?? "").toLowerCase() === q.trim().toLowerCase());
  const lines = all.filter((i) => cart[i.id]).map((i) => ({ ...i, qty: cart[i.id] }));
  const subtotal = lines.reduce((a, l) => a + l.price * l.qty, 0);
  const off = Number(discount) || 0;
  const { service, tax, total } = totals(subtotal, off, s?.service_pct ?? 0, s?.tax_pct ?? 0, cur);
  const change = (Number(cash) || 0) - total;
  const short = method === "cash" && cash !== "" && change < 0;
  const needsCustomer = method === "debt" && !customer;
  const add = (id: number, d: number) => { setReceipt(null); setCart((c) => { const n = (c[id] ?? 0) + d; const next = { ...c, [id]: n }; if (n <= 0) delete next[id]; return next; }); };
  const clear = () => { ref.current = ""; setCart({}); setDiscount(""); setCash(""); setCustomer(null); setStaff(""); setBookingId(null); setHeld(null); setMethod("cash"); };

  /** A barcode scanner types the code and presses Enter. */
  function scan(e: React.FormEvent) {
    e.preventDefault();
    const hit = all.find((i) => i.sku && i.sku.toLowerCase() === q.trim().toLowerCase()) ?? (found.length === 1 ? found[0] : undefined);
    if (hit && !(hit.stock != null && (cart[hit.id] ?? 0) >= hit.stock)) { add(hit.id, 1); setQ(""); }
  }
  async function show(id: number) {
    const r = await api<{ sale: Omit<Receipt, "lines">; lines: Receipt["lines"] }>(`/api/biz/receipt?id=${id}`);
    if (r.ok) { setReceipt({ ...r.data.sale, lines: r.data.lines }); window.scrollTo({ top: 0, behavior: "smooth" }); }
  }
  async function pay() {
    // The same reference is reused until the sale is saved, so a double tap or a retry cannot charge twice.
    ref.current ||= `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    const r = await items.act<{ sale: { id: number } }>({
      action: "sale.create", ref: ref.current, customerId: customer?.id ?? null, discount: off, method, expected: total, staff, bookingId, holdId: held?.id ?? null,
      paid: method === "cash" ? Number(cash) || total : method === "debt" ? Number(cash) || 0 : total, lines: lines.map((l) => ({ itemId: l.id, qty: l.qty })),
    });
    if (r && "saved" in r && r.saved) { clear(); sales.reload(); return; }
    if (!r?.sale) { items.reload(); holds.reload(); return; }
    clear(); sales.reload(); items.reload(); holds.reload(); setTick((t) => t + 1);
    await show(r.sale.id);
  }
  async function hold() {
    const name = held?.name ?? prompt("Name this order (table, customer…)", customer?.name ?? "")?.trim();
    if (!name) return;
    if (await holds.act({ action: "hold.save", id: held?.id ?? null, name, customerId: customer?.id ?? null, discount: off, staff, bookingId, lines: lines.map((l) => ({ itemId: l.id, qty: l.qty })) })) clear();
  }
  /** The saved order stays on the server until it is paid, so closing the tab loses nothing. */
  function resume(h: Hold) {
    if (lines.length && held?.id !== h.id && !confirm("Replace the current cart with this saved order?")) return;
    clear(); setReceipt(null);
    const known = h.lines.filter((l) => all.some((i) => i.id === l.itemId));
    if (known.length < h.lines.length) alert("Some items in this order are no longer on sale and were left out. Check the order before charging.");
    setCart(Object.fromEntries(known.map((l) => [l.itemId, l.qty])));
    if (h.customer_id) setCustomer({ id: h.customer_id, name: h.customer ?? "", phone: h.phone });
    setDiscount(h.discount ? String(h.discount) : ""); setStaff(h.staff ?? ""); setBookingId(h.booking_id); setHeld({ id: h.id, name: h.name });
  }
  async function drop() {
    if (held && confirm(`Remove the saved order "${held.name}"?`) && await holds.act({ action: "hold.delete", id: held.id })) clear();
  }
  async function cancel(x: Sale) {
    if (!confirm(`Cancel sale #${x.number}? Stock will be returned.`)) return;
    if (await sales.act({ action: "sale.void", id: x.id })) { items.reload(); setTick((t) => t + 1); }
  }
  const reviewUrl = s ? `${typeof window !== "undefined" ? window.location.origin : ""}/r/${s.public_id}` : "";

  return (
    <BizPage active="pos" title="Point of sale" hint="Tap items to add them. Payments are recorded here, not processed." error={items.error || sales.error || holds.error}>
      {items.data?.salesCap != null && items.data.salesUsed >= items.data.salesCap * 0.8 && (
        <p role="status" className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900 print:hidden">
          {items.data.salesUsed} of {items.data.salesCap} sales in your plan this month. The till keeps working. <Link href="/billing" className="font-semibold underline">See plans</Link>
        </p>
      )}
      <ShiftBar tick={tick} />
      {bookingId && <p role="status" className="rounded-xl border border-line bg-brand-soft p-3 text-sm print:hidden">Charging a booking. It is marked done when you complete the sale.</p>}
      {!!holds.data?.holds.length && (
        <div className="flex flex-wrap items-center gap-2 text-sm print:hidden">
          <span className="text-muted">Saved orders:</span>
          {holds.data.holds.map((h) => <button key={h.id} className={quiet} onClick={() => resume(h)}>{h.name} ({h.lines.reduce((a, l) => a + l.qty, 0)})</button>)}
        </div>
      )}
      {items.data && all.length === 0 && <section className={`${card} p-8`}><h2 className="text-xl font-bold">Add your first product or service</h2><p className="mt-1 text-sm text-muted">The cashier screen shows what you sell.</p><Link href="/catalog" className={`${primary} mt-4`}>Add items</Link></section>}
      {(all.length > 0 || receipt) && (
        <div className="grid gap-4 lg:grid-cols-[1fr_20rem] lg:items-start">
          <section className="space-y-3 print:hidden">
            <form onSubmit={scan}><input className={input} placeholder="Search or scan a barcode…" aria-label="Search items" value={q} onChange={(e) => setQ(e.target.value)} /></form>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {found.map((i) => (
                <button key={i.id} onClick={() => add(i.id, 1)} disabled={i.stock === 0 || (i.stock != null && (cart[i.id] ?? 0) >= i.stock)} className={`${card} min-h-24 text-left transition-transform active:scale-[.97] disabled:opacity-40 ${cart[i.id] ? "ring-2 ring-brand" : "hover:border-brand"}`}>
                  {i.photo != null && (/* eslint-disable-next-line @next/next/no-img-element -- a small private picture */
                    <img src={`/api/biz/photo?id=${i.id}&v=${i.photo}`} alt="" loading="lazy" className="mb-2 aspect-[4/3] w-full rounded-lg object-cover" />)}
                  <span className="block font-semibold leading-snug">{i.name}</span>
                  <span className="mt-1 block text-sm text-brand">{fmt(i.price)}</span>
                  <span className="block text-xs text-muted">{i.stock != null ? `${i.stock} in stock` : i.kind}</span>
                </button>
              ))}
            </div>
          </section>
          <section className={`${card} space-y-3 lg:sticky lg:top-4`} aria-label="Cart">
            {receipt ? (
              <div className="pop space-y-2 text-sm">
                <h2 className="text-lg font-bold">Sale #{receipt.number}</h2>
                <div className="text-center font-semibold">{s?.business_name}</div>
                {s?.address && <div className="text-center text-xs text-muted">{s.address}</div>}
                {receipt.lines.map((l, n) => <div key={n} className="flex justify-between gap-2"><span>{l.qty} × {l.name}</span><span>{fmt(l.qty * l.price)}</span></div>)}
                {receipt.discount > 0 && <div className="flex justify-between"><span>Discount</span><span>-{fmt(receipt.discount)}</span></div>}
                {receipt.service > 0 && <div className="flex justify-between"><span>Service</span><span>{fmt(receipt.service)}</span></div>}
                {receipt.tax > 0 && <div className="flex justify-between"><span>Tax</span><span>{fmt(receipt.tax)}</span></div>}
                <div className="flex justify-between border-t border-line pt-2 text-base font-bold"><span>Total</span><span>{fmt(receipt.total)}</span></div>
                {receipt.method === "cash" && receipt.paid > receipt.total && <div className="flex justify-between"><span>Change</span><span>{fmt(receipt.paid - receipt.total)}</span></div>}
                {receipt.owed > 0 && <div className="flex justify-between font-semibold text-red-700"><span>Still to pay</span><span>{fmt(receipt.owed)}</span></div>}
                {receipt.staff && <div className="text-xs text-muted">Served by {receipt.staff}</div>}
                <div className="grid gap-2 pt-2 print:hidden">
                  <a className={primary} target="_blank" rel="noopener noreferrer" href={waLink(receipt.phone, receiptMessage(receipt, s?.business_name ?? "", cur, reviewUrl, s?.google_review_url), s?.timezone)}>Send by WhatsApp + ask for review</a>
                  <button className={quiet} onClick={() => window.print()}>Print</button>
                  <button className={quiet} onClick={() => setReceipt(null)}>New sale</button>
                </div>
              </div>
            ) : lines.length === 0 ? <p className="text-sm text-muted">The cart is empty.</p> : (
              <>
                {lines.map((l) => (
                  <div key={l.id} className="flex items-center gap-2 text-sm">
                    <span className="grow">{l.name}<span className="block text-xs text-muted">{fmt(l.price * l.qty)}</span></span>
                    <button aria-label={`Remove one ${l.name}`} className={`${quiet} !px-3`} onClick={() => add(l.id, -1)}>−</button>
                    <b className="w-6 text-center">{l.qty}</b>
                    <button aria-label={`Add one ${l.name}`} className={`${quiet} !px-3`} disabled={l.stock != null && l.qty >= l.stock} onClick={() => add(l.id, 1)}>+</button>
                  </div>
                ))}
                <CustomerPicker value={customer} onChange={setCustomer} none="Walk-in customer" />
                <div className="grid grid-cols-2 gap-2">
                  <input className={input} inputMode="numeric" placeholder="Discount" aria-label="Discount" value={discount} onChange={(e) => setDiscount(amount(e.target.value, cur))} />
                  <input className={input} maxLength={60} placeholder="Served by" aria-label="Served by" value={staff} onChange={(e) => setStaff(e.target.value)} />
                </div>
                <div className="grid grid-cols-3 gap-1" role="radiogroup" aria-label="Payment method">{Object.entries(METHOD).map(([k, v]) => <button key={k} role="radio" aria-checked={method === k} onClick={() => { setMethod(k); setCash(""); }} className={chip(method === k)}>{k === "qris" && cur === "IDR" ? "QRIS" : v}</button>)}</div>
                {method === "cash" && total > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {[...new Set([total, ...(cur === "IDR" ? [10000, 50000, 100000] : [5, 10, 20]).map((n) => Math.ceil(total / n) * n)])].map((v) => <button key={v} type="button" className={`${quiet} !px-3 !text-xs`} onClick={() => setCash(String(v))}>{v === total ? "Exact" : fmt(v)}</button>)}
                  </div>
                )}
                {method === "cash" && <input className={input} inputMode="numeric" placeholder="Cash received" aria-label="Cash received" value={cash} onChange={(e) => setCash(amount(e.target.value, cur))} />}
                {method === "cash" && cash && <div className={`text-sm ${change < 0 ? "text-red-700" : "text-muted"}`}>{change < 0 ? `Short by ${fmt(-change)}` : `Change ${fmt(change)}`}</div>}
                {method === "debt" && <input className={input} inputMode="numeric" placeholder="Down payment in cash (optional)" aria-label="Down payment" value={cash} onChange={(e) => setCash(amount(e.target.value, cur))} />}
                {method === "debt" && items.data?.free && <div className="text-sm text-red-700">Pay later is part of the paid plans. <Link href="/billing" className="font-semibold underline">See plans</Link></div>}
                {needsCustomer && <div className="text-sm text-red-700">Choose a saved customer to sell on credit.</div>}
                {(service > 0 || tax > 0) && <div className="space-y-0.5 text-sm text-muted"><div className="flex justify-between"><span>Subtotal</span><span>{fmt(subtotal - off)}</span></div>{service > 0 && <div className="flex justify-between"><span>Service</span><span>{fmt(service)}</span></div>}{tax > 0 && <div className="flex justify-between"><span>Tax</span><span>{fmt(tax)}</span></div>}</div>}
                <div className="flex justify-between border-t border-line pt-2 text-xl font-bold"><span>Total</span><span>{fmt(total)}</span></div>
                <button className={`${primary} w-full`} disabled={items.busy || short || needsCustomer || (method === "debt" && items.data?.free)} onClick={pay}>{items.busy ? "Saving…" : "Complete sale"}</button>
                <div className="flex gap-2"><button className={`${quiet} grow`} disabled={holds.busy} onClick={hold}>{held ? `Save "${held.name}"` : "Save for later"}</button><button className={quiet} onClick={clear}>Clear</button>{held && <button className={quiet} onClick={drop}>Remove</button>}</div>
              </>
            )}
          </section>
        </div>
      )}
      {!!sales.data?.sales.length && (
        <details className={`${card} print:hidden`}>
          <summary className="cursor-pointer font-semibold">Recent sales</summary>
          <ul className="mt-3 divide-y divide-line text-sm">
            {sales.data.sales.map((x) => (
              <li key={x.id} className={`flex flex-wrap items-center gap-2 py-2 ${x.voided_at ? "text-muted line-through" : ""}`}>
                <b>#{x.number}</b><span>{when(x.created_at, sales.data!.settings.timezone)}</span><span>{x.customer ?? "Walk-in"}</span><span>{METHOD[x.method]}</span>
                {x.owed > 0 && <span className="rounded-full bg-red-50 px-2 text-xs font-semibold text-red-700">owes {fmt(x.owed)}</span>}
                <span className="ml-auto font-semibold">{fmt(x.total)}</span>
                {!x.voided_at && <button className="min-h-11 px-2 text-xs text-brand" onClick={() => show(x.id)}>Receipt</button>}
                {!x.voided_at && sales.data!.role === "admin" && <button className="min-h-11 px-2 text-xs text-red-700" onClick={() => cancel(x)}>Cancel sale</button>}
              </li>
            ))}
          </ul>
        </details>
      )}
    </BizPage>
  );
}
