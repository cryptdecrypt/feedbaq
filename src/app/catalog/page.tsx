"use client";
import { useState } from "react";
import Papa from "papaparse";
import { readItems } from "@/lib/catalog-csv";
import { BizPage, amount, card, input, money, primary, quiet, useBiz } from "@/components/biz";

type Item = { id: number; name: string; sku: string | null; kind: "product" | "service"; price: number; cost: number; stock: number | null; duration_min: number | null; active: boolean };
const empty = { id: 0, name: "", sku: "", kind: "product" as "product" | "service", price: "", cost: "", stock: "", duration: "", active: true };

export default function Catalog() {
  const { data, error, busy, act } = useBiz<{ items: Item[] }>("items");
  const [f, setF] = useState(empty);
  const [stockWas, setStockWas] = useState<number | null | undefined>(undefined);
  const admin = data?.role === "admin";
  const num = (v: string) => (v.trim() === "" ? null : Number(v));
  async function save(e: React.FormEvent) {
    e.preventDefault();
    const ok = await act({ action: "item.save", id: f.id || undefined, name: f.name, sku: f.sku, kind: f.kind, price: Number(f.price), cost: Number(f.cost) || 0, stock: num(f.stock), stockWas: f.id ? stockWas : undefined, duration: num(f.duration), active: f.active });
    if (ok) setF(empty);
  }
  const [note, setNote] = useState("");
  async function importFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = ""; // the same file can be chosen again
    if (!file) return;
    setNote("");
    if (/\.xlsx?$/i.test(file.name)) return setNote("That is an Excel workbook. In Excel choose File, Save As, CSV, then import the .csv file.");
    if (file.size > 1_000_000) return setNote("The file is larger than 1 MB.");
    const read = readItems(Papa.parse<Record<string, string>>(await file.text(), { header: true, skipEmptyLines: true }).data);
    if ("error" in read) return setNote(read.error);
    if (!window.confirm(`Import ${read.items.length} rows? Items with the same barcode or name are updated, including price and stock if those columns are in the file.`)) return;
    const done = await act<{ added: number; updated: number }>({ action: "item.import", items: read.items });
    if (done && "added" in done) setNote(`Imported: ${done.added} added, ${done.updated} updated.`);
  }
  const digits = (v: string) => amount(v, data?.settings.currency);
  return (
    <BizPage active="catalog" title="Products & services" hint="What you sell. Services can also be booked." error={error}>
      {admin && (
        <form onSubmit={save} className={`${card} grid gap-3 sm:grid-cols-2 lg:grid-cols-4`}>
          <label className="text-xs text-muted sm:col-span-2">Name<input required maxLength={80} className={input} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></label>
          <label className="text-xs text-muted">Barcode or code<input maxLength={40} className={input} value={f.sku} onChange={(e) => setF({ ...f, sku: e.target.value })} onKeyDown={(e) => { if (e.key === "Enter") e.preventDefault(); }} /></label>
          <label className="text-xs text-muted">Type<select className={input} value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value as "product" | "service" })}><option value="product">Product</option><option value="service">Service</option></select></label>
          <label className="text-xs text-muted">Price<input required inputMode="numeric" className={input} value={f.price} onChange={(e) => setF({ ...f, price: digits(e.target.value) })} /></label>
          <label className="text-xs text-muted">Cost (for profit)<input inputMode="numeric" className={input} value={f.cost} onChange={(e) => setF({ ...f, cost: digits(e.target.value) })} /></label>
          {f.kind === "product"
            ? <label className="text-xs text-muted">Stock (empty = not tracked)<input inputMode="numeric" className={input} value={f.stock} onChange={(e) => setF({ ...f, stock: e.target.value.replace(/\D/g, "") })} /></label>
            : <label className="text-xs text-muted">Duration (minutes)<input inputMode="numeric" className={input} value={f.duration} onChange={(e) => setF({ ...f, duration: e.target.value.replace(/\D/g, "") })} /></label>}
          <label className="flex min-h-11 items-center gap-2 self-end text-sm"><input type="checkbox" className="h-5 w-5" checked={f.active} onChange={(e) => setF({ ...f, active: e.target.checked })} />On sale</label>
          <div className="flex gap-2 self-end"><button className={primary} disabled={busy}>{f.id ? "Save changes" : "Add item"}</button>{f.id > 0 && <button type="button" className={quiet} onClick={() => setF(empty)}>Cancel</button>}</div>
        </form>
      )}
      {admin && (
        <section className={`${card} space-y-2`}>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="mr-auto font-semibold">Import and export</h2>
            <a className={quiet} href="/api/biz/export?kind=items" download>Export CSV</a>
            <label className={`${quiet} cursor-pointer focus-within:ring-2 focus-within:ring-brand`}>Import CSV<input type="file" accept=".csv,text/csv,.xlsx,.xls" className="sr-only" disabled={busy} onChange={importFile} /></label>
          </div>
          <p className="text-xs text-muted">Opens in Excel or Google Sheets. Export first to get the right columns: name, sku, kind, price, cost, stock, duration_minutes, on_sale.</p>
          {note && <p role="status" className="text-sm font-medium text-brand">{note}</p>}
        </section>
      )}
      <ul className="grid gap-2 sm:grid-cols-2">
        {data?.items.length === 0 && <li className={`${card} text-sm text-muted`}>Nothing here yet.{admin ? " Add your first item above." : " Ask an admin to add items."}</li>}
        {data?.items.map((i) => (
          <li key={i.id} className={`${card} flex items-center gap-3 ${i.active ? "" : "opacity-50"}`}>
            <div className="grow"><div className="font-semibold">{i.name}</div><div className="text-sm text-muted">{money(i.price, data.settings.currency)} · {i.kind}{i.stock != null && <span className={i.stock <= 5 ? "font-semibold text-red-700" : ""}> · {i.stock} in stock</span>}{i.duration_min ? ` · ${i.duration_min} min` : ""}{!i.active && " · hidden"}</div></div>
            {admin && <button className={quiet} onClick={() => { setStockWas(i.stock); setF({ id: i.id, name: i.name, sku: i.sku ?? "", kind: i.kind, price: String(i.price), cost: String(i.cost), stock: i.stock == null ? "" : String(i.stock), duration: i.duration_min ? String(i.duration_min) : "", active: i.active }); window.scrollTo({ top: 0, behavior: "smooth" }); }}>Edit</button>}
          </li>
        ))}
      </ul>
    </BizPage>
  );
}
