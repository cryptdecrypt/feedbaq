import { money } from "@/components/biz";

export type Receipt = { id: number; number: number; total: number; paid: number; discount: number; service: number; tax: number; owed: number; method: string; staff: string | null; phone: string | null; lines: { name: string; qty: number; price: number }[] };

/** The WhatsApp receipt. Rupiah businesses write to their customers in Indonesian. */
export function receiptMessage(r: Receipt, business: string, currency: string, reviewUrl: string, googleUrl?: string | null) {
  const id = currency === "IDR", fmt = (n: number) => money(n, currency);
  return [
    `${business} — ${id ? "struk" : "receipt"} #${r.number}`,
    ...r.lines.map((l) => `${l.qty} x ${l.name}  ${fmt(l.qty * l.price)}`),
    r.discount ? `${id ? "Diskon" : "Discount"} -${fmt(r.discount)}` : "",
    r.service ? `${id ? "Biaya layanan" : "Service"} ${fmt(r.service)}` : "",
    r.tax ? `${id ? "Pajak" : "Tax"} ${fmt(r.tax)}` : "",
    `Total ${fmt(r.total)}`,
    r.owed > 0 ? `${id ? "Sisa tagihan" : "Still to pay"} ${fmt(r.owed)}` : "",
    r.staff ? `${id ? "Dilayani oleh" : "Served by"} ${r.staff}` : "",
    id ? `Terima kasih! Bagaimana pelayanan kami? ${reviewUrl}` : `Thank you! How did we do? ${reviewUrl}`,
    googleUrl ? `${id ? "Ulasan di Google" : "Review us on Google"}: ${googleUrl}` : "",
  ].filter(Boolean).join("\n");
}
