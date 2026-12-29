"use client";
import { isFree } from "@/lib/plan-limits";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { AppHeader } from "@/components/AppHeader";
import { BrandIcon } from "@/components/BrandIcon";
import { api, jsonInit } from "@/lib/client";

type Src = { id: number; type: string; name: string; every_minutes: number; enabled: boolean; last_run_at: string | null; last_status: string | null; last_error: string | null; last_new: number; total_new: number };
type List = { sources: Src[]; connectors: string[]; plan: string; hosted: boolean; max: number };

const EVERY: Record<number, string> = { 60: "Every hour", 1440: "Every day", 10080: "Every week" };
const LABEL: Record<string, string> = { feed_url: "Sheet or CSV link", appstore_connect: "App Store", google_business: "Google reviews", google_play: "Google Play", trustpilot: "Trustpilot", woocommerce: "WooCommerce" };
const STEPS: Record<string, { link: [string, string]; steps: string[] }> = {
  appstore_connect: { link: ["https://appstoreconnect.apple.com/access/integrations/api", "Open App Store Connect"], steps: [
    "Go to Users and Access, then Integrations, then App Store Connect API.",
    "Press + to make a key. Choose the Customer Support role, which can also answer reviews.",
    "Download the .p8 file. Apple lets you download it only once.",
    "Copy the Issuer ID (above the list) and the Key ID (next to your key) into the boxes below.",
    "Open the .p8 file in a text editor and paste everything into Private key.",
    "The App ID is the number under App Information, in Apple ID."] },
  google_play: { link: ["https://console.cloud.google.com/iam-admin/serviceaccounts", "Open Google Cloud service accounts"], steps: [
    "In Google Cloud, pick or make a project and enable the Google Play Android Developer API.",
    "Create a service account, open it, then Keys, Add key, JSON. A file downloads.",
    "In Play Console open Users and permissions, Invite new users, and enter the service account email.",
    "Give it the permissions View app information and Reply to reviews, then send the invite.",
    "Paste the package name of your app and the whole JSON file below. Google only shares reviews from the last 7 days."] },
  trustpilot: { link: ["https://businessapp.b2b.trustpilot.com", "Open Trustpilot Business"], steps: [
    "In your Trustpilot Business account, open the API or integrations settings and create an API key.",
    "Copy your Business Unit ID.",
    "Paste both below."] },
  woocommerce: { link: ["https://woocommerce.com/document/woocommerce-rest-api/", "How WooCommerce keys work"], steps: [
    "In your store admin open WooCommerce, Settings, Advanced, REST API.",
    "Add a key and choose Read permission.",
    "Paste your store address, the consumer key and the consumer secret below."] },
};
const GOOGLE_RESULT: Record<string, string> = { connected: "Google reviews connected. The first reviews arrive with the next sync, or press Sync now.", noshop: "That Google account does not manage any business profile.", denied: "Google did not give permission. Try again and tick the business permission.", failed: "The Google sign-in did not finish. Try again." };
const ago = (s: string | null) => {
  if (!s) return "not yet";
  const m = Math.round((Date.now() - new Date(s).getTime()) / 60000);
  return m < 1 ? "just now" : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : `${Math.round(m / 1440)} d ago`;
};

