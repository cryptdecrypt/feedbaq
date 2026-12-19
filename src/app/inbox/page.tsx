"use client";
import { Fragment, useCallback, useEffect, useState } from "react";
import { AppHeader } from "@/components/AppHeader";
import { WORKFLOW, api, jsonInit } from "@/lib/client";
import { DECISIONS, DECISION_META, type Decision } from "@/lib/decision";

type Item = {
  id: number; text: string; status: string; category: string | null; topics: string[] | null; workflow: string; assigneeId: number | null; notes: number;
  urgency: number | null; sentiment: number | null; churnRisk: number | null; needsHuman: boolean | null;
  decision: Decision | null; decisionUnsure: boolean | null;
};
type Data = {
  items: Item[]; stats: { status: string; n: number }[]; categories: { category: string; n: number }[];
  topicStats: { key: string; n: number; sentiment: number }[]; decisionStats: { decision: Decision; n: number; unsure: number }[]; workflowStats: { workflow: string; n: number }[]; ratingStats: { rating: number; n: number }[];
  topics: { key: string; label: string }[]; me: { id: number; role: string }; usage?: { plan: string; used: number; limit: number | null; bonus?: number };
};
type U = { id: number; name: string };
type Note = { id: number; body: string; created_at: string; user_name: string | null };
type Filter = { kind: "category" | "topic" | "workflow" | "mine" | "decision"; v: string };

const fmt = (v: number | null) => (v == null ? "-" : v.toFixed(1));
const tone = (s: number | null) => (s == null ? "" : s < 1.5 ? "text-red-700" : s < 2.5 ? "text-amber-700" : "text-green-700");
const WF_STYLE: Record<string, string> = { new: "bg-slate-100 text-slate-700", reviewed: "bg-brand-soft text-brand", replied: "bg-amber-100 text-amber-800", resolved: "bg-green-100 text-green-800" };
const FIXED_LABEL: Record<string, string> = { praise: "Praise", spam: "Spam", suggestion: "Suggestion", other: "Other" };

