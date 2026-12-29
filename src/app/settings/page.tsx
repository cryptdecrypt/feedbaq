"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { AppHeader } from "@/components/AppHeader";
import { api, jsonInit } from "@/lib/client";
import { SUPPORT } from "@/lib/site";
import { PRODUCTS, PRODUCT_KEYS } from "@/lib/products";

type Acc = { user: { name: string; email: string; role: string; hasPassword: boolean }; workspace: { name: string; plans: Record<string, string>; createdAt: string | null } };
const PLAN: Record<string, string> = { trial: "Free", starter: "Starter", pro: "Pro", business: "Business" };
const input = "w-full rounded-lg border border-line bg-white px-3 py-2 text-sm outline-none focus:border-brand";
const btn = "rounded-full bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-dark disabled:opacity-50";

function Card({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-line bg-white p-5">
      <h2 className="font-semibold">{title}</h2>
      {hint && <p className="mt-1 text-sm text-muted">{hint}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}
function Note({ ok, text }: { ok: boolean; text: string }) {
  return text ? <p role="status" className={`mt-3 text-sm ${ok ? "text-emerald-700" : "text-red-700"}`}>{text}</p> : null;
}

export default function Settings() {
  const [acc, setAcc] = useState<Acc | null>(null); const [hosted, setHosted] = useState(false);
  const [name, setName] = useState(""); const [ws, setWs] = useState("");
  const [pw, setPw] = useState({ cur: "", next: "" });
  const [n1, setN1] = useState({ ok: false, t: "" }); const [n2, setN2] = useState({ ok: false, t: "" }); const [n3, setN3] = useState({ ok: false, t: "" });
  const [confirm, setConfirm] = useState(""); const [note, setNote] = useState("");
  const [busy, setBusy] = useState("");
  const load = useCallback(() => {
    api<Acc>("/api/account").then((r) => { if (r.ok) { setAcc(r.data); setName(r.data.user.name); setWs(r.data.workspace.name); } });
  }, []);
  useEffect(() => {
    let live = true;
    api<Acc>("/api/account").then((r) => { if (live && r.ok) { setAcc(r.data); setName(r.data.user.name); setWs(r.data.workspace.name); } });
    api<{ hosted?: boolean }>("/api/auth/me").then((r) => { if (live && r.ok) setHosted(!!r.data.hosted); });
    return () => { live = false; };
  }, []);
  const admin = acc?.user.role === "admin";

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault(); setBusy("profile"); setN1({ ok: false, t: "" });
    const r = await api<{ error?: string }>("/api/account", jsonInit("PATCH", { name }));
    setBusy(""); setN1(r.ok ? { ok: true, t: "Saved." } : { ok: false, t: r.data.error ?? "Could not save." }); if (r.ok) load();
  }
  async function saveWs(e: React.FormEvent) {
    e.preventDefault(); setBusy("ws"); setN2({ ok: false, t: "" });
    const r = await api<{ error?: string }>("/api/account", jsonInit("PATCH", { workspaceName: ws }));
    setBusy(""); setN2(r.ok ? { ok: true, t: "Saved." } : { ok: false, t: r.data.error ?? "Could not save." }); if (r.ok) load();
  }
  async function savePw(e: React.FormEvent) {
    e.preventDefault(); setBusy("pw"); setN3({ ok: false, t: "" });
    const r = await api<{ error?: string }>("/api/account", jsonInit("POST", { currentPassword: pw.cur, newPassword: pw.next }));
    setBusy(""); if (r.ok) { setPw({ cur: "", next: "" }); setN3({ ok: true, t: "Password changed. Use it the next time you sign in." }); } else setN3({ ok: false, t: r.data.error ?? "Could not change the password." });
  }
  async function wipe(scope: "reviews" | "workspace") {
    const r = await api<{ error?: string; deleted?: number }>("/api/data", jsonInit("POST", { scope, confirm }));
    if (!r.ok) { setNote(r.data.error ?? "Failed"); return; }
    if (scope === "workspace") window.location.assign("/login");
    else { setNote(`Deleted ${r.data.deleted ?? 0} reviews.`); setConfirm(""); }
  }

  return (
    <main className="mx-auto w-full max-w-3xl space-y-6 p-6">
      <AppHeader active="settings" />
      <div>
        <h1 className="font-display text-3xl font-bold">Settings</h1>
        <p className="mt-1 text-sm text-muted">Your profile, your workspace and your data. Topics, Rules, Team and Billing have their own pages in the menu.</p>
      </div>

      <Card title="Your profile" hint={acc ? `Signed in as ${acc.user.email} (${acc.user.role}).` : undefined}>
        <form onSubmit={saveProfile} className="flex flex-wrap items-end gap-3">
          <label className="min-w-[14rem] flex-1 text-sm font-medium">Name<input className={`${input} mt-1 font-normal`} value={name} maxLength={60} onChange={(e) => setName(e.target.value)} required /></label>
          <button className={btn} disabled={busy === "profile" || !acc || name.trim() === acc.user.name}>{busy === "profile" ? "Saving…" : "Save"}</button>
        </form>
        <Note ok={n1.ok} text={n1.t} />
      </Card>

      <Card title="Workspace" hint={acc ? PRODUCT_KEYS.map((p) => `${PRODUCTS[p].name}: ${PLAN[acc.workspace.plans[p]] ?? acc.workspace.plans[p]}`).join(" · ") : undefined}>
        <form onSubmit={saveWs} className="flex flex-wrap items-end gap-3">
          <label className="min-w-[14rem] flex-1 text-sm font-medium">Workspace name
            <input className={`${input} mt-1 font-normal disabled:bg-slate-50`} value={ws} maxLength={60} onChange={(e) => setWs(e.target.value)} disabled={!admin} required />
          </label>
          {admin && <button className={btn} disabled={busy === "ws" || !acc || ws.trim() === acc.workspace.name}>{busy === "ws" ? "Saving…" : "Save"}</button>}
        </form>
        {!admin && <p className="mt-2 text-xs text-muted">Only admins can rename the workspace.</p>}
        {hosted && admin && <p className="mt-3 text-sm text-muted">Change plan or see usage on the <Link href="/billing" className="text-brand underline">Billing</Link> page.</p>}
        <Note ok={n2.ok} text={n2.t} />
      </Card>

      <Card title="Password" hint={acc && !acc.user.hasPassword ? "This account signs in with Google, so there is no password to change." : "Use at least 10 characters."}>
        {acc?.user.hasPassword ? (
          <form onSubmit={savePw} className="grid gap-3 sm:grid-cols-2">
            <label className="text-sm font-medium">Current password<input type="password" autoComplete="current-password" className={`${input} mt-1 font-normal`} value={pw.cur} onChange={(e) => setPw({ ...pw, cur: e.target.value })} required /></label>
            <label className="text-sm font-medium">New password<input type="password" autoComplete="new-password" minLength={10} className={`${input} mt-1 font-normal`} value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} required /></label>
            <div><button className={btn} disabled={busy === "pw"}>{busy === "pw" ? "Saving…" : "Change password"}</button></div>
          </form>
        ) : (
          <p className="text-sm text-muted">Want one anyway? Use <Link href="/forgot" className="text-brand underline">Forgot password</Link> to set it by email.</p>
        )}
        <Note ok={n3.ok} text={n3.t} />
      </Card>

      {/* The export is closed to these two roles. */}
      {acc && !["cashier", "staff"].includes(acc.user.role) && <Card title="Your data" hint="Your reviews belong to you. Download them any time.">
        <div className="flex flex-wrap items-center gap-3 text-sm">
          <a href="/api/export" className="rounded-full border border-line px-4 py-2 font-medium hover:border-brand">Download all reviews (CSV)</a>
          <span className="text-muted">Includes the decision, scores and topics for each review.</span>
        </div>
      </Card>}

      <p className="px-1 text-xs text-muted">
        <Link href="/legal/privacy" className="underline">Privacy</Link> · <Link href="/legal/terms" className="underline">Terms</Link> · <Link href="/legal/refunds" className="underline">Refunds</Link> ·{" "}
        <a href={`mailto:${SUPPORT}`} className="underline">{SUPPORT}</a>
      </p>

      {admin && (
        <section className="rounded-2xl border border-red-200 bg-red-50/40 p-5">
          <h2 className="text-xs font-semibold uppercase tracking-wide text-red-700">Danger zone</h2>
          <p className="mt-2 text-sm text-muted">Deleting cannot be undone. Download your reviews first if you may need them. Type <b>DELETE</b> to enable the buttons.</p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <input value={confirm} onChange={(e) => setConfirm(e.target.value)} placeholder="DELETE" aria-label="Type DELETE to confirm" className="w-32 rounded-lg border border-line bg-white px-3 py-1.5 text-sm" />
            <button disabled={confirm !== "DELETE"} onClick={() => wipe("reviews")} className="rounded-full border border-red-300 bg-white px-4 py-1.5 text-sm text-red-700 disabled:opacity-40">Delete all reviews</button>
            <button disabled={confirm !== "DELETE"} onClick={() => wipe("workspace")} className="rounded-full bg-red-600 px-4 py-1.5 text-sm font-semibold text-white disabled:opacity-40">Delete workspace and account</button>
          </div>
          {note && <p className="mt-2 text-sm text-red-800">{note}</p>}
        </section>
      )}
    </main>
  );
}
