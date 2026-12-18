"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Logo } from "@/components/Logo";
import { jsonInit } from "@/lib/client";

export default function Login() {
  const [mode, setMode] = useState<"loading" | "login" | "setup">("loading");
  const [msg, setMsg] = useState("");
  const [signup, setSignup] = useState(false);
  const [f, setF] = useState({ name: "", email: "", password: "" });

  useEffect(() => {
    let live = true;
    fetch("/api/auth/me").then((r) => r.json().then((d) => ({ r, d }))).then(({ r, d }) => {
      if (!live) return;
      if (r.ok) window.location.href = "/inbox";
      else { setSignup(Boolean(d.signupOpen)); setMode(d.needsSetup ? "setup" : "login"); }
    });
    return () => { live = false; };
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setMsg("");
    const r = await fetch(mode === "setup" ? "/api/auth/setup" : "/api/auth/login", jsonInit("POST", mode === "setup" ? f : { email: f.email, password: f.password }));
    const d = await r.json().catch(() => ({}));
    if (r.ok) window.location.href = "/inbox";
    else setMsg(d.error ?? "Failed");
  }

  const input = "w-full rounded-lg border border-line bg-white px-3 py-2 text-sm outline-none focus:border-brand";
  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center gap-6 p-6">
      <div className="flex justify-center"><Logo size={34} /></div>
      {mode === "loading" ? <p className="text-center text-sm text-muted">Loading...</p> : (
        <form onSubmit={submit} className="space-y-3 rounded-2xl border border-line bg-white p-6 shadow-sm">
          <h1 className="text-xl font-semibold tracking-tight">{mode === "setup" ? "Create the first admin account" : "Sign in"}</h1>
          {mode === "setup" && <p className="text-sm text-muted">There are no users yet. This account will become the admin. Use a password of at least 10 characters.</p>}
          {mode === "setup" && <input className={input} placeholder="Name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} required />}
          <input className={input} type="email" placeholder="Email" autoComplete="username" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} required />
          <input className={input} type="password" placeholder="Password" autoComplete={mode === "setup" ? "new-password" : "current-password"} value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} required />
          <button className="w-full rounded-full bg-brand py-2 text-sm font-semibold text-white hover:bg-brand-dark">{mode === "setup" ? "Create admin" : "Sign in"}</button>
          {msg && <p className="text-sm text-red-700">{msg}</p>}
          {mode === "login" && <p className="flex justify-between text-sm text-muted"><Link className="hover:text-brand" href="/forgot">Forgot password?</Link>{signup && <Link className="text-brand" href="/signup">Create a workspace</Link>}</p>}
        </form>
      )}
    </main>
  );
}
