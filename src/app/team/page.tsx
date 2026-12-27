"use client";
import { useCallback, useEffect, useState } from "react";
import { AppHeader } from "@/components/AppHeader";
import { Branches, type Branch } from "@/components/Branches";
import { ROLE_LABEL, api, jsonInit } from "@/lib/client";
import { Fab, Skeleton } from "@/components/Mobile";
import { Sheet } from "@/components/Sheet";

type U = { id: number; email: string; name: string; role: string; jobTitle?: string | null; phone?: string | null; workStart?: string | null; branchId?: number | null };
type A = { id: number; action: string; target: string | null; detail: Record<string, unknown> | null; created_at: string; user_name: string | null };

const ACTION: Record<string, string> = {
  "setup.admin_created": "First admin created",
  "signup.created": "Signed up",
  "auth.login": "Signed in",
  "login.google": "Signed in with Google",
  "auth.email_verified": "Email confirmed",
  "auth.password_reset": "Password reset",
  "password.changed": "Password changed",
  "user.created": "Member added",
  "user.removed": "Member removed",
  "user.role_changed": "Role changed",
  "workspace.renamed": "Workspace renamed",
  "feedback.workflow": "Review status changed",
  "feedback.assignee": "Owner changed",
  "note.added": "Note added",
  "reply.drafted": "Reply drafted",
  "rule.created": "Rule created",
  "rule.deleted": "Rule deleted",
  "source.created": "Source connected",
  "source.deleted": "Source removed",
  "apikey.created": "API key created",
  "apikey.revoked": "API key revoked",
  "items.exported": "Reviews exported",
  "data.reviews_deleted": "All reviews deleted",
  "promo.redeemed": "Promo code used",
  "bug.reported": "Bug reported",
  "ops.order_checked": "Order checked",
  "customer.deleted": "Customer deleted",
  "sale.voided": "Sale cancelled",
  "leave.approved": "Leave approved",
  "leave.rejected": "Leave rejected",
  "attendance.fixed": "Attendance corrected",
  "request.approved": "Request approved",
  "request.rejected": "Request rejected",
  "payslip.finalised": "Payslip finalised",
  "payslip.removed": "Payslip undone",
  "items.imported": "Products imported",
  "business.exported": "Business data exported",
};

