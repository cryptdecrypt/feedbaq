"use client";
import type { Receipt } from "@/lib/receipt";

export type ReceiptDesign = { header?: string; footer?: string; width?: "58" | "80"; showAddress?: boolean; showPhone?: boolean; showStaff?: boolean };
type Shop = { business_name?: string; address?: string | null; phone?: string | null };

/** The receipt as it prints, used by the cashier and by the design preview. */
export function ReceiptPaper({ receipt: r, shop, design: d, logo, fmt }: { receipt: Receipt; shop?: Shop; design?: ReceiptDesign | null; logo?: string | null; fmt: (n: number) => string }) {
  const row = (label: string, value: string, cls = "") => <div className={`flex justify-between gap-2 ${cls}`}><span>{label}</span><span>{value}</span></div>;
  return (
    <div className="receipt-paper mx-auto space-y-1 bg-white text-black" style={{ maxWidth: d?.width === "58" ? "58mm" : "80mm", fontSize: d?.width === "58" ? "12px" : "13px" }}>
      {/* Printing shows only the receipt, at the chosen paper width. */}
      <style>{`@media print { body * { visibility: hidden } .receipt-paper, .receipt-paper * { visibility: visible } .receipt-paper { position: absolute; left: 0; top: 0; width: ${d?.width === "58" ? "58mm" : "80mm"} } @page { margin: 3mm } }`}</style>
      {logo && (/* eslint-disable-next-line @next/next/no-img-element -- the shop's own small picture */
        <img src={logo} alt="" className="mx-auto max-h-20 max-w-[70%] object-contain" />)}
      <div className="text-center font-semibold">{shop?.business_name}</div>
      {d?.header && <div className="whitespace-pre-line text-center">{d.header}</div>}
      {d?.showAddress !== false && shop?.address && <div className="text-center">{shop.address}</div>}
      {d?.showPhone && shop?.phone && <div className="text-center">{shop.phone}</div>}
      <div className="border-t border-dashed border-black pt-1 text-center">Sale #{r.number}</div>
      {r.lines.map((l, n) => <div key={n}>{row(`${l.qty} × ${l.name}`, fmt(l.qty * l.price))}</div>)}
      <div className="border-t border-dashed border-black pt-1">
        {r.discount > 0 && row("Discount", `-${fmt(r.discount)}`)}
        {r.service > 0 && row("Service", fmt(r.service))}
        {r.tax > 0 && row("Tax", fmt(r.tax))}
        {row("Total", fmt(r.total), "text-base font-bold")}
        {r.method === "cash" && r.paid > r.total && row("Change", fmt(r.paid - r.total))}
        {r.owed > 0 && row("Still to pay", fmt(r.owed), "font-semibold")}
      </div>
      {d?.showStaff !== false && r.staff && <div>Served by {r.staff}</div>}
      {d?.footer && <div className="whitespace-pre-line border-t border-dashed border-black pt-1 text-center">{d.footer}</div>}
    </div>
  );
}
