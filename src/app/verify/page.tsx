"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Logo } from "@/components/Logo";
import { jsonInit } from "@/lib/client";

const input = "w-full rounded-lg border border-line bg-white px-3 py-2 text-sm outline-none focus:border-brand";
const btn = "w-full rounded-full bg-brand py-2 text-sm font-semibold text-white hover:bg-brand-dark";

export default function Verify() {
  const [state, setState] = useState<"working" | "ok" | "bad">("working");
  useEffect(() => {
    const token = new URLSearchParams(window.location.search).get("token") ?? "";
    fetch("/api/auth/verify", jsonInit("POST", { token })).then((r) => setState(r.ok ? "ok" : "bad"));
  }, []);
  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center gap-6 p-6">
      <div className="flex justify-center"><Link href="/"><Logo size={34} /></Link></div>
      <div className="rounded-2xl border border-line bg-white p-6 text-sm shadow-sm">
        {state === "working" && "Confirming your email..."}
        {state === "ok" && <>Email confirmed. <Link className="text-brand" href="/login">Sign in</Link></>}
        {state === "bad" && <>This link is invalid or has expired. <Link className="text-brand" href="/signup">Sign up again</Link> or <Link className="text-brand" href="/login">sign in</Link>.</>}
      </div>
    </main>
  );
}
