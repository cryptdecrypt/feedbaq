"use client";
import { BIZ_LABEL, PLAN_COLS, PLAN_NAMES, type BizKind, usdPlans, planHighlights, planRows } from "@/lib/plan-limits";
import { OFFERS, PRODUCTS, PRODUCT_KEYS, isOffer, offerName, productOfHost, type Offer, type Product } from "@/lib/products";
import { useEffect, useState } from "react";
import { AppHeader } from "@/components/AppHeader";
import { MidtransPlans } from "@/components/MidtransPlans";
import { ReferralShare } from "@/components/ReferralShare";
import { api, jsonInit } from "@/lib/client";
import { SUPPORT } from "@/lib/site";

type Paid = { waiting: number; granted: number; inviteeBonus: number; referrerBonus: number; holdDays: number; yearMax: number };
type Ref = { code: string; rewarded: number; max: number; bonusEach: number; paid?: Paid };
type Cfg = { product: Offer; bundle?: boolean; plans: Record<Product, string>; subscribed?: boolean; portal?: boolean; bonus?: number; hosted: boolean; midtrans?: boolean; enabled: boolean; env: "sandbox" | "production"; plan: string; status: string | null; used: number; limit: number | null; business: { kind: BizKind; used: number; limit: number | null }[];
  workspaceId: number; workspaceSig: string; email: string; checkoutOrigin?: string; dashboardUrl?: string; clientToken?: string; prices?: Record<string, string>; yearlyPrices?: Record<string, string> };
type PaddleJs = { Environment: { set(e: string): void }; Initialize(o: object): void; Checkout: { open(o: object): void } };


function loadPaddle(): Promise<PaddleJs> {
  const w = window as unknown as { Paddle?: PaddleJs };
  if (w.Paddle) return Promise.resolve(w.Paddle);
  return new Promise((res, rej) => {
    const s = document.createElement("script");
    s.src = "https://cdn.paddle.com/paddle/v2/paddle.js";
    s.onload = () => (w.Paddle ? res(w.Paddle) : rej(new Error("Paddle failed to load")));
    s.onerror = () => rej(new Error("Could not load the payment form"));
    document.head.appendChild(s);
  });
}

