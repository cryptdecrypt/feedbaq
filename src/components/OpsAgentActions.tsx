"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/lib/client";

const input = "w-full min-h-11 rounded-xl border border-line bg-white px-3 text-base";
const btn = "inline-flex min-h-11 items-center justify-center rounded-full border border-line px-4 text-sm font-semibold hover:border-brand";

/** Posts to an operator API, then reloads the server data. */
function usePost() {
  const router = useRouter();
  const [busy, setBusy] = useState(false), [error, setError] = useState("");
  async function post<T>(url: string, body: object): Promise<T | null> {
    setBusy(true); setError("");
    const r = await api<T>(url, { method: "POST", body: JSON.stringify(body) });
    setBusy(false);
    if (!r.ok) { setError((r.data as { error?: string }).error ?? "That did not work. Try again."); return null; }
    router.refresh();
    return r.data;
  }
  return { post, busy, error };
}

export function NewToken({ roles }: { roles: [string, string][] }) {
  const { post, busy, error } = usePost();
  const [name, setName] = useState(""), [role, setRole] = useState(roles[0][0]), [days, setDays] = useState(30), [token, setToken] = useState("");
  return (
    <form className="grid gap-3 rounded-2xl border border-line bg-white p-5 sm:grid-cols-4" onSubmit={async (e) => { e.preventDefault(); const r = await post<{ token: string }>("/api/ops/tokens", { name, role, days }); if (r) { setToken(r.token); setName(""); } }}>
      <label className="text-sm font-medium">Agent name<input className={input} value={name} onChange={(e) => setName(e.target.value)} maxLength={40} required minLength={2} placeholder="CS agent" /></label>
      <label className="text-sm font-medium">Role<select className={input} value={role} onChange={(e) => setRole(e.target.value)}>{roles.map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></label>
      <label className="text-sm font-medium">Valid for<select className={input} value={days} onChange={(e) => setDays(Number(e.target.value))}>{[7, 30, 90, 365].map((d) => <option key={d} value={d}>{d} days</option>)}</select></label>
      <button className="min-h-11 self-end rounded-full bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-dark disabled:opacity-40" disabled={busy}>Create token</button>
      {token && <label className="text-sm font-medium sm:col-span-4">Copy this token now. It is shown only once.<input readOnly className={`${input} font-mono`} value={token} onFocus={(e) => e.target.select()} /></label>}
      {error && <p className="text-sm text-red-700 sm:col-span-4" role="alert">{error}</p>}
    </form>
  );
}

export function Revoke({ id }: { id: number }) {
  const { post, busy } = usePost();
  return <button className={btn} disabled={busy} onClick={() => post("/api/ops/tokens", { revoke: id })}>Revoke</button>;
}

export function Decide({ id }: { id: number }) {
  const { post, busy, error } = usePost();
  return (
    <span className="flex flex-wrap items-center gap-2">
      <button className={btn} disabled={busy} onClick={() => post("/api/ops/proposals", { id, status: "approved" })}>Approve</button>
      <button className={btn} disabled={busy} onClick={() => post("/api/ops/proposals", { id, status: "rejected" })}>Reject</button>
      {error && <span className="text-sm text-red-700" role="alert">{error}</span>}
    </span>
  );
}

export function Note({ workspaceId, initial }: { workspaceId: number; initial: string }) {
  const { post, busy, error } = usePost();
  const [note, setNote] = useState(initial), [saved, setSaved] = useState(false);
  return (
    <form className="space-y-2" onSubmit={async (e) => { e.preventDefault(); setSaved(!!(await post("/api/ops/note", { workspaceId, note }))); }}>
      <label className="block text-sm font-medium">Internal note (the customer never sees it)<textarea className={`${input} py-2`} rows={4} maxLength={2000} value={note} onChange={(e) => { setNote(e.target.value); setSaved(false); }} /></label>
      <button className="min-h-11 rounded-full bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-dark disabled:opacity-40" disabled={busy}>Save note</button>
      {saved && <span className="ml-3 text-sm text-green-700">Saved</span>}
      {error && <p className="text-sm text-red-700" role="alert">{error}</p>}
    </form>
  );
}
