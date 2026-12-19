"use client";
import { useState } from "react";
import Link from "next/link";
import { AuthShell } from "@/components/AuthShell";
import { Logo } from "@/components/Logo";
import { jsonInit } from "@/lib/client";

const input = "w-full rounded-lg border border-line bg-white px-3 py-2 text-sm outline-none focus:border-brand";
const btn = "w-full rounded-full bg-brand py-2 text-sm font-semibold text-white hover:bg-brand-dark";

export default function Reset() {
  const [token] = useState(() => (typeof window === "undefined" ? "" : new URLSearchParams(window.location.search).get("token") ?? "")); const [pw, setPw] = useState(""); const [msg, setMsg] = useState(""); const [ok, setOk] = useState(false);
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setMsg("");
    const r = await fetch("/api/auth/reset", jsonInit("POST", { token, password: pw }));
    const d = await r.json().catch(() => ({}));
    if (r.ok) setOk(true); else setMsg(d.error ?? "Failed");
  }
  return (
    <AuthShell>
      <div className="flex justify-center"><Link href="/"><Logo size={34} /></Link></div>
      <div className="space-y-3 rounded-2xl border border-line bg-white p-6 shadow-sm">
        <h1 className="text-xl font-semibold tracking-tight">Choose a new password</h1>
        {ok ? <p className="text-sm">Password updated. <Link className="text-brand" href="/login">Sign in</Link></p> : (
          <form onSubmit={submit} className="space-y-3">
            <input className={input} type="password" placeholder="New password (10+ characters)" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} required minLength={10} />
            <button className={btn}>Update password</button>
            {msg && <p className="text-sm text-red-700">{msg} <Link className="underline" href="/forgot">Request a new link</Link></p>}
          </form>
        )}
      </div>
    </AuthShell>
  );
}
