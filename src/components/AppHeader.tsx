"use client";
import Link from "next/link";
import { Fragment, useEffect, useState } from "react";
import { Logo } from "./Logo";
import { ROLE_LABEL, api } from "@/lib/client";

type Me = { name: string; role: string; plan?: string };
type MeRes = { user: Me; hosted?: boolean; ops?: boolean; workspace?: string };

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
  gift: "M12 8v13M4 12h16v9H4zM3 8h18v4H3zM12 8c-2-5-7-3-4 0M12 8c2-5 7-3 4 0",
  till: "M5 10h14v10H5zM8 10V4h8v6M9 14h.01M12 14h.01M15 14h.01M9 17h6",
  cal: "M4 6h16v14H4zM4 10h16M8 3v5M16 3v5",
  box: "M4 8l8-4 8 4v8l-8 4-8-4zM4 8l8 4 8-4M12 12v8",
  shop: "M4 10l1-6h14l1 6M5 10v10h14V10M10 20v-6h4v6",
  bug: "M9 8a3 3 0 016 0M8 8h8v6a4 4 0 01-8 0zM4 9l4 2M4 15h4M5 20l4-3M20 9l-4 2M20 15h-4M19 20l-4-3M12 11v7",
  upload: "M12 16V4M7 9l5-5 5 5M4 20h16",
};
function Icon({ d }: { d: string }) {
  return <svg viewBox="0 0 24 24" className="h-[18px] w-[18px] shrink-0" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>;
}

/** The pages each limited role may open; the first is where it starts. The server enforces the same. */
const LIMITED: Record<string, string[]> = { cashier: ["pos", "bookings", "customers", "catalog", "attendance", "schedule", "payroll", "settings"], staff: ["attendance", "schedule", "payroll", "settings"] };

/** App shell: fixed left sidebar on desktop, compact top bar with a link row on mobile. */
export function AppHeader({ active }: { active: "home" | "inbox" | "topics" | "team" | "rules" | "billing" | "integrations" | "import" | "settings" | "sources" | "connectors" | "bugs" | "ops" | "pos" | "catalog" | "customers" | "bookings" | "reports" | "business" | "attendance" | "receipt" | "schedule" | "payroll" }) {
  const [me, setMe] = useState<Me | null>(null);
  const [hosted, setHosted] = useState(false);
  const [ops, setOps] = useState(false);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    let live = true;
    api<MeRes>("/api/auth/me").then((r) => { if (live && r.ok) { setMe(r.data.user); setHosted(!!r.data.hosted); setOps(!!r.data.ops); } });
    document.body.classList.add("has-sidebar");
    return () => { live = false; document.body.classList.remove("has-sidebar"); };
  }, []);
  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    window.location.href = "/login";
  }
  const admin = me?.role === "admin";
  const items: { key: string; href: string; label: string; icon: string; show: boolean; group?: string }[] = [
    { key: "home", href: "/home", label: "Overview", icon: I.shop, show: true },
    { key: "inbox", group: "Reviews", href: "/inbox", label: "Inbox", icon: I.inbox, show: true },
    { key: "topics", href: "/topics", label: "Topics", icon: I.topics, show: true },
    { key: "rules", href: "/rules", label: "Rules", icon: I.rules, show: admin },
    { key: "team", href: "/team", label: "Team & employees", icon: I.team, show: true },
    { key: "attendance", href: "/attendance", label: "Attendance & leave", icon: I.cal, show: true },
    { key: "schedule", href: "/schedule", label: "Schedule & requests", icon: I.rules, show: true },
    { key: "payroll", href: "/payroll", label: "Payroll", icon: I.billing, show: true },
    { key: "pos", group: "Business", href: "/pos", label: "Point of sale", icon: I.till, show: me?.role !== "viewer" },
    { key: "bookings", href: "/bookings", label: "Bookings", icon: I.cal, show: true },
    { key: "customers", href: "/customers", label: "Customers", icon: I.team, show: true },
    { key: "catalog", href: "/catalog", label: "Products & services", icon: I.box, show: true },
    { key: "reports", href: "/reports", label: "Reports", icon: I.bench, show: true },
    { key: "receipt", href: "/receipt", label: "Receipt design", icon: I.till, show: admin },
    { key: "business", href: "/business", label: "Business profile", icon: I.cog, show: true },
    { key: "connectors", group: "Setup", href: "/connectors", label: "Connectors", icon: I.grid, show: true },
    { key: "integrations", href: "/integrations", label: "Alerts & API", icon: I.plug, show: admin },
    { key: "billing", group: "Account", href: "/billing", label: "Billing", icon: I.billing, show: admin && hosted },
    { key: "referrals", href: "/billing#referral", label: "Referrals", icon: I.gift, show: admin && hosted },
    { key: "settings", href: "/settings", label: "Settings", icon: I.cog, show: true },
    { key: "bugs", href: "/report-bug", label: "Report a bug", icon: I.bug, show: hosted },
    { key: "ops", href: "/ops/bugs", label: "Operator panel", icon: I.bench, show: ops },
  ];
  const only = me && LIMITED[me.role];
  // A cashier or staff account that lands elsewhere goes to its own start page.
  useEffect(() => { if (only && !only.includes(active)) window.location.replace(only[0] === "pos" ? "/pos" : "/attendance"); }, [only, active]);
  const shown = items.filter((x) => x.show && (!only || only.includes(x.key)));
  const link = (on: boolean) => `flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm ${on ? "bg-brand-soft font-semibold text-brand" : "text-muted hover:bg-slate-100 hover:text-foreground"}`;
  // Sources and CSV import are reached from Connectors, so it stays highlighted there.
  const current = active === "sources" || active === "import" ? "connectors" : active;
  const nav = shown.map((x) => (
    <Fragment key={x.key}>
      {x.group && <div className="mt-3 px-3 pb-1 text-xs font-semibold text-muted">{x.group}</div>}
      <Link href={x.href} onClick={() => setOpen(false)} aria-current={current === x.key ? "page" : undefined} className={link(current === x.key)}><Icon d={x.icon} />{x.label}</Link>
    </Fragment>
  ));
  return (
    <>
      <aside className="m-0! fixed inset-y-0 left-0 z-30 hidden w-56 flex-col overflow-y-auto border-r border-line bg-white px-3 py-4 lg:flex">
        <Link href="/" className="mb-5 px-2"><Logo /></Link>
        <nav className="flex flex-col gap-0.5">
          {nav}
        </nav>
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
          <div className="flex items-center gap-2">
            {me && <button onClick={logout} className="min-h-11 rounded-full border border-line px-3 text-xs hover:border-brand hover:text-brand">Sign out</button>}
            <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} aria-controls="mobile-menu" className="min-h-11 rounded-full bg-brand px-4 text-sm font-semibold text-white">{open ? "Close" : "Menu"}</button>
          </div>
        </div>
        {open && <nav id="mobile-menu" className="flex flex-col gap-0.5 rounded-2xl border border-line bg-white p-2 shadow-lg">{nav}</nav>}
      </header>
    </>
  );
}
