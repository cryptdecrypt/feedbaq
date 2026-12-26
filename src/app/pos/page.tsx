"use client";
import Link from "next/link";
import { useRef, useState } from "react";
import { BizPage, CustomerPicker, type Pick, amount, card, input, money, primary, quiet, useBiz, waLink, when } from "@/components/biz";

type Item = { id: number; name: string; kind: string; price: number; stock: number | null; active: boolean };
type Sale = { id: number; number: number; total: number; method: string; voided_at: string | null; created_at: string; customer: string | null };
type Receipt = { number: number; total: number; paid: number; lines: { name: string; qty: number; price: number }[]; discount: number; phone: string | null };
const METHOD: Record<string, string> = { cash: "Cash", qris: "QRIS", transfer: "Transfer", card: "Card" };

export default function Pos() {
  const items = useBiz<{ items: Item[]; salesCap: number | null; salesUsed: number }>("items");
  const sales = useBiz<{ sales: Sale[] }>("sales");
  const [cart, setCart] = useState<Record<number, number>>({});
  const [q, setQ] = useState("");
  const [customer, setCustomer] = useState<Pick | null>(null);
  const [discount, setDiscount] = useState("");
  const [method, setMethod] = useState("cash");
  const [cash, setCash] = useState("");
  const [receipt, setReceipt] = useState<Receipt | null>(null);
  const ref = useRef("");

  const s = items.data?.settings;
  const fmt = (n: number) => money(n, s?.currency ?? "IDR");
  const all = items.data?.items.filter((i) => i.active) ?? [];
  const lines = all.filter((i) => cart[i.id]).map((i) => ({ ...i, qty: cart[i.id] }));
  const subtotal = lines.reduce((a, l) => a + l.price * l.qty, 0);
  const total = Math.max(subtotal - (Number(discount) || 0), 0);
  const change = (Number(cash) || 0) - total;
  const add = (id: number, d: number) => { setReceipt(null); setCart((c) => { const n = (c[id] ?? 0) + d; const next = { ...c, [id]: n }; if (n <= 0) delete next[id]; return next; }); };

  async function pay() {
    // The same reference is reused until the sale is saved, so a double tap or a retry cannot charge twice.
    ref.current ||= `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    const r = await items.act<{ sale: { number: number; total: number; paid: number } }>({
      action: "sale.create", ref: ref.current, customerId: customer?.id ?? null, discount: Number(discount) || 0, method, expected: total,
      paid: method === "cash" ? Number(cash) || total : total, lines: lines.map((l) => ({ itemId: l.id, qty: l.qty })),
    });
    if (r && "saved" in r && r.saved) { ref.current = ""; setCart({}); sales.reload(); return; }
    if (!r?.sale) { items.reload(); return; }
    setReceipt({ ...r.sale, discount: Number(discount) || 0, lines: lines.map((l) => ({ name: l.name, qty: l.qty, price: l.price })), phone: customer?.phone ?? null });
    ref.current = ""; setCart({}); setDiscount(""); setCash(""); setCustomer(null); sales.reload(); items.reload();
  }
  async function cancel(x: Sale) {
    if (!confirm(`Cancel sale #${x.number}? Stock will be returned.`)) return;
    if (await sales.act({ action: "sale.void", id: x.id })) items.reload();
  }
  const reviewUrl = s ? `${typeof window !== "undefined" ? window.location.origin : ""}/r/${s.public_id}` : "";
  const message = receipt && s ? [`${s.business_name} — receipt #${receipt.number}`, ...receipt.lines.map((l) => `${l.qty} x ${l.name}  ${fmt(l.qty * l.price)}`), receipt.discount ? `Discount -${fmt(receipt.discount)}` : "", `Total ${fmt(receipt.total)}`, "", `Thank you! How did we do? ${reviewUrl}`].filter((x, i) => x || i === 0).join("\n") : "";

  return (
    <BizPage active="pos" title="Point of sale" hint="Tap items to add them. Payments are recorded here, not processed." error={items.error || sales.error}>
      {items.data?.salesCap != null && items.data.salesUsed >= items.data.salesCap * 0.8 && (
        <p role="status" className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900 print:hidden">
          {items.data.salesUsed} of {items.data.salesCap} sales in your plan this month. The till keeps working. <Link href="/billing" className="font-semibold underline">See plans</Link>
        </p>
      )}
      {items.data && all.length === 0 && <section className={`${card} p-8`}><h2 className="text-xl font-bold">Add your first product or service</h2><p className="mt-1 text-sm text-muted">The cashier screen shows what you sell.</p><Link href="/catalog" className={`${primary} mt-4`}>Add items</Link></section>}
      {all.length > 0 && (
        <div className="grid gap-4 lg:grid-cols-[1fr_20rem] lg:items-start">
          <section className="space-y-3 print:hidden">
            <input className={input} placeholder="Search items…" aria-label="Search items" value={q} onChange={(e) => setQ(e.target.value)} />
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {all.filter((i) => i.name.toLowerCase().includes(q.toLowerCase())).map((i) => (
                <button key={i.id} onClick={() => add(i.id, 1)} disabled={i.stock === 0 || (i.stock != null && (cart[i.id] ?? 0) >= i.stock)} className={`${card} min-h-24 text-left transition-transform active:scale-[.97] disabled:opacity-40 ${cart[i.id] ? "ring-2 ring-brand" : "hover:border-brand"}`}>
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
                <h2 className="text-lg font-bold">Sale #{receipt.number} saved</h2>
                <div className="text-center font-semibold">{s?.business_name}</div>
                {receipt.lines.map((l) => <div key={l.name} className="flex justify-between gap-2"><span>{l.qty} × {l.name}</span><span>{fmt(l.qty * l.price)}</span></div>)}
                {receipt.discount > 0 && <div className="flex justify-between"><span>Discount</span><span>-{fmt(receipt.discount)}</span></div>}
                <div className="flex justify-between border-t border-line pt-2 text-base font-bold"><span>Total</span><span>{fmt(receipt.total)}</span></div>
                {receipt.paid > receipt.total && <div className="flex justify-between"><span>Change</span><span>{fmt(receipt.paid - receipt.total)}</span></div>}
                <div className="grid gap-2 pt-2 print:hidden">
                  <a className={primary} target="_blank" rel="noopener noreferrer" href={waLink(receipt.phone, message, s?.timezone)}>Send by WhatsApp + ask for review</a>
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
                <input className={input} inputMode="numeric" placeholder="Discount (amount)" aria-label="Discount" value={discount} onChange={(e) => setDiscount(amount(e.target.value, s?.currency))} />
                <div className="grid grid-cols-4 gap-1" role="radiogroup" aria-label="Payment method">{Object.entries(METHOD).map(([k, v]) => <button key={k} role="radio" aria-checked={method === k} onClick={() => setMethod(k)} className={`min-h-11 rounded-lg border text-xs font-semibold ${method === k ? "border-brand bg-brand text-white" : "border-line"}`}>{v}</button>)}</div>
                {method === "cash" && total > 0 && s?.currency === "IDR" && (
                  <div className="flex flex-wrap gap-1">
                    {[...new Set([total, Math.ceil(total / 10000) * 10000, Math.ceil(total / 50000) * 50000, Math.ceil(total / 100000) * 100000])].map((v) => <button key={v} type="button" className={`${quiet} !px-3 !text-xs`} onClick={() => setCash(String(v))}>{v === total ? "Exact" : fmt(v)}</button>)}
                  </div>
                )}
                {method === "cash" && <input className={input} inputMode="numeric" placeholder="Cash received" aria-label="Cash received" value={cash} onChange={(e) => setCash(amount(e.target.value, s?.currency))} />}
                {method === "cash" && cash && <div className={`text-sm ${change < 0 ? "text-red-700" : "text-muted"}`}>{change < 0 ? `Short by ${fmt(-change)}` : `Change ${fmt(change)}`}</div>}
                <div className="flex justify-between border-t border-line pt-2 text-xl font-bold"><span>Total</span><span>{fmt(total)}</span></div>
                <button className={`${primary} w-full`} disabled={items.busy || (method === "cash" && cash !== "" && change < 0)} onClick={pay}>{items.busy ? "Saving…" : "Complete sale"}</button>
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
                <span className="ml-auto font-semibold">{fmt(x.total)}</span>
                {!x.voided_at && sales.data!.role === "admin" && <button className="min-h-11 px-2 text-xs text-red-700" onClick={() => cancel(x)}>Cancel sale</button>}
              </li>
            ))}
          </ul>
        </details>
      )}
    </BizPage>
  );
}