export default function Billing() {
  const [cfg, setCfg] = useState<Cfg | null>(null); const [msg, setMsg] = useState("");
  const [yearly, setYearly] = useState(true); const [code, setCode] = useState(""); const [disc, setDisc] = useState("");
  const [ref, setRef] = useState<Ref | null>(null);
  const [product, setProduct] = useState<Offer | null>(null);
  // ?product=kasora wins, then the subdomain being visited.
  useEffect(() => {
    const asked = new URLSearchParams(window.location.search).get("product");
    Promise.resolve().then(() => setProduct(isOffer(asked) ? asked : productOfHost(window.location.hostname) ?? "echora"));
  }, []);
  useEffect(() => {
    const pr = new URLSearchParams(window.location.search).get("promo"); if (pr) Promise.resolve().then(() => { setCode(pr); setDisc(pr); });
    api<Ref>("/api/referral").then((r) => { if (r.ok) setRef(r.data); });
  }, []);
  async function redeem() {
    setMsg("");
    const r = await api<{ bonus?: number; proDays?: number; balance?: number; error?: string }>("/api/promo/redeem", jsonInit("POST", { code }));
    if (r.ok) { setMsg(r.data.proDays ? `Pro is active for ${r.data.proDays} days.` : `Added ${r.data.bonus} bonus reviews. Balance: ${r.data.balance}.`); setCode(""); api<Cfg>(`/api/billing?product=${product}`).then((x) => x.ok && setCfg(x.data)); }
    else setMsg(r.data.error ?? "Could not redeem the code");
  }
  useEffect(() => {
    if (!product) return;
    let live = true;
    api<Cfg>(`/api/billing?product=${product}`).then((r) => { if (!live) return; if (r.ok) setCfg(r.data); else setMsg("Only admins can manage billing."); });
    return () => { live = false; };
  }, [product]);
  async function manage() {
    setMsg("");
    const r = await api<{ url?: string; error?: string }>("/api/billing/portal", jsonInit("POST", { product: cfg?.product }));
    if (r.ok && r.data.url) window.location.assign(r.data.url); else setMsg(r.data.error ?? "Could not open the billing portal");
  }
  async function choose(key: string) {
    if (!cfg?.clientToken || !cfg.prices) return;
    setMsg("");
    if (cfg.checkoutOrigin && cfg.checkoutOrigin !== window.location.origin) {
      window.location.assign(`${cfg.checkoutOrigin}/checkout?${new URLSearchParams({ product: cfg.product, plan: key, cycle: yearly ? "year" : "month", ...(disc.trim() ? { promo: disc.trim() } : {}) })}`);
      return;
    }
    try {
      const p = await loadPaddle();
      if (cfg.env === "sandbox") p.Environment.set("sandbox");
      p.Initialize({ token: cfg.clientToken });
      p.Checkout.open({
        items: [{ priceId: (yearly && cfg.yearlyPrices ? cfg.yearlyPrices : cfg.prices)[key], quantity: 1 }],
        customData: { workspace_id: String(cfg.workspaceId), sig: cfg.workspaceSig },
        customer: { email: cfg.email },
        ...(disc.trim() ? { discountCode: disc.trim() } : {}),
        settings: { displayMode: "overlay", successUrl: `${window.location.origin}/billing?product=${cfg.product}&paid=1` },
      });
    } catch (e) { setMsg(e instanceof Error ? e.message : "Checkout failed"); }
  }
  const paid = typeof window !== "undefined" && new URLSearchParams(window.location.search).has("paid");
  return (
    <main className="mx-auto w-full max-w-4xl space-y-6 p-6">
      <AppHeader active="billing" />
      <h1 className="text-2xl font-semibold tracking-tight">Billing</h1>
      {msg && <p className="rounded-xl border border-line bg-white p-3 text-sm text-muted">{msg}</p>}
      {paid && <p className="rounded-xl border border-line bg-brand-soft p-3 text-sm text-brand">Thanks! Your plan updates within a minute. Refresh this page to see it.</p>}
      <div className="grid grid-cols-2 gap-2 md:grid-cols-4" role="group" aria-label="Product">
        {OFFERS.map((p) => (
          <button key={p} type="button" aria-pressed={p === product} onClick={() => { setMsg(""); setCfg(null); setProduct(p); }} className={`rounded-2xl border p-4 text-left ${p === product ? "border-brand bg-brand-soft" : "border-line bg-white hover:border-brand"}`}>
            <span className="block font-display text-lg font-bold">{offerName(p)}</span>
            <span className="block text-xs text-muted">{p === "all" ? "All three, one price" : PRODUCTS[p].what}</span>
            {cfg && p !== "all" && <span className="mt-1 block text-xs font-semibold text-brand">{cfg.plans[p] === "trial" ? "Free" : PLAN_NAMES[["trial", "starter", "pro", "business"].indexOf(cfg.plans[p])] ?? cfg.plans[p]}</span>}
          </button>
        ))}
      </div>
      {cfg && (
        <>
          <section className="rounded-2xl border border-line bg-white p-5 shadow-sm text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2"><span className="font-display text-xl font-bold">{offerName(cfg.product)} {cfg.product === "all" && !cfg.bundle ? `(${PRODUCT_KEYS.map((p) => `${PRODUCTS[p].name} ${PLAN_NAMES[PLAN_COLS.indexOf(cfg.plans[p] as "pro")] ?? cfg.plans[p]}`).join(", ")})` : PLAN_NAMES[PLAN_COLS.indexOf(cfg.plan as "pro")] ?? cfg.plan}</span>
                <span className="rounded-full bg-brand-soft px-2 py-0.5 text-xs font-medium text-brand">Current plan</span>
                {cfg.status && <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">{cfg.status}</span>}</div>
              {!!cfg.bonus && <span className="text-xs text-muted">Bonus reviews: <b>{cfg.bonus.toLocaleString()}</b></span>}
            </div>
            {cfg.limit != null && cfg.limit > 0 && (
              <div className="mt-3">
                <div className="flex justify-between text-xs text-muted"><span>Reviews decided this month</span><span>{Math.min(cfg.used, cfg.limit).toLocaleString()} of {cfg.limit.toLocaleString()}</span></div>
                <div className="mt-1 h-2 overflow-hidden rounded-full bg-slate-100"><div className={`h-full rounded-full ${cfg.used / cfg.limit > 0.9 ? "bg-red-500" : "bg-brand"}`} style={{ width: `${Math.min(100, (cfg.used / cfg.limit) * 100)}%` }} /></div>
              </div>
            )}
            {cfg.hosted && cfg.business.length > 0 && (
              <dl className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
                {cfg.business.map((u) => (
                  <div key={u.kind}><dt className="text-xs text-muted">{BIZ_LABEL[u.kind]}</dt>
                    <dd className={`text-sm font-semibold ${u.limit != null && u.used >= u.limit * 0.8 ? "text-red-700" : ""}`}>{u.used.toLocaleString()} of {u.limit?.toLocaleString()}</dd></div>
                ))}
              </dl>
            )}
            {!cfg.hosted && <div className="mt-1 text-muted">This is a self-hosted install: there are no limits and nothing to pay.</div>}
          </section>
          {cfg.hosted && (
            <section className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-2xl border border-line bg-white p-4 shadow-sm text-sm">
                <div className="font-semibold">Have a promo code?</div>
                <div className="mt-2 flex gap-2">
                  <input value={code} onChange={(e) => setCode(e.target.value)} maxLength={40} placeholder="e.g. LAUNCH500" className="w-full rounded-lg border border-line px-3 py-1.5 outline-none focus:border-brand" />
                  <button disabled={!code.trim()} onClick={redeem} className="rounded-full bg-brand px-4 py-1.5 text-sm font-medium text-white disabled:opacity-40">Redeem</button>
                </div>
                <p className="mt-2 text-xs text-muted">Adds bonus reviews to Echora, or a Pro period to every product still on Free.</p>
              </div>
              {ref && (
                <div id="referral" ref={(el) => { if (el && window.location.hash === "#referral") el.scrollIntoView(); }} className="rounded-2xl border border-line bg-white p-4 shadow-sm text-sm">
                  <div className="font-semibold">Invite a friend, you both get +{ref.bonusEach} bonus reviews</div>
                  <ReferralShare url={`${typeof window !== "undefined" ? window.location.origin : ""}/signup?ref=${ref.code}`} />
                  <p className="mt-2 text-xs text-muted">Credited when your friend classifies their first review. {ref.rewarded} of {ref.max} invites rewarded.</p>
                  {ref.paid && (cfg.enabled || cfg.midtrans) && (
                    <p className="mt-2 text-xs text-muted">When their workspace buys its first plan, they get +{ref.paid.inviteeBonus} and you get +{ref.paid.referrerBonus.toLocaleString()} after {ref.paid.holdDays} days, if the payment was not refunded (up to {ref.paid.yearMax} per year). {ref.paid.waiting} waiting, {ref.paid.granted} rewarded.</p>
                  )}
                </div>
              )}
            </section>
          )}
          {cfg.subscribed && cfg.product === "all" && !cfg.bundle && (
            <p className="rounded-2xl border border-line bg-white p-5 text-sm text-muted shadow-sm">To switch to All-in-One, first cancel the subscription you already have (choose that product above), then come back when it has ended. This way you are never charged twice.</p>
          )}
          {cfg.subscribed && (cfg.product !== "all" || cfg.bundle) && (
            <section className="rounded-2xl border border-line bg-white p-5 text-sm shadow-sm">
              <h2 className="font-semibold">Change or cancel your plan</h2>
              <p className="mt-1 text-muted">Cancel at any time; you keep access until the end of the period you paid for. Use the link in your Paddle receipt email, or to cancel or switch plans write to <a className="underline" href={`mailto:${SUPPORT}`}>{SUPPORT}</a> and we will help.</p>
              {cfg.portal && <button type="button" onClick={manage} className="mt-3 min-h-11 rounded-full bg-brand px-5 font-semibold text-white hover:bg-brand-dark">Manage or cancel subscription</button>}
            </section>
          )}
          {cfg.subscribed ? null : cfg.enabled ? (
            <>
              {cfg.yearlyPrices && (
                <div className="flex justify-center">
                  <div className="inline-flex rounded-full border border-line bg-white p-1 text-sm" role="group" aria-label="Billing period">
                    <button onClick={() => setYearly(false)} className={`rounded-full px-4 py-1.5 ${!yearly ? "bg-brand font-semibold text-white" : "text-muted"}`}>Monthly</button>
                    <button onClick={() => setYearly(true)} className={`rounded-full px-4 py-1.5 ${yearly ? "bg-brand font-semibold text-white" : "text-muted"}`}>Annually <span className={`ml-1 rounded-full px-1.5 py-0.5 text-[11px] ${yearly ? "bg-white/25" : "bg-green-100 text-green-800"}`}>Save up to 30%</span></button>
                  </div>
                </div>
              )}
              <div className="flex flex-wrap items-center justify-center gap-2 text-sm">
                <label className="text-muted" htmlFor="disc">Discount code (optional)</label>
                <input id="disc" value={disc} onChange={(e) => setDisc(e.target.value)} maxLength={40} className="w-44 rounded-lg border border-line bg-white px-3 py-1.5 outline-none focus:border-brand" />
                <p className="w-full text-center text-xs text-muted">Type the code, then press a Choose button below. The discount is applied and shown in the payment window.</p>
              </div>
              <section className="grid gap-4 sm:grid-cols-3">
                {usdPlans(cfg.product).map((p) => {
                  const ann = yearly && !!cfg.yearlyPrices;
                  return (
                    <div key={p.key} className={`rounded-2xl border bg-white p-5 shadow-sm ${cfg.plan === p.key ? "border-brand ring-1 ring-brand" : "border-line"}`}>
                      <div className="font-semibold">{p.name}</div>
                      <div className="mt-1 text-3xl font-bold">${ann ? (p.yearly / 12).toFixed(2) : p.price}<span className="text-sm font-normal text-muted">/mo</span></div>
                      <div className="h-5 text-xs text-muted">{ann ? `Billed $${p.yearly} per year (was $${p.price * 12})` : "Billed monthly"}</div>
                      <ul className="mt-3 space-y-1 text-sm text-muted">{planHighlights(cfg.product, p.key as "starter").map((f) => <li key={f}>✓ {f}</li>)}</ul>
                      <button disabled={cfg.plan === p.key} onClick={() => choose(p.key)}
                        className="mt-4 w-full rounded-full bg-brand px-4 py-2 text-sm font-medium text-white disabled:cursor-default disabled:bg-line disabled:text-muted">
                        {cfg.plan === p.key ? "Current plan" : "Choose " + p.name}
                      </button>
                    </div>
                  );
                })}
              </section>
              <section className="overflow-x-auto rounded-2xl border border-line bg-white shadow-sm">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-xs text-muted"><tr><th className="p-3">Compare {offerName(cfg.product)} plans</th>{PLAN_NAMES.map((h) => <th key={h} className="p-3 text-center">{h}</th>)}</tr></thead>
                  <tbody>
                    {planRows(cfg.product).map((r) => (
                      <tr key={r[0]} className="border-t border-line"><td className="p-3">{r[0]}</td>{r.slice(1).map((c, i) => <td key={i} className="p-3 text-center text-muted">{c}</td>)}</tr>
                    ))}
                  </tbody>
                </table>
              </section>
            </>
          ) : !cfg.midtrans && <p className="text-sm text-muted">Paid {offerName(cfg.product)} plans are not on sale yet. The Free plan works as usual.</p>}
          {cfg.midtrans && !cfg.subscribed && cfg.product !== "all" && <MidtransPlans key={cfg.product} product={cfg.product} />}
          {cfg.enabled && cfg.env === "sandbox" && <p className="text-xs text-muted">Test mode: payments here are simulated and no money is charged.</p>}
        </>
      )}
    </main>
  );
}
