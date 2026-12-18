"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

type Item = {
  id: number; text: string; status: string; category: string | null; topics: string[] | null;
  urgency: number | null; sentiment: number | null; churnRisk: number | null; needsHuman: boolean | null;
};
type Data = {
  items: Item[]; stats: { status: string; n: number }[]; categories: { category: string; n: number }[];
  topicStats: { key: string; n: number; sentiment: number }[]; topics: { key: string; label: string }[];
};

const fmt = (v: number | null) => (v == null ? "-" : v.toFixed(1));
const tone = (s: number | null) => (s == null ? "" : s < 1.5 ? "text-red-700" : s < 2.5 ? "text-amber-700" : "text-green-700");

export default function Home() {
  const [data, setData] = useState<Data | null>(null);
  const [filter, setFilter] = useState<{ kind: "category" | "topic"; v: string } | null>(null);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  const [tick, setTick] = useState(0);
  const load = useCallback(async () => { setTick((t) => t + 1); }, []);
  useEffect(() => {
    let live = true;
    const qs = filter ? `?${filter.kind}=${encodeURIComponent(filter.v)}` : "";
    fetch("/api/items" + qs).then((r) => r.json()).then((d) => { if (live) setData(d); });
    return () => { live = false; };
  }, [filter, tick]);

  async function upload(f: File) {
    setBusy(true); setMsg("Mengunggah...");
    const fd = new FormData(); fd.append("file", f);
    const r = await fetch("/api/import", { method: "POST", body: fd });
    const j = await r.json();
    setMsg(r.ok ? `Diterima ${j.received}, baru ${j.inserted}, duplikat ${j.duplicates}` : j.error);
    setBusy(false); load();
  }

  async function classifyAll() {
    setBusy(true);
    for (;;) {
      setMsg("Mengklasifikasi...");
      const r = await fetch("/api/classify", { method: "POST" });
      const j = await r.json();
      if (!r.ok) { setMsg(j.error); break; }
      await load();
      if (j.stopped) { setMsg(`Dihentikan: ${j.stopped}`); break; }
      if (j.remaining === 0 || (j.done === 0 && j.failed === 0)) { setMsg("Selesai"); break; }
      setMsg(`Sisa ${j.remaining}...`);
    }
    setBusy(false);
  }

  async function reclassify() {
    if (!confirm("Klasifikasi ulang SEMUA item dengan topik terbaru? Ini memakai kuota Jev sebanyak jumlah item.")) return;
    const j = await (await fetch("/api/reclassify", { method: "POST" })).json();
    setMsg(`${j.reset} item ditandai untuk diklasifikasi ulang`); load();
  }

  const n = (s: string) => data?.stats.find((x) => x.status === s)?.n ?? 0;
  const label = (k: string) => data?.topics.find((t) => t.key === k)?.label ?? k;
  const chip = (active: boolean) => `rounded border px-3 py-1 text-sm ${active ? "bg-black text-white" : ""}`;

  return (
    <main className="mx-auto max-w-6xl p-6 space-y-5">
      <header className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">ReviewPilot</h1>
        <nav className="flex gap-4 text-sm">
          <span className="font-medium">Inbox</span>
          <Link href="/topics" className="text-gray-500 hover:text-black">Topik</Link>
        </nav>
      </header>

      <section className="flex flex-wrap items-center gap-3 rounded border p-4">
        <input type="file" accept=".csv" disabled={busy} onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} />
        <button disabled={busy || n("pending") === 0} onClick={classifyAll} className="rounded bg-black px-4 py-2 text-white disabled:opacity-40">Klasifikasikan</button>
        <button disabled={busy || n("done") + n("error") === 0} onClick={reclassify} className="rounded border px-3 py-2 text-sm disabled:opacity-40">Klasifikasi ulang semua</button>
        <span className="text-sm text-gray-600">{msg}</span>
        <span className="ml-auto text-sm text-gray-500">pending {n("pending")} · selesai {n("done")} · error {n("error")}</span>
      </section>

      {data && data.topicStats.length > 0 && (
        <section>
          <h2 className="mb-2 text-sm font-medium text-gray-500">Topik yang dibicarakan (rata-rata sentimen 0–4)</h2>
          <div className="grid grid-cols-2 gap-2 md:grid-cols-3 lg:grid-cols-6">
            {data.topicStats.map((t) => (
              <button key={t.key} onClick={() => setFilter({ kind: "topic", v: t.key })}
                className={`rounded border p-3 text-left ${filter?.v === t.key ? "ring-2 ring-black" : ""}`}>
                <div className="text-sm">{label(t.key)}</div>
                <div className="text-xl font-semibold">{t.n}</div>
                <div className={`text-xs ${tone(t.sentiment)}`}>sentimen {t.sentiment}</div>
              </button>
            ))}
          </div>
        </section>
      )}

      <section className="flex flex-wrap gap-2">
        <button onClick={() => setFilter(null)} className={chip(!filter)}>Semua</button>
        {data?.categories.map((c) => (
          <button key={c.category} onClick={() => setFilter({ kind: "category", v: c.category })}
            className={chip(filter?.kind === "category" && filter.v === c.category)}>{c.category} ({c.n})</button>
        ))}
      </section>

      <table className="w-full text-sm">
        <thead><tr className="border-b text-left text-gray-500">
          <th className="py-2">Urgensi</th><th>Kategori</th><th>Topik</th><th>Sentimen</th><th>Churn</th><th>Balas?</th><th className="w-1/3">Teks</th>
        </tr></thead>
        <tbody>
          {data?.items.map((i) => (
            <tr key={i.id} className="border-b align-top">
              <td className="py-2 font-medium">{fmt(i.urgency)}</td>
              <td>{i.category ?? i.status}</td>
              <td className="text-gray-600">{(i.topics ?? []).map(label).join(", ")}</td>
              <td className={tone(i.sentiment)}>{fmt(i.sentiment)}</td>
              <td>{fmt(i.churnRisk)}</td>
              <td>{i.needsHuman ? "ya" : ""}</td>
              <td className="py-2">{i.text.slice(0, 220)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </main>
  );
}
