"use client";
import { useCallback, useEffect, useState } from "react";
import { AppHeader } from "@/components/AppHeader";
import { ROLE_LABEL, api, jsonInit } from "@/lib/client";

type U = { id: number; email: string; name: string; role: string };
type A = { id: number; action: string; target: string | null; detail: Record<string, unknown> | null; created_at: string; user_name: string | null };

const ACTION: Record<string, string> = {
  "setup.admin_created": "First admin created", "auth.login": "Signed in", "user.created": "User created", "user.role_changed": "Role changed",
  "feedback.workflow": "Review status changed", "feedback.assignee": "Owner changed", "note.added": "Note added",
};

export default function Team() {
  const [users, setUsers] = useState<U[]>([]);
  const [me, setMe] = useState<U | null>(null);
  const [log, setLog] = useState<A[]>([]);
  const [msg, setMsg] = useState("");
  const [tick, setTick] = useState(0);
  const [f, setF] = useState({ name: "", email: "", password: "", role: "editor" });
  const reload = useCallback(() => setTick((t) => t + 1), []);

  useEffect(() => {
    let live = true;
    api<{ users: U[]; me: U }>("/api/users").then((r) => {
      if (!live || !r.ok) return;
      setUsers(r.data.users); setMe(r.data.me);
      if (r.data.me.role === "admin") api<{ entries: A[] }>("/api/audit").then((a) => live && a.ok && setLog(a.data.entries));
    });
    return () => { live = false; };
  }, [tick]);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    const r = await api<{ error?: string }>("/api/users", jsonInit("POST", f));
    setMsg(r.ok ? "User created." : r.data.error ?? "Failed");
    if (r.ok) { setF({ name: "", email: "", password: "", role: "editor" }); reload(); }
  }
  async function setRole(id: number, role: string) {
    const r = await api<{ error?: string }>("/api/users", jsonInit("PATCH", { id, role }));
    if (!r.ok) setMsg(r.data.error ?? "Failed");
    reload();
  }

  const admin = me?.role === "admin";
  const input = "rounded-lg border border-line bg-white px-3 py-2 text-sm outline-none focus:border-brand";
  return (
    <main className="mx-auto w-full max-w-4xl space-y-6 p-6">
      <AppHeader active="team" />
      <h1 className="text-2xl font-semibold tracking-tight">Team</h1>

      <section className="overflow-hidden rounded-2xl border border-line bg-white shadow-sm">
        <table className="w-full text-sm">
          <thead><tr className="border-b border-line text-left text-muted"><th className="px-4 py-2">Name</th><th className="px-2">Email</th><th className="px-2">Role</th></tr></thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id} className="border-b border-line last:border-0">
                <td className="px-4 py-2 font-medium">{u.name}</td><td className="px-2 text-muted">{u.email}</td>
                <td className="px-2">
                  {admin && u.id !== me?.id
                    ? <select className="rounded-lg border border-line px-2 py-1" value={u.role} onChange={(e) => setRole(u.id, e.target.value)}>
                        {Object.entries(ROLE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
                    : ROLE_LABEL[u.role] ?? u.role}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {admin && (
        <section className="rounded-2xl border border-line bg-white p-5 shadow-sm">
          <h2 className="mb-3 font-semibold">Add member</h2>
          <form onSubmit={create} className="grid gap-2 md:grid-cols-5">
            <input className={input} placeholder="Name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} required />
            <input className={input} type="email" placeholder="Email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} required />
            <input className={input} type="password" placeholder="Password (min. 10)" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} required minLength={10} />
            <select className={input} value={f.role} onChange={(e) => setF({ ...f, role: e.target.value })}>{Object.entries(ROLE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
            <button className="rounded-full bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-dark">Add</button>
          </form>
          <p className="mt-2 text-xs text-muted">Viewers can only look. Editors import, classify and manage reviews. Admins also manage topics and users. Share passwords through a secure channel.</p>
          {msg && <p className="mt-2 text-sm text-muted">{msg}</p>}
        </section>
      )}

      {admin && (
        <section className="rounded-2xl border border-line bg-white p-5 shadow-sm">
          <h2 className="mb-3 font-semibold">Audit log (last 100)</h2>
          <ul className="max-h-80 space-y-1 overflow-y-auto text-sm">
            {log.map((a) => (
              <li key={a.id} className="flex gap-3 border-b border-line py-1 last:border-0">
                <span className="w-36 shrink-0 text-muted">{new Date(a.created_at).toLocaleString("en-US", { dateStyle: "short", timeStyle: "short" })}</span>
                <span className="w-32 shrink-0 font-medium">{a.user_name ?? "-"}</span>
                <span>{ACTION[a.action] ?? a.action}{a.target ? ` · ${a.target}` : ""}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}
