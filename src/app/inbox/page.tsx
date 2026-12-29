"use client";
import { REPLY_LIMIT, type ReplySource } from "@/lib/store-reply";
import { Fragment, useCallback, useEffect, useState } from "react";
import { AppHeader } from "@/components/AppHeader";
import { WORKFLOW, api, jsonInit } from "@/lib/client";
import { DECISIONS, DECISION_META, type Decision } from "@/lib/decision";
import { Skeleton } from "@/components/Mobile";

const REPLY_SOURCE: Record<string, ReplySource> = { playstore: "google_play", appstore: "appstore_connect", google: "google_business" };
type Item = {
  id: number; text: string; status: string; category: string | null; topics: string[] | null; workflow: string; assigneeId: number | null; notes: number;
  urgency: number | null; sentiment: number | null; churnRisk: number | null; needsHuman: boolean | null;
  decision: Decision | null; decisionUnsure: boolean | null;
  source: string; sourceId: number | null; extId: string | null;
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
const SAMPLES = `review,rating
"I was charged twice and nobody answers my emails. I want a refund.",1
"We booked for 9:00 and were seen at 10:30 with no update.",2
"Would love online booking and Sunday opening hours.",4
"Friendly staff and a comfortable place. Will be back!",5
"Okay, nothing special.",3`;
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
  const [posting, setPosting] = useState(false);
  const [reply, setReply] = useState<{ id: number; text: string; loading: boolean } | null>(null);
  const [copied, setCopied] = useState(false);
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
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("reclassify") !== "1") return;
    window.history.replaceState(null, "", "/inbox");
    Promise.resolve().then(() => classifyAll());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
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
  async function postReply(i: Item, text: string) {
    const max = REPLY_LIMIT[REPLY_SOURCE[i.source]];
    if (text.trim().length > max) return setMsg(`This platform accepts at most ${max} characters. Shorten the reply first.`);
    if (!confirm("Post this reply publicly on the platform? It replaces an earlier reply to the same review.")) return;
    setPosting(true);
    const r = await api<{ error?: string }>(`/api/items/${i.id}/reply`, jsonInit("POST", { text }));
    setPosting(false);
    if (r.ok) { setReply(null); setMsg("Reply posted."); reload(); } else setMsg(r.data.error ?? "The reply was not posted.");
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
  const catLabel = (k: string | null, fallback: string) => (k ? FIXED_LABEL[k] ?? ((l) => l.charAt(0).toUpperCase() + l.slice(1))(label(k)) : fallback);
  const chip = (active: boolean) => `rounded-full border px-3 py-1 text-sm ${active ? "border-brand bg-brand text-white" : "border-line bg-white hover:border-brand"}`;
  const sel = "rounded-lg border border-line bg-white px-1.5 py-1 text-xs disabled:opacity-60";
  const total = n("pending") + n("done") + n("error");
  async function trySamples() {
    await upload(new File([SAMPLES], "sample-reviews.csv", { type: "text/csv" }));
    await classifyAll();
  }
  function toggle(id: number) { setOpen(open === id ? null : id); setNotes([]); setDraft(""); setReply(null); setCopied(false); }
  function startDraft(id: number) { if (open !== id) toggle(id); draftReply(id); }

  const steps = [
    { t: "Add reviews", d: "Connect a source, upload a CSV or start with samples.", done: total > 0 },
    { t: "Let Feedbaq decide", d: "Each review gets one clear action.", done: n("done") > 0 },
    { t: "Handle your first one", d: "Draft a reply or change its status.", done: wf("reviewed") + wf("replied") + wf("resolved") > 0 },
  ];
  const doneCount = steps.filter((x) => x.done).length;
  const showSetup = !!data && canEdit && total > 0 && doneCount < steps.length && !hideSetup;
  const urgent = data?.decisionStats.filter((x) => x.decision === "escalate" || x.decision === "reply").reduce((a, x) => a + x.n, 0) ?? 0;
  const primary = "inline-flex min-h-11 items-center rounded-full bg-brand px-5 text-sm font-semibold text-white hover:bg-brand-dark disabled:opacity-40";
  const quiet = "inline-flex min-h-11 items-center rounded-full border border-line bg-white px-4 text-sm font-medium hover:border-brand hover:text-brand";
  const csv = (
    <label className={`cursor-pointer ${quiet} focus-within:border-brand ${busy ? "pointer-events-none opacity-40" : ""}`}>
      Upload CSV
      <input type="file" accept=".csv" className="sr-only" disabled={busy} onChange={(e) => { const f = e.target.files?.[0]; if (f) upload(f); e.target.value = ""; }} />
    </label>
  );

  return (
    <main className="mx-auto w-full max-w-4xl space-y-5 p-4 sm:p-6">
      <AppHeader active="inbox" />

      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold">Inbox</h1>
          <p className="text-sm text-muted">
            {!data ? "Loading…" : total === 0 ? "No reviews yet." : `${urgent} to escalate or reply · ${total} reviews in total`}
            {data?.usage?.limit != null && ` · ${Math.min(data.usage.used, data.usage.limit)}/${data.usage.limit} reviews analyzed this month${data.usage.bonus ? ` (+${data.usage.bonus} bonus)` : ""}`}
          </p>
        </div>
        {canEdit && (
          <div className="flex flex-wrap gap-2">
            {n("pending") > 0 && <button disabled={busy} onClick={classifyAll} className={primary}>Decide {n("pending")} new</button>}
            {csv}
            <a href="/connectors" className={quiet}>Connectors</a>
          </div>
        )}
      </div>
      <p role="status" className="text-sm text-muted empty:hidden">{msg}</p>
      {data && !canEdit && <p className="text-sm text-muted">You are signed in as a viewer: read-only.</p>}

      {showSetup && (
        <section className="rounded-2xl border border-line bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-bold">Getting started · {doneCount} of {steps.length}</h2>
            <button onClick={() => { window.localStorage.setItem("fq_hide_setup", "1"); setHideSetup(true); }} className="min-h-11 px-2 text-xs text-muted hover:text-brand">Hide</button>
          </div>
          <ol className="mt-2 grid gap-2 sm:grid-cols-3">
            {steps.map((x, i) => (
              <li key={x.t} className={`rounded-xl border p-3 ${x.done ? "border-green-200 bg-green-50" : "border-line"}`}>
                <div className="text-sm font-semibold">{x.done ? "✓" : `${i + 1}.`} {x.t}</div>
                <p className="mt-1 text-xs text-muted">{x.d}</p>
              </li>
            ))}
          </ol>
        </section>
      )}

      {data && total === 0 && canEdit && (
        <section className="mesh-soft rounded-3xl border border-line p-6 sm:p-10">
          <h2 className="text-2xl font-bold">See what the AI says in a minute</h2>
          <p className="mt-2 max-w-lg text-muted">Try five sample reviews to see how Feedbaq sorts them, or bring your own. You can delete them later in Settings.</p>
          <div className="mt-5 flex flex-wrap gap-2">
            <button disabled={busy} onClick={trySamples} className={primary}>{busy ? "Working…" : "Try 5 sample reviews"}</button>
            <a href="/connectors" className={quiet}>Connect a source</a>
            {csv}
          </div>
        </section>
      )}

      {!data && <Skeleton rows={4} />}

      {data && total > 0 && (
        <>
          <div className="under-bar space-y-2">
          <div className="-mx-4 flex snap-x gap-2 overflow-x-auto px-4 pb-1 [&>*]:snap-start sm:mx-0 sm:flex-wrap sm:px-0">
            <button onClick={() => setFilter(null)} aria-pressed={!filter} className={`shrink-0 ${chip(!filter)} min-h-11`}>All</button>
            {DECISIONS.map((d) => {
              const count = data.decisionStats.find((x) => x.decision === d)?.n ?? 0;
              const on = filter?.kind === "decision" && filter.v === d;
              return (
                <button key={d} title={DECISION_META[d].hint} aria-pressed={on} onClick={() => setFilter(on ? null : { kind: "decision", v: d })} className={`flex min-h-11 shrink-0 items-center gap-2 ${chip(on)}`}>
                  <span className={`h-2.5 w-2.5 rounded-full ${DECISION_META[d].bar}`} aria-hidden="true" />{DECISION_META[d].label}<b>{count}</b>
                </button>
              );
            })}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <form onSubmit={(e) => { e.preventDefault(); setQuery(qInput.trim()); }} className="grow sm:max-w-xs">
              <input value={qInput} onChange={(e) => { setQInput(e.target.value); if (!e.target.value) setQuery(""); }} placeholder="Search reviews…" aria-label="Search reviews" className="min-h-11 w-full rounded-full border border-line bg-white px-4 text-base sm:text-sm" />
            </form>
            <select aria-label="Filter by status or category" className="min-h-11 rounded-full border border-line bg-white px-3 text-sm"
              value={filter && filter.kind !== "decision" ? `${filter.kind}:${filter.v}` : ""}
              onChange={(e) => { const [kind, ...v] = e.target.value.split(":"); setFilter(kind ? { kind: kind as Filter["kind"], v: v.join(":") } : null); }}>
              <option value="">Any status</option>
              <option value="mine:1">My tasks</option>
              <optgroup label="Status">{Object.entries(WORKFLOW).map(([k, v]) => <option key={k} value={`workflow:${k}`}>{v} ({wf(k)})</option>)}</optgroup>
              <optgroup label="Category">{data.categories.map((c) => <option key={c.category} value={`category:${c.category}`}>{catLabel(c.category, "")} ({c.n})</option>)}</optgroup>
              <optgroup label="Topic">{data.topicStats.map((t) => <option key={t.key} value={`topic:${t.key}`}>{label(t.key)} ({t.n})</option>)}</optgroup>
            </select>
          </div>
          </div>

          <ul className="space-y-3">
            {data.items.length === 0 && <li className="rounded-2xl border border-line bg-white p-6 text-sm text-muted">No reviews match. <button onClick={() => { setFilter(null); setQuery(""); setQInput(""); }} className="font-semibold text-brand underline">Show all</button></li>}
            {data.items.map((i) => {
              const meta = i.decision ? DECISION_META[i.decision] : null;
              const isOpen = open === i.id;
              return (
                <li key={i.id} className="relative overflow-hidden rounded-2xl border border-line bg-white p-4 pl-6 shadow-sm">
                  <span className={`absolute inset-y-0 left-0 w-1.5 ${meta?.bar ?? "bg-line"}`} aria-hidden="true" />
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span title={meta?.hint} className={`rounded-full px-2 py-0.5 font-semibold ${meta?.style ?? "bg-slate-100 text-slate-600"}`}>{meta?.label ?? (i.status === "error" ? "Failed" : "Waiting")}</span>
                    {i.decisionUnsure && <span className="text-amber-700">Please double-check</span>}
                    <span className="text-muted">{[catLabel(i.category, ""), ...(i.topics ?? []).map(label)].filter((x, k, a) => x && a.indexOf(x) === k).join(" · ")}</span>
                    <span className="ml-auto text-muted">{i.urgency != null && `urgency ${fmt(i.urgency)}`}{i.churnRisk != null && ` · churn ${fmt(i.churnRisk)}`}</span>
                  </div>
                  <p className={`mt-2 whitespace-pre-wrap ${isOpen ? "" : "line-clamp-3"}`}>{i.text}</p>
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    {canEdit && (i.decision === "reply" || i.decision === "escalate" || i.decision === "thank") && reply?.id !== i.id && <button onClick={() => startDraft(i.id)} className="min-h-11 rounded-full bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-dark">Draft a reply</button>}
                    <button onClick={() => toggle(i.id)} aria-expanded={isOpen} className={quiet}>{isOpen ? "Close" : `Notes${i.notes ? ` (${i.notes})` : ""}`}</button>
                    <span className="ml-auto flex flex-wrap gap-2">
                      {canEdit
                        ? <select aria-label="Status" className={`${sel} min-h-11 ${WF_STYLE[i.workflow]}`} value={i.workflow} onChange={(e) => patch(i.id, { workflow: e.target.value })}>{Object.entries(WORKFLOW).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
                        : <span className={`rounded-full px-2 py-0.5 text-xs ${WF_STYLE[i.workflow]}`}>{WORKFLOW[i.workflow]}</span>}
                      <select aria-label="Owner" className={`${sel} min-h-11`} disabled={!canEdit} value={i.assigneeId ?? ""} onChange={(e) => patch(i.id, { assigneeId: e.target.value ? Number(e.target.value) : null })}>
                        <option value="">No owner</option>{users.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}</select>
                    </span>
                  </div>
                  {isOpen && (
                    <div className="pop mt-4 border-t border-line pt-3">
                      {reply?.id === i.id && (
                        <div className="mb-3 rounded-xl bg-brand-soft p-3">
                          <div className="mb-1 text-xs text-muted">AI draft. Review and edit before you send it.</div>
                          {reply.loading ? <div className="text-sm text-muted">Writing a draft…</div> : (
                            <>
                              <textarea aria-label="Reply draft" className="w-full rounded-lg border border-line bg-white px-3 py-2 text-base outline-none focus:border-brand sm:text-sm" rows={4} value={reply.text} onChange={(e) => setReply({ ...reply, text: e.target.value })} />
                              {i.sourceId && i.extId && <div className="mt-1 text-xs text-muted">{reply.text.trim().length} of {REPLY_LIMIT[REPLY_SOURCE[i.source]]} characters</div>}
                              <div className="mt-2 flex flex-wrap gap-2">
                                {i.sourceId && i.extId && <button disabled={posting || !reply.text.trim()} onClick={() => postReply(i, reply.text)} className={primary}>{posting ? "Posting…" : "Post reply"}</button>}
                                <button onClick={() => navigator.clipboard.writeText(reply.text).then(() => setCopied(true))} className={i.sourceId && i.extId ? quiet : primary}>{copied ? "Copied" : "Copy"}</button>
                                <button onClick={() => { setCopied(false); draftReply(i.id); }} className={quiet}>Rewrite</button>
                              </div>
                            </>
                          )}
                        </div>
                      )}
                      <ul className="mb-2 space-y-1 text-sm">
                        {notes.length === 0 && <li className="text-muted">No notes yet.</li>}
                        {notes.map((x) => (
                          <li key={x.id}><span className="font-medium">{x.user_name ?? "?"}</span>{" "}
                            <span className="text-xs text-muted">{new Date(x.created_at).toLocaleString("en-US", { dateStyle: "short", timeStyle: "short" })}</span>
                            <div className="whitespace-pre-wrap">{x.body}</div></li>
                        ))}
                      </ul>
                      {canEdit && (
                        <div className="flex gap-2">
                          <input aria-label="Internal note" className="min-h-11 flex-1 rounded-lg border border-line bg-white px-3 text-base outline-none focus:border-brand sm:text-sm" placeholder="Write an internal note..." value={draft}
                            onChange={(e) => setDraft(e.target.value)} onKeyDown={(e) => e.key === "Enter" && draft.trim() && addNote(i.id)} maxLength={2000} />
                          <button disabled={!draft.trim()} onClick={() => addNote(i.id)} className={primary}>Save</button>
                        </div>
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>

          <details className="rounded-2xl border border-line bg-white p-4 shadow-sm">
            <summary className="cursor-pointer font-semibold">Insights and tools</summary>
            {data.ratingStats.length > 0 && (() => {
              const tot = data.ratingStats.reduce((a, x) => a + x.n, 0);
              const avg = data.ratingStats.reduce((a, x) => a + x.n * x.rating, 0) / tot;
              return (
                <div className="mt-4 grid gap-4 sm:grid-cols-[10rem_1fr]">
                  <div><div className="font-display text-4xl font-bold">{avg.toFixed(1)}</div><div className="text-sm text-muted">average from {tot} rated reviews</div></div>
                  <div className="space-y-1">
                    {[5, 4, 3, 2, 1].map((r) => { const c = data.ratingStats.find((x) => x.rating === r)?.n ?? 0; return (
                      <div key={r} className="flex items-center gap-2 text-xs"><span className="w-10 text-muted">{r} star</span>
                        <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-amber-400" style={{ width: `${(c / tot) * 100}%` }} /></div>
                        <span className="w-12 text-right text-muted">{Math.round((c / tot) * 100)}%</span></div>); })}
                  </div>
                </div>
              );
            })()}
            {data.topicStats.length > 0 && (
              <ul className="mt-4 space-y-1 text-sm">
                {data.topicStats.map((t) => <li key={t.key} className="flex justify-between"><span>{label(t.key)} ({t.n})</span><span className={tone(t.sentiment)}>sentiment {t.sentiment} of 4</span></li>)}
              </ul>
            )}
            <div className="mt-4 flex flex-wrap gap-2">
              <a href="/api/export" className={quiet}>Export CSV</a>
              {role === "admin" && <button disabled={busy || n("done") + n("error") === 0} onClick={reclassify} className={`${quiet} disabled:opacity-40`}>Reclassify all</button>}
            </div>
          </details>
        </>
      )}
    </main>
  );
}
