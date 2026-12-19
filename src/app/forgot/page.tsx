"use client";
import { useState } from "react";
import Link from "next/link";
import { AuthShell } from "@/components/AuthShell";
import { Logo } from "@/components/Logo";
import { jsonInit } from "@/lib/client";

const input = "w-full rounded-lg border border-line bg-white px-3 py-2 text-sm outline-none focus:border-brand";
const btn = "w-full rounded-full bg-brand py-2 text-sm font-semibold text-white hover:bg-brand-dark";

export default function Forgot() {
  const [email, setEmail] = useState(""); const [done, setDone] = useState(false);
  async function submit(e: React.FormEvent) { e.preventDefault(); await fetch("/api/auth/forgot", jsonInit("POST", { email })); setDone(true); }
  return (
    <AuthShell>
      <div className="flex justify-center"><Link href="/"><Logo size={34} /></Link></div>
      <div className="space-y-3 rounded-2xl border border-line bg-white p-6 shadow-sm">
        <h1 className="text-xl font-semibold tracking-tight">Reset your password</h1>
        {done ? <p className="text-sm text-muted">If that email is registered, a reset link is on its way. It can take a minute, and may land in your Spam or Promotions folder. The link works for 1 hour. <Link className="text-brand" href="/login">Back to sign in</Link></p> : (
          <form onSubmit={submit} className="space-y-3">
            <input className={input} type="email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} required />
            <button className={btn}>Send reset link</button>
            <p className="text-center text-sm text-muted"><Link className="text-brand" href="/login">Back to sign in</Link></p>
          </form>
        )}
      </div>
    </AuthShell>
  );
}
