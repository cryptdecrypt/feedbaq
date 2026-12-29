"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { AppHeader } from "@/components/AppHeader";
import { BRAND, BRAND_IMG, BrandIcon } from "@/components/BrandIcon";
import { api, jsonInit } from "@/lib/client";
import type { Tile } from "@/app/api/connectors/route";
import { Skeleton } from "@/components/Mobile";

const ICON: Record<string, { bg: string; d: string }> = {
  feed_url: { bg: "bg-emerald-100 text-emerald-700", d: "M5 4h14v16H5zM5 9h14M5 14h14M10 4v16" },
  appstore_connect: { bg: "bg-sky-100 text-sky-700", d: "M12 3l7 4v6c0 4-3 7-7 8-4-1-7-4-7-8V7z" },
  google_play: { bg: "bg-green-100 text-green-700", d: "M6 4l13 8-13 8z" },
  trustpilot: { bg: "bg-lime-100 text-lime-700", d: "M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z" },
  woocommerce: { bg: "bg-violet-100 text-violet-700", d: "M4 6h16l-2 9H6zM9 20h.01M16 20h.01" },
  tokopedia: { bg: "bg-green-100 text-green-700", d: "M5 8h14l-1 12H6zM9 8a3 3 0 016 0" },
  form: { bg: "bg-rose-100 text-rose-700", d: "M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h3v3M20 14v6h-6" },
  csv: { bg: "bg-amber-100 text-amber-700", d: "M12 16V4M7 9l5-5 5 5M4 20h16" },
  alerts: { bg: "bg-fuchsia-100 text-fuchsia-700", d: "M6 16V11a6 6 0 0112 0v5l2 2H4zM10 21h4" },
  api: { bg: "bg-indigo-100 text-indigo-700", d: "M8 7l-5 5 5 5M16 7l5 5-5 5M14 4l-4 16" },
};
const GROUPS = ["Review sources", "Alerts", "Google apps", "Marketplaces", "Developers"] as const;
const FILTERS = ["All", "Connected", ...GROUPS] as const;
const SOURCES = ["feed_url", "google_business", "appstore_connect", "google_play", "trustpilot", "woocommerce"];
const button = "inline-flex min-h-11 shrink-0 items-center justify-center rounded-full px-4 text-sm font-semibold transition-colors";

export default function ConnectorsPage() {
  const [tiles, setTiles] = useState<Tile[] | null>(null);
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>("All");
  const [error, setError] = useState("");
  useEffect(() => { let live = true; api<{ tiles: Tile[] }>("/api/connectors").then((r) => { if (live && r.ok) setTiles(r.data.tiles); }); return () => { live = false; }; }, []);
  const shown = (tiles ?? []).filter((t) => (t.name + t.desc).toLowerCase().includes(q.trim().toLowerCase()) && (filter === "All" || (filter === "Connected" ? !!t.connected : t.group === filter)));

  async function want(t: Tile) {
    setError("");
    const r = await api("/api/sources/vote", jsonInit("POST", { connector: t.key, on: !t.wanted }));
    if (r.ok) setTiles((all) => all && all.map((x) => (x.key === t.key ? { ...x, wanted: !t.wanted } : x)));
    else setError("That did not work. Try again.");
  }
  const state = (t: Tile) => t.soon ? (t.wanted ? "Requested. Not available yet." : "Not available yet")
    : t.connected ? (SOURCES.includes(t.key) ? `${t.connected} connected` : "Connected") : t.connected === 0 ? "Not connected yet" : "Ready to use";

  return (
    <main className="mx-auto w-full max-w-5xl space-y-6 p-6">
      <AppHeader active="connectors" />
      <div>
        <h1 className="font-display text-3xl font-bold">Connectors</h1>
        <p className="mt-1 text-sm text-muted">Connect the apps you already use. Reviews come in on their own and urgent ones reach you.</p>
      </div>
      <div className="under-bar space-y-3">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search connectors" aria-label="Search connectors" className="min-h-11 w-full rounded-xl border border-line bg-white px-4 text-base" />
        <div className="flex snap-x gap-2 overflow-x-auto pb-1 [&>*]:shrink-0 [&>*]:snap-start lg:flex-wrap" role="group" aria-label="Filter connectors">
          {FILTERS.map((f) => <button key={f} aria-pressed={filter === f} onClick={() => setFilter(f)} className={`min-h-11 rounded-full border px-4 text-sm font-medium ${filter === f ? "border-brand bg-brand-soft text-brand" : "border-line bg-white hover:border-brand"}`}>{f}</button>)}
        </div>
      </div>
      {!!tiles?.some((t) => SOURCES.includes(t.key) && t.connected) && (
        <p className="rounded-xl border border-line bg-white px-4 py-3 text-sm">You have connected sources. <Link href="/sources" className="font-semibold text-brand underline">Manage them</Link>: sync schedule, sync now, pause or remove.</p>
      )}
      {error && <p className="text-sm text-red-700" role="alert">{error}</p>}
      {tiles === null && <Skeleton rows={4} />}
      {GROUPS.map((g) => {
        const list = shown.filter((t) => t.group === g);
        if (!list.length) return null;
        return (
          <section key={g}>
            <h2 className="mb-2 text-sm font-semibold text-muted">{g}</h2>
            <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-white">
              {list.map((t) => { const ic = ICON[t.key] ?? ICON.api; return (
                <li key={t.key} className="flex flex-wrap items-center gap-x-4 gap-y-3 p-4 sm:flex-nowrap">
                  <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${BRAND[t.key] || BRAND_IMG[t.key] ? "border border-line bg-white" : ic.bg}`}>
                    {BRAND[t.key] || BRAND_IMG[t.key] ? <BrandIcon name={t.key} /> : <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={ic.d} /></svg>}</span>
                  <div className="min-w-0 flex-1">
                    <h3 className="font-semibold">{t.name}{t.beta && <span className="ml-2 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-medium text-amber-800">Beta</span>}</h3>
                    <p className="text-sm text-muted">{t.desc}</p>
                    <p className={`mt-0.5 text-xs font-medium ${t.connected ? "text-green-700" : "text-muted"}`}>{state(t)}</p>
                  </div>
                  {t.soon
                    ? <button onClick={() => want(t)} aria-pressed={!!t.wanted} className={`${button} w-full border border-line hover:border-brand sm:w-32 ${t.wanted ? "bg-brand-soft text-brand" : ""}`}>{t.wanted ? "Requested ✓" : "Request"}</button>
                    : <Link href={t.href} className={`${button} w-full sm:w-32 ${t.connected ? "border border-line hover:border-brand hover:text-brand" : "bg-brand text-white hover:bg-brand-dark"}`}>{t.connected && t.action === "Connect" ? "Add another" : t.action}</Link>}
                </li>); })}
            </ul>
          </section>);
      })}
      {tiles && shown.length === 0 && <p className="text-sm text-muted">No connector matches that.</p>}
    </main>
  );
}
