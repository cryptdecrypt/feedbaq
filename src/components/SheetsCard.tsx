"use client";
import { useCallback, useEffect, useState } from "react";
import { BrandIcon } from "@/components/BrandIcon";
import { api, jsonInit } from "@/lib/client";

type State = { available: boolean; connected: boolean; url: string | null; lastExport: string | null; sales: boolean };
const NOTE: Record<string, string> = { connected: "Google Sheets connected. Press Export now.", denied: "Google did not grant access. Try again and allow the file permission.", failed: "Could not connect Google Sheets. Try again." };
const btn = "inline-flex min-h-11 items-center justify-center rounded-full border border-line bg-white px-4 text-sm font-semibold hover:border-brand disabled:opacity-40";
const primary = "inline-flex min-h-11 items-center justify-center rounded-full bg-brand px-5 text-sm font-semibold text-white hover:bg-brand-dark disabled:opacity-40";

export function SheetsCard() {
  const [s, setS] = useState<State | null>(null);
  const [msg, setMsg] = useState(""), [busy, setBusy] = useState(false);
  const load = useCallback(async () => { const r = await api<State>("/api/sheets"); if (r.ok) setS(r.data); }, []);
  useEffect(() => { Promise.resolve().then(() => { setMsg(NOTE[new URLSearchParams(window.location.search).get("sheets") ?? ""] ?? ""); load(); }); }, [load]);

  async function run(method: "POST" | "DELETE", done: string) {
    setBusy(true); setMsg("");
    const r = await api<{ error?: string }>("/api/sheets", jsonInit(method, {}));
    setBusy(false);
    setMsg(r.ok ? done : r.data.error ?? "Failed");
    load();
  }
  if (!s?.available) return null;
  return (
    <section id="sheets" className="rounded-2xl border border-line bg-white p-5 shadow-sm">
      <h2 className="flex items-center gap-2 font-display text-xl font-bold"><BrandIcon name="google_sheets" /> Google Sheets</h2>
      <p className="mt-1 text-sm text-muted">Send your reviews{s.sales ? " and sales" : ""} to a spreadsheet in your Google Drive. Feedbaq can only open the file it creates, not your other files.{s.sales ? "" : " Sales are part of the paid plans."}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        {!s.connected ? <a className={primary} href="/api/sheets/start">Connect Google Sheets</a> : <>
          <button className={primary} disabled={busy} onClick={() => run("POST", "Exported.")}>{busy ? "Working…" : "Export now"}</button>
          {s.url && <a className={btn} href={s.url} target="_blank" rel="noreferrer">Open spreadsheet</a>}
          <button className={btn} disabled={busy} onClick={() => run("DELETE", "Google Sheets disconnected. The spreadsheet stays in your Drive.")}>Disconnect</button></>}
      </div>
      {s.lastExport && <p className="mt-2 text-xs text-muted">Last export {new Date(s.lastExport).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}</p>}
      {msg && <p className="mt-3 rounded-lg bg-brand-soft px-3 py-2 text-sm text-brand" role="status">{msg}</p>}
    </section>
  );
}
