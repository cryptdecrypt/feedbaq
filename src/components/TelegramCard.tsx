"use client";
import { useEffect, useState } from "react";
import { BrandIcon } from "@/components/BrandIcon";
import { api, jsonInit } from "@/lib/client";

export function TelegramCard() {
  const [state, setState] = useState<{ available: boolean; chat: string | null } | null>(null);
  const [token, setToken] = useState(""), [chat, setChat] = useState(""), [msg, setMsg] = useState(""), [busy, setBusy] = useState(false);
  useEffect(() => { let live = true; api<{ available: boolean; chat: string | null }>("/api/telegram").then((r) => { if (live && r.ok) setState(r.data); }); return () => { live = false; }; }, []);

  async function send(method: "PUT" | "POST", body: object, done: string) {
    setBusy(true); setMsg("");
    const r = await api<{ chat?: string | null; error?: string }>("/api/telegram", jsonInit(method, body));
    setBusy(false);
    setMsg(r.ok ? done : r.data.error ?? "Failed");
    if (r.ok && method === "PUT") { setToken(""); setChat(""); setState((s) => s && { ...s, chat: r.data.chat ?? null }); }
  }
  if (!state?.available) return null;
  const input = "min-h-11 w-full rounded-lg border border-line px-3 text-base";
  const btn = "min-h-11 rounded-full border border-line bg-white px-4 text-sm font-semibold hover:border-brand disabled:opacity-40";
  return (
    <section id="telegram" className="rounded-2xl border border-line bg-white p-5 shadow-sm">
      <h2 className="flex items-center gap-2 font-display text-xl font-bold"><BrandIcon name="telegram" /> Telegram alerts</h2>
      <p className="mt-1 text-sm text-muted">When a review is decided as <b>Escalate now</b>, your own Telegram bot sends you the review text.</p>
      <ol className="mt-3 list-decimal space-y-1 pl-5 text-sm">
        <li>In Telegram, open <a className="text-brand underline" href="https://t.me/BotFather" target="_blank" rel="noreferrer">@BotFather</a>, send <code>/newbot</code> and copy the token it gives you.</li>
        <li>Open your new bot and press <b>Start</b>. For a group, add the bot and send a message there.</li>
        <li>Paste the token below and save. We send a test message.</li>
      </ol>
      <p className="mt-3 text-sm">Current: {state.chat ? <>connected to chat <code className="rounded bg-slate-100 px-1.5 py-0.5">{state.chat}</code></> : <span className="text-muted">not connected</span>}</p>
      <form className="mt-3 grid gap-2 sm:grid-cols-[2fr_1fr_auto]" onSubmit={(e) => { e.preventDefault(); send("PUT", { token, chat }, "Connected. Check Telegram for the test message."); }}>
        <input type="password" aria-label="Bot token" placeholder="Bot token" autoComplete="off" className={input} value={token} onChange={(e) => setToken(e.target.value)} />
        <input aria-label="Chat ID (optional)" placeholder="Chat ID (optional)" autoComplete="off" className={input} value={chat} onChange={(e) => setChat(e.target.value)} />
        <button disabled={busy || !token.trim()} className="min-h-11 rounded-full bg-brand px-5 text-sm font-semibold text-white hover:bg-brand-dark disabled:opacity-40">Save</button>
      </form>
      {state.chat && <div className="mt-2 flex flex-wrap gap-2">
        <button className={btn} disabled={busy} onClick={() => send("POST", {}, "Test message sent.")}>Send test</button>
        <button className={btn} disabled={busy} onClick={() => send("PUT", { token: "" }, "Telegram removed.")}>Remove</button>
      </div>}
      {msg && <p className="mt-3 rounded-lg bg-brand-soft px-3 py-2 text-sm text-brand" role="status">{msg}</p>}
    </section>
  );
}
