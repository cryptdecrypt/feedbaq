"use client";
import { useCallback, useEffect, useState } from "react";

type Item = {
  id: number; text: string; status: string; category: string | null; rating: number | null;
  urgency: number | null; sentiment: number | null; churnRisk: number | null; needsHuman: boolean | null;
};
type Data = { items: Item[]; stats: { status: string; n: number }[]; categories: { category: string; n: number }[] };

const fmt = (v: number | null) => (v == null ? "-" : v.toFixed(1));

export default function Home() {
  const [data, setData] = useState<Data | null>(null);
  const [cat, setCat] = useState<string>("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const r = await fetch("/api/items" + (cat ? `?category=${cat}` : ""));
    setData(await r.json());
  }, [cat]);
  useEffect(() => { load(); }, [load]);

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

  const n = (s: string) => data?.stats.find((x) => x.status === s)?.n ?? 0;

  return (
    <main className="mx-auto max-w-6xl p-6 space-y-5">
      <header className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">ReviewPilot</h1>
        <span className="text-sm text-gray-500">pending {n("pending")} · selesai {n("done")} · error {n("error")}</span>
      </header>

      <section className="flex flex-wrap items-center gap-3 rounded border p-4">
        <input type="file" accept=".csv" disabled={busy} onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} />
        <button disabled={busy || n("pending") === 0} onClick={classifyAll}
          className="rounded bg-black px-4 py-2 text-white disabled:opacity-40">Klasifikasikan</button>
        <span className="text-sm text-gray-600">{msg}</span>
      </section>

      <section className="flex flex-wrap gap-2">
        <button onClick={() => setCat("")} className={`rounded border px-3 py-1 text-sm ${cat === "" ? "bg-black text-white" : ""}`}>Semua</button>
        {data?.categories.map((c) => (
          <button key={c.category} onClick={() => setCat(c.category)}
            className={`rounded border px-3 py-1 text-sm ${cat === c.category ? "bg-black text-white" : ""}`}>{c.category} ({c.n})</button>
        ))}
      </section>

      <table className="w-full text-sm">
        <thead><tr className="border-b text-left text-gray-500">
          <th className="py-2">Urgensi</th><th>Kategori</th><th>Sentimen</th><th>Churn</th><th>Balas?</th><th className="w-1/2">Teks</th>
        </tr></thead>
        <tbody>
          {data?.items.map((i) => (
            <tr key={i.id} className="border-b align-top">
              <td className="py-2 font-medium">{fmt(i.urgency)}</td>
              <td>{i.category ?? i.status}</td>
              <td>{fmt(i.sentiment)}</td>
              <td>{fmt(i.churnRisk)}</td>
              <td>{i.needsHuman ? "ya" : ""}</td>
              <td className="py-2">{i.text.slice(0, 240)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </main>
  );
}
