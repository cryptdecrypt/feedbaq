"use client";
import { use, useState } from "react";
import { PublicShell } from "@/components/PublicShell";
import { input, money, primary } from "@/components/biz";
import { api, jsonInit } from "@/lib/client";

export default function BookPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = use(params);
  const [f, setF] = useState({ name: "", phone: "", itemId: "", starts: "", note: "" });
  const [state, setState] = useState<"form" | "sending" | "done">("form");
  const [error, setError] = useState("");
  async function send(e: React.FormEvent) {
    e.preventDefault(); setError(""); setState("sending");
    const r = await api<{ error?: string }>(`/api/public/${slug}`, jsonInit("POST", { action: "book", ...f, itemId: Number(f.itemId) }));
    if (r.ok) setState("done"); else { setState("form"); setError(r.data.error ?? "Could not book. Please try again."); }
  }
  return (
    <PublicShell slug={slug} title={(id) => (id ? "Buat janji" : "Book an appointment")}>
      {(info) => { const id = info.currency === "IDR"; return !info.bookingOpen || info.services.length === 0 ? <p className="text-sm text-muted">{id ? "Pemesanan online sedang ditutup." : "Online booking is not open right now."}</p>
        : state === "done" ? <p className="pop font-semibold">{id ? "Berhasil dipesan! Kami bisa menghubungi Anda untuk konfirmasi." : "Booked! The business has your details and may contact you to confirm."}</p> : (
          <form onSubmit={send} className="space-y-3">
            <select required aria-label="Service" className={input} value={f.itemId} onChange={(e) => setF({ ...f, itemId: e.target.value })}><option value="">{id ? "Pilih layanan" : "Choose a service"}</option>{info.services.map((s) => <option key={s.id} value={s.id}>{s.name} · {money(s.price, info.currency)} · {s.duration} {id ? "menit" : "min"}</option>)}</select>
            <label className="block text-xs text-muted">{id ? "Tanggal dan jam, buka" : "Date and time (business local time), open"} {info.openTime}–{info.closeTime}<input required type="datetime-local" className={input} value={f.starts} onChange={(e) => setF({ ...f, starts: e.target.value })} /></label>
            <input required maxLength={80} aria-label={id ? "Nama Anda" : "Your name"} placeholder={id ? "Nama Anda" : "Your name"} autoComplete="name" className={input} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
            <input required maxLength={30} inputMode="tel" aria-label={id ? "Nomor telepon atau WhatsApp" : "Phone or WhatsApp number"} placeholder={id ? "No. HP / WhatsApp" : "Phone / WhatsApp"} autoComplete="tel" className={input} value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} />
            <input maxLength={300} aria-label={id ? "Catatan" : "Note"} placeholder={id ? "Catatan (opsional)" : "Note (optional)"} className={input} value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} />
            <p className="text-xs text-muted">{id ? `Nama dan nomor Anda dibagikan ke ${info.name} untuk mengurus pesanan ini.` : `Your name and number are shared with ${info.name} to manage this booking.`}</p>
            {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
            <button className={`${primary} w-full`} disabled={state === "sending"}>{state === "sending" ? (id ? "Memesan…" : "Booking…") : id ? "Pesan" : "Book"}</button>
          </form>
        ); }}
    </PublicShell>
  );
}
