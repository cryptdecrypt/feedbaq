"use client";
import { useCallback, useEffect, useState } from "react";
import { AppHeader } from "@/components/AppHeader";
import { api, jsonInit } from "@/lib/client";

type Key = { id: number; name: string; prefix: string; created_at: string; last_used_at: string | null };
const day = (s: string | null) => (s ? new Date(s).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "never");

export default function IntegrationsPage() {
  const [saved, setSaved] = useState<string | null>(null);
  const [url, setUrl] = useState("");
  const [msg, setMsg] = useState("");
  const [keys, setKeys] = useState<Key[]>([]);
  const [name, setName] = useState("");
  const [fresh, setFresh] = useState("");
  const load = useCallback(async () => {
    const [w, k] = await Promise.all([api<{ url: string | null }>("/api/webhook"), api<{ keys: Key[] }>("/api/keys")]);
    if (w.ok) setSaved(w.data.url);
    if (k.ok) setKeys(k.data.keys);
  }, []);
  useEffect(() => { let live = true; Promise.resolve().then(() => { if (live) load(); }); return () => { live = false; }; }, [load]);

  async function saveHook(remove = false) {
    const r = await api<{ error?: string }>("/api/webhook", jsonInit("PUT", { url: remove ? "" : url }));
    setMsg(r.ok ? (remove ? "Webhook removed." : "Saved.") : r.data.error ?? "Failed");
    if (r.ok) setUrl("");
    load();
  }
  async function testHook() {
    const r = await api<{ error?: string }>("/api/webhook", jsonInit("POST", {}));
    setMsg(r.ok ? "Test message sent. Check your channel." : r.data.error ?? "Failed");
  }
  async function makeKey() {
    const r = await api<{ key?: string; error?: string }>("/api/keys", jsonInit("POST", { name }));
    if (r.ok && r.data.key) { setFresh(r.data.key); setName(""); } else setMsg(r.data.error ?? "Failed");
    load();
  }
  async function revoke(id: number) {
    await api(`/api/keys?id=${id}`, { method: "DELETE" });
    load();
  }
  const card = "rounded-2xl border border-line bg-white p-5 shadow-sm";
  const input = "w-full rounded-lg border border-line px-3 py-2 text-sm";
  const btn = "rounded-full border border-line bg-white px-4 py-2 text-sm hover:border-brand disabled:opacity-40";
  const origin = typeof window !== "undefined" ? window.location.origin : "https://your-feedbaq";

  return (
    <main className="mx-auto w-full max-w-4xl space-y-6 p-6">
      <AppHeader active="integrations" />
      <div>
        <h1 className="font-display text-3xl font-bold">Integrations</h1>
        <p className="mt-1 text-sm text-muted">Bring reviews in from anywhere, and send the urgent ones to where your team already works.</p>
      </div>
      {msg && <p className="rounded-lg bg-brand-soft px-3 py-2 text-sm text-brand">{msg}</p>}

      <section className="grid gap-3 md:grid-cols-4">
        {[["Google Form or Sheet link", "Scheduled pull: hourly, daily, weekly", true], ["CSV upload", "Trustpilot, Play Console, any file", true], ["API (push)", "Send reviews from any system", true],
          ["Slack / Discord", "Escalation alerts", true], ["Google Business Profile", "Needs Google approval", false], ["Shopee, TikTok Shop", "Needs platform approval", false], ["Zendesk / Gorgias", "Escalate to a ticket", false]].map(([t, d, on]) => (
          <div key={String(t)} className="rounded-xl border border-line bg-white p-3">
            <div className="flex items-center justify-between gap-2"><span className="text-sm font-semibold">{t}</span>
              <span className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${on ? "bg-green-100 text-green-800" : "bg-slate-100 text-slate-600"}`}>{on ? "Ready" : "Planned"}</span></div>
            <p className="mt-1 text-xs text-muted">{d}</p>
          </div>
        ))}
      </section>

      <section className={card}>
        <h2 className="font-display text-xl font-bold">Escalation alerts (Slack, Discord or any webhook)</h2>
        <p className="mt-1 text-sm text-muted">When a review is decided as <b>Escalate now</b>, a message with the review text is posted to this URL. Create an incoming webhook in Slack or Discord and paste it here. HTTPS only.</p>
        <p className="mt-3 text-sm">Current: {saved ? <code className="rounded bg-slate-100 px-1.5 py-0.5">{saved}</code> : <span className="text-muted">not set</span>}</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://hooks.slack.com/services/…" className={`${input} flex-1`} />
          <button disabled={!url.trim()} onClick={() => saveHook()} className="rounded-full bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-dark disabled:opacity-40">Save</button>
          <button disabled={!saved} onClick={testHook} className={btn}>Send test</button>
          <button disabled={!saved} onClick={() => saveHook(true)} className={btn}>Remove</button>
        </div>
      </section>

      <section className={card}>
        <h2 className="font-display text-xl font-bold">API keys</h2>
        <p className="mt-1 text-sm text-muted">Push reviews from your own systems (a booking tool, a form, a script). Reviews arrive in the inbox ready to classify.</p>
        {fresh && (
          <div className="mt-3 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm">
            <p className="font-semibold">Copy this key now. It is shown only once.</p>
            <code className="mt-1 block break-all rounded bg-white px-2 py-1">{fresh}</code>
            <button onClick={() => setFresh("")} className="mt-2 text-xs text-muted underline">I have saved it</button>
          </div>
        )}
        <div className="mt-3 flex gap-2">
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Key name, e.g. Booking system" className={`${input} flex-1`} maxLength={60} />
          <button disabled={!name.trim()} onClick={makeKey} className="rounded-full bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-dark disabled:opacity-40">Create key</button>
        </div>
        <ul className="mt-3 divide-y divide-line text-sm">
          {keys.length === 0 && <li className="py-2 text-muted">No keys yet.</li>}
          {keys.map((k) => (
            <li key={k.id} className="flex items-center justify-between gap-3 py-2">
              <span><b>{k.name}</b> <code className="text-xs text-muted">{k.prefix}…</code></span>
              <span className="text-xs text-muted">created {day(k.created_at)} · last used {day(k.last_used_at)}</span>
              <button onClick={() => revoke(k.id)} className="rounded-full border border-line px-3 py-0.5 text-xs hover:border-red-400 hover:text-red-700">Revoke</button>
            </li>
          ))}
        </ul>
        <pre className="mt-4 overflow-x-auto rounded-xl bg-slate-900 p-4 text-xs leading-relaxed text-slate-100">{`curl -X POST ${origin}/api/v1/reviews \\
  -H "Authorization: Bearer fq_YOUR_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"reviews":[{"text":"Loved the facial, will book again","rating":5,"date":"2026-12-01"}]}'`}</pre>
        <p className="mt-2 text-xs text-muted">Up to 500 reviews per request, 60 requests per minute. Duplicates are skipped.</p>
      </section>
    </main>
  );
}
