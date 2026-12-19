"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { AppHeader } from "@/components/AppHeader";
import { api, jsonInit } from "@/lib/client";

type Src = { id: number; type: string; name: string; every_minutes: number; enabled: boolean; last_run_at: string | null; last_status: string | null; last_error: string | null; last_new: number; total_new: number };
type List = { sources: Src[]; votes: string[]; plan: string; hosted: boolean; max: number };

const EVERY: Record<number, string> = { 60: "Every hour", 1440: "Every day", 10080: "Every week" };
const COMING: { key: string; name: string; note: string }[] = [
  { key: "google_business", name: "Google Business Profile", note: "Needs Google's approval for API access" },
  { key: "app_store", name: "App Store", note: "Needs your App Store Connect API key" },
  { key: "trustpilot", name: "Trustpilot", note: "Needs your Trustpilot API key" },
  { key: "google_play", name: "Google Play", note: "Needs a Play Console service account" },
  { key: "shopee", name: "Shopee", note: "Needs Shopee Open Platform approval" },
  { key: "tiktok_shop", name: "TikTok Shop", note: "Needs TikTok Shop Partner approval" },
  { key: "tokopedia", name: "Tokopedia", note: "Needs platform approval" },
  { key: "lazada", name: "Lazada", note: "Needs platform approval" },
  { key: "amazon", name: "Amazon", note: "Needs Selling Partner approval" },
  { key: "shopify", name: "Shopify", note: "Via your review app's export" },
];
const ago = (s: string | null) => {
  if (!s) return "not yet";
  const m = Math.round((Date.now() - new Date(s).getTime()) / 60000);
  return m < 1 ? "just now" : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : `${Math.round(m / 1440)} d ago`;
};

