"use client";
import JsBarcode from "jsbarcode";
import { useState } from "react";
import { primary, quiet, input } from "@/components/biz";
import { isEan13 } from "@/lib/barcode";

export type Label = { id: number; name: string; sku: string; price: string };

function Bars({ code }: { code: string }) {
  return <svg className="mx-auto h-auto max-w-full" ref={(el) => {
    if (!el) return;
    try { JsBarcode(el, code, { format: isEan13(code) ? "EAN13" : "CODE128", width: 1.6, height: 44, fontSize: 12, margin: 4 }); }
    catch { el.replaceWith(document.createTextNode(`This code cannot be drawn as a barcode: ${code}`)); }
  }} />;
}

/** A sheet of price labels. Printing shows only the labels. */
export function BarcodeLabels({ items, onClose }: { items: Label[]; onClose: () => void }) {
  const [copies, setCopies] = useState(1);
  return (
    <div className="labels-sheet fixed inset-0 z-50 overflow-auto bg-white p-4" role="dialog" aria-modal="true" aria-label="Barcode labels">
      <style>{`@media print { body * { visibility: hidden } .labels-sheet, .labels-sheet * { visibility: visible } .labels-sheet { position: absolute !important; overflow: visible !important; padding: 0 !important } }`}</style>
      <div className="mb-4 flex flex-wrap items-center gap-3 print:hidden">
        <h2 className="mr-auto text-lg font-bold">Barcode labels</h2>
        <label className="text-sm">Copies of each <input type="number" min={1} max={100} className={`${input} !w-20`} value={copies} onChange={(e) => setCopies(Math.min(100, Math.max(1, Math.floor(Number(e.target.value)) || 1)))} /></label>
        <button className={primary} onClick={() => window.print()}>Print</button>
        <button className={quiet} onClick={onClose} autoFocus>Close</button>
      </div>
      <ul className="flex flex-wrap gap-2">
        {items.flatMap((i) => Array.from({ length: copies }, (_, n) => (
          <li key={`${i.id}-${n}`} className="w-52 break-inside-avoid rounded border border-line p-2 text-center text-black">
            <div className="truncate text-sm font-semibold">{i.name}</div>
            <div className="text-sm">{i.price}</div>
            <Bars code={i.sku} />
          </li>
        )))}
      </ul>
    </div>
  );
}
