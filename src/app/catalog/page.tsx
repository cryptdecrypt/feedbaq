"use client";
import { useState } from "react";
import Papa from "papaparse";
import { readItems } from "@/lib/catalog-csv";
import { randomCode } from "@/lib/barcode";
import { shrinkPhoto } from "@/lib/photo";
import { BarcodeLabels } from "@/components/BarcodeLabels";
import { BizPage, amount, card, input, money, primary, quiet, useBiz } from "@/components/biz";
import { Fab, Skeleton } from "@/components/Mobile";
import { Sheet } from "@/components/Sheet";

type Item = { id: number; name: string; sku: string | null; kind: "product" | "service"; price: number; cost: number; stock: number | null; duration_min: number | null; active: boolean; photo: number | null };
const photoUrl = (i: { id: number; photo: number | null }) => `/api/biz/photo?id=${i.id}&v=${i.photo}`;
const empty = { id: 0, name: "", sku: "", kind: "product" as "product" | "service", price: "", cost: "", stock: "", duration: "", active: true, photo: undefined as string | null | undefined, shown: "" };

export default function Catalog() {
  const { data, error, busy, act } = useBiz<{ items: Item[] }>("items");
  const [f, setF] = useState(empty);
  const [stockWas, setStockWas] = useState<number | null | undefined>(undefined);
  const admin = data?.role === "admin";
  const num = (v: string) => (v.trim() === "" ? null : Number(v));
  async function save(e: React.FormEvent) {
    e.preventDefault();
    const ok = await act({ action: "item.save", id: f.id || undefined, name: f.name, sku: f.sku, kind: f.kind, price: Number(f.price), cost: Number(f.cost) || 0, stock: num(f.stock), stockWas: f.id ? stockWas : undefined, duration: num(f.duration), active: f.active, photo: f.photo });
    if (ok) { setF(empty); setAdding(false); }
  }
  const [note, setNote] = useState("");
  const [adding, setAdding] = useState(false);
  const [labels, setLabels] = useState<Item[] | null>(null);
  const [photoError, setPhotoError] = useState("");
  async function pickPhoto(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setPhotoError("");
    try { const photo = await shrinkPhoto(file); setF((old) => ({ ...old, photo, shown: photo })); }
    catch { setPhotoError("That picture could not be read. Use a JPG, PNG or WebP file."); }
  }
  const newCode = () => setF((old) => ({ ...old, sku: randomCode(new Set(data?.items.map((i) => i.sku ?? ""))) }));
  const coded = data?.items.filter((i) => i.sku) ?? [];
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
        <Sheet title={f.id ? "Edit item" : "Add item"} open={adding} onClose={() => { setAdding(false); setF(empty); }}>
        <form onSubmit={save} className={`${card} grid gap-3 sm:grid-cols-2 lg:grid-cols-4`}>
          <label className="text-xs text-muted sm:col-span-2">Name<input required maxLength={80} className={input} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></label>
          <div className="text-xs text-muted"><label htmlFor="sku">Barcode or code</label>
            <div className="flex gap-2"><input id="sku" maxLength={40} className={input} value={f.sku} onChange={(e) => setF({ ...f, sku: e.target.value })} onKeyDown={(e) => { if (e.key === "Enter") e.preventDefault(); }} />
              <button type="button" className={`${quiet} shrink-0`} onClick={newCode}>Generate</button></div></div>
          <label className="text-xs text-muted">Type<select className={input} value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value as "product" | "service" })}><option value="product">Product</option><option value="service">Service</option></select></label>
          <label className="text-xs text-muted">Price<input required inputMode="numeric" className={input} value={f.price} onChange={(e) => setF({ ...f, price: digits(e.target.value) })} /></label>
          <label className="text-xs text-muted">Cost (for profit)<input inputMode="numeric" className={input} value={f.cost} onChange={(e) => setF({ ...f, cost: digits(e.target.value) })} /></label>
          {f.kind === "product"
            ? <label className="text-xs text-muted">Stock (empty = not tracked)<input inputMode="numeric" className={input} value={f.stock} onChange={(e) => setF({ ...f, stock: e.target.value.replace(/\D/g, "") })} /></label>
            : <label className="text-xs text-muted">Duration (minutes)<input inputMode="numeric" className={input} value={f.duration} onChange={(e) => setF({ ...f, duration: e.target.value.replace(/\D/g, "") })} /></label>}
          <label className="flex min-h-11 items-center gap-2 self-end text-sm"><input type="checkbox" className="h-5 w-5" checked={f.active} onChange={(e) => setF({ ...f, active: e.target.checked })} />On sale</label>
          <div className="flex flex-wrap items-center gap-3 sm:col-span-2 lg:col-span-4">
            {f.shown && (/* eslint-disable-next-line @next/next/no-img-element -- a small private picture */
              <img src={f.shown} alt="Photo of this item" className="h-16 w-16 rounded-lg border border-line object-cover" />)}
            <label className={`${quiet} cursor-pointer focus-within:ring-2 focus-within:ring-brand`}>{f.shown ? "Change photo" : "Add photo"}<input type="file" accept="image/*" className="sr-only" onChange={pickPhoto} /></label>
            {f.shown && <button type="button" className={quiet} onClick={() => setF({ ...f, photo: null, shown: "" })}>Remove photo</button>}
            {photoError && <p role="alert" className="text-sm text-red-700">{photoError}</p>}
          </div>
          <div className="flex gap-2 self-end"><button className={primary} disabled={busy}>{f.id ? "Save changes" : "Add item"}</button>{f.id > 0 && <button type="button" className={quiet} onClick={() => setF(empty)}>Cancel</button>}</div>
        </form>
        </Sheet>
      )}
      {admin && !adding && <Fab label="Add item" onClick={() => { setF(empty); setAdding(true); }} />}
      {!data && !error && <Skeleton />}
      {admin && (
        <section className={`${card} space-y-2`}>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="mr-auto font-semibold">Import and export</h2>
            {coded.length > 0 && <button type="button" className={quiet} onClick={() => setLabels(coded)}>Print barcode labels</button>}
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
            {i.photo != null && (/* eslint-disable-next-line @next/next/no-img-element -- a small private picture */
              <img src={photoUrl(i)} alt="" loading="lazy" className="h-14 w-14 shrink-0 rounded-lg border border-line object-cover" />)}
            <div className="min-w-0 grow"><div className="font-semibold">{i.name}</div><div className="text-sm text-muted">{money(i.price, data.settings.currency)} · {i.kind}{i.stock != null && <span className={i.stock <= 5 ? "font-semibold text-red-700" : ""}> · {i.stock} in stock</span>}{i.duration_min ? ` · ${i.duration_min} min` : ""}{!i.active && " · hidden"}</div></div>
            {i.sku && <button className={quiet} aria-label={`Barcode label for ${i.name}`} onClick={() => setLabels([i])}>Barcode</button>}
            {admin && <button className={quiet} onClick={() => { setAdding(true); setPhotoError(""); setStockWas(i.stock); setF({ id: i.id, name: i.name, sku: i.sku ?? "", kind: i.kind, price: String(i.price), cost: String(i.cost), stock: i.stock == null ? "" : String(i.stock), duration: i.duration_min ? String(i.duration_min) : "", active: i.active, photo: undefined, shown: i.photo != null ? photoUrl(i) : "" }); window.scrollTo({ top: 0, behavior: "smooth" }); }}>Edit</button>}
          </li>
        ))}
      </ul>
      {labels && <BarcodeLabels onClose={() => setLabels(null)} items={labels.map((i) => ({ id: i.id, name: i.name, sku: i.sku!, price: money(i.price, data?.settings.currency ?? "USD") }))} />}
    </BizPage>
  );
}
