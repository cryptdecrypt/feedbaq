"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { AppHeader } from "@/components/AppHeader";
import { api, jsonInit } from "@/lib/client";

type Card = { href: string; title: string; desc: string; icon: string; admin?: boolean; hosted?: boolean };
const GROUPS: { title: string; cards: Card[] }[] = [
  { title: "Workspace", cards: [
    { href: "/topics", title: "Topics", desc: "Define what your customers talk about so every review is tagged consistently.", icon: "M5 7h14M5 12h14M5 17h9" },
    { href: "/rules", title: "Automation rules", desc: "Assign owners and set the status automatically when a review matches.", icon: "M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12", admin: true },
    { href: "/team", title: "Team and activity", desc: "Invite teammates, set roles and see who changed what.", icon: "M9 11a3 3 0 100-6 3 3 0 000 6zM3 19c0-3 3-5 6-5s6 2 6 5" },
  ] },
  { title: "Collect and connect", cards: [
    { href: "/sources", title: "Sources", desc: "Connect a Google Form or Sheet. Feedbaq pulls new reviews on your schedule.", icon: "M4 12a8 8 0 0116 0M7 12a5 5 0 0110 0M12 12v8" },
    { href: "/import", title: "Upload a file", desc: "One-off CSV upload from Trustpilot, Google Play or any spreadsheet.", icon: "M12 16V4M7 9l5-5 5 5M4 20h16" },
    { href: "/integrations", title: "Integrations", desc: "Escalation alerts to Slack or Discord, and an API to push reviews in.", icon: "M9 3v5M15 3v5M6 8h12v3a6 6 0 01-12 0zM12 17v4", admin: true },
    { href: "/api/export", title: "Export data", desc: "Download every review with its decision as a CSV file.", icon: "M12 4v12M7 11l5 5 5-5M4 20h16" },
  ] },
  { title: "Account", cards: [
    { href: "/billing", title: "Plan and billing", desc: "See your usage, change plan, redeem a promo code or invite a friend.", icon: "M3 7h18v10H3zM3 11h18", admin: true, hosted: true },
    { href: "/benchmark", title: "Accuracy report", desc: "How well the decisions match human judgement, with margins of error.", icon: "M5 19V9M12 19V5M19 19v-7" },
    { href: "/legal/privacy", title: "Privacy and terms", desc: "How review data is handled, and the terms of service.", icon: "M12 3l8 3v6c0 4.5-3.2 8-8 9-4.8-1-8-4.5-8-9V6z" },
  ] },
];

export default function Settings() {
  const [role, setRole] = useState("");
  const [hosted, setHosted] = useState(false);
  useEffect(() => {
    let live = true;
    api<{ user: { role: string }; hosted?: boolean }>("/api/auth/me").then((r) => { if (live && r.ok) { setRole(r.data.user.role); setHosted(!!r.data.hosted); } });
    return () => { live = false; };
  }, []);
  const [confirm, setConfirm] = useState("");
  const [note, setNote] = useState("");
  async function wipe(scope: "reviews" | "workspace") {
    const r = await api<{ error?: string; deleted?: number }>("/api/data", jsonInit("POST", { scope, confirm }));
    if (!r.ok) { setNote(r.data.error ?? "Failed"); return; }
    if (scope === "workspace") window.location.assign("/login");
    else { setNote(`Deleted ${r.data.deleted ?? 0} reviews.`); setConfirm(""); }
  }
  return (
    <main className="mx-auto w-full max-w-4xl space-y-8 p-6">
      <AppHeader active="settings" />
      <div><h1 className="font-display text-3xl font-bold">Settings</h1><p className="mt-1 text-sm text-muted">Everything you can configure, in one place.</p></div>
      {GROUPS.map((g) => (
        <section key={g.title}>
          <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted">{g.title}</h2>
          <div className="grid gap-3 sm:grid-cols-3">
            {g.cards.filter((c) => (!c.admin || role === "admin") && (!c.hosted || hosted)).map((c) => (
              <Link key={c.href} href={c.href} className="group rounded-2xl border border-line bg-white p-4 shadow-sm transition hover:border-brand">
                <svg viewBox="0 0 24 24" className="h-6 w-6 text-brand" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={c.icon} /></svg>
                <div className="mt-2 font-semibold group-hover:text-brand">{c.title}</div>
                <p className="mt-1 text-xs text-muted">{c.desc}</p>
              </Link>
            ))}
          </div>
        </section>
      ))}
      {role === "admin" && (
        <section className="rounded-2xl border border-red-200 bg-red-50/40 p-5">
          <h2 className="text-xs font-semibold uppercase tracking-wide text-red-700">Danger zone</h2>
          <p className="mt-2 text-sm text-muted">Deleting cannot be undone. Export your reviews first if you may need them. Type <b>DELETE</b> to enable the buttons.</p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <input value={confirm} onChange={(e) => setConfirm(e.target.value)} placeholder="DELETE" aria-label="Type DELETE to confirm" className="w-32 rounded-lg border border-line bg-white px-3 py-1.5 text-sm" />
            <button disabled={confirm !== "DELETE"} onClick={() => wipe("reviews")} className="rounded-full border border-red-300 bg-white px-4 py-1.5 text-sm text-red-700 disabled:opacity-40">Delete all reviews</button>
            <button disabled={confirm !== "DELETE"} onClick={() => wipe("workspace")} className="rounded-full bg-red-600 px-4 py-1.5 text-sm font-semibold text-white disabled:opacity-40">Delete workspace and all users</button>
          </div>
          {note && <p className="mt-2 text-sm text-red-800">{note}</p>}
        </section>
      )}
    </main>
  );
}
