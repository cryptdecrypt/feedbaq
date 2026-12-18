"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Logo } from "./Logo";
import { ROLE_LABEL, api } from "@/lib/client";

type Me = { name: string; role: string };
type MeRes = { user: Me; hosted?: boolean };

export function AppHeader({ active }: { active: "inbox" | "topics" | "team" | "rules" | "billing" }) {
  const [me, setMe] = useState<Me | null>(null);
  const [hosted, setHosted] = useState(false);
  useEffect(() => {
    let live = true;
    api<MeRes>("/api/auth/me").then((r) => { if (live && r.ok) { setMe(r.data.user); setHosted(!!r.data.hosted); } });
    return () => { live = false; };
  }, []);
  const tab = (on: boolean) => `rounded-full px-3 py-1 text-sm ${on ? "bg-brand-soft font-medium text-brand" : "text-muted hover:text-foreground"}`;
  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    window.location.href = "/login";
  }
  return (
    <header className="flex items-center justify-between border-b border-line pb-4">
      <Link href="/"><Logo /></Link>
      <nav className="flex items-center gap-1">
        <Link href="/inbox" className={tab(active === "inbox")}>Inbox</Link>
        <Link href="/topics" className={tab(active === "topics")}>Topics</Link>
        {me?.role === "admin" && <Link href="/rules" className={tab(active === "rules")}>Rules</Link>}
        <Link href="/team" className={tab(active === "team")}>Team</Link>
        {me?.role === "admin" && hosted && <Link href="/billing" className={tab(active === "billing")}>Billing</Link>}
        {me && (
          <span className="ml-3 flex items-center gap-2 border-l border-line pl-3 text-sm text-muted">
            <span>{me.name} · {ROLE_LABEL[me.role] ?? me.role}</span>
            <button onClick={logout} className="rounded-full border border-line px-2.5 py-0.5 text-xs hover:border-brand hover:text-brand">Sign out</button>
          </span>
        )}
      </nav>
    </header>
  );
}