export default function SourcesPage() {
  const [d, setD] = useState<List | null>(null);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [kind, setKind] = useState<"" | "feed_url">("feed_url");
  const [f, setF] = useState({ name: "", appId: "", country: "us", url: "", every: "daily" });
  const load = useCallback(async () => { const r = await api<List>("/api/sources"); if (r.ok) setD(r.data); }, []);
  useEffect(() => { let live = true; Promise.resolve().then(() => { if (live) load(); }); const t = setInterval(load, 30000); return () => { live = false; clearInterval(t); }; }, [load]);

  async function add() {
    setBusy(true); setMsg("Checking the source...");
    const body = { type: "feed_url", name: f.name || undefined, url: f.url, every: f.every };
    const r = await api<{ id?: number; error?: string }>("/api/sources", jsonInit("POST", body));
    if (r.ok && r.data.id) {
      setMsg("Connected. Pulling the first reviews and deciding them...");
      await api(`/api/sources/${r.data.id}`, { method: "POST" });
      setF({ name: "", appId: "", country: "us", url: "", every: "daily" }); setMsg("Connected. Your first reviews are in the inbox.");
    } else setMsg(r.data.error ?? "Failed");
    setBusy(false); load();
  }
  async function act(id: number, what: "run" | "pause" | "resume" | "delete") {
    setBusy(true);
    if (what === "run") { const r = await api<{ added?: number; error?: string }>(`/api/sources/${id}`, { method: "POST" }); setMsg(r.ok ? `Done: ${r.data.added} new reviews.` : r.data.error ?? "Failed"); }
    else if (what === "delete") await api(`/api/sources/${id}`, { method: "DELETE" });
    else await api(`/api/sources/${id}`, jsonInit("PATCH", { enabled: what === "resume" }));
    setBusy(false); load();
  }
  async function every(id: number, v: string) { const r = await api<{ error?: string }>(`/api/sources/${id}`, jsonInit("PATCH", { every: v })); if (!r.ok) setMsg(r.data.error ?? "Failed"); load(); }
  async function vote(key: string, on: boolean) { await api("/api/sources/vote", jsonInit("POST", { connector: key, on })); load(); }

  const input = "w-full rounded-lg border border-line bg-white px-3 py-2 text-sm";
  const card = "rounded-2xl border border-line bg-white p-5 shadow-sm";
  const paid = d ? !d.hosted || d.plan !== "trial" : true;
  return (
    <main className="mx-auto w-full max-w-4xl space-y-6 p-6">
      <AppHeader active="sources" />
      <div>
        <h1 className="font-display text-3xl font-bold">Sources</h1>
        <p className="mt-1 text-sm text-muted">Connect a place where reviews live. Feedbaq pulls new ones on your schedule, decides what to do with each, and alerts your team. No uploads needed.</p>
      </div>
      {msg && <p className="rounded-lg bg-brand-soft px-3 py-2 text-sm text-brand">{msg}</p>}

      <section className={card}>
        <div className="flex items-center justify-between"><h2 className="font-display text-xl font-bold">Connected sources</h2>
          {d && <span className="text-xs text-muted">{d.sources.length} of {d.max}</span>}</div>
        {d && d.sources.length === 0 && <p className="mt-3 text-sm text-muted">Nothing connected yet. Add your first source below. It takes under a minute.</p>}
        <ul className="mt-3 divide-y divide-line">
          {d?.sources.map((s) => (
            <li key={s.id} className="flex flex-wrap items-center gap-3 py-3 text-sm">
              <span className={`h-2.5 w-2.5 rounded-full ${!s.enabled ? "bg-slate-300" : s.last_status === "error" ? "bg-red-500" : "bg-green-500"}`} aria-hidden="true" />
              <div className="min-w-[12rem] flex-1">
                <div className="font-semibold">{s.name}</div>
                <div className="text-xs text-muted">
                  Sheet or CSV link · last sync {ago(s.last_run_at)} · {s.total_new} reviews in total
                  {!s.enabled && " · paused"}
                </div>
                {s.last_status === "error" && <div className="text-xs text-red-700">{s.last_error}</div>}
              </div>
              <select value={s.every_minutes} onChange={(e) => every(s.id, e.target.value === "60" ? "hourly" : e.target.value === "10080" ? "weekly" : "daily")} className="rounded-lg border border-line bg-white px-2 py-1 text-xs" aria-label="Sync schedule">
                {Object.entries(EVERY).map(([m, l]) => <option key={m} value={m} disabled={m === "60" && !paid}>{l}{m === "60" && !paid ? " (paid)" : ""}</option>)}
              </select>
              <button disabled={busy} onClick={() => act(s.id, "run")} className="rounded-full border border-line px-3 py-1 text-xs hover:border-brand disabled:opacity-40">Sync now</button>
              <button disabled={busy} onClick={() => act(s.id, s.enabled ? "pause" : "resume")} className="rounded-full border border-line px-3 py-1 text-xs hover:border-brand disabled:opacity-40">{s.enabled ? "Pause" : "Resume"}</button>
              <button disabled={busy} onClick={() => confirm("Remove this source? Reviews already pulled stay in your inbox.") && act(s.id, "delete")} className="rounded-full border border-line px-3 py-1 text-xs hover:border-red-400 hover:text-red-700 disabled:opacity-40">Remove</button>
            </li>
          ))}
        </ul>
      </section>

      <section className={card}>
        <h2 className="font-display text-xl font-bold">Add a source</h2>
        <p className="mt-1 text-sm text-muted">Collect reviews with a Google Form or a Sheet (or any CSV link), publish it, and paste the link. Feedbaq reads it on your schedule.</p>
        {kind && (
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <label className="text-sm sm:col-span-2"><span className="mb-1 block font-medium">Link to the CSV</span><input className={input} value={f.url} onChange={(e) => setF({ ...f, url: e.target.value })} placeholder="https://docs.google.com/spreadsheets/d/e/…/pub?output=csv" />
              <span className="mt-1 block text-xs text-muted">In Google Sheets: File → Share → Publish to web → choose CSV. Needs a column named review, text or comment. Optional: rating, date.</span></label>
            <label className="text-sm"><span className="mb-1 block font-medium">Name (optional)</span><input className={input} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} maxLength={60} /></label>
            <label className="text-sm"><span className="mb-1 block font-medium">Sync</span>
              <select className={input} value={f.every} onChange={(e) => setF({ ...f, every: e.target.value })}>
                <option value="hourly" disabled={!paid}>Every hour{!paid ? " (paid plans)" : ""}</option><option value="daily">Every day</option><option value="weekly">Every week</option></select></label>
            <div className="sm:col-span-2"><button disabled={busy || !f.url} onClick={add} className="rounded-full bg-brand px-5 py-2 text-sm font-semibold text-white hover:bg-brand-dark disabled:opacity-40">Connect and pull reviews</button></div>
          </div>
        )}
      </section>

      <section className={card}>
        <h2 className="font-display text-xl font-bold">More platforms</h2>
        <p className="mt-1 text-sm text-muted">These platforms only open their review data to approved apps or to your own API access, so each connector depends on approval. Tell us which one you need first. Votes decide the order.</p>
        <div className="mt-3 grid gap-2 sm:grid-cols-3">
          {COMING.map((c) => { const on = !!d?.votes.includes(c.key); return (
            <div key={c.key} className="rounded-xl border border-line p-3">
              <div className="flex items-center justify-between gap-2"><span className="text-sm font-semibold">{c.name}</span><span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] text-slate-600">Planned</span></div>
              <p className="mt-1 text-xs text-muted">{c.note}</p>
              <button onClick={() => vote(c.key, !on)} className={`mt-2 rounded-full border px-3 py-1 text-xs ${on ? "border-brand bg-brand-soft text-brand" : "border-line hover:border-brand"}`}>{on ? "Requested ✓" : "I need this"}</button>
            </div>); })}
        </div>
      </section>

      <p className="text-sm text-muted">Have the reviews somewhere else? <Link href="/import" className="text-brand underline">Upload a file once</Link> or <Link href="/integrations" className="text-brand underline">push them in with the API</Link>.</p>
    </main>
  );
}
