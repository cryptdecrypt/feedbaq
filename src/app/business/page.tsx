"use client";
import QRCode from "qrcode";
import { useEffect, useState } from "react";
import { BizPage, card, input, primary, quiet, useBiz, type Settings } from "@/components/biz";

function Form({ s, busy, save }: { s: Settings; busy: boolean; save: (body: object) => Promise<unknown> }) {
  const [f, setF] = useState({ businessName: s.business_name, currency: s.currency, timezone: s.timezone, phone: s.phone ?? "", address: s.address ?? "", googleUrl: s.google_review_url ?? "", bookingOpen: s.booking_open, capacity: String(s.capacity), taxPct: String(s.tax_pct), servicePct: String(s.service_pct), openTime: s.open_time, closeTime: s.close_time });
  const [saved, setSaved] = useState(false);
  return (
    <form onSubmit={async (e) => { e.preventDefault(); setSaved(false); if (await save({ action: "settings.save", ...f, capacity: Number(f.capacity) || 1, taxPct: Number(f.taxPct) || 0, servicePct: Number(f.servicePct) || 0 })) setSaved(true); }} className={`${card} grid gap-3 sm:grid-cols-2`}>
      <label className="text-xs text-muted">Business name<input required maxLength={80} className={input} value={f.businessName} onChange={(e) => setF({ ...f, businessName: e.target.value })} /></label>
      <label className="text-xs text-muted">Phone<input maxLength={30} className={input} value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></label>
      <label className="text-xs text-muted">Currency<select className={input} value={f.currency} onChange={(e) => setF({ ...f, currency: e.target.value })}>{["USD", "EUR", "GBP", "AUD", "SGD", "MYR", "IDR"].map((c) => <option key={c}>{c}</option>)}</select></label>
      <label className="text-xs text-muted">Time zone<select className={input} value={f.timezone} onChange={(e) => setF({ ...f, timezone: e.target.value })}>{["UTC", "Europe/London", "Europe/Berlin", "America/New_York", "America/Chicago", "America/Los_Angeles", "Australia/Sydney", "Asia/Tokyo", "Asia/Kolkata", "Asia/Dubai", "Asia/Singapore", "Asia/Kuala_Lumpur", "Asia/Jakarta", "Asia/Makassar", "Asia/Jayapura"].map((c) => <option key={c}>{c}</option>)}</select></label>
      <label className="text-xs text-muted sm:col-span-2">Address<input maxLength={200} className={input} value={f.address} onChange={(e) => setF({ ...f, address: e.target.value })} /></label>
      <label className="text-xs text-muted sm:col-span-2">Google review link (optional)<input type="url" maxLength={300} className={input} placeholder="https://g.page/r/..." value={f.googleUrl} onChange={(e) => setF({ ...f, googleUrl: e.target.value })} />
        <span className="mt-1 block">In your Google Business Profile choose “Ask for reviews” and copy the link. It appears on your review page and WhatsApp receipts, for every customer.</span></label>
      <label className="flex min-h-11 items-center gap-2 text-sm sm:col-span-2"><input type="checkbox" className="h-5 w-5" checked={f.bookingOpen} onChange={(e) => setF({ ...f, bookingOpen: e.target.checked })} />Let customers book online (they see your services)</label>
      <label className="text-xs text-muted">Opens<input required type="time" className={input} value={f.openTime} onChange={(e) => setF({ ...f, openTime: e.target.value })} /></label>
      <label className="text-xs text-muted">Closes<input required type="time" className={input} value={f.closeTime} onChange={(e) => setF({ ...f, closeTime: e.target.value })} /></label>
      <label className="text-xs text-muted sm:col-span-2">Customers you can serve at the same time (staff or chairs)<input required inputMode="numeric" className={input} value={f.capacity} onChange={(e) => setF({ ...f, capacity: e.target.value.replace(/\D/g, "") })} /></label>
      <label className="text-xs text-muted">Tax added at the till (%, 0 = none)<input inputMode="decimal" className={input} value={f.taxPct} onChange={(e) => setF({ ...f, taxPct: e.target.value.replace(",", ".").replace(/[^\d.]/g, "") })} /></label>
      <label className="text-xs text-muted">Service charge (%, 0 = none)<input inputMode="decimal" className={input} value={f.servicePct} onChange={(e) => setF({ ...f, servicePct: e.target.value.replace(",", ".").replace(/[^\d.]/g, "") })} /></label>
      <div className="flex items-center gap-3"><button className={primary} disabled={busy}>Save</button>{saved && <span role="status" className="text-sm text-green-700">Saved</span>}</div>
    </form>
  );
}

