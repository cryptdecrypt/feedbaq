"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { REPO } from "@/lib/assistant";
import { PLAN_COLS, PLAN_NAMES, usdPlans, planHighlights, planRows } from "@/lib/plan-limits";
import { OFFERS, PRODUCTS, isOffer, offerName, type Offer } from "@/lib/products";

const FOR = ["Try it on your own data", "One location or a small team", "Busy shops", "Several brands or high volume"];
const NOTE: Record<Offer, string> = {
  echora: "At the review limit, AI analysis pauses until the next month or until you upgrade. Nothing is deleted.",
  kasora: "At a monthly limit the cashier asks you to upgrade before recording more. Nothing you recorded is deleted.",
  crewora: "A paid Echora or Kasora plan already gives 10 logins. Payroll does not calculate tax or social insurance and does not transfer money.",
  all: "One subscription that gives Echora, Kasora and Crewora the same plan. It renews and is cancelled as one.",
};

/** Pick a product, then monthly or yearly: plan cards and one comparison table that fits a phone screen. */
export function Pricing() {
  const [product, setProduct] = useState<Offer>("echora");
  const [yearly, setYearly] = useState(true);
  // Product sections link to #pricing-<product>.
  useEffect(() => {
    const open = () => {
      const p = window.location.hash.replace("#pricing-", "");
      if (isOffer(p)) { setProduct(p); document.getElementById("pricing")?.scrollIntoView(); }
    };
    const t = setTimeout(open, 0);
    window.addEventListener("hashchange", open);
    return () => { clearTimeout(t); window.removeEventListener("hashchange", open); };
  }, []);
  const name = offerName(product);
  const prices = [{ price: 0, yearly: 0 }, ...usdPlans(product)];
  const pill = (on: boolean) => `min-h-11 rounded-full px-5 ${on ? "bg-[var(--ink)] text-white" : "text-muted hover:text-brand"}`;
  return (
    <>
      <div className="mt-8 grid grid-cols-2 gap-3 md:grid-cols-4" role="group" aria-label="Product">
        {OFFERS.map((p) => (
          <button key={p} type="button" aria-pressed={product === p} onClick={() => setProduct(p)} className={`rounded-3xl border p-4 text-left ${product === p ? "border-brand bg-white ring-2 ring-brand" : "border-line bg-white/70 hover:border-brand"}`}>
            <span className="block font-display text-xl font-bold">{offerName(p)}</span>
            <span className="block text-sm text-muted">{p === "all" ? `All three from $${usdPlans("all")[0].price} a month` : PRODUCTS[p].what}</span>
          </button>
        ))}
      </div>
      <div className="mt-6 flex justify-center">
        <div className="inline-flex rounded-full border border-line bg-white p-1 text-sm font-semibold shadow-sm" role="group" aria-label="Billing period">
          <button type="button" aria-pressed={!yearly} onClick={() => setYearly(false)} className={pill(!yearly)}>Monthly</button>
          <button type="button" aria-pressed={yearly} onClick={() => setYearly(true)} className={pill(yearly)}>Yearly<span className={`ml-2 text-xs ${yearly ? "text-emerald-300" : "text-emerald-700"}`}>save up to 30%</span></button>
        </div>
      </div>

      <div className="snap-row mt-8 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {PLAN_COLS.map((key, i) => {
          const c = prices[i], best = key === "starter";
          return (
            <div key={key} className={`flex flex-col rounded-3xl border bg-white p-6 ${best ? "border-brand shadow-2xl shadow-indigo-600/20 ring-2 ring-brand" : "border-line shadow-sm"}`}>
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xl font-bold">{PLAN_NAMES[i]}</h3>
                {best && <span className="rounded-full bg-brand-soft px-2.5 py-1 text-xs font-semibold text-brand">Start here</span>}
              </div>
              <p className="mt-1 text-sm text-muted">{FOR[i]}</p>
              <p className="mt-5"><span className="font-display text-5xl font-bold">${yearly && c.price ? (c.yearly / 12).toFixed(2) : c.price}</span><span className="text-sm text-muted"> / month</span></p>
              <p className="mt-1 h-5 text-xs text-muted">{!c.price ? "No card, no expiry" : yearly ? `$${c.yearly} billed once a year` : "Billed every month"}</p>
              <Link href={c.price ? `/signup?product=${product}&to=billing` : product === "all" ? "/signup" : `/signup?product=${product}`} className={`mt-5 inline-flex min-h-12 items-center justify-center rounded-full text-sm font-semibold ${best ? "bg-brand text-white hover:bg-brand-dark" : "border border-foreground/20 hover:border-brand hover:text-brand"}`}>{c.price ? `Get ${name} ${PLAN_NAMES[i]}` : product === "all" ? "Start free" : `Start ${name} free`}</Link>
              <ul className="mt-6 space-y-2 text-sm text-muted">{planHighlights(product, key).map((f) => <li key={f} className="flex gap-2"><span className="text-[var(--d-thank)]" aria-hidden="true">✓</span>{f}</li>)}</ul>
            </div>
          );
        })}
      </div>
      <p className="mt-5 text-center text-sm text-muted">Buy one product on its own, or all three together as All-in-One for less. Cancel at any time. Prices in US dollars. Payments are not refunded, except where the law requires it.</p>

      <div className="mt-6 flex flex-col gap-5 rounded-3xl border border-line bg-white p-6 shadow-sm md:flex-row md:items-center md:justify-between">
        <div>
          <h3 className="text-xl font-bold">Self-hosted <span className="ml-2 text-base font-semibold text-brand">$0, open source</span></h3>
          <p className="mt-2 max-w-2xl text-sm text-muted">Rather not use our hosting? Run Feedbaq on your own server with Docker Compose, under the AGPL-3.0 license, with no plan limits. You bring your own API key for the review analysis service, and you look after updates and backups.</p>
        </div>
        <div className="flex flex-wrap items-center gap-3"><Link href="/docs#self-host" className="inline-flex min-h-12 items-center text-sm font-semibold text-brand underline">Read the docs</Link><a href={REPO} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-12 shrink-0 items-center justify-center rounded-full border border-foreground/20 px-6 text-sm font-semibold hover:border-brand hover:text-brand">Get the code on GitHub</a></div>
      </div>

      <h3 className="mt-16 text-2xl font-bold">Compare {name} plans</h3>
      <p className="mt-1 text-sm text-muted">{NOTE[product]}</p>
      <div className="mt-5 rounded-3xl border border-line bg-white p-2 sm:p-5">
        <table className="w-full table-fixed text-xs sm:text-sm">
          <thead><tr><th className="w-[36%] p-1.5 text-left sm:p-2"><span className="sr-only">Feature</span></th>{PLAN_NAMES.map((h) => <th key={h} scope="col" className="p-1.5 font-display text-xs sm:text-base">{h}</th>)}</tr></thead>
          <tbody>
            {planRows(product).map((r) => (
              <tr key={r[0]} className="border-b border-line/70"><th scope="row" className="p-1.5 text-left font-normal sm:p-2">{r[0]}</th>{r.slice(1).map((v, i) => <td key={i} className="p-1.5 text-center text-muted sm:p-2">{v}</td>)}</tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