export default function Team() {
  const [users, setUsers] = useState<U[]>([]);
  const [me, setMe] = useState<U | null>(null);
  const [log, setLog] = useState<A[]>([]);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [free, setFree] = useState(false);
  const [msg, setMsg] = useState("");
  const [adding, setAdding] = useState(false);
  const [tick, setTick] = useState(0);
  const [f, setF] = useState({ name: "", email: "", password: "", role: "editor" });
  const reload = useCallback(() => setTick((t) => t + 1), []);

  useEffect(() => {
    let live = true;
    api<{ users: U[]; me: U; branches: Branch[]; free: boolean }>("/api/users").then((r) => {
      if (!live || !r.ok) return;
      setUsers(r.data.users); setMe(r.data.me); setBranches(r.data.branches); setFree(r.data.free);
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

  async function saveProfile(id: number, field: "jobTitle" | "phone" | "workStart" | "branchId", value: string | number | null) {
    const r = await api<{ error?: string }>("/api/users", jsonInit("PATCH", { id, [field]: value }));
    setMsg(r.ok ? "Saved." : r.data.error ?? "Failed");
    reload();
  }

  async function remove(u: U) {
    if (!confirm(`Remove ${u.name} (${u.email})? They lose access immediately.`)) return;
    const r = await api<{ error?: string }>(`/api/users?id=${u.id}`, { method: "DELETE" });
    setMsg(r.ok ? "Member removed." : r.data.error ?? "Failed");
    reload();
  }

  const admin = me?.role === "admin";
  const input = "rounded-lg border border-line bg-white px-3 py-2 text-sm outline-none focus:border-brand";
  return (
    <main className="mx-auto w-full max-w-4xl space-y-6 p-6">
      <AppHeader active="team" />
      <div><h1 className="text-3xl font-bold">Team & employees</h1><p className="text-sm text-muted">Your staff, what each may use, and what they did.</p></div>

      {!me && <Skeleton />}
      {admin && !adding && <Fab label="Add member" onClick={() => setAdding(true)} />}
      <ul className="divide-y divide-line rounded-2xl border border-line bg-white shadow-sm">
        {users.map((u) => (
          <li key={u.id} className="flex flex-wrap items-center gap-3 px-4 py-3 text-sm">
            <div className="min-w-0 grow"><div className="font-medium">{u.name}{u.id === me?.id && <span className="ml-2 text-xs text-muted">you</span>}</div><div className="truncate text-muted">{u.email}</div></div>
            {admin && u.id !== me?.id ? (
              <>
                <select aria-label={`Role of ${u.name}`} className="min-h-11 rounded-lg border border-line px-2" value={u.role} onChange={(e) => setRole(u.id, e.target.value)}>
                  {Object.entries(ROLE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
                <button className="min-h-11 px-2 text-xs text-red-700" onClick={() => remove(u)}>Remove</button>
              </>
            ) : <span className="rounded-full bg-slate-100 px-3 py-1 text-xs">{ROLE_LABEL[u.role] ?? u.role}</span>}
            {admin && (
              <details className="w-full">
                <summary className="cursor-pointer text-xs font-semibold text-brand">Employee details{u.jobTitle ? `: ${u.jobTitle}` : ""}</summary>
                <div className="mt-2 grid gap-2 sm:grid-cols-3">
                  <label className="text-xs text-muted">Job title<input className={`${input} mt-0.5 block min-h-11 w-full`} maxLength={60} defaultValue={u.jobTitle ?? ""} onBlur={(e) => e.target.value !== (u.jobTitle ?? "") && saveProfile(u.id, "jobTitle", e.target.value)} /></label>
                  <label className="text-xs text-muted">Phone<input className={`${input} mt-0.5 block min-h-11 w-full`} maxLength={30} defaultValue={u.phone ?? ""} onBlur={(e) => e.target.value !== (u.phone ?? "") && saveProfile(u.id, "phone", e.target.value)} /></label>
                  <label className="text-xs text-muted">Own start time (empty = shop time)<input type="time" className={`${input} mt-0.5 block min-h-11 w-full`} defaultValue={u.workStart ?? ""} onBlur={(e) => e.target.value !== (u.workStart ?? "") && saveProfile(u.id, "workStart", e.target.value)} /></label>
                  {branches.length > 0 && <label className="text-xs text-muted">Branch<select className={`${input} mt-0.5 block min-h-11 w-full`} value={u.branchId ?? ""} onChange={(e) => saveProfile(u.id, "branchId", e.target.value ? Number(e.target.value) : null)}><option value="">Main shop</option>{branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select></label>}
                </div>
              </details>
            )}
          </li>
        ))}
      </ul>

      {admin && (
        <Sheet title="Add member" open={adding} onClose={() => setAdding(false)}>
        <section className="rounded-2xl border border-line bg-white p-5 shadow-sm">
          <h2 className="mb-3 font-semibold">Add member</h2>
          <form onSubmit={create} className="grid gap-2 md:grid-cols-5">
            <input className={input} placeholder="Name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} required />
            <input className={input} type="email" placeholder="Email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} required />
            <input className={input} type="password" placeholder="Password (min. 10)" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} required minLength={10} />
            <select className={input} value={f.role} onChange={(e) => setF({ ...f, role: e.target.value })}>{Object.entries(ROLE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
            <button className="rounded-full bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-dark">Add</button>
          </form>
          <p className="mt-2 text-xs text-muted">Cashiers use the till, bookings and customers. Staff only clock in and ask for leave. Viewers can only look. Managers handle reviews and the shop. Owners also manage staff and settings. Share passwords through a secure channel. A new member gets an email and must confirm it before signing in.</p>
          {msg && <p role="status" className="mt-2 text-sm text-muted">{msg}</p>}
        </section>
        </Sheet>
      )}

      {admin && <Branches list={branches} free={free} reload={reload} />}

      {admin && (
        <section className="rounded-2xl border border-line bg-white p-5 shadow-sm">
          <h2 className="mb-3 font-semibold">Audit log (last 100)</h2>
          <ul className="max-h-80 space-y-1 overflow-y-auto text-sm">
            {log.map((a) => (
              <li key={a.id} className="flex flex-wrap gap-x-3 border-b border-line py-1 last:border-0">
                <span className="w-36 shrink-0 text-muted">{new Date(a.created_at).toLocaleString("en-US", { dateStyle: "short", timeStyle: "short" })}</span>
                <span className="shrink-0 font-medium sm:w-32">{a.user_name ?? "-"}</span>
                <span className="min-w-0 break-words">{ACTION[a.action] ?? a.action}{a.target ? ` · ${a.target}` : ""}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}
