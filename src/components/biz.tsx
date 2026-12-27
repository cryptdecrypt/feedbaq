"use client";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { AppHeader } from "@/components/AppHeader";
import { api, jsonInit } from "@/lib/client";

export type Settings = { public_id: string; business_name: string; currency: string; timezone: string; phone: string | null; address: string | null; booking_open: boolean; capacity: number; open_time: string; close_time: string; tax_pct: number; service_pct: number; google_review_url: string | null };
export type Base = { settings: Settings; role: string; free: boolean };

export const input = "min-h-11 w-full rounded-lg border border-line bg-white px-3 text-base outline-none focus:border-brand sm:text-sm";
export const primary = "inline-flex min-h-11 items-center justify-center rounded-full bg-brand px-5 text-sm font-semibold text-white hover:bg-brand-dark disabled:opacity-40";
export const quiet = "inline-flex min-h-11 items-center justify-center rounded-full border border-line bg-white px-4 text-sm font-medium hover:border-brand hover:text-brand disabled:opacity-40";
export const card = "rounded-2xl border border-line bg-white p-4 shadow-sm";

export const money = (n: number, currency: string) => new Intl.NumberFormat(currency === "IDR" ? "id-ID" : "en-US", { style: "currency", currency, maximumFractionDigits: currency === "IDR" ? 0 : 2 }).format(n);
export const when = (iso: string, timeZone: string) => new Intl.DateTimeFormat("en-GB", { timeZone, dateStyle: "medium", timeStyle: "short" }).format(new Date(iso));
/** Cleans a typed amount. Rupiah has no decimals, so "15.000" means fifteen thousand. */
export const amount = (v: string, currency: string | undefined) => (currency === "IDR" || !currency ? v.replace(/\D/g, "") : v.replace(/[^\d.]/g, ""));

const DIAL: Record<string, string> = { "Asia/Jakarta": "62", "Asia/Makassar": "62", "Asia/Jayapura": "62", "Asia/Kuala_Lumpur": "60", "Asia/Singapore": "65", "Europe/London": "44", "Europe/Berlin": "49", "Australia/Sydney": "61", "Asia/Tokyo": "81", "Asia/Kolkata": "91", "Asia/Dubai": "971" };

/** WhatsApp link. A local number (leading 0) gets the business's country code. */
export function waLink(phone: string | null, text: string, timeZone?: string) {
  const code = DIAL[timeZone ?? ""] ?? "";
  const n = (phone ?? "").replace(/\D/g, "").replace(/^0/, code || "0");
  return `https://wa.me/${n}?text=${encodeURIComponent(text)}`;
}

/** Loads one business resource and posts actions back, then reloads. */
export function useBiz<T>(path: string) {
  const [data, setData] = useState<(T & Base) | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    let live = true;
    api<T & Base & { error?: string }>(`/api/biz/${path}`).then((r) => { if (!live) return; if (r.ok) setData(r.data); else if (r.status === 401) window.location.assign("/login"); else setError(r.data.error ?? "Could not load. Please refresh."); });
    return () => { live = false; };
  }, [path, tick]);
  const reload = useCallback(() => setTick((t) => t + 1), []);
  async function act<R = { ok: boolean }>(body: object): Promise<(R & { error?: string; clash?: boolean }) | null> {
    setBusy(true); setError("");
    const r = await api<R & { error?: string; clash?: boolean }>(`/api/biz/x`, jsonInit("POST", body));
    setBusy(false);
    if (!r.ok) { setError(r.data.error ?? "Something went wrong. Please try again."); if (r.status === 409) reload(); return r.data.clash || (r.data as { saved?: boolean }).saved ? r.data : null; }
    reload();
    return r.data;
  }
  return { data, error, setError, busy, act, reload };
}

export function BizPage({ active, title, hint, error, actions, children }: { active: Parameters<typeof AppHeader>[0]["active"]; title: string; hint: string; error: string; actions?: ReactNode; children: ReactNode }) {
  return (
    <main className="mx-auto w-full max-w-5xl space-y-5 p-4 sm:p-6">
      <AppHeader active={active} />
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div><h1 className="text-3xl font-bold">{title}</h1><p className="text-sm text-muted">{hint}</p></div>
        {actions}
      </div>
      {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</p>}
      {children}
    </main>
  );
}

export type Pick = { id: number; name: string; phone: string | null };
/** Customer chooser with search; the server returns at most 500 matches. */
export function CustomerPicker({ value, onChange, none }: { value: Pick | null; onChange: (c: Pick | null) => void; none: string }) {
  const [q, setQ] = useState("");
  const [list, setList] = useState<Pick[]>([]);
  useEffect(() => {
    let live = true;
    const t = setTimeout(() => api<{ customers: Pick[] }>(`/api/biz/customers?q=${encodeURIComponent(q)}`).then((r) => { if (live && r.ok) setList(r.data.customers); }), q ? 250 : 0);
    return () => { live = false; clearTimeout(t); };
  }, [q]);
  const options = value && !list.some((c) => c.id === value.id) ? [value, ...list] : list;
  return (
    <span className="grid gap-1">
      <input className={input} placeholder="Find a customer…" aria-label="Find a customer" value={q} onChange={(e) => setQ(e.target.value)} />
      <select className={input} aria-label="Customer" value={value?.id ?? ""} onChange={(e) => onChange(options.find((c) => String(c.id) === e.target.value) ?? null)}>
        <option value="">{none}</option>
        {options.map((c) => <option key={c.id} value={c.id}>{c.name}{c.phone ? ` · ${c.phone}` : ""}</option>)}
      </select>
    </span>
  );
}
