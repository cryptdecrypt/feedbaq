"use client";
import Link from "next/link";
import { useState } from "react";
import { REPO } from "@/lib/assistant";
import { BIZ_LIMITS, DRAFT_LIMITS, FREE_REPORT_DAYS, FREE_USERS, REVIEW_LIMITS, USD_PLANS, type BizKind } from "@/lib/plan-limits";

const [starter, pro, business] = USD_PLANS;
const KEYS = ["trial", "starter", "pro", "business"] as const;
const [rFree, rStarter, rPro, rBusiness] = KEYS.map((p) => REVIEW_LIMITS[p].toLocaleString("en-US"));
const [dFree, dStarter, dPro, dBusiness] = KEYS.map((p) => DRAFT_LIMITS[p].toLocaleString("en-US"));
const CARDS = [
  { name: "Free", price: 0, yearly: 0, for: "Try it on your own reviews", head: "What you get", feats: [`${rFree} AI-analyzed reviews a month`, `${dFree} AI reply drafts a month`, "1 source, synced daily", `${FREE_USERS} team members`, "Cashier and bookings", "Attendance, leave and shift schedules", "Barcode labels and product photos"] },
  { ...starter, for: "One location or a small team", head: "Everything in Free, plus", feats: [`${rStarter} reviews a month`, `${dStarter} reply drafts a month`, "10 sources, synced hourly", "Unlimited team members", "Pay later and full sales and attendance history", "Payroll and branches", "Location check at clock-in, logo on receipts"] },
  { ...pro, for: "Busy teams that reply a lot", head: "Everything in Starter, plus", feats: [`${rPro} reviews a month`, `${dPro} reply drafts a month`, `${BIZ_LIMITS.pro.sales.toLocaleString("en-US")} sales and ${BIZ_LIMITS.pro.bookings.toLocaleString("en-US")} staff bookings`] },
  { ...business, for: "Several brands or high volume", head: "Everything in Pro, plus", feats: [`${rBusiness} reviews a month`, `${dBusiness} reply drafts a month`, "Priority support", "Guided onboarding"] },
];

const n = (kind: BizKind) => KEYS.map((p) => BIZ_LIMITS[p][kind].toLocaleString("en-US"));
const yes = ["✓", "✓", "✓", "✓"];
const GROUPS: [string, [string, string[]][]][] = [
  ["Reviews and AI", [["Reviews analyzed a month", [rFree, rStarter, rPro, rBusiness]], ["Reply drafts a month", [dFree, dStarter, dPro, dBusiness]], ["Review sources", ["1", "10", "10", "10"]], ["Source sync", ["Daily", "Hourly", "Hourly", "Hourly"]], ["Topics, rules, alerts, API", yes]]],
  ["Cashier and bookings", [["Sales a month", n("sales")], ["Staff bookings a month", n("bookings")], ["Products and services", n("items")], ["Saved customers", n("customers")], ["Sales report history", [`${FREE_REPORT_DAYS} days`, "1 year", "1 year", "1 year"]], ["Pay later, sales CSV", ["–", "✓", "✓", "✓"]], ["Barcode labels, product photos", yes], ["Receipt design", yes], ["Logo on receipts", ["–", "✓", "✓", "✓"]]]],
  ["Team and support", [["Team members", [String(FREE_USERS), "No limit", "No limit", "No limit"]], ["Cashier and staff roles", yes], ["Attendance and leave requests", yes], ["Shift schedule, swaps, overtime, claims, loans", yes], ["Payroll", ["–", "✓", "✓", "✓"]], ["Branches", ["–", "✓", "✓", "✓"]], ["Attendance history", [`${FREE_REPORT_DAYS} days`, "1 year", "1 year", "1 year"]], ["Attendance CSV, location check", ["–", "✓", "✓", "✓"]], ["Priority support", ["–", "–", "–", "✓"]]]],
];