export default function Inbox() {
  const [data, setData] = useState<Data | null>(null);
  const [users, setUsers] = useState<U[]>([]);
  const [filter, setFilter] = useState<Filter | null>(null);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [tick, setTick] = useState(0);
  const [open, setOpen] = useState<number | null>(null);
  const [notes, setNotes] = useState<Note[]>([]);
  const [draft, setDraft] = useState("");
  const [reply, setReply] = useState<{ id: number; text: string; loading: boolean } | null>(null);
  const [query, setQuery] = useState("");
  const [qInput, setQInput] = useState("");
  const reload = useCallback(() => setTick((t) => t + 1), []);

  useEffect(() => {
    let live = true;
    const sp = new URLSearchParams();
    if (filter) sp.set(filter.kind, filter.v);
    if (query) sp.set("q", query);
    const qs = sp.toString() ? `?${sp}` : "";
    api<Data>("/api/items" + qs).then((r) => { if (live && r.ok) setData(r.data); });
    return () => { live = false; };
  }, [filter, query, tick]);
  useEffect(() => {
    let live = true;
    api<{ users: U[] }>("/api/users").then((r) => { if (live && r.ok) setUsers(r.data.users); });
    return () => { live = false; };
  }, []);
  useEffect(() => {
    if (open == null) return;
    let live = true;
    api<{ notes: Note[] }>(`/api/items/${open}/notes`).then((r) => { if (live && r.ok) setNotes(r.data.notes); });
    return () => { live = false; };
  }, [open, tick]);

  const role = data?.me.role ?? "viewer";
  const canEdit = role === "editor" || role === "admin";

  async function upload(f: File) {
    setBusy(true); setMsg("Uploading...");
    const fd = new FormData(); fd.append("file", f);
    const r = await api<{ received: number; inserted: number; duplicates: number; error?: string }>("/api/import", { method: "POST", body: fd });
    setMsg(r.ok ? `Received ${r.data.received}, new ${r.data.inserted}, duplicates ${r.data.duplicates}` : r.data.error ?? "Failed");
    setBusy(false); reload();
  }
  async function pullAppStore() {
    const appId = window.prompt("App Store app ID (the number after 'id' in the app URL):");
    if (!appId) return;
    const country = window.prompt("Country code (us, id, gb ...):", "us") || "us";
    setBusy(true); setMsg("Fetching App Store reviews...");
    const r = await api<{ received: number; inserted: number; duplicates: number; error?: string }>("/api/import/appstore", jsonInit("POST", { appId, country }));
    setMsg(r.ok ? `App Store: received ${r.data.received}, new ${r.data.inserted}, duplicates ${r.data.duplicates}` : r.data.error ?? "Failed");
    setBusy(false); reload();
  }
  async function classifyAll() {
    setBusy(true);
    for (;;) {
      setMsg("Classifying...");
      const r = await api<{ done: number; failed: number; remaining: number; stopped: string | null; error?: string }>("/api/classify", { method: "POST" });
      if (!r.ok) { setMsg(r.data.error ?? "Failed"); break; }
      reload();
      if (r.data.stopped) { setMsg(`Stopped: ${r.data.stopped}`); break; }
      if (r.data.remaining === 0 || (r.data.done === 0 && r.data.failed === 0)) { setMsg("Done"); break; }
      setMsg(`${r.data.remaining} left...`);
    }
    setBusy(false);
  }
  async function reclassify() {
    if (!confirm("Reclassify ALL items with the latest topics? This runs one classification per item.")) return;
    const r = await api<{ reset: number }>("/api/reclassify", { method: "POST" });
    setMsg(r.ok ? `${r.data.reset} items queued for reclassification` : "Failed"); reload();
  }
  async function patch(id: number, body: object) {
    const r = await api<{ error?: string }>(`/api/items/${id}`, jsonInit("PATCH", body));
    if (!r.ok) setMsg(r.data.error ?? "Failed");
    reload();
  }
  async function draftReply(id: number) {
    setReply({ id, text: "", loading: true });
    const r = await api<{ draft?: string; error?: string }>(`/api/items/${id}/draft`, jsonInit("POST", {}));
    if (r.ok && r.data.draft) setReply({ id, text: r.data.draft, loading: false });
    else { setReply(null); setMsg(r.data.error ?? "Could not write a draft"); }
  }
  async function addNote(id: number) {
    const r = await api<{ error?: string }>(`/api/items/${id}/notes`, jsonInit("POST", { body: draft }));
    if (r.ok) setDraft(""); else setMsg(r.data.error ?? "Failed");
    reload();
  }

  const [hideSetup, setHideSetup] = useState(() => typeof window !== "undefined" && window.localStorage.getItem("fq_hide_setup") === "1");
  const n = (s: string) => data?.stats.find((x) => x.status === s)?.n ?? 0;
  const wf = (k: string) => data?.workflowStats.find((x) => x.workflow === k)?.n ?? 0;
  const label = (k: string) => data?.topics.find((t) => t.key === k)?.label ?? k;
  const catLabel = (k: string | null, fallback: string) => (k ? FIXED_LABEL[k] ?? label(k) : fallback);
  const chip = (active: boolean) => `rounded-full border px-3 py-1 text-sm ${active ? "border-brand bg-brand text-white" : "border-line bg-white hover:border-brand"}`;
  const sel = "rounded-lg border border-line bg-white px-1.5 py-1 text-xs disabled:opacity-60";
  const total = n("pending") + n("done") + n("error");
  const steps = [
    { t: "Import your reviews", d: "Upload a CSV or pull App Store reviews. Trustpilot and Google Play exports work too.", done: total > 0 },
    { t: "Let Feedbaq decide", d: "Each review gets one action: escalate, reply, idea, thank, none or ignore.", done: n("done") > 0 },
    { t: "Work your first review", d: "Draft a reply or change its status, so the team sees what is handled.", done: wf("reviewed") + wf("replied") + wf("resolved") > 0 },
  ];
  const doneCount = steps.filter((x) => x.done).length;
  const showSetup = !!data && canEdit && doneCount < steps.length && !hideSetup;

  return (
    <main className="mx-auto w-full max-w-6xl space-y-5 p-6">
      <AppHeader active="inbox" />

      {canEdit && (
        <section className="flex flex-wrap items-center gap-3 rounded-2xl border border-line bg-white p-4 shadow-sm">
          <label className={`cursor-pointer rounded-full bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-dark ${busy ? "pointer-events-none opacity-40" : ""}`}>
            Quick import
            <input type="file" accept=".csv" className="sr-only" disabled={busy} onChange={(e) => { const f = e.target.files?.[0]; if (f) upload(f); e.target.value = ""; }} />
          </label>
          <a href="/import" className="rounded-full border border-line bg-white px-3 py-2 text-sm hover:border-brand">Import wizard</a>
          <button disabled={busy} onClick={pullAppStore} className="rounded-full border border-line bg-white px-3 py-2 text-sm hover:border-brand disabled:opacity-40">Pull App Store reviews</button>
          <button disabled={busy || n("pending") === 0} onClick={classifyAll} className="rounded-full border border-foreground bg-white px-4 py-2 text-sm font-semibold hover:bg-slate-50 disabled:border-line disabled:text-muted disabled:opacity-60">Classify</button>
          {data?.usage?.limit != null && <span className="text-xs text-muted">{data.usage.plan === "trial" ? "Free" : data.usage.plan} plan · {Math.min(data.usage.used, data.usage.limit)}/{data.usage.limit} this month{!!data.usage.bonus && ` · +${data.usage.bonus} bonus`}</span>}
          <a href="/api/export" className="rounded-full border border-line bg-white px-3 py-2 text-sm hover:border-brand">Export CSV</a>
          {role === "admin" && <button disabled={busy || n("done") + n("error") === 0} onClick={reclassify} className="rounded-full border border-line bg-white px-3 py-2 text-sm hover:border-brand disabled:opacity-40">Reclassify all</button>}
          <span className="text-sm text-muted">{msg}</span>
          <span className="ml-auto text-sm text-muted">pending {n("pending")} · done {n("done")} · error {n("error")}</span>
        </section>
      )}
      {!canEdit && <p className="text-sm text-muted">{msg} You are signed in as a viewer: read-only.</p>}

      {showSetup && (
        <section className="rounded-2xl border border-line bg-white p-5 shadow-sm">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-bold">Get set up in three steps</h2>
              <p className="text-sm text-muted">{doneCount} of {steps.length} done. It takes about two minutes.</p>
            </div>
            <button onClick={() => { window.localStorage.setItem("fq_hide_setup", "1"); setHideSetup(true); }} className="rounded-full border border-line px-3 py-1 text-xs text-muted hover:border-brand hover:text-brand">Hide</button>
          </div>
          <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-brand transition-all" style={{ width: `${(doneCount / steps.length) * 100}%` }} /></div>
          <ol className="mt-4 grid gap-3 md:grid-cols-3">
            {steps.map((x, i) => (
              <li key={x.t} className={`rounded-xl border p-3 ${x.done ? "border-green-200 bg-green-50" : "border-line bg-slate-50"}`}>
                <div className="flex items-center gap-2 text-sm font-semibold">
                  <span className={`grid h-5 w-5 place-items-center rounded-full text-[11px] ${x.done ? "bg-green-600 text-white" : "bg-white text-muted ring-1 ring-line"}`}>{x.done ? "✓" : i + 1}</span>
                  {x.t}
                </div>
                <p className="mt-1 text-xs text-muted">{x.d}</p>
              </li>
            ))}
          </ol>
        </section>
      )}

      {data && total === 0 && (
        <section className="mesh-soft rounded-2xl border border-line p-8 text-center">
          <h2 className="font-display text-2xl font-bold">Your decisions will appear here</h2>
          <p className="mx-auto mt-1 max-w-md text-sm text-muted">Import a file and every review lands in this inbox with one clear action next to it.</p>
          <div className="mx-auto mt-5 grid max-w-xl gap-2 text-left">
            {([["escalate", "Charged twice and nobody answers my emails."], ["reply", "Where is my order? It has been two weeks."], ["thank", "Great service, the team was lovely."]] as const).map(([d, t]) => (
              <div key={d} className="relative overflow-hidden rounded-xl border border-line bg-white p-3 pl-4 shadow-sm">
                <span className={`absolute inset-y-0 left-0 w-1.5 ${DECISION_META[d].bar}`} aria-hidden="true" />
                <span className={`mr-2 rounded-full px-2 py-0.5 text-xs font-medium ${DECISION_META[d].style}`}>{DECISION_META[d].label}</span>
                <span className="text-sm text-muted">{t}</span>
              </div>
            ))}
          </div>
          <p className="mt-4 text-xs text-muted">Sample preview only. Supported sources: CSV, Trustpilot export, App Store, Google Play export.</p>
        </section>
      )}

      {data && data.topicStats.length > 0 && (
        <section>
          <h2 className="mb-2 text-sm font-medium text-muted">Topics mentioned (average sentiment 0–4)</h2>
          <div className="grid grid-cols-2 gap-2 md:grid-cols-3 lg:grid-cols-6">
            {data.topicStats.map((t) => (
              <button key={t.key} onClick={() => setFilter({ kind: "topic", v: t.key })}
                className={`rounded-xl border border-line bg-white p-3 text-left shadow-sm hover:border-brand ${filter?.v === t.key ? "ring-2 ring-brand" : ""}`}>
                <div className="text-sm">{label(t.key)}</div>
                <div className="text-xl font-semibold">{t.n}</div>
                <div className={`text-xs ${tone(t.sentiment)}`}>sentiment {t.sentiment}</div>
              </button>
            ))}
          </div>
        </section>
      )}

      {data && data.ratingStats.length > 0 && (() => {
        const tot = data.ratingStats.reduce((a, x) => a + x.n, 0);
        const avg = data.ratingStats.reduce((a, x) => a + x.n * x.rating, 0) / tot;
        return (
          <section className="grid gap-4 rounded-2xl border border-line bg-white p-4 shadow-sm sm:grid-cols-[10rem_1fr]">
            <div><div className="font-display text-4xl font-bold">{avg.toFixed(1)}</div><div className="text-sm text-muted">average from {tot} rated reviews</div></div>
            <div className="space-y-1">
              {[5, 4, 3, 2, 1].map((r) => { const c = data.ratingStats.find((x) => x.rating === r)?.n ?? 0; return (
                <div key={r} className="flex items-center gap-2 text-xs"><span className="w-10 text-muted">{r} star</span>
                  <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-amber-400" style={{ width: `${(c / tot) * 100}%` }} /></div>
                  <span className="w-12 text-right text-muted">{Math.round((c / tot) * 100)}%</span></div>); })}
            </div>
          </section>
        );
      })()}

      <section className="grid grid-cols-2 gap-3 md:grid-cols-6">
        {DECISIONS.map((d) => {
          const st = data?.decisionStats.find((x) => x.decision === d);
          const on = filter?.kind === "decision" && filter.v === d;
          return (
            <button key={d} title={DECISION_META[d].hint} onClick={() => setFilter(on ? null : { kind: "decision", v: d })}
              className={`relative overflow-hidden rounded-xl border border-line bg-white p-3 pl-4 text-left shadow-sm hover:border-brand ${on ? "ring-2 ring-brand" : ""}`}>
              <span className={`absolute inset-y-0 left-0 w-1.5 ${DECISION_META[d].bar}`} aria-hidden="true" />
              <div className="font-display text-3xl font-bold">{st?.n ?? 0}</div>
              <span className={`mt-1 inline-block rounded-full px-2 py-0.5 text-xs font-medium ${DECISION_META[d].style}`}>{DECISION_META[d].label}</span>
              {!!st?.unsure && <div className="mt-1 text-xs text-muted">{st.unsure} to double-check</div>}
            </button>
          );
        })}
      </section>

      <section className="space-y-2">
        <div className="flex flex-wrap gap-2">
          <form onSubmit={(e) => { e.preventDefault(); setQuery(qInput.trim()); }} className="flex items-center gap-1">
            <input value={qInput} onChange={(e) => { setQInput(e.target.value); if (!e.target.value) setQuery(""); }} placeholder="Search reviews…" aria-label="Search reviews" className="w-52 rounded-full border border-line bg-white px-3 py-1 text-sm" />
          </form>
          <button onClick={() => setFilter(null)} className={chip(!filter)}>All</button>
          <button onClick={() => setFilter({ kind: "mine", v: "1" })} className={chip(filter?.kind === "mine")}>My tasks</button>
          {Object.entries(WORKFLOW).map(([k, v]) => (
            <button key={k} onClick={() => setFilter({ kind: "workflow", v: k })} className={chip(filter?.kind === "workflow" && filter.v === k)}>{v} ({wf(k)})</button>
          ))}
        </div>
        <div className="flex flex-wrap gap-2">
          {data?.categories.map((c) => (
            <button key={c.category} onClick={() => setFilter({ kind: "category", v: c.category })}
              className={chip(filter?.kind === "category" && filter.v === c.category)}>{catLabel(c.category, "")} ({c.n})</button>
          ))}
        </div>
      </section>

      <div className="overflow-x-auto rounded-2xl border border-line bg-white shadow-sm">
        <table className="w-full text-sm">
          <thead><tr className="border-b border-line text-left text-muted">
            <th className="px-4 py-2">Decision</th><th className="px-2">Urgency</th><th className="px-2">Category</th><th className="px-2">Topics</th><th className="px-2">Sentiment</th><th className="px-2">Churn</th><th className="px-2">Status</th><th className="px-2">Owner</th><th className="w-1/3 px-2">Text</th>
          </tr></thead>
          <tbody>
            {data?.items.map((i) => (
              <Fragment key={i.id}>
                <tr className="border-b border-line align-top last:border-0">
                  <td className="px-4 py-2">
                    {i.decision && <span title={DECISION_META[i.decision].hint} className={`whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ${DECISION_META[i.decision].style}`}>{DECISION_META[i.decision].label}</span>}
                    {i.decisionUnsure && <span title="The model was close to a boundary on this one: worth a quick human check" className="ml-1 text-xs text-amber-700">?</span>}
                  </td>
                  <td className="px-2 py-2 font-medium">{fmt(i.urgency)}{i.needsHuman && <span title="Needs a reply" className="ml-1 text-brand">●</span>}</td>
                  <td className="px-2 py-2">{catLabel(i.category, i.status)}</td>
                  <td className="px-2 py-2 text-muted">{(i.topics ?? []).map(label).join(", ")}</td>
                  <td className={`px-2 py-2 ${tone(i.sentiment)}`}>{fmt(i.sentiment)}</td>
                  <td className="px-2 py-2">{fmt(i.churnRisk)}</td>
                  <td className="px-2 py-2">
                    {canEdit
                      ? <select className={`${sel} ${WF_STYLE[i.workflow]}`} value={i.workflow} onChange={(e) => patch(i.id, { workflow: e.target.value })}>
                          {Object.entries(WORKFLOW).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
                      : <span className={`rounded-full px-2 py-0.5 text-xs ${WF_STYLE[i.workflow]}`}>{WORKFLOW[i.workflow]}</span>}
                  </td>
                  <td className="px-2 py-2">
                    <select className={sel} disabled={!canEdit} value={i.assigneeId ?? ""} onChange={(e) => patch(i.id, { assigneeId: e.target.value ? Number(e.target.value) : null })}>
                      <option value="">-</option>{users.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}</select>
                  </td>
                  <td className="px-2 py-2">
                    {i.text.slice(0, 220)}
                    <button className="ml-2 text-xs text-brand" onClick={() => { setOpen(open === i.id ? null : i.id); setNotes([]); setDraft(""); setReply(null); }}>
                      notes{i.notes ? ` (${i.notes})` : ""}
                    </button>
                  </td>
                </tr>
                {open === i.id && (
                  <tr className="border-b border-line bg-slate-50">
                    <td colSpan={9} className="px-4 py-3">
                      <ul className="mb-2 space-y-1 text-sm">
                        {notes.length === 0 && <li className="text-muted">No notes yet.</li>}
                        {notes.map((x) => (
                          <li key={x.id}><span className="font-medium">{x.user_name ?? "?"}</span>{" "}
                            <span className="text-xs text-muted">{new Date(x.created_at).toLocaleString("en-US", { dateStyle: "short", timeStyle: "short" })}</span>
                            <div className="whitespace-pre-wrap">{x.body}</div></li>
                        ))}
                      </ul>
                      {canEdit && (
                        <div className="mb-3">
                          {reply?.id !== i.id && <button onClick={() => draftReply(i.id)} className="rounded-full border border-line bg-white px-3 py-1.5 text-sm hover:border-brand">Draft a reply</button>}
                          {reply?.id === i.id && (
                            <div className="rounded-xl border border-line bg-white p-3">
                              <div className="mb-1 text-xs text-muted">AI draft. Review and edit before you send it.</div>
                              {reply.loading ? <div className="text-sm text-muted">Writing a draft…</div> : (
                                <>
                                  <textarea className="w-full rounded-lg border border-line px-3 py-2 text-sm outline-none focus:border-brand" rows={4} value={reply.text}
                                    onChange={(e) => setReply({ ...reply, text: e.target.value })} />
                                  <div className="mt-2 flex gap-2">
                                    <button onClick={() => navigator.clipboard.writeText(reply.text)} className="rounded-full bg-brand px-3 py-1.5 text-sm font-semibold text-white">Copy</button>
                                    <button onClick={() => draftReply(i.id)} className="rounded-full border border-line px-3 py-1.5 text-sm hover:border-brand">Rewrite</button>
                                  </div>
                                </>
                              )}
                            </div>
                          )}
                        </div>
                      )}
                      {canEdit && (
                        <div className="flex gap-2">
                          <input className="flex-1 rounded-lg border border-line bg-white px-3 py-1.5 text-sm outline-none focus:border-brand" placeholder="Write an internal note..." value={draft}
                            onChange={(e) => setDraft(e.target.value)} onKeyDown={(e) => e.key === "Enter" && draft.trim() && addNote(i.id)} maxLength={2000} />
                          <button disabled={!draft.trim()} onClick={() => addNote(i.id)} className="rounded-full bg-brand px-3 py-1.5 text-sm font-semibold text-white disabled:opacity-40">Send</button>
                        </div>
                      )}
                    </td>
                  </tr>
                )}
              </Fragment>
            ))}
          </tbody>
        </table>
      </div>
    </main>
  );
}
