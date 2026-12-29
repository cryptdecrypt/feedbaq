"use client";
import { startFor } from "@/lib/products";
import { useEffect, useState } from "react";
import Link from "next/link";
import { AuthShell } from "@/components/AuthShell";
import { Logo } from "@/components/Logo";
import { jsonInit } from "@/lib/client";

export default function Login() {
  const [mode, setMode] = useState<"loading" | "login" | "setup">("loading");
  const [msg, setMsg] = useState("");
  const [signup, setSignup] = useState(false);
  const [google, setGoogle] = useState(false);
  const [urlErr, setUrlErr] = useState("");
  const [f, setF] = useState({ name: "", email: "", password: "" });

  useEffect(() => {
    let live = true;
    fetch("/api/auth/me").then((r) => r.json().then((d) => ({ r, d }))).then(({ r, d }) => {
      if (!live) return;
      if (r.ok) window.location.href = startFor(window.location.hostname);
      else { setSignup(Boolean(d.signupOpen)); setGoogle(Boolean(d.google)); setMode(d.needsSetup ? "setup" : "login"); }
    });
    return () => { live = false; };
  }, []);

  useEffect(() => {
    const e = new URLSearchParams(window.location.search).get("error");
    const m: Record<string, string> = { google_failed: "Google sign-in did not complete. Please try again.", invite_pending: "A team invitation is waiting for this email. Open the link in that message first, or sign up with a password to start your own workspace.", signup_closed: "Sign-up is not open, and this Google account has no workspace yet.", google_off: "Google sign-in is not set up on this server.", rate: "Too many attempts, try again later." };
    if (e) Promise.resolve().then(() => setUrlErr(m[e] ?? "Sign-in failed."));
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setMsg("");
    const r = await fetch(mode === "setup" ? "/api/auth/setup" : "/api/auth/login", jsonInit("POST", mode === "setup" ? f : { email: f.email, password: f.password }));
    const d = await r.json().catch(() => ({}));
    if (r.ok) window.location.href = startFor(window.location.hostname);
    else setMsg(d.error ?? "Failed");
  }

  const input = "w-full rounded-lg border border-line bg-white px-3 py-2 text-sm outline-none focus:border-brand";
  return (
    <AuthShell>
      <div className="flex justify-center"><Logo size={34} /></div>
      {mode === "loading" ? <p className="text-center text-sm text-muted">Loading...</p> : (
        <form onSubmit={submit} className="space-y-3 rounded-2xl border border-line bg-white p-6 shadow-sm">
          <h1 className="text-xl font-semibold tracking-tight">{mode === "setup" ? "Create the first admin account" : "Sign in"}</h1>
          {mode === "setup" && <p className="text-sm text-muted">There are no users yet. This account will become the admin. Use a password of at least 10 characters.</p>}
          {mode === "setup" && <input className={input} placeholder="Name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} required />}
          <input className={input} type="email" placeholder="Email" autoComplete="username" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} required />
          <input className={input} type="password" placeholder="Password" autoComplete={mode === "setup" ? "new-password" : "current-password"} value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} required />
          <button className="w-full rounded-full bg-brand py-2 text-sm font-semibold text-white hover:bg-brand-dark">{mode === "setup" ? "Create admin" : "Sign in"}</button>
          {(msg || urlErr) && <p className="text-sm text-red-700">{msg || urlErr}</p>}
          {google && mode === "login" && (
            <>
              <div className="flex items-center gap-3 text-xs text-muted"><span className="h-px flex-1 bg-line" />or<span className="h-px flex-1 bg-line" /></div>
              <a href="/api/auth/google/start" className="flex w-full items-center justify-center gap-2 rounded-full border border-line bg-white py-2 text-sm font-medium hover:border-brand">
                <svg width="16" height="16" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.1C12.4 13.6 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.6 5.9c4.4-4.1 7-10.1 7-17.6z"/><path fill="#FBBC05" d="M10.5 28.7c-.5-1.4-.8-3-.8-4.7s.3-3.2.8-4.7l-7.9-6.1C.9 16.5 0 20.1 0 24s.9 7.5 2.6 10.8l7.9-6.1z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.6-5.9c-2.1 1.4-4.9 2.3-8.3 2.3-6.3 0-11.6-4.1-13.5-9.8l-7.9 6.1C6.5 42.6 14.6 48 24 48z"/></svg>
                Continue with Google
              </a>
            </>
          )}
          {mode === "login" && <p className="flex justify-between text-sm text-muted"><Link className="hover:text-brand" href="/forgot">Forgot password?</Link>{signup && <Link className="text-brand" href="/signup">Create a workspace</Link>}</p>}
        </form>
      )}
    </AuthShell>
  );
}
