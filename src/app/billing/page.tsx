"use client";
import { useEffect, useState } from "react";
import { AppHeader } from "@/components/AppHeader";
import { api, jsonInit } from "@/lib/client";

type Cfg = { bonus?: number; hosted: boolean; enabled: boolean; env: "sandbox" | "production"; plan: string; status: string | null; used: number; limit: number | null;
  workspaceId: number; email: string; clientToken?: string; prices?: Record<string, string>;
  idr?: Record<string, number> | null; expiresAt?: string | null };
type PaddleJs = { Environment: { set(e: string): void }; Initialize(o: object): void; Checkout: { open(o: object): void } };

const PLANS = [
  { key: "starter", name: "Starter", price: "$9", feats: ["1,000 reviews/month", "Unlimited team members", "Custom topics", "CSV export"] },
  { key: "pro", name: "Pro", price: "$19", feats: ["10,000 reviews/month", "AI reply drafts", "Audit log", "Everything in Starter"] },
  { key: "business", name: "Business", price: "$49", feats: ["50,000 reviews/month", "Priority support", "Guided onboarding", "Everything in Pro"] },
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
  const [code, setCode] = useState(""); const [disc, setDisc] = useState("");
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
  async function choose(key: string) {
    if (!cfg?.clientToken || !cfg.prices) return;
    setMsg("");
    try {
      const p = await loadPaddle();
      if (cfg.env === "sandbox") p.Environment.set("sandbox");
      p.Initialize({ token: cfg.clientToken });
      p.Checkout.open({
        items: [{ priceId: cfg.prices[key], quantity: 1 }],
        customData: { workspace_id: String(cfg.workspaceId) },
        customer: { email: cfg.email },
        ...(disc.trim() ? { discountCode: disc.trim() } : {}),
        settings: { displayMode: "overlay", successUrl: `${window.location.origin}/billing?paid=1` },
      });
    } catch (e) { setMsg(e instanceof Error ? e.message : "Checkout failed"); }
  }
  const [period, setPeriod] = useState<"month" | "year">("month");
  async function payIdr(plan: string) {
    setMsg("");
    const r = await api<{ url?: string; error?: string }>("/api/midtrans/checkout", jsonInit("POST", { plan, period }));
    if (r.ok && r.data.url) window.location.assign(r.data.url); else setMsg(r.data.error ?? "Could not start the payment");
  }
  const rp = (n: number) => "Rp" + n.toLocaleString("id-ID");
  const paid = typeof window !== "undefined" && new URLSearchParams(window.location.search).has("paid");
  return (
    <main className="mx-auto w-full max-w-4xl space-y-6 p-6">
      <AppHeader active="billing" />
      <h1 className="text-2xl font-semibold tracking-tight">Billing</h1>
      {msg && <p className="rounded-xl border border-line bg-white p-3 text-sm text-muted">{msg}</p>}
      {paid && <p className="rounded-xl border border-line bg-brand-soft p-3 text-sm text-brand">Thanks! Your plan updates within a minute. Refresh this page to see it.</p>}
      {cfg && (
        <>
          <section className="rounded-2xl border border-line bg-white p-4 shadow-sm text-sm">
            <div>Current plan: <b className="capitalize">{cfg.plan === "trial" ? "Free" : cfg.plan}</b>{cfg.status && <span className="text-muted"> · {cfg.status}</span>}{cfg.expiresAt && cfg.plan !== "trial" && <span className="text-muted"> · active until {new Date(cfg.expiresAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}</span>}</div>
            {cfg.limit != null && <div className="mt-1 text-muted">{cfg.used.toLocaleString()} of {cfg.limit.toLocaleString()} reviews used this month</div>}
            {!!cfg.bonus && <div className="mt-1 text-muted">Bonus decisions: <b>{cfg.bonus.toLocaleString()}</b> (used only after your monthly limit)</div>}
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
            <section className="grid gap-4 sm:grid-cols-3">
              {PLANS.map((p) => (
                <div key={p.key} className={`rounded-2xl border bg-white p-5 shadow-sm ${cfg.plan === p.key ? "border-brand" : "border-line"}`}>
                  <div className="font-semibold">{p.name}</div>
                  <div className="mt-1 text-2xl font-bold">{p.price}<span className="text-sm font-normal text-muted">/mo</span></div>
                  <ul className="mt-3 space-y-1 text-sm text-muted">{p.feats.map((f) => <li key={f}>{f}</li>)}</ul>
                  <button disabled={cfg.plan === p.key} onClick={() => choose(p.key)}
                    className="mt-4 w-full rounded-full bg-brand px-4 py-2 text-sm font-medium text-white disabled:cursor-default disabled:bg-line disabled:text-muted">
                    {cfg.plan === p.key ? "Current plan" : "Choose " + p.name}
                  </button>
                </div>
              ))}
            </section>
          ) : !cfg.idr && <p className="text-sm text-muted">Online payment is not set up on this server.</p>}
          {cfg.hosted && cfg.idr && (
            <section className="rounded-2xl border border-line bg-white p-5 shadow-sm">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="font-semibold">Pay in rupiah</h2>
                <div className="inline-flex rounded-full border border-line p-0.5 text-sm" role="group" aria-label="Billing period">
                  {(["month", "year"] as const).map((x) => (
                    <button key={x} onClick={() => setPeriod(x)} aria-pressed={period === x}
                      className={`rounded-full px-3 py-1 ${period === x ? "bg-brand text-white" : "text-muted"}`}>{x === "month" ? "1 month" : "1 year (2 months free)"}</button>
                  ))}
                </div>
              </div>
              <p className="mt-1 text-sm text-muted">QRIS, e-wallet, bank transfer (virtual account), credit and debit cards. Paid in advance: it does not renew by itself, so pay again before it ends.</p>
              <div className="mt-4 grid gap-3 sm:grid-cols-3">
                {PLANS.map((p) => (
                  <div key={p.key} className="rounded-xl border border-line p-4">
                    <div className="font-semibold">{p.name}</div>
                    <div className="mt-1 text-xl font-bold">{rp(cfg.idr![p.key] * (period === "year" ? 10 : 1))}<span className="text-sm font-normal text-muted">/{period === "year" ? "yr" : "mo"}</span></div>
                    <button onClick={() => payIdr(p.key)} className="mt-3 w-full rounded-full bg-brand px-4 py-2 text-sm font-medium text-white hover:bg-brand-dark">Pay {p.name}</button>
                  </div>
                ))}
              </div>
            </section>
          )}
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