export default function SourcesPage() {
  const [d, setD] = useState<List | null>(null);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [kind, setKind] = useState("feed_url");
  const blank = { name: "", url: "", appId: "", issuerId: "", keyId: "", privateKey: "", packageName: "", serviceAccount: "", businessUnitId: "", apiKey: "", storeUrl: "", consumerKey: "", consumerSecret: "", every: "daily" };
  const [f, setF] = useState(blank);
  useEffect(() => { const k = new URLSearchParams(window.location.search).get("add"); if (k) Promise.resolve().then(() => setKind(k));
    const g = new URLSearchParams(window.location.search).get("google"); if (g) Promise.resolve().then(() => setMsg(GOOGLE_RESULT[g] ?? GOOGLE_RESULT.failed)); }, []);
  const load = useCallback(async () => { const r = await api<List>("/api/sources"); if (r.ok) setD(r.data); }, []);
  useEffect(() => { let live = true; Promise.resolve().then(() => { if (live) load(); }); const t = setInterval(load, 30000); return () => { live = false; clearInterval(t); }; }, [load]);

  async function add() {
    setBusy(true); setMsg("Checking the source...");
    const name = f.name || undefined, every = f.every;
    const body = kind === "feed_url" ? { type: kind, name, url: f.url, every }
      : kind === "appstore_connect" ? { type: kind, name, appId: f.appId, issuerId: f.issuerId, keyId: f.keyId, privateKey: f.privateKey, every }
      : kind === "google_play" ? { type: kind, name, packageName: f.packageName, serviceAccount: f.serviceAccount, every }
      : kind === "woocommerce" ? { type: kind, name, storeUrl: f.storeUrl, consumerKey: f.consumerKey, consumerSecret: f.consumerSecret, every }
      : { type: kind, name, businessUnitId: f.businessUnitId, apiKey: f.apiKey, every };
    const r = await api<{ id?: number; error?: string }>("/api/sources", jsonInit("POST", body));
    if (r.ok && r.data.id) {
      setMsg("Connected. Pulling the first reviews and deciding them...");
      await api(`/api/sources/${r.data.id}`, { method: "POST" });
      setF(blank); setMsg("Connected. Your first reviews are in the inbox.");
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

  const input = "w-full rounded-lg border border-line bg-white px-3 py-2 text-sm";
  const card = "rounded-2xl border border-line bg-white p-5 shadow-sm";
  const paid = d ? !d.hosted || !isFree(d.plan) : true;
  return (
    <main className="mx-auto w-full max-w-4xl space-y-6 p-6">
      <AppHeader active="sources" />
      <div>
        <Link href="/connectors" className="text-sm text-brand hover:underline">← Connectors</Link>
        <h1 className="mt-1 font-display text-3xl font-bold">Connected sources</h1>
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
                  {LABEL[s.type] ?? s.type} · last sync {ago(s.last_run_at)} · {s.total_new} reviews in total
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
        {d && d.connectors.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-2" role="tablist">
            {["feed_url", ...d.connectors].map((k) => (
              <button key={k} role="tab" aria-selected={kind === k} onClick={() => { setKind(k); setMsg(""); }} className={`inline-flex min-h-11 items-center gap-2 rounded-full border px-4 text-sm font-medium ${kind === k ? "border-brand bg-brand-soft text-brand" : "border-line hover:border-brand"}`}><BrandIcon name={k} className="h-4 w-4" />{LABEL[k]}</button>
            ))}
          </div>
        )}
        {kind === "feed_url" && <p className="mt-3 text-sm text-muted">Collect reviews with a Google Form or a Sheet (or any CSV link), publish it, and paste the link. Feedbaq reads it on your schedule.</p>}
        {STEPS[kind] && (<div className="mt-3 rounded-xl bg-brand-soft p-4 text-sm">
          <ol className="list-decimal space-y-1 pl-5">{STEPS[kind].steps.map((x) => <li key={x}>{x}</li>)}</ol>
          <a href={STEPS[kind].link[0]} target="_blank" rel="noreferrer" className="mt-2 inline-block font-semibold text-brand underline">{STEPS[kind].link[1]}</a>
        </div>)}
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {kind === "feed_url" && (
            <label className="text-sm sm:col-span-2"><span className="mb-1 block font-medium">Link to the CSV</span><input className={input} value={f.url} onChange={(e) => setF({ ...f, url: e.target.value })} placeholder="https://docs.google.com/spreadsheets/d/e/…/pub?output=csv" />
              <span className="mt-1 block text-xs text-muted">In Google Sheets: File → Share → Publish to web → choose CSV. Needs a column named review, text or comment. Optional: rating, date.</span></label>)}
          {kind === "appstore_connect" && (<>
            <label className="text-sm"><span className="mb-1 block font-medium">App ID (numbers)</span><input className={input} value={f.appId} onChange={(e) => setF({ ...f, appId: e.target.value })} /></label>
            <label className="text-sm"><span className="mb-1 block font-medium">Key ID</span><input className={input} value={f.keyId} onChange={(e) => setF({ ...f, keyId: e.target.value })} /></label>
            <label className="text-sm sm:col-span-2"><span className="mb-1 block font-medium">Issuer ID</span><input className={input} value={f.issuerId} onChange={(e) => setF({ ...f, issuerId: e.target.value })} /></label>
            <label className="text-sm sm:col-span-2"><span className="mb-1 block font-medium">Private key (.p8 contents)</span><textarea rows={4} className={input} value={f.privateKey} onChange={(e) => setF({ ...f, privateKey: e.target.value })} autoComplete="off" /></label></>)}
          {kind === "google_play" && (<>
            <label className="text-sm sm:col-span-2"><span className="mb-1 block font-medium">Package name</span><input className={input} value={f.packageName} onChange={(e) => setF({ ...f, packageName: e.target.value })} placeholder="com.example.app" /></label>
            <label className="text-sm sm:col-span-2"><span className="mb-1 block font-medium">Service account key (JSON file contents)</span><textarea rows={5} className={input} value={f.serviceAccount} onChange={(e) => setF({ ...f, serviceAccount: e.target.value })} autoComplete="off" /></label></>)}
          {kind === "woocommerce" && (<>
            <label className="text-sm sm:col-span-2"><span className="mb-1 block font-medium">Store address</span><input className={input} value={f.storeUrl} onChange={(e) => setF({ ...f, storeUrl: e.target.value })} placeholder="https://shop.example.com" /></label>
            <label className="text-sm"><span className="mb-1 block font-medium">Consumer key</span><input className={input} value={f.consumerKey} onChange={(e) => setF({ ...f, consumerKey: e.target.value })} placeholder="ck_..." autoComplete="off" /></label>
            <label className="text-sm"><span className="mb-1 block font-medium">Consumer secret</span><input type="password" className={input} value={f.consumerSecret} onChange={(e) => setF({ ...f, consumerSecret: e.target.value })} placeholder="cs_..." autoComplete="off" /></label></>)}
          {kind === "trustpilot" && (<>
            <label className="text-sm"><span className="mb-1 block font-medium">Business Unit ID</span><input className={input} value={f.businessUnitId} onChange={(e) => setF({ ...f, businessUnitId: e.target.value })} /></label>
            <label className="text-sm"><span className="mb-1 block font-medium">API key</span><input type="password" className={input} value={f.apiKey} onChange={(e) => setF({ ...f, apiKey: e.target.value })} autoComplete="off" /></label></>)}
          <label className="text-sm"><span className="mb-1 block font-medium">Name (optional)</span><input className={input} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} maxLength={60} /></label>
          <label className="text-sm"><span className="mb-1 block font-medium">Sync</span>
            <select className={input} value={f.every} onChange={(e) => setF({ ...f, every: e.target.value })}>
              <option value="hourly" disabled={!paid}>Every hour{!paid ? " (paid plans)" : ""}</option><option value="daily">Every day</option><option value="weekly">Every week</option></select></label>
          <div className="sm:col-span-2"><button disabled={busy} onClick={add} className="rounded-full bg-brand px-5 py-2 text-sm font-semibold text-white hover:bg-brand-dark disabled:opacity-40">Connect and pull reviews</button></div>
        </div>
      </section>

      <p className="text-sm text-muted">Have the reviews somewhere else? <Link href="/import" className="text-brand underline">Upload a file once</Link> or <Link href="/integrations" className="text-brand underline">push them in with the API</Link>.</p>
    </main>
  );
}
