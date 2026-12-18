"use client";
import { AppHeader } from "@/components/AppHeader";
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
  const FIXED_LABEL: Record<string, string> = { praise: "Pujian", spam: "Spam", suggestion: "Saran", other: "Lainnya" };
  const label = (k: string) => data?.topics.find((t) => t.key === k)?.label ?? k;
  const catLabel = (k: string | null, fallback: string) => (k ? FIXED_LABEL[k] ?? label(k) : fallback);
  const chip = (active: boolean) => `rounded-full border px-3 py-1 text-sm ${active ? "border-brand bg-brand text-white" : "border-line bg-white hover:border-brand"}`;

  return (
    <main className="mx-auto w-full max-w-6xl space-y-5 p-6">
      <AppHeader active="inbox" />

      <section className="flex flex-wrap items-center gap-3 rounded-2xl border border-line bg-white p-4 shadow-sm">
        <input type="file" accept=".csv" disabled={busy} onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} />
        <button disabled={busy || n("pending") === 0} onClick={classifyAll} className="rounded-full bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-dark disabled:opacity-40">Klasifikasikan</button>
        <button disabled={busy || n("done") + n("error") === 0} onClick={reclassify} className="rounded-full border border-line bg-white px-3 py-2 text-sm hover:border-brand disabled:opacity-40">Klasifikasi ulang semua</button>
        <span className="text-sm text-muted">{msg}</span>
        <span className="ml-auto text-sm text-muted">pending {n("pending")} · selesai {n("done")} · error {n("error")}</span>
      </section>

      {data && data.topicStats.length > 0 && (
        <section>
          <h2 className="mb-2 text-sm font-medium text-muted">Topik yang dibicarakan (rata-rata sentimen 0–4)</h2>
          <div className="grid grid-cols-2 gap-2 md:grid-cols-3 lg:grid-cols-6">
            {data.topicStats.map((t) => (
              <button key={t.key} onClick={() => setFilter({ kind: "topic", v: t.key })}
                className={`rounded-xl border border-line bg-white p-3 text-left shadow-sm hover:border-brand ${filter?.v === t.key ? "ring-2 ring-brand" : ""}`}>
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
            className={chip(filter?.kind === "category" && filter.v === c.category)}>{catLabel(c.category, "")} ({c.n})</button>
        ))}
      </section>

      <div className="overflow-x-auto rounded-2xl border border-line bg-white shadow-sm"><table className="w-full text-sm">
        <thead><tr className="border-b border-line text-left text-muted">
          <th className="px-4 py-2">Urgensi</th><th className="px-2">Kategori</th><th className="px-2">Topik</th><th className="px-2">Sentimen</th><th className="px-2">Churn</th><th className="px-2">Balas?</th><th className="w-1/3">Teks</th>
        </tr></thead>
        <tbody>
          {data?.items.map((i) => (
            <tr key={i.id} className="border-b border-line align-top last:border-0">
              <td className="px-4 py-2 font-medium">{fmt(i.urgency)}</td>
              <td className="px-2">{catLabel(i.category, i.status)}</td>
              <td className="px-2 text-muted">{(i.topics ?? []).map(label).join(", ")}</td>
              <td className={`px-2 ${tone(i.sentiment)}`}>{fmt(i.sentiment)}</td>
              <td className="px-2">{fmt(i.churnRisk)}</td>
              <td className="px-2">{i.needsHuman ? "ya" : ""}</td>
              <td className="px-2 py-2">{i.text.slice(0, 220)}</td>
            </tr>
          ))}
        </tbody>
      </table></div>
    </main>
  );
}