/** A one-page sign for the counter. Built with DOM calls so no business text is ever read as HTML. */
function printPoster(title: string, qr: string, id: boolean) {
  const w = window.open("", "_blank");
  if (!w) return;
  const d = w.document, add = (tag: string, text = "") => { const e = d.body.appendChild(d.createElement(tag)); e.textContent = text; return e; };
  d.title = `${title} poster`;
  d.body.style.cssText = "font-family:system-ui,sans-serif;text-align:center;margin:12vh 8vw";
  add("h1", title === "Review page" ? (id ? "Bagaimana pelayanan kami?" : "How did we do?") : (id ? "Pesan kunjungan berikutnya" : "Book your next visit")).style.fontSize = "40px";
  add("p", id ? "Pindai dengan kamera ponsel" : "Scan with your phone camera").style.fontSize = "20px";
  const img = add("img") as HTMLImageElement;
  img.style.width = "70%"; img.alt = "QR code"; img.onload = () => w.print(); img.src = qr;
}

function PublicLink({ title, hint, path, id }: { title: string; hint: string; path: string; id: boolean }) {
  const [copied, setCopied] = useState(false);
  const url = `${typeof window !== "undefined" ? window.location.origin : ""}${path}`;
  const [qr, setQr] = useState("");
  useEffect(() => { let live = true; QRCode.toDataURL(`${window.location.origin}${path}`, { width: 640, margin: 2 }).then((d) => { if (live) setQr(d); }); return () => { live = false; }; }, [path]);
  return (
    <div className={card}>
      <h2 className="font-bold">{title}</h2><p className="text-sm text-muted">{hint}</p>
      <div className="mt-2 flex flex-wrap gap-2">
        <input readOnly aria-label={title} value={url} className={`${input} !w-auto grow`} onFocus={(e) => e.currentTarget.select()} />
        <button className={primary} onClick={() => navigator.clipboard.writeText(url).then(() => setCopied(true))}>{copied ? "Copied" : "Copy"}</button>
        <a className={quiet} href={path} target="_blank" rel="noopener noreferrer">Open</a>
      </div>
      {qr && (
        <div className="mt-3 flex flex-wrap items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element -- a generated data URL, nothing to optimise */}
          <img src={qr} alt={`QR code for ${title.toLowerCase()}`} width={144} height={144} className="rounded-lg border border-line" />
          <a className={quiet} href={qr} download={`${title.toLowerCase().replace(/\s+/g, "-")}-qr.png`}>Download QR to print</a>
          <button type="button" className={quiet} onClick={() => printPoster(title, qr, id)}>Print poster</button>
        </div>
      )}
    </div>
  );
}

export default function Business() {
  const { data, error, busy, act } = useBiz<object>("settings");
  return (
    <BizPage active="business" title="Business profile" hint="Used on receipts, booking and review pages." error={error}>
      {data && (
        <>
          {data.role === "admin" ? <Form s={data.settings} busy={busy} save={act} /> : <p className="text-sm text-muted">Only an admin can change these settings.</p>}
          <PublicLink id={data.settings.currency === "IDR"} title="Review page" hint="Print it as a QR or send it after a sale. Answers land in your Inbox." path={`/r/${data.settings.public_id}`} />
          {data.settings.booking_open && <PublicLink id={data.settings.currency === "IDR"} title="Booking page" hint="Share it so customers can book themselves." path={`/b/${data.settings.public_id}`} />}
        </>
      )}
    </BizPage>
  );
}
