"use client";
import { AppHeader } from "@/components/AppHeader";
import { api, jsonInit } from "@/lib/client";
import { useEffect, useState } from "react";

type T = { key: string; label: string; description: string };

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "").slice(0, 30);

export default function Topics() {
  const [topics, setTopics] = useState<T[]>([]);
  const [presets, setPresets] = useState<{ id: string; label: string }[]>([]);
  const [msg, setMsg] = useState("");

  useEffect(() => {
    let live = true;
    api<{ topics: T[]; presets: { id: string; label: string }[] }>("/api/topics").then((r) => { if (live && r.ok) { setTopics(r.data.topics); setPresets(r.data.presets); } });
    return () => { live = false; };
  }, []);

  async function save(body: object) {
    const r = await api<{ topics: T[]; error?: string }>("/api/topics", jsonInit("PUT", body));
    if (!r.ok) return setMsg(r.status === 403 ? "Hanya admin yang boleh mengubah topik." : r.data.error ?? "gagal");
    setTopics(r.data.topics);
    setMsg("Tersimpan. Item lama baru memakai topik ini setelah 'Klasifikasi ulang semua' di Inbox.");
  }

  const set = (i: number, patch: Partial<T>) => setTopics(topics.map((t, j) => (j === i ? { ...t, ...patch } : t)));

  return (
    <main className="mx-auto w-full max-w-3xl space-y-5 p-6">
      <AppHeader active="topics" />
      <h1 className="text-2xl font-semibold tracking-tight">Topik</h1>
      <p className="text-sm text-muted">
        Topik menentukan aspek apa yang dideteksi pada tiap review. Deskripsi ditulis dalam bahasa Inggris singkat karena itulah yang dibaca model.
      </p>

      <section className="flex flex-wrap items-center gap-2">
        <span className="text-sm text-muted">Mulai dari templat:</span>
        {presets.map((p) => (
          <button key={p.id} className="rounded-full border border-line bg-white px-3 py-1 text-sm hover:border-brand"
            onClick={() => confirm(`Ganti semua topik dengan templat "${p.label}"?`) && save({ preset: p.id })}>{p.label}</button>
        ))}
      </section>

      <section className="space-y-3">
        {topics.map((t, i) => (
          <div key={i} className="grid grid-cols-[1fr_2fr_auto] gap-2 rounded-xl border border-line bg-white p-3 shadow-sm">
            <input className="rounded-lg border border-line px-2 py-1" value={t.label} placeholder="Nama topik"
              onChange={(e) => set(i, { label: e.target.value, key: t.key && topics.findIndex((x) => x.key === t.key) !== i ? t.key : slug(e.target.value) || t.key })} />
            <input className="rounded-lg border border-line px-2 py-1" value={t.description} placeholder="mis. waiting time, queues, booking" onChange={(e) => set(i, { description: e.target.value })} />
            <button className="px-2 text-sm text-red-700" onClick={() => setTopics(topics.filter((_, j) => j !== i))}>Hapus</button>
          </div>
        ))}
        <div className="flex gap-3">
          <button className="rounded-full border border-line bg-white px-3 py-1 text-sm hover:border-brand" disabled={topics.length >= 15}
            onClick={() => setTopics([...topics, { key: `topik_${topics.length + 1}`, label: "", description: "" }])}>+ Tambah topik</button>
          <button className="rounded-full bg-brand px-4 py-1 text-sm font-semibold text-white hover:bg-brand-dark" onClick={() => save({ topics })}>Simpan</button>
        </div>
      </section>
      <p className="text-sm text-muted">{msg}</p>
    </main>
  );
}
