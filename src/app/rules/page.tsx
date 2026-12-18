"use client";
import { useCallback, useEffect, useState } from "react";
import { AppHeader } from "@/components/AppHeader";
import { api, jsonInit } from "@/lib/client";

type Rule = { id: number; name: string; enabled: boolean; cond: { minUrgency?: number; maxSentiment?: number; categories?: string[]; needsHuman?: boolean }; action: { assigneeId?: number; workflow?: string; notify?: boolean } };
type U = { id: number; name: string };
const FIXED = ["praise", "spam", "suggestion", "other"];

export default function Rules() {
  const [rules, setRules] = useState<Rule[]>([]); const [users, setUsers] = useState<U[]>([]); const [cats, setCats] = useState<string[]>(FIXED);
  const [msg, setMsg] = useState(""); const [tick, setTick] = useState(0);
  const [f, setF] = useState({ name: "", minUrgency: "", maxSentiment: "", category: "", needsHuman: false, assigneeId: "", workflow: "", notify: false });
  const reload = useCallback(() => setTick((t) => t + 1), []);
  useEffect(() => {
    let live = true;
    api<{ rules: Rule[] }>("/api/rules").then((r) => { if (live) { if (r.ok) setRules(r.data.rules); else setMsg("Only admins can manage rules."); } });
    return () => { live = false; };
  }, [tick]);
  useEffect(() => {
    api<{ users: U[] }>("/api/users").then((r) => r.ok && setUsers(r.data.users));
    api<{ topics: { key: string }[] }>("/api/topics").then((r) => r.ok && setCats([...r.data.topics.map((t) => t.key), ...FIXED]));
  }, []);
  async function add(e: React.FormEvent) {
    e.preventDefault(); setMsg("");
    const cond: Rule["cond"] = {};
    if (f.minUrgency) cond.minUrgency = Number(f.minUrgency);
    if (f.maxSentiment) cond.maxSentiment = Number(f.maxSentiment);
    if (f.category) cond.categories = [f.category];
    if (f.needsHuman) cond.needsHuman = true;
    const action: Rule["action"] = {};
    if (f.assigneeId) action.assigneeId = Number(f.assigneeId);
    if (f.workflow) action.workflow = f.workflow;
    if (f.notify) action.notify = true;
    const r = await api<{ error?: string }>("/api/rules", jsonInit("POST", { name: f.name, cond, action }));
    if (!r.ok) setMsg(r.data.error ?? "Failed"); else setF({ ...f, name: "" });
    reload();
  }
  async function toggle(x: Rule) { await api("/api/rules", jsonInit("PATCH", { id: x.id, enabled: !x.enabled })); reload(); }
  async function del(x: Rule) { if (confirm(`Delete rule "${x.name}"?`)) { await api(`/api/rules?id=${x.id}`, jsonInit("DELETE", {})); reload(); } }
  const describe = (x: Rule) => [
    x.cond.minUrgency != null && `urgency ≥ ${x.cond.minUrgency}`, x.cond.maxSentiment != null && `sentiment ≤ ${x.cond.maxSentiment}`,
    x.cond.categories?.length && `category: ${x.cond.categories.join(", ")}`, x.cond.needsHuman && "needs a human reply",
  ].filter(Boolean).join(" and ");
  const act = (x: Rule) => [x.action.assigneeId && `assign to ${users.find((u) => u.id === x.action.assigneeId)?.name ?? "user"}`, x.action.workflow && `mark ${x.action.workflow}`, x.action.notify && "email them"].filter(Boolean).join(", ");
  const input = "rounded-lg border border-line bg-white px-3 py-1.5 text-sm outline-none focus:border-brand";
  return (
    <main className="mx-auto w-full max-w-4xl flex-1 space-y-6 p-6">
      <AppHeader active="rules" />
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Automation rules</h1>
        <p className="mt-1 text-sm text-muted">When a new review is classified, the first matching rule assigns it or changes its status. Emails need email delivery to be configured.</p>
      </div>
      <ul className="space-y-2">
        {rules.length === 0 && <li className="rounded-xl border border-line bg-white p-4 text-sm text-muted">No rules yet.</li>}
        {rules.map((x) => (
          <li key={x.id} className="flex items-center justify-between rounded-xl border border-line bg-white p-4 text-sm">
            <div><div className="font-medium">{x.name}</div><div className="text-muted">If {describe(x)}: {act(x)}</div></div>
            <div className="flex gap-2">
              <button onClick={() => toggle(x)} className="rounded-full border border-line px-3 py-1 text-xs hover:border-brand">{x.enabled ? "On" : "Off"}</button>
              <button onClick={() => del(x)} className="rounded-full border border-line px-3 py-1 text-xs hover:border-red-500 hover:text-red-700">Delete</button>
            </div>
          </li>
        ))}
      </ul>
      <form onSubmit={add} className="space-y-3 rounded-2xl border border-line bg-white p-5">
        <h2 className="font-semibold">New rule</h2>
        <input className={`${input} w-full`} placeholder="Name, e.g. Urgent complaints" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} required />
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-sm">Urgency at least (0–4)<input className={`${input} mt-1 w-full`} type="number" min={0} max={4} step={0.5} value={f.minUrgency} onChange={(e) => setF({ ...f, minUrgency: e.target.value })} /></label>
          <label className="text-sm">Sentiment at most (0–4)<input className={`${input} mt-1 w-full`} type="number" min={0} max={4} step={0.5} value={f.maxSentiment} onChange={(e) => setF({ ...f, maxSentiment: e.target.value })} /></label>
          <label className="text-sm">Category<select className={`${input} mt-1 w-full`} value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })}><option value="">Any</option>{cats.map((c) => <option key={c}>{c}</option>)}</select></label>
          <label className="flex items-end gap-2 pb-2 text-sm"><input type="checkbox" checked={f.needsHuman} onChange={(e) => setF({ ...f, needsHuman: e.target.checked })} />Needs a human reply</label>
          <label className="text-sm">Assign to<select className={`${input} mt-1 w-full`} value={f.assigneeId} onChange={(e) => setF({ ...f, assigneeId: e.target.value })}><option value="">Nobody</option>{users.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}</select></label>
          <label className="text-sm">Set status<select className={`${input} mt-1 w-full`} value={f.workflow} onChange={(e) => setF({ ...f, workflow: e.target.value })}><option value="">Keep as is</option><option value="reviewed">In review</option><option value="replied">Replied</option><option value="resolved">Resolved</option></select></label>
        </div>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={f.notify} onChange={(e) => setF({ ...f, notify: e.target.checked })} />Email the assignee</label>
        <button className="rounded-full bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-dark">Add rule</button>
        {msg && <p className="text-sm text-red-700">{msg}</p>}
      </form>
    </main>
  );
}
