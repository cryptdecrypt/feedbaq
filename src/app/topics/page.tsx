"use client";
import { useEffect, useMemo, useState } from "react";
import { AppHeader } from "@/components/AppHeader";
import { api, jsonInit } from "@/lib/client";
import { Skeleton } from "@/components/Mobile";

type T = { key: string; label: string; description: string };
type Preset = { id: string; label: string; topics: string[] };
type Res = { topics: T[]; presets: Preset[]; counts: Record<string, number>; decided: number; role: string };

const MAX = 15;
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "").slice(0, 24);
const same = (a: T[], b: T[]) => a.length === b.length && a.every((t, i) => t.key === b[i].key && t.label === b[i].label && t.description === b[i].description);

export default function Topics() {
  const [saved, setSaved] = useState<T[]>([]);
  const [draft, setDraft] = useState<T[]>([]);
  const [presets, setPresets] = useState<Preset[]>([]);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [decided, setDecided] = useState(0);
  const [role, setRole] = useState("viewer");
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [askRemove, setAskRemove] = useState<number | null>(null);
  const [askPreset, setAskPreset] = useState<string | null>(null);
  const [justSaved, setJustSaved] = useState(false);

  function apply(d: Res) { setSaved(d.topics); setDraft(d.topics); setPresets(d.presets); setCounts(d.counts); setDecided(d.decided); setRole(d.role); }
  useEffect(() => { let live = true; api<Res>("/api/topics").then((r) => { if (live && r.ok) { apply(r.data); setLoaded(true); } }); return () => { live = false; }; }, []);

  const admin = role === "admin";
  const dirty = !same(saved, draft);
  const problems = useMemo(() => draft.map((t, i) => {
    if (!t.label.trim()) return "Give this topic a name.";
    if (t.description.trim().length < 3) return "Add a short description so the model knows what to look for.";
    if (draft.some((o, j) => j !== i && o.label.trim().toLowerCase() === t.label.trim().toLowerCase())) return "Another topic has the same name.";
    return "";
  }), [draft]);
  const invalid = problems.some(Boolean);

  const edit = (i: number, patch: Partial<T>) => { setDraft(draft.map((t, j) => (j === i ? { ...t, ...patch } : t))); setJustSaved(false); setMsg(null); };

  /** Existing topics keep their key forever (saved tags point at it). New topics get a unique key made from their name. */
  function withKeys(list: T[]): T[] {
    const used = new Set(list.filter((t) => saved.some((s) => s.key === t.key)).map((t) => t.key));
    return list.map((t) => {
      if (saved.some((s) => s.key === t.key)) return { ...t, label: t.label.trim(), description: t.description.trim() };
      const base = slug(t.label) || "topic"; let k = base, n = 2;
      while (used.has(k)) k = `${base}_${n++}`;
      used.add(k);
      return { key: k, label: t.label.trim(), description: t.description.trim() };
    });
  }

  async function save(body: object, done: string) {
    setBusy(true); setMsg(null);
    const r = await api<Res & { error?: string }>("/api/topics", jsonInit("PUT", body));
    if (!r.ok) setMsg({ ok: false, text: r.status === 403 ? "Only admins can change topics." : r.data.error ?? "Could not save." });
    else {
      const g = await api<Res>("/api/topics");
      if (g.ok) apply(g.data);
      setMsg({ ok: true, text: done }); setJustSaved(true);
    }
    setBusy(false); setAskPreset(null);
  }

  async function reclassify() {
    setBusy(true);
    const r = await api<{ reset: number; error?: string }>("/api/reclassify", { method: "POST" });
    setBusy(false);
    if (r.ok) window.location.assign("/inbox?reclassify=1");
    else setMsg({ ok: false, text: r.data.error ?? "Could not start reclassifying." });
  }

  const card = "rounded-2xl border border-line bg-white p-5 shadow-sm";
  const field = "w-full rounded-lg border border-line bg-white px-3 py-2 text-sm outline-none focus:border-brand disabled:bg-slate-50 disabled:text-muted";

  return (
    <main className="mx-auto w-full max-w-4xl space-y-6 p-6 pb-28">
      <AppHeader active="topics" />
      <div>
        <h1 className="font-display text-3xl font-bold">Topics</h1>
        <p className="mt-1 max-w-2xl text-sm text-muted">Topics are the things your customers talk about, such as waiting time, price or staff. Every review is tagged with the topics it mentions, and the inbox shows how each one is trending.</p>
      </div>

      {msg && <p role="status" className={`rounded-xl px-4 py-3 text-sm ${msg.ok ? "bg-green-50 text-green-800" : "bg-red-50 text-red-800"}`}>{msg.text}</p>}
      {justSaved && decided > 0 && admin && (
        <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
          <p className="max-w-xl">Your {decided.toLocaleString()} existing reviews keep their old tags until they are decided again. Deciding them again counts toward this month&apos;s decisions.</p>
          <button disabled={busy} onClick={reclassify} className="rounded-full bg-amber-600 px-4 py-2 font-semibold text-white hover:bg-amber-700 disabled:opacity-50">Decide {decided.toLocaleString()} reviews again</button>
        </section>
      )}
      {loaded && !admin && <p className="rounded-xl border border-line bg-white px-4 py-3 text-sm text-muted">You can view topics. Only admins can change them.</p>}

      <section className="space-y-3">
        <div className="flex items-end justify-between">
          <h2 className="font-display text-xl font-bold">Your topics</h2>
          <span className="text-sm text-muted">{draft.length} of {MAX}</span>
        </div>
        {!loaded && <Skeleton />}
        {draft.map((t, i) => {
          const n = counts[t.key] ?? 0, isNew = !saved.some((s) => s.key === t.key), err = problems[i];
          return (
            <div key={t.key + i} className={`${card} ${err ? "border-red-300" : ""}`}>
              <div className="flex flex-wrap items-start gap-4">
                <div className="grid min-w-[16rem] flex-1 gap-3 sm:grid-cols-[14rem_1fr]">
                  <label className="text-sm"><span className="mb-1 block font-medium">Name</span>
                    <input className={field} value={t.label} maxLength={40} disabled={!admin} placeholder="e.g. Waiting time" onChange={(e) => edit(i, { label: e.target.value })} /></label>
                  <label className="text-sm"><span className="mb-1 flex justify-between font-medium">What counts as this topic<span className="font-normal text-muted">{t.description.length}/300</span></span>
                    <textarea className={`${field} resize-y`} rows={2} maxLength={300} value={t.description} disabled={!admin} placeholder="e.g. waiting time, queues, late appointments, booking and rescheduling" onChange={(e) => edit(i, { description: e.target.value })} /></label>
                </div>
                <div className="flex w-32 flex-col items-end gap-2 text-right">
                  <span className={`rounded-full px-2 py-0.5 text-xs ${isNew ? "bg-blue-50 text-blue-700" : "bg-slate-100 text-slate-600"}`}>{isNew ? "New" : n === 1 ? "1 review" : `${n.toLocaleString()} reviews`}</span>
                  {admin && (askRemove === i ? (
                    <span className="text-xs"><button onClick={() => { setDraft(draft.filter((_, j) => j !== i)); setAskRemove(null); setJustSaved(false); }} className="font-semibold text-red-700">Remove</button> · <button onClick={() => setAskRemove(null)} className="text-muted">Keep</button></span>
                  ) : <button onClick={() => (isNew && !t.label && !t.description ? setDraft(draft.filter((_, j) => j !== i)) : setAskRemove(i))} className="text-xs text-muted hover:text-red-700">Remove</button>)}
                </div>
              </div>
              {err && <p className="mt-2 text-xs text-red-700">{err}</p>}
              {askRemove === i && n > 0 && <p className="mt-2 text-xs text-muted">{n.toLocaleString()} reviews are already tagged with this topic. They keep the tag until you decide them again.</p>}
            </div>
          );
        })}
        {admin && (
          <button disabled={draft.length >= MAX} onClick={() => { setDraft([...draft, { key: `new_${Date.now()}`, label: "", description: "" }]); setJustSaved(false); }}
            className="rounded-full border border-dashed border-line bg-white px-4 py-2 text-sm font-medium hover:border-brand disabled:opacity-40">+ Add a topic{draft.length >= MAX ? " (limit reached)" : ""}</button>
        )}
        <p className="text-xs text-muted">Write descriptions in English, in a few plain words. The model reads them to decide which topics a review mentions.</p>
      </section>

      <section className={card}>
        <h2 className="font-display text-xl font-bold">Start over from a template</h2>
        <p className="mt-1 text-sm text-muted">Not sure where to begin? Pick the closest match, then adjust it. This replaces your current list.</p>
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          {presets.map((p) => (
            <div key={p.id} className="flex flex-col rounded-xl border border-line p-4">
              <div className="text-sm font-semibold">{p.label}</div>
              <div className="mt-2 flex flex-1 flex-wrap content-start gap-1.5">{p.topics.map((t) => <span key={t} className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-700">{t}</span>)}</div>
              {askPreset === p.id ? (
                <div className="mt-3 text-xs">
                  <p className="text-muted">Replace your {saved.length} topics with this template?</p>
                  <div className="mt-2 flex gap-2">
                    <button disabled={busy} onClick={() => save({ preset: p.id }, "Template applied.")} className="rounded-full bg-brand px-3 py-1 font-semibold text-white hover:bg-brand-dark disabled:opacity-50">Replace</button>
                    <button onClick={() => setAskPreset(null)} className="rounded-full border border-line px-3 py-1 hover:border-brand">Cancel</button>
                  </div>
                </div>
              ) : <button disabled={!admin || busy} onClick={() => setAskPreset(p.id)} className="mt-3 w-fit rounded-full border border-line px-3 py-1 text-sm hover:border-brand disabled:opacity-40">Use this template</button>}
            </div>
          ))}
        </div>
      </section>

      {admin && dirty && (
        <div className="above-tabs fixed inset-x-0 bottom-0 z-40 border-t border-line bg-white/95 px-6 py-3 shadow-[0_-4px_20px_rgba(15,23,42,0.06)] backdrop-blur lg:left-56">
          <div className="mx-auto flex max-w-4xl items-center justify-between gap-3">
            <span className="text-sm text-muted">{invalid ? "Fix the highlighted topics to save." : "You have unsaved changes."}</span>
            <span className="flex gap-2">
              <button disabled={busy} onClick={() => { setDraft(saved); setAskRemove(null); setMsg(null); }} className="rounded-full border border-line px-4 py-2 text-sm hover:border-brand">Discard</button>
              <button disabled={busy || invalid || draft.length === 0} onClick={() => save({ topics: withKeys(draft) }, "Topics saved. New reviews use them right away.")} className="rounded-full bg-brand px-5 py-2 text-sm font-semibold text-white hover:bg-brand-dark disabled:opacity-40">Save topics</button>
            </span>
          </div>
        </div>
      )}
    </main>
  );
}
