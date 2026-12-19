"use client";
import { useEffect, useState } from "react";
import { AppHeader } from "@/components/AppHeader";
import { api, jsonInit } from "@/lib/client";

type Cfg = { bonus?: number; hosted: boolean; enabled: boolean; env: "sandbox" | "production"; plan: string; status: string | null; used: number; limit: number | null;
  workspaceId: number; email: string; checkoutOrigin?: string; dashboardUrl?: string; clientToken?: string; prices?: Record<string, string>; yearlyPrices?: Record<string, string> };
type PaddleJs = { Environment: { set(e: string): void }; Initialize(o: object): void; Checkout: { open(o: object): void } };

const PLANS = [
  { key: "starter", name: "Starter", price: 7, yearly: 67, feats: ["2,000 reviews/month", "100 AI reply drafts/month", "Hourly source sync", "Unlimited team members"] },
  { key: "pro", name: "Pro", price: 17, yearly: 163, feats: ["15,000 reviews/month", "1,000 AI reply drafts/month", "Everything in Starter", "Escalation alerts and API"] },
  { key: "business", name: "Business", price: 47, yearly: 451, feats: ["50,000 reviews/month", "5,000 AI reply drafts/month", "Priority support", "Guided onboarding"] },
];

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
  const [ref, setRef] = useState<{ code: string; rewarded: number; max: number; bonusEach: number } | null>(null);
  useEffect(() => {
    const pr = new URLSearchParams(window.location.search).get("promo"); if (pr) Promise.resolve().then(() => { setCode(pr); setDisc(pr); });
    api<{ code: string; rewarded: number; max: number; bonusEach: number }>("/api/referral").then((r) => { if (r.ok) setRef(r.data); });
  }, []);
  async function redeem() {
    setMsg("");
    const r = await api<{ bonus?: number; balance?: number; error?: string }>("/api/promo/redeem", jsonInit("POST", { code }));
    if (r.ok) { setMsg(`Added ${r.data.bonus} bonus decisions. Balance: ${r.data.balance}.`); setCode(""); api<Cfg>("/api/billing").then((x) => x.ok && setCfg(x.data)); }
    else setMsg(r.data.error ?? "Could not redeem the code");
  }
  useEffect(() => {
    api<Cfg>("/api/billing").then((r) => { if (r.ok) setCfg(r.data); else setMsg("Only admins can manage billing."); });
  }, []);
  async function continueFree() {
    const r = await api<{ error?: string }>("/api/billing", jsonInit("POST", {}));
    if (r.ok) window.location.assign("/inbox"); else setMsg(r.data.error ?? "Could not switch plan");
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
        customData: { workspace_id: String(cfg.workspaceId) },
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
          <p className="mt-1">Your workspace is suspended. Your reviews and settings are safe, but sources, new decisions and AI drafts are paused. Choose a plan below to continue.</p>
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
              {!!cfg.bonus && <span className="text-xs text-muted">Bonus decisions: <b>{cfg.bonus.toLocaleString()}</b></span>}
            </div>
            {cfg.limit != null && cfg.limit > 0 && (
              <div className="mt-3">
                <div className="flex justify-between text-xs text-muted"><span>Reviews decided this month</span><span>{Math.min(cfg.used, cfg.limit).toLocaleString()} of {cfg.limit.toLocaleString()}</span></div>
                <div className="mt-1 h-2 overflow-hidden rounded-full bg-slate-100"><div className={`h-full rounded-full ${cfg.used / cfg.limit > 0.9 ? "bg-red-500" : "bg-brand"}`} style={{ width: `${Math.min(100, (cfg.used / cfg.limit) * 100)}%` }} /></div>
              </div>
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
                <p className="mt-2 text-xs text-muted">Adds bonus decisions on top of your monthly limit.</p>
              </div>
              {ref && (
                <div className="rounded-2xl border border-line bg-white p-4 shadow-sm text-sm">
                  <div className="font-semibold">Invite a friend, you both get +{ref.bonusEach} decisions</div>
                  <input readOnly value={`${typeof window !== "undefined" ? window.location.origin : ""}/signup?ref=${ref.code}`} onFocus={(e) => e.currentTarget.select()}
                    className="mt-2 w-full rounded-lg border border-line bg-slate-50 px-3 py-1.5 text-xs" />
                  <p className="mt-2 text-xs text-muted">Credited when your friend classifies their first review. {ref.rewarded} of {ref.max} invites rewarded.</p>
                </div>
              )}
            </section>
          )}
          {cfg.enabled ? (
            <>
              {cfg.yearlyPrices && (
                <div className="flex justify-center">
                  <div className="inline-flex rounded-full border border-line bg-white p-1 text-sm" role="group" aria-label="Billing period">
                    <button onClick={() => setYearly(false)} className={`rounded-full px-4 py-1.5 ${!yearly ? "bg-brand font-semibold text-white" : "text-muted"}`}>Monthly</button>
                    <button onClick={() => setYearly(true)} className={`rounded-full px-4 py-1.5 ${yearly ? "bg-brand font-semibold text-white" : "text-muted"}`}>Annually <span className={`ml-1 rounded-full px-1.5 py-0.5 text-[11px] ${yearly ? "bg-white/25" : "bg-green-100 text-green-800"}`}>Save 20%</span></button>
                  </div>
                </div>
              )}
              <section className="grid gap-4 sm:grid-cols-3">
                {PLANS.map((p) => {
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
                    {([["Reviews decided per month", "200", "2,000", "15,000", "50,000"], ["AI reply drafts per month", "10", "100", "1,000", "5,000"], ["Connected sources", "2", "10", "10", "10"],
                      ["Source sync", "Daily or weekly", "Hourly", "Hourly", "Hourly"], ["One action per review", "✓", "✓", "✓", "✓"], ["Topics, rules, team members", "✓", "✓", "✓", "✓"],
                      ["Escalation alerts and API", "✓", "✓", "✓", "✓"], ["Priority support", "", "", "", "✓"]] as string[][]).map((r) => (
                      <tr key={r[0]} className="border-t border-line"><td className="p-3">{r[0]}</td>{r.slice(1).map((c, i) => <td key={i} className="p-3 text-center text-muted">{c || "–"}</td>)}</tr>
                    ))}
                  </tbody>
                </table>
              </section>
            </>
          ) : <p className="text-sm text-muted">Online payment is not set up on this server.</p>}
          {cfg.enabled && (
            <div className="flex items-center gap-2 text-sm">
              <label className="text-muted" htmlFor="disc">Discount code for checkout</label>
              <input id="disc" value={disc} onChange={(e) => setDisc(e.target.value)} maxLength={40} className="w-44 rounded-lg border border-line px-3 py-1.5 outline-none focus:border-brand" />
            </div>
          )}
          {cfg.enabled && cfg.env === "sandbox" && <p className="text-xs text-muted">Test mode: payments here are simulated and no money is charged.</p>}
        </>
      )}
    </main>
  );
}
