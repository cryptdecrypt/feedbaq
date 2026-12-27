"use client";
import { BIZ_LABEL, BIZ_LIMITS, PAID_ROWS, type BizKind, USD_PLANS } from "@/lib/plan-limits";
import { useEffect, useState } from "react";
import { AppHeader } from "@/components/AppHeader";
import { MidtransPlans } from "@/components/MidtransPlans";
import { ReferralShare } from "@/components/ReferralShare";
import { api, jsonInit } from "@/lib/client";

type Paid = { waiting: number; granted: number; inviteeBonus: number; referrerBonus: number; holdDays: number; yearMax: number };
type Ref = { code: string; rewarded: number; max: number; bonusEach: number; paid?: Paid };
const bizRow = (kind: BizKind) => [BIZ_LABEL[kind], ...(["trial", "starter", "pro", "business"] as const).map((p) => BIZ_LIMITS[p][kind].toLocaleString("en-US"))];
type Cfg = { subscribed?: boolean; portal?: boolean; bonus?: number; hosted: boolean; midtrans?: boolean; enabled: boolean; env: "sandbox" | "production"; plan: string; status: string | null; used: number; legacy?: boolean; limit: number | null; business: { kind: BizKind; used: number; limit: number | null }[];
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
  const [yearly, setYearly] = useState(false); const [code, setCode] = useState(""); const [disc, setDisc] = useState("");
  const [ref, setRef] = useState<Ref | null>(null);
  useEffect(() => {
    const pr = new URLSearchParams(window.location.search).get("promo"); if (pr) Promise.resolve().then(() => { setCode(pr); setDisc(pr); });
    api<Ref>("/api/referral").then((r) => { if (r.ok) setRef(r.data); });
  }, []);
  async function redeem() {
    setMsg("");
    const r = await api<{ bonus?: number; proDays?: number; balance?: number; error?: string }>("/api/promo/redeem", jsonInit("POST", { code }));
    if (r.ok) { setMsg(r.data.proDays ? `Pro is active for ${r.data.proDays} days.` : `Added ${r.data.bonus} bonus reviews. Balance: ${r.data.balance}.`); setCode(""); api<Cfg>("/api/billing").then((x) => x.ok && setCfg(x.data)); }
    else setMsg(r.data.error ?? "Could not redeem the code");
  }
  useEffect(() => {
    api<Cfg>("/api/billing").then((r) => { if (r.ok) setCfg(r.data); else setMsg("Only admins can manage billing."); });
  }, []);
  async function continueFree() {
    const r = await api<{ error?: string }>("/api/billing", jsonInit("POST", {}));
    if (r.ok) window.location.assign("/inbox"); else setMsg(r.data.error ?? "Could not switch plan");
  }
  async function manage() {
    setMsg("");
    const r = await api<{ url?: string; error?: string }>("/api/billing/portal", jsonInit("POST", {}));
    if (r.ok && r.data.url) window.location.assign(r.data.url); else setMsg(r.data.error ?? "Could not open the billing portal");
  }
  async function choose(key: string) {
    if (!cfg?.clientToken || !cfg.prices) return;
    setMsg("");
    if (cfg.checkoutOrigin && cfg.checkoutOrigin !== window.location.origin) {
      window.location.assign(`${cfg.checkoutOrigin}/checkout?${new URLSearchParams({ plan: key, cycle: yearly ? "year" : "month", ...(disc.trim() ? { promo: disc.trim() } : {}) })}`);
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
        settings: { displayMode: "overlay", successUrl: `${window.location.origin}/billing?paid=1` },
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
      {cfg?.plan === "suspended" && (
        <section className="rounded-2xl border border-amber-300 bg-amber-50 p-5 text-sm text-amber-900">
          <div className="font-display text-lg font-bold">Your free Pro period has ended</div>
          <p className="mt-1">Your workspace is suspended. Your reviews and settings are safe, but sources, new AI analysis and drafts are paused. Choose a plan below to continue.</p>
          <button onClick={continueFree} className="mt-3 rounded-full border border-amber-400 bg-white px-4 py-1.5 font-semibold hover:bg-amber-100">Continue on the Free plan</button>
        </section>
      )}
      {cfg && (
        <>
          <section className="rounded-2xl border border-line bg-white p-5 shadow-sm text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2"><span className="font-display text-xl font-bold capitalize">{cfg.plan === "trial" ? "Free" : cfg.plan === "suspended" ? "No active plan" : cfg.plan}</span>
                {cfg.plan !== "suspended" && <span className="rounded-full bg-brand-soft px-2 py-0.5 text-xs font-medium text-brand">Current plan</span>}
                {cfg.status && <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">{cfg.status}</span>}</div>
              {!!cfg.bonus && <span className="text-xs text-muted">Bonus reviews: <b>{cfg.bonus.toLocaleString()}</b></span>}
            </div>
            {cfg.limit != null && cfg.limit > 0 && (
              <div className="mt-3">
                <div className="flex justify-between text-xs text-muted"><span>Reviews decided this month</span><span>{Math.min(cfg.used, cfg.limit).toLocaleString()} of {cfg.limit.toLocaleString()}</span></div>
                <div className="mt-1 h-2 overflow-hidden rounded-full bg-slate-100"><div className={`h-full rounded-full ${cfg.used / cfg.limit > 0.9 ? "bg-red-500" : "bg-brand"}`} style={{ width: `${Math.min(100, (cfg.used / cfg.limit) * 100)}%` }} /></div>
              </div>
            )}
            {cfg.hosted && cfg.plan !== "suspended" && (
              <dl className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
                {cfg.business.map((u) => (
                  <div key={u.kind}><dt className="text-xs text-muted">{BIZ_LABEL[u.kind]}</dt>
                    <dd className={`text-sm font-semibold ${u.limit != null && u.used >= u.limit * 0.8 ? "text-red-700" : ""}`}>{u.used.toLocaleString()} of {u.limit?.toLocaleString()}</dd></div>
                ))}
              </dl>
            )}
            {cfg.legacy && <p className="mt-3 text-xs text-muted">You joined before our Free plan changed, so you keep your earlier Free limits.</p>}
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
                <p className="mt-2 text-xs text-muted">Adds bonus reviews on top of your monthly limit.</p>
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
          {cfg.subscribed && (
            <section className="rounded-2xl border border-line bg-white p-5 text-sm shadow-sm">
              <h2 className="font-semibold">Change or cancel your plan</h2>
              <p className="mt-1 text-muted">Cancel at any time; you keep access until the end of the period you paid for. Use the link in your Paddle receipt email, or to cancel or switch plans write to <a className="underline" href="mailto:support@feedbaq.my.id">support@feedbaq.my.id</a> and we will help.</p>
              {cfg.portal && <button type="button" onClick={manage} className="mt-3 min-h-11 rounded-full bg-brand px-5 font-semibold text-white hover:bg-brand-dark">Manage or cancel subscription</button>}
            </section>
          )}
          {cfg.subscribed ? null : cfg.enabled ? (
            <>
              {cfg.yearlyPrices && (
                <div className="flex justify-center">
                  <div className="inline-flex rounded-full border border-line bg-white p-1 text-sm" role="group" aria-label="Billing period">
                    <button onClick={() => setYearly(false)} className={`rounded-full px-4 py-1.5 ${!yearly ? "bg-brand font-semibold text-white" : "text-muted"}`}>Monthly</button>
                    <button onClick={() => setYearly(true)} className={`rounded-full px-4 py-1.5 ${yearly ? "bg-brand font-semibold text-white" : "text-muted"}`}>Annually <span className={`ml-1 rounded-full px-1.5 py-0.5 text-[11px] ${yearly ? "bg-white/25" : "bg-green-100 text-green-800"}`}>Save 20%</span></button>
                  </div>
                </div>
              )}
              <div className="flex flex-wrap items-center justify-center gap-2 text-sm">
                <label className="text-muted" htmlFor="disc">Discount code (optional)</label>
                <input id="disc" value={disc} onChange={(e) => setDisc(e.target.value)} maxLength={40} className="w-44 rounded-lg border border-line bg-white px-3 py-1.5 outline-none focus:border-brand" />
                <p className="w-full text-center text-xs text-muted">Type the code, then press a Choose button below. The discount is applied and shown in the payment window.</p>
              </div>
              <section className="grid gap-4 sm:grid-cols-3">
                {USD_PLANS.map((p) => {
                  const ann = yearly && !!cfg.yearlyPrices;
                  return (
                    <div key={p.key} className={`rounded-2xl border bg-white p-5 shadow-sm ${cfg.plan === p.key ? "border-brand ring-1 ring-brand" : "border-line"}`}>
                      <div className="font-semibold">{p.name}</div>
                      <div className="mt-1 text-3xl font-bold">${ann ? (p.yearly / 12).toFixed(2) : p.price}<span className="text-sm font-normal text-muted">/mo</span></div>
                      <div className="h-5 text-xs text-muted">{ann ? `Billed $${p.yearly} per year (was $${p.price * 12})` : "Billed monthly"}</div>
                      <ul className="mt-3 space-y-1 text-sm text-muted">{p.feats.map((f) => <li key={f}>✓ {f}</li>)}</ul>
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
                  <thead className="bg-slate-50 text-xs text-muted"><tr><th className="p-3">Compare plans</th>{["Free", "Starter", "Pro", "Business"].map((h) => <th key={h} className="p-3 text-center">{h}</th>)}</tr></thead>
                  <tbody>
                    {([["Reviews decided per month", "100", "2,000", "15,000", "50,000"], ["AI reply drafts per month", "10", "100", "1,000", "5,000"], ["Connected sources", "1", "10", "10", "10"],
                      ["Source sync", "Daily or weekly", "Hourly", "Hourly", "Hourly"], ["One action per review", "✓", "✓", "✓", "✓"], ["Topics and rules", "✓", "✓", "✓", "✓"],
                      ["Escalation alerts and API", "✓", "✓", "✓", "✓"], ["Cashier, bookings, customers, reports", "✓", "✓", "✓", "✓"], ...PAID_ROWS, bizRow("sales"), bizRow("bookings"), bizRow("items"), bizRow("customers"), ["Priority support", "", "", "", "✓"]] as string[][]).map((r) => (
                      <tr key={r[0]} className="border-t border-line"><td className="p-3">{r[0]}</td>{r.slice(1).map((c, i) => <td key={i} className="p-3 text-center text-muted">{c || "–"}</td>)}</tr>
                    ))}
                  </tbody>
                </table>
              </section>
            </>
          ) : !cfg.midtrans && <p className="text-sm text-muted">Online payment is not set up on this server.</p>}
          {cfg.midtrans && !cfg.subscribed && <MidtransPlans />}
          {cfg.enabled && cfg.env === "sandbox" && <p className="text-xs text-muted">Test mode: payments here are simulated and no money is charged.</p>}
        </>
      )}
    </main>
  );
}
