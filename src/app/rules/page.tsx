"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AppHeader } from "@/components/AppHeader";
import { api, jsonInit } from "@/lib/client";

type Rule = { id: number; name: string; enabled: boolean; cond: { minUrgency?: number; maxSentiment?: number; categories?: string[]; needsHuman?: boolean }; action: { assigneeId?: number; workflow?: string; notify?: boolean } };
type U = { id: number; name: string };
type Opt = { value: string; label: string };
type Form = { name: string; minUrgency: string; maxSentiment: string; category: string; needsHuman: boolean; assigneeId: string; workflow: string; notify: boolean };

const FIXED: Opt[] = [{ value: "praise", label: "Praise" }, { value: "spam", label: "Spam" }, { value: "suggestion", label: "Suggestion" }, { value: "other", label: "Other" }];
const URGENCY: Opt[] = [{ value: "1", label: "1 – a little" }, { value: "2", label: "2 – soon" }, { value: "3", label: "3 – high" }, { value: "4", label: "4 – critical" }];
const SENTIMENT: Opt[] = [{ value: "0", label: "0 – very negative" }, { value: "1", label: "1 – negative" }, { value: "2", label: "2 – neutral or worse" }, { value: "3", label: "3 – positive or worse" }];
const STATUS: Opt[] = [{ value: "reviewed", label: "In review" }, { value: "replied", label: "Replied" }, { value: "resolved", label: "Resolved" }];
const EMPTY: Form = { name: "", minUrgency: "", maxSentiment: "", category: "", needsHuman: false, assigneeId: "", workflow: "", notify: false };

const EXAMPLES: { title: string; hint: string; form: Partial<Form> }[] = [
  { title: "Urgent complaints go to one person", hint: "Urgency 3 or higher and negative, assigned and emailed.", form: { name: "Urgent complaints", minUrgency: "3", maxSentiment: "1", assigneeId: "?", notify: true } },
  { title: "Reviews that need a reply", hint: "Anything the AI says needs a human answer, marked In review.", form: { name: "Needs a human reply", needsHuman: true, workflow: "reviewed" } },
  { title: "Praise is already handled", hint: "Happy reviews are marked Resolved so they stay out of your way.", form: { name: "Praise", category: "praise", workflow: "resolved" } },
];

const input = "rounded-lg border border-line bg-white px-3 py-1.5 text-sm outline-none focus:border-brand";
const lbl = (opts: Opt[], v: string | number | undefined) => opts.find((o) => o.value === String(v))?.label ?? String(v);

function Guide({ open, onToggle }: { open: boolean; onToggle: () => void }) {
  return (
    <section className="rounded-2xl border border-line bg-white">
      <button onClick={onToggle} className="flex w-full items-center justify-between px-5 py-4 text-left" aria-expanded={open}>
        <span className="font-semibold">How rules work</span>
        <span className="text-sm text-brand">{open ? "Hide guide" : "Show guide"}</span>
      </button>
      {open && (
        <div className="space-y-5 border-t border-line px-5 py-5 text-sm leading-relaxed text-slate-700">
          <p>
            A rule is an &quot;if this, then that&quot; shortcut. Feedbaq first reads every review and scores it. Then your rules run, so the right person sees the right review
            without anyone sorting the inbox by hand.
          </p>
          <ol className="grid gap-3 sm:grid-cols-3">
            {[
              ["1", "A review arrives", "From a connector, a CSV import or the API."],
              ["2", "It is decided", "Feedbaq scores urgency and sentiment, picks a topic and recommends an action."],
              ["3", "Your rules run", "The first rule that matches assigns the review, changes its status or emails someone."],
            ].map(([n, t, d]) => (
              <li key={n} className="rounded-xl bg-slate-50 p-3">
                <div className="flex h-6 w-6 items-center justify-center rounded-full bg-brand text-xs font-semibold text-white">{n}</div>
                <div className="mt-2 font-medium">{t}</div>
                <div className="text-muted">{d}</div>
              </li>
            ))}
          </ol>
          <dl className="space-y-3">
            <div><dt className="font-medium">All conditions must match</dt><dd className="text-muted">If you set urgency and a topic, a review must have both. Leave a condition empty to ignore it. A rule needs at least one condition.</dd></div>
            <div><dt className="font-medium">The first matching rule wins</dt><dd className="text-muted">Rules are checked from top to bottom and only one runs per review. Put your most specific rule first. Turn a rule Off to pause it without deleting it.</dd></div>
            <div><dt className="font-medium">What the scores mean</dt><dd className="text-muted">Urgency runs from 0 (calm) to 4 (critical, needs action now). Sentiment runs from 0 (very negative) to 4 (very positive). Real reviews rarely reach the extremes, so 3 is already high urgency.</dd></div>
            <div><dt className="font-medium">Only untouched reviews are changed</dt><dd className="text-muted">A rule only acts on a review that is still New and has nobody assigned. It never overrides something your team already did. It also does not change old reviews when you save a rule.</dd></div>
            <div><dt className="font-medium">Rules do not change the recommended action</dt><dd className="text-muted">The decision (Escalate, Reply, Log idea, Thank, No action, Ignore) is separate. Rules only decide who handles a review and what status it gets. Topics come from the <Link href="/topics" className="text-brand underline">Topics</Link> page.</dd></div>
            <div><dt className="font-medium">Emails</dt><dd className="text-muted">&quot;Email the assignee&quot; sends one message with the start of the review, only when you also choose a person. Use it for urgent cases to avoid noise.</dd></div>
            <div><dt className="font-medium">Limits</dt><dd className="text-muted">Up to 20 rules per workspace. Only admins can create or change rules.</dd></div>
          </dl>
        </div>
      )}
    </section>
  );
}

