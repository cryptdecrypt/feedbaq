"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { AppHeader } from "@/components/AppHeader";
import { api } from "@/lib/client";
import type { Tile } from "@/app/api/connectors/route";

const ICON: Record<string, { bg: string; d: string }> = {
  feed_url: { bg: "bg-emerald-100 text-emerald-700", d: "M5 4h14v16H5zM5 9h14M5 14h14M10 4v16" },
  appstore_connect: { bg: "bg-sky-100 text-sky-700", d: "M12 3l7 4v6c0 4-3 7-7 8-4-1-7-4-7-8V7z" },
  google_play: { bg: "bg-green-100 text-green-700", d: "M6 4l13 8-13 8z" },
  trustpilot: { bg: "bg-lime-100 text-lime-700", d: "M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z" },
  woocommerce: { bg: "bg-violet-100 text-violet-700", d: "M4 6h16l-2 9H6zM9 20h.01M16 20h.01" },
  form: { bg: "bg-rose-100 text-rose-700", d: "M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h3v3M20 14v6h-6" },
  csv: { bg: "bg-amber-100 text-amber-700", d: "M12 16V4M7 9l5-5 5 5M4 20h16" },
  alerts: { bg: "bg-fuchsia-100 text-fuchsia-700", d: "M6 16V11a6 6 0 0112 0v5l2 2H4zM10 21h4" },
  api: { bg: "bg-indigo-100 text-indigo-700", d: "M8 7l-5 5 5 5M16 7l5 5-5 5M14 4l-4 16" },
};
const GROUPS = ["Review sources", "Alerts", "Developers"] as const;

export default function ConnectorsPage() {
  const [tiles, setTiles] = useState<Tile[] | null>(null);
  const [q, setQ] = useState("");
  useEffect(() => { let live = true; api<{ tiles: Tile[] }>("/api/connectors").then((r) => { if (live && r.ok) setTiles(r.data.tiles); }); return () => { live = false; }; }, []);
  const shown = (tiles ?? []).filter((t) => (t.name + t.desc).toLowerCase().includes(q.trim().toLowerCase()));
  return (
    <main className="mx-auto w-full max-w-5xl space-y-6 p-6">
      <AppHeader active="connectors" />
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-bold">Connectors</h1>
          <p className="mt-1 text-sm text-muted">Connect the places your reviews live. New reviews arrive on their own, and each gets a decision.</p>
        </div>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search connectors" aria-label="Search connectors" className="w-56 rounded-full border border-line bg-white px-4 py-2 text-sm outline-none focus:border-brand" />
      </div>
      {!!tiles?.some((t) => (t.key === "feed_url" || t.key === "appstore_connect" || t.key === "google_play" || t.key === "trustpilot" || t.key === "woocommerce") && t.connected) && (
        <p className="rounded-xl border border-line bg-white px-4 py-3 text-sm">You have connected sources. <Link href="/sources" className="font-semibold text-brand underline">Manage them</Link>: sync schedule, sync now, pause or remove.</p>
      )}
      {tiles === null && <p className="text-sm text-muted">Loading...</p>}
      {GROUPS.map((g) => {
        const list = shown.filter((t) => t.group === g);
        if (!list.length) return null;
        return (
          <section key={g}>
            <h2 className="mb-3 text-sm font-semibold text-muted">{g}</h2>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {list.map((t) => { const ic = ICON[t.key] ?? ICON.api; return (
                <div key={t.key} className="flex flex-col rounded-2xl border border-line bg-white p-5 shadow-sm transition hover:border-brand/50 hover:shadow-md">
                  <div className="flex items-start justify-between gap-2">
                    <span className={`flex h-11 w-11 items-center justify-center rounded-xl ${ic.bg}`}>
                      <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={ic.d} /></svg></span>
                    <span className="flex gap-1.5">
                      {t.beta && <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-medium text-amber-800">Beta</span>}
                      {!!t.connected && <span className="rounded-full bg-green-100 px-2 py-0.5 text-[11px] font-medium text-green-800">{t.key === "feed_url" || t.key === "appstore_connect" || t.key === "google_play" || t.key === "trustpilot" || t.key === "woocommerce" ? `${t.connected} connected` : "On"}</span>}
                    </span>
                  </div>
                  <h3 className="mt-3 font-display text-lg font-bold">{t.name}</h3>
                  <p className="mt-1 flex-1 text-sm text-muted">{t.desc}</p>
                  <Link href={t.href} className={`mt-4 inline-flex w-fit rounded-full px-4 py-1.5 text-sm font-semibold ${t.connected ? "border border-line hover:border-brand" : "bg-brand text-white hover:bg-brand-dark"}`}>{t.connected && t.action === "Connect" ? "Add another" : t.action}</Link>
                </div>); })}
            </div>
          </section>);
      })}
      {tiles && shown.length === 0 && <p className="text-sm text-muted">No connector matches that search.</p>}
    </main>
  );
}
