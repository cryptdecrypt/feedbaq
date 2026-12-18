"use client";
import { useEffect, useState } from "react";
import { AppHeader } from "@/components/AppHeader";
import { api } from "@/lib/client";

type Cfg = { hosted: boolean; enabled: boolean; env: "sandbox" | "production"; plan: string; status: string | null; used: number; limit: number | null;
  workspaceId: number; email: string; clientToken?: string; prices?: Record<string, string> };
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
      {cfg && (
        <>
          <section className="rounded-2xl border border-line bg-white p-4 shadow-sm text-sm">
            <div>Current plan: <b className="capitalize">{cfg.plan}</b>{cfg.status && <span className="text-muted"> · {cfg.status}</span>}</div>
            {cfg.limit != null && <div className="mt-1 text-muted">{cfg.used.toLocaleString()} of {cfg.limit.toLocaleString()} reviews used this month</div>}
            {!cfg.hosted && <div className="mt-1 text-muted">This is a self-hosted install: there are no limits and nothing to pay.</div>}
          </section>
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
          ) : <p className="text-sm text-muted">Online payment is not set up on this server.</p>}
          {cfg.enabled && cfg.env === "sandbox" && <p className="text-xs text-muted">Test mode: payments here are simulated and no money is charged.</p>}
        </>
      )}
    </main>
  );
}