export default function Rules() {
  const [rules, setRules] = useState<Rule[]>([]); const [users, setUsers] = useState<U[]>([]); const [cats, setCats] = useState<Opt[]>(FIXED);
  const [loaded, setLoaded] = useState(false); const [denied, setDenied] = useState(false);
  const [msg, setMsg] = useState(""); const [tick, setTick] = useState(0); const [busy, setBusy] = useState(false);
  const [guide, setGuide] = useState<boolean | null>(null); const [confirmId, setConfirmId] = useState<number | null>(null);
  const [f, setF] = useState<Form>(EMPTY);
  const reload = useCallback(() => setTick((t) => t + 1), []);
  useEffect(() => {
    let live = true;
    api<{ rules: Rule[] }>("/api/rules").then((r) => {
      if (!live) return;
      setLoaded(true);
      if (r.ok) { setRules(r.data.rules); setGuide((g) => g ?? r.data.rules.length === 0); } else setDenied(true);
    });
    return () => { live = false; };
  }, [tick]);
  useEffect(() => {
    api<{ users: U[] }>("/api/users").then((r) => r.ok && setUsers(r.data.users));
    api<{ topics: { key: string; label: string }[] }>("/api/topics").then((r) => r.ok && setCats([...r.data.topics.map((t) => ({ value: t.key, label: t.label })), ...FIXED]));
  }, []);

  const hasCond = Boolean(f.minUrgency || f.maxSentiment || f.category || f.needsHuman);
  const hasAct = Boolean(f.assigneeId || f.workflow);
  const catLabel = useCallback((k: string) => lbl(cats, k), [cats]);
  const who = useCallback((id?: number) => users.find((u) => u.id === id)?.name ?? "a teammate", [users]);

  const sentence = useMemo(() => {
    const c = [f.minUrgency && `urgency is ${f.minUrgency} or more`, f.maxSentiment && `sentiment is ${f.maxSentiment} or less`, f.category && `the topic is ${catLabel(f.category)}`, f.needsHuman && "it needs a human reply"].filter(Boolean);
    const a = [f.assigneeId && `assign it to ${who(Number(f.assigneeId))}`, f.workflow && `set the status to ${lbl(STATUS, f.workflow)}`, f.assigneeId && f.notify && "email that person"].filter(Boolean);
    if (!c.length && !a.length) return "";
    return `When a new review arrives and ${c.length ? c.join(" and ") : "…"}, ${a.length ? a.join(", ") : "…"}.`;
  }, [f, catLabel, who]);

  function applyExample(e: (typeof EXAMPLES)[number]) {
    setMsg("");
    const next = { ...EMPTY, ...e.form } as Form;
    if (next.assigneeId === "?") { next.assigneeId = users[0] ? String(users[0].id) : ""; if (!next.assigneeId) next.notify = false; }
    setF(next);
    document.getElementById("new-rule")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }
  async function add(e: React.FormEvent) {
    e.preventDefault(); setMsg("");
    if (!hasCond) return setMsg("Pick at least one condition, for example an urgency level.");
    if (!hasAct) return setMsg("Pick what should happen: assign the review to someone or set a status.");
    const cond: Rule["cond"] = {};
    if (f.minUrgency) cond.minUrgency = Number(f.minUrgency);
    if (f.maxSentiment) cond.maxSentiment = Number(f.maxSentiment);
    if (f.category) cond.categories = [f.category];
    if (f.needsHuman) cond.needsHuman = true;
    const action: Rule["action"] = {};
    if (f.assigneeId) action.assigneeId = Number(f.assigneeId);
    if (f.workflow) action.workflow = f.workflow;
    if (f.notify && f.assigneeId) action.notify = true;
    setBusy(true);
    const r = await api<{ error?: string }>("/api/rules", jsonInit("POST", { name: f.name, cond, action }));
    setBusy(false);
    if (!r.ok) setMsg(r.data.error ?? "Could not save the rule. Try again."); else { setF(EMPTY); setMsg(""); setGuide(false); }
    reload();
  }
  async function toggle(x: Rule) { await api("/api/rules", jsonInit("PATCH", { id: x.id, enabled: !x.enabled })); reload(); }
  async function del(x: Rule) { await api(`/api/rules?id=${x.id}`, jsonInit("DELETE", {})); setConfirmId(null); reload(); }

  const describe = (x: Rule) => [
    x.cond.minUrgency != null && `urgency is ${x.cond.minUrgency} or more`, x.cond.maxSentiment != null && `sentiment is ${x.cond.maxSentiment} or less`,
    x.cond.categories?.length && `topic is ${x.cond.categories.map(catLabel).join(" or ")}`, x.cond.needsHuman && "it needs a human reply",
  ].filter(Boolean).join(" and ");
  const act = (x: Rule) => [x.action.assigneeId && `assign to ${who(x.action.assigneeId)}`, x.action.workflow && `set status to ${lbl(STATUS, x.action.workflow)}`, x.action.notify && "email them"].filter(Boolean).join(", ");

  return (
    <main className="mx-auto w-full max-w-4xl flex-1 space-y-6 p-6">
      <AppHeader active="rules" />
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Automation rules</h1>
        <p className="mt-1 text-sm text-muted">Send the right reviews to the right person automatically. For example: urgent complaints go to your support lead, and praise is marked resolved.</p>
      </div>

      {denied ? (
        <p className="rounded-xl border border-line bg-white p-4 text-sm text-muted">Only admins can manage rules. Ask an admin of your workspace to set them up.</p>
      ) : (
        <>
          <Guide open={Boolean(guide)} onToggle={() => setGuide((g) => !g)} />

          <section className="space-y-2">
            <div className="flex items-baseline justify-between">
              <h2 className="font-semibold">Your rules</h2>
              {rules.length > 0 && <span className="text-xs text-muted">Checked top to bottom, first match wins · {rules.length} of 20</span>}
            </div>
            <ul className="space-y-2">
              {loaded && rules.length === 0 && (
                <li className="rounded-xl border border-dashed border-line bg-white p-5 text-sm text-muted">
                  No rules yet, so every new review waits in the inbox for someone to pick it up. Start from an example below or build your own.
                </li>
              )}
              {rules.map((x, i) => (
                <li key={x.id} className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-white p-4 text-sm ${x.enabled ? "" : "opacity-60"}`}>
                  <div className="flex min-w-0 gap-3">
                    <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-semibold text-slate-600">{i + 1}</span>
                    <div className="min-w-0">
                      <div className="font-medium">{x.name}{!x.enabled && <span className="ml-2 rounded-full bg-slate-100 px-2 py-0.5 text-xs font-normal text-muted">Paused</span>}</div>
                      <div className="text-muted">If {describe(x)}, then {act(x)}.</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button onClick={() => toggle(x)} className="rounded-full border border-line px-3 py-1 text-xs hover:border-brand" title={x.enabled ? "Pause this rule" : "Turn this rule back on"}>{x.enabled ? "On" : "Off"}</button>
                    {confirmId === x.id ? (
                      <>
                        <button onClick={() => del(x)} className="rounded-full border border-red-500 px-3 py-1 text-xs text-red-700">Delete rule</button>
                        <button onClick={() => setConfirmId(null)} className="rounded-full border border-line px-3 py-1 text-xs hover:border-brand">Keep</button>
                      </>
                    ) : (
                      <button onClick={() => setConfirmId(x.id)} className="rounded-full border border-line px-3 py-1 text-xs hover:border-red-500 hover:text-red-700">Delete</button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </section>

          <section className="space-y-2">
            <h2 className="font-semibold">Start from an example</h2>
            <div className="grid gap-3 sm:grid-cols-3">
              {EXAMPLES.map((e) => (
                <button key={e.title} type="button" onClick={() => applyExample(e)} className="rounded-xl border border-line bg-white p-4 text-left text-sm hover:border-brand">
                  <div className="font-medium">{e.title}</div>
                  <div className="mt-1 text-muted">{e.hint}</div>
                  <div className="mt-2 text-xs font-medium text-brand">Use this example</div>
                </button>
              ))}
            </div>
          </section>

          <form id="new-rule" onSubmit={add} className="space-y-5 rounded-2xl border border-line bg-white p-5">
            <h2 className="font-semibold">New rule</h2>
            <label className="block text-sm font-medium">Name
              <input className={`${input} mt-1 w-full font-normal`} placeholder="e.g. Urgent complaints" maxLength={60} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} required />
              <span className="mt-1 block text-xs font-normal text-muted">Only for you and your team. It also appears in the email subject.</span>
            </label>

            <fieldset className="space-y-3">
              <legend className="text-sm font-semibold">1. If a new review matches…</legend>
              <p className="text-xs text-muted">Set at least one. Every condition you set must match. Leave the rest on &quot;Any&quot;.</p>
              <div className="grid gap-3 sm:grid-cols-3">
                <label className="text-sm">Urgency is at least
                  <select className={`${input} mt-1 w-full`} value={f.minUrgency} onChange={(e) => setF({ ...f, minUrgency: e.target.value })}><option value="">Any</option>{URGENCY.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select>
                </label>
                <label className="text-sm">Sentiment is at most
                  <select className={`${input} mt-1 w-full`} value={f.maxSentiment} onChange={(e) => setF({ ...f, maxSentiment: e.target.value })}><option value="">Any</option>{SENTIMENT.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select>
                </label>
                <label className="text-sm">Topic is
                  <select className={`${input} mt-1 w-full`} value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })}><option value="">Any</option>{cats.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select>
                </label>
              </div>
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={f.needsHuman} onChange={(e) => setF({ ...f, needsHuman: e.target.checked })} />Only reviews that need a human reply</label>
            </fieldset>

            <fieldset className="space-y-3">
              <legend className="text-sm font-semibold">2. …then do this</legend>
              <p className="text-xs text-muted">Choose a person, a status, or both.</p>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="text-sm">Assign to
                  <select className={`${input} mt-1 w-full`} value={f.assigneeId} onChange={(e) => setF({ ...f, assigneeId: e.target.value, notify: e.target.value ? f.notify : false })}><option value="">Nobody</option>{users.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}</select>
                </label>
                <label className="text-sm">Set status to
                  <select className={`${input} mt-1 w-full`} value={f.workflow} onChange={(e) => setF({ ...f, workflow: e.target.value })}><option value="">Leave as New</option>{STATUS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select>
                </label>
              </div>
              <label className={`flex items-center gap-2 text-sm ${f.assigneeId ? "" : "text-muted"}`}>
                <input type="checkbox" disabled={!f.assigneeId} checked={f.notify && Boolean(f.assigneeId)} onChange={(e) => setF({ ...f, notify: e.target.checked })} />
                Also email that person{f.assigneeId ? "" : " (choose someone to assign first)"}
              </label>
            </fieldset>

            {sentence && <p className="rounded-lg bg-slate-50 px-3 py-2 text-sm"><span className="font-medium">In plain words: </span>{sentence}</p>}
            <div className="flex items-center gap-3">
              <button disabled={busy} className="rounded-full bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-dark disabled:opacity-60">{busy ? "Saving…" : "Add rule"}</button>
              {(f.name || hasCond || hasAct) && <button type="button" onClick={() => { setF(EMPTY); setMsg(""); }} className="text-sm text-muted hover:text-slate-900">Clear</button>}
            </div>
            {msg && <p className="text-sm text-red-700">{msg}</p>}
          </form>
        </>
      )}
    </main>
  );
}
