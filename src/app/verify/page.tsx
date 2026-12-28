"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { AuthShell } from "@/components/AuthShell";
import { Logo } from "@/components/Logo";
import { jsonInit } from "@/lib/client";


export default function Verify() {
  const [state, setState] = useState<"working" | "ok" | "bad">("working");
  useEffect(() => {
    const token = new URLSearchParams(window.location.search).get("token") ?? "";
    fetch("/api/auth/verify", jsonInit("POST", { token })).then((r) => setState(r.ok ? "ok" : "bad"));
  }, []);
  return (
    <AuthShell>
      <div className="flex justify-center"><Link href="/"><Logo size={34} /></Link></div>
      <div className="rounded-2xl border border-line bg-white p-6 text-sm shadow-sm">
        {state === "working" && "Confirming your email..."}
        {state === "ok" && <>Email confirmed. <Link className="text-brand" href="/login">Sign in</Link></>}
        {state === "bad" && <>This link is invalid or has expired. <Link className="text-brand" href="/signup">Sign up again</Link> or <Link className="text-brand" href="/login">sign in</Link>.</>}
      </div>
    </AuthShell>
  );
}