/** Plan cards with a monthly or yearly switch, then one comparison table that fits a phone screen. */
export function Pricing() {
  const [yearly, setYearly] = useState(true);
  return (
    <>
      <div className="mt-8 flex justify-center">
        <div className="inline-flex rounded-full border border-line bg-white p-1 text-sm font-semibold shadow-sm" role="group" aria-label="Billing period">
          {[[false, "Monthly"], [true, "Yearly"]].map(([v, label]) => (
            <button key={String(label)} type="button" aria-pressed={yearly === v} onClick={() => setYearly(v as boolean)} className={`min-h-11 rounded-full px-5 ${yearly === v ? "bg-[var(--ink)] text-white" : "text-muted hover:text-brand"}`}>
              {label}{v && <span className={`ml-2 text-xs ${yearly ? "text-emerald-300" : "text-emerald-700"}`}>save 20%</span>}
            </button>
          ))}
        </div>
      </div>

      <div className="snap-row mt-8 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {CARDS.map((c) => {
          const best = c.name === "Starter";
          return (
            <div key={c.name} className={`flex flex-col rounded-3xl border bg-white p-6 ${best ? "border-brand shadow-2xl shadow-indigo-600/20 ring-2 ring-brand" : "border-line shadow-sm"}`}>
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xl font-bold">{c.name}</h3>
                {best && <span className="rounded-full bg-brand-soft px-2.5 py-1 text-xs font-semibold text-brand">Start here</span>}
              </div>
              <p className="mt-1 text-sm text-muted">{c.for}</p>
              <p className="mt-5"><span className="font-display text-5xl font-bold">${yearly && c.price ? (c.yearly / 12).toFixed(2) : c.price}</span><span className="text-sm text-muted"> / month</span></p>
              <p className="mt-1 h-5 text-xs text-muted">{!c.price ? "No card, no expiry" : yearly ? `$${c.yearly} billed once a year` : "Billed every month"}</p>
              <Link href={c.price ? "/signup?to=billing" : "/signup"} className={`mt-5 inline-flex min-h-12 items-center justify-center rounded-full text-sm font-semibold ${best ? "bg-brand text-white hover:bg-brand-dark" : "border border-foreground/20 hover:border-brand hover:text-brand"}`}>{c.price ? `Get ${c.name}` : "Start free"}</Link>
              <p className="mt-6 text-sm font-semibold">{c.head}</p>
              <ul className="mt-3 space-y-2 text-sm text-muted">{c.feats.map((f) => <li key={f} className="flex gap-2"><span className="text-[var(--d-thank)]" aria-hidden="true">✓</span>{f}</li>)}</ul>
            </div>
          );
        })}
      </div>
      <p className="mt-5 text-center text-sm text-muted">Paid plans start as a free account: sign up, then upgrade in Billing. Prices in US dollars. Cancel anytime. Payments are not refunded, except where the law requires it.</p>

      <div className="mt-6 flex flex-col gap-5 rounded-3xl border border-line bg-white p-6 shadow-sm md:flex-row md:items-center md:justify-between">
        <div>
          <h3 className="text-xl font-bold">Self-hosted <span className="ml-2 text-base font-semibold text-brand">$0, open source</span></h3>
          <p className="mt-2 max-w-2xl text-sm text-muted">Rather not use our hosting? Run Feedbaq on your own server with Docker Compose, under the AGPL-3.0 license, with no plan limits. You bring your own API key for the review analysis service, and you look after updates and backups.</p>
        </div>
        <div className="flex flex-wrap items-center gap-3"><Link href="/docs#self-host" className="inline-flex min-h-12 items-center text-sm font-semibold text-brand underline">Read the docs</Link><a href={REPO} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-12 shrink-0 items-center justify-center rounded-full border border-foreground/20 px-6 text-sm font-semibold hover:border-brand hover:text-brand">Get the code on GitHub</a></div>
      </div>

      <h3 className="mt-16 text-2xl font-bold">Compare plans</h3>
      <p className="mt-1 text-sm text-muted">At the review limit, AI analysis pauses until the next month or until you upgrade. The cashier keeps selling. Nothing you recorded is deleted.</p>
      <div className="mt-5 rounded-3xl border border-line bg-white p-2 sm:p-5">
        <table className="w-full table-fixed text-xs sm:text-sm">
          <thead><tr><th className="w-[36%] p-1.5 text-left sm:p-2"><span className="sr-only">Feature</span></th>{CARDS.map((c) => <th key={c.name} scope="col" className="p-1.5 font-display text-xs sm:text-base">{c.name}</th>)}</tr></thead>
          {GROUPS.map(([group, rows]) => (
            <tbody key={group}>
              <tr><th colSpan={5} scope="colgroup" className="border-b border-line px-1.5 pb-2 pt-5 text-left font-semibold text-brand sm:px-2">{group}</th></tr>
              {rows.map(([label, cells]) => (
                <tr key={label} className="border-b border-line/70"><th scope="row" className="p-1.5 text-left font-normal sm:p-2">{label}</th>{cells.map((v, i) => <td key={i} className="p-1.5 text-center text-muted sm:p-2">{v}</td>)}</tr>
              ))}
            </tbody>
          ))}
        </table>
      </div>
    </>
  );
}
