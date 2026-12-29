"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { AuthShell } from "@/components/AuthShell";
import { Logo } from "@/components/Logo";
import { jsonInit } from "@/lib/client";
import { PRODUCTS, isOffer, isProduct, startFor } from "@/lib/products";

const input = "w-full rounded-lg border border-line bg-white px-3 py-2 text-sm outline-none focus:border-brand";
const btn = "w-full rounded-full bg-brand py-2 text-sm font-semibold text-white hover:bg-brand-dark";

export default function Signup() {
  const [open, setOpen] = useState<boolean | null>(null);
  const [f, setF] = useState({ name: "", email: "", password: "", workspace: "", promo: "" });
  const [ref, setRef] = useState("");
  const [src, setSrc] = useState("");
  const [google, setGoogle] = useState(false);
  const [msg, setMsg] = useState(""); const [sent, setSent] = useState(false);
  // Buttons on the landing page arrive with ?product=, and paid plan buttons add ?to=billing.
  const after = () => {
    const q = new URLSearchParams(window.location.search), p = q.get("product");
    if (q.get("to") === "billing") return isOffer(p) ? `/billing?product=${p}` : "/billing";
    return isProduct(p) ? PRODUCTS[p].start : startFor(window.location.hostname);
  };
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    Promise.resolve().then(() => { setRef(q.get("ref") ?? ""); setSrc([q.get("utm_source"), q.get("utm_campaign")].filter(Boolean).join("/")); const pr = q.get("promo"); if (pr) setF((x) => ({ ...x, promo: pr })); });
  }, []);
  useEffect(() => { fetch("/api/auth/me").then((r) => r.json().then((d) => ({ r, d }))).then(({ r, d }) => { if (r.ok) { window.location.replace(after()); return; } setOpen(Boolean(d.signupOpen)); setGoogle(Boolean(d.google)); }); }, []);
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setMsg("");
    const r = await fetch("/api/auth/signup", jsonInit("POST", { ...f, workspace: f.workspace || undefined, promo: f.promo || undefined, ref: ref || undefined, src: src || undefined }));
    const d = await r.json().catch(() => ({}));
    if (!r.ok) return setMsg(d.error ?? "Failed");
    if (d.verify) setSent(true); else window.location.href = after();
  }
  return (
    <AuthShell>
      <div className="flex justify-center"><Link href="/"><Logo size={34} /></Link></div>
      {open === null ? null : !open ? <p className="text-center text-sm text-muted">Sign-up is not open yet. <Link className="text-brand" href="/login">Sign in</Link></p>
      : sent ? <div className="rounded-2xl border border-line bg-white p-6 text-sm shadow-sm">Check your inbox and click the link to confirm your email, then <Link className="text-brand" href="/login">sign in</Link>.</div>
      : (
        <form onSubmit={submit} className="space-y-3 rounded-2xl border border-line bg-white p-6 shadow-sm">
          <h1 className="text-xl font-semibold tracking-tight">Create your workspace</h1>
          <p className="text-sm text-muted">One account for Echora, Kasora and Crewora. Each has a Free plan, no card needed.</p>
          {google && (
            <>
              <a href={`/api/auth/google/start?${new URLSearchParams({ ...(ref ? { ref } : {}), ...(f.promo ? { promo: f.promo } : {}) })}`}
                className="flex min-h-11 w-full items-center justify-center rounded-full border border-line bg-white text-sm font-medium hover:border-brand">Sign up with Google</a>
              <div className="flex items-center gap-3 text-xs text-muted"><span className="h-px flex-1 bg-line" />or with email<span className="h-px flex-1 bg-line" /></div>
            </>
          )}
          <input className={input} placeholder="Your name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} required />
          <input className={input} type="email" placeholder="Email" autoComplete="username" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} required />
          <input className={input} type="password" placeholder="Password (10+ characters)" autoComplete="new-password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} required minLength={10} />
          <details open={!!f.promo || undefined} className="text-sm">
            <summary className="cursor-pointer py-1 text-muted">Add a workspace name or promo code</summary>
            <div className="mt-2 space-y-3">
          <input className={input} placeholder="Workspace name (optional)" value={f.workspace} onChange={(e) => setF({ ...f, workspace: e.target.value })} />
          <input className={input} placeholder="Promo code (optional)" value={f.promo} onChange={(e) => setF({ ...f, promo: e.target.value })} maxLength={40} />
            </div>
          </details>
          {ref && <p className="text-xs text-brand">Invite applied: you and your friend each get bonus reviews after your first classified review.</p>}
          <button className={btn}>Create workspace</button>
          {msg && <p className="text-sm text-red-700">{msg}</p>}
          <p className="text-xs text-muted">By signing up you agree to the <Link className="underline" href="/legal/terms">Terms</Link> and <Link className="underline" href="/legal/privacy">Privacy Policy</Link>.</p>
          <p className="text-center text-sm text-muted">Already have an account? <Link className="text-brand" href="/login">Sign in</Link></p>
        </form>
      )}
    </AuthShell>
  );
}
