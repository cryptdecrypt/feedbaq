"use client";
import { useCallback, useEffect, useState } from "react";
import { BrandIcon } from "@/components/BrandIcon";
import { api, jsonInit } from "@/lib/client";

const CHANNELS = [
  { key: "slack", name: "Slack", hint: "In Slack, add the Incoming Webhooks app, pick a channel and copy the address. Other Slack-compatible webhooks work here too.", placeholder: "https://hooks.slack.com/services/…" },
  { key: "discord", name: "Discord", hint: "In Discord: channel settings, Integrations, Webhooks, New webhook, Copy webhook URL.", placeholder: "https://discord.com/api/webhooks/…" },
] as const;

/** One box per chat app; both can be on at the same time. */
export function ChatAlerts() {
  const [saved, setSaved] = useState<Record<string, string | null>>({});
  const load = useCallback(async () => { const r = await api<Record<string, string | null>>("/api/webhook"); if (r.ok) setSaved(r.data); }, []);
  useEffect(() => { let live = true; Promise.resolve().then(() => { if (live) load(); }); return () => { live = false; }; }, [load]);
  return <>{CHANNELS.map(({ key, ...c }) => <ChannelBox key={key} id={key} {...c} saved={saved[key] ?? null} reload={load} />)}</>;
}

function ChannelBox({ id, name, hint, placeholder, saved, reload }: { id: string; name: string; hint: string; placeholder: string; saved: string | null; reload: () => void }) {
  const [url, setUrl] = useState("");
  const [msg, setMsg] = useState("");
  async function save(value: string) {
    const r = await api<{ error?: string }>("/api/webhook", jsonInit("PUT", { channel: id, url: value }));
    setMsg(r.ok ? (value ? "Saved." : "Removed.") : r.data.error ?? "Failed");
    if (r.ok) setUrl("");
    reload();
  }
  async function test() {
    const r = await api<{ error?: string }>("/api/webhook", jsonInit("POST", { channel: id }));
    setMsg(r.ok ? "Test message sent. Check your channel." : r.data.error ?? "Failed");
  }
  const btn = "min-h-11 rounded-full border border-line bg-white px-4 text-sm hover:border-brand disabled:opacity-40";
  return (
    <section id={id} className="scroll-mt-24 rounded-2xl border border-line bg-white p-5 shadow-sm">
      <div className="flex items-center gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-line"><BrandIcon name={id} /></span>
        <h2 className="font-display text-xl font-bold">{name} alerts</h2>
        {saved && <span className="ml-auto rounded-full bg-green-100 px-2.5 py-0.5 text-xs font-medium text-green-800">Connected</span>}
      </div>
      <p className="mt-2 text-sm text-muted">When a review is decided as <b>Escalate now</b>, a message with the review text is posted to your channel. {hint}</p>
      {saved && <p className="mt-2 text-sm">Current: <code className="rounded bg-slate-100 px-1.5 py-0.5">{saved}</code></p>}
      <div className="mt-3 flex flex-wrap gap-2">
        <input value={url} onChange={(e) => setUrl(e.target.value)} placeholder={placeholder} aria-label={`${name} webhook address`} className="min-h-11 w-full rounded-lg border border-line px-3 text-base sm:w-auto sm:flex-1 sm:text-sm" />
        <button type="button" disabled={!url.trim()} onClick={() => save(url.trim())} className="min-h-11 rounded-full bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-dark disabled:opacity-40">Save</button>
        <button type="button" disabled={!saved} onClick={test} className={btn}>Send test</button>
        <button type="button" disabled={!saved} onClick={() => save("")} className={btn}>Remove</button>
      </div>
      {msg && <p role="status" className="mt-2 text-sm text-brand">{msg}</p>}
    </section>
  );
}
