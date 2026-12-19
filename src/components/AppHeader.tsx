"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Logo } from "./Logo";
import { ROLE_LABEL, api } from "@/lib/client";

type Me = { name: string; role: string; plan?: string };
type MeRes = { user: Me; hosted?: boolean; workspace?: string };

const I = {
  inbox: "M4 5h16v10h-5l-2 3h-2l-2-3H4z",
  topics: "M5 7h14M5 12h14M5 17h9",
  rules: "M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0M14 4v4M8 10v4M16 16v4",
  team: "M9 11a3 3 0 100-6 3 3 0 000 6zM3 19c0-3 3-5 6-5s6 2 6 5M17 11a2.5 2.5 0 100-5M18 14c2 .4 3 2 3 4",
  billing: "M3 7h18v10H3zM3 11h18",
  bench: "M5 19V9M12 19V5M19 19v-7",
  plug: "M9 3v5M15 3v5M6 8h12v3a6 6 0 01-12 0zM12 17v4",
  cog: "M12 15a3 3 0 100-6 3 3 0 000 6zM19 12l2-1-2-4-2 .5-1.5-1L15 4h-4l-.5 2.5-1.5 1L7 7l-2 4 2 1v1l-2 1 2 4 2-.5 1.5 1 .5 2.5h4l.5-2.5 1.5-1 2 .5 2-4-2-1z",
  grid: "M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z",
  plug2: "M4 12a8 8 0 0116 0M7 12a5 5 0 0110 0M12 12v.01M12 12v8",
  upload: "M12 16V4M7 9l5-5 5 5M4 20h16",
};
function Icon({ d }: { d: string }) {
  return <svg viewBox="0 0 24 24" className="h-[18px] w-[18px] shrink-0" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>;
}

/** App shell: fixed left sidebar on desktop, compact top bar with a link row on mobile. */
export function AppHeader({ active }: { active: "inbox" | "topics" | "team" | "rules" | "billing" | "integrations" | "import" | "settings" | "sources" | "connectors" }) {
  const [me, setMe] = useState<Me | null>(null);
  const [hosted, setHosted] = useState(false);
  useEffect(() => {
    let live = true;
    api<MeRes>("/api/auth/me").then((r) => { if (live && r.ok) { setMe(r.data.user); setHosted(!!r.data.hosted); } });
    document.body.classList.add("has-sidebar");
    return () => { live = false; document.body.classList.remove("has-sidebar"); };
  }, []);
  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    window.location.href = "/login";
  }
  const suspended = me?.plan === "suspended";
  useEffect(() => { if (suspended && active !== "billing" && active !== "settings") window.location.assign("/billing"); }, [suspended, active]);
  const admin = me?.role === "admin";
  const items: { key: string; href: string; label: string; icon: string; show: boolean; tag?: string }[] = [
    { key: "inbox", href: "/inbox", label: "Inbox", icon: I.inbox, show: true },
    { key: "sources", href: "/sources", label: "Sources", icon: I.plug2, show: true },
    { key: "connectors", href: "/connectors", label: "Connectors", icon: I.grid, show: true },
    { key: "topics", href: "/topics", label: "Topics", icon: I.topics, show: true },
    { key: "rules", href: "/rules", label: "Rules", icon: I.rules, show: admin },
    { key: "integrations", href: "/integrations", label: "Integrations", icon: I.plug, show: admin },
    { key: "team", href: "/team", label: "Team", icon: I.team, show: true },
    { key: "billing", href: "/billing", label: "Billing", icon: I.billing, show: admin && hosted },
    { key: "settings", href: "/settings", label: "Settings", icon: I.cog, show: true },
  ];
  const shown = items.filter((x) => x.show);
  const link = (on: boolean) => `flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm ${on ? "bg-brand-soft font-semibold text-brand" : "text-muted hover:bg-slate-100 hover:text-foreground"}`;
  return (
    <>
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-56 flex-col border-r border-line bg-white px-3 py-4 lg:flex">
        <Link href="/" className="mb-5 px-2"><Logo /></Link>
        <nav className="flex flex-col gap-0.5">
          {shown.map((x) => <Link key={x.key} href={x.href} className={link(active === x.key)}><Icon d={x.icon} />{x.label}</Link>)}
        </nav>
        <div className="mt-4 border-t border-line pt-4">
          <p className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-wide text-muted">Learn</p>
          <Link href="/benchmark" className={link(false)}><Icon d={I.bench} />Accuracy report</Link>
        </div>
        <div className="mt-auto rounded-xl border border-line bg-slate-50 p-3 text-sm">
          {me ? (
            <>
              <div className="truncate font-medium">{me.name}</div>
              <div className="text-xs text-muted">{ROLE_LABEL[me.role] ?? me.role}</div>
              <button onClick={logout} className="mt-2 w-full rounded-full border border-line bg-white px-2.5 py-1 text-xs hover:border-brand hover:text-brand">Sign out</button>
            </>
          ) : <div className="h-10" />}
        </div>
      </aside>
      <header className="space-y-3 border-b border-line pb-3 lg:hidden">
        <div className="flex items-center justify-between">
          <Link href="/"><Logo /></Link>
          {me && <button onClick={logout} className="rounded-full border border-line px-2.5 py-0.5 text-xs hover:border-brand hover:text-brand">Sign out</button>}
        </div>
        <nav className="flex flex-wrap gap-1">
          {shown.map((x) => <Link key={x.key} href={x.href} className={`rounded-full px-3 py-1 text-sm ${active === x.key ? "bg-brand-soft font-medium text-brand" : "text-muted"}`}>{x.label}</Link>)}
        </nav>
      </header>
    </>
  );
}
