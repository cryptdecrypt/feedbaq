"use client";
import { useEffect, useState } from "react";
import { api, jsonInit } from "@/lib/client";
import { CYCLES, PAID_KEYS, PAID_PLANS, idrPlan, isDowngrade, rupiah, type Cycle, type PaidPlan, type Prepaid } from "@/lib/midtrans-plans";
import { PRODUCTS, type Product } from "@/lib/products";

type Cfg = { enabled: boolean; env?: string; prepaid?: Prepaid | null; paddleLive?: boolean };

/** One-time rupiah payment (Midtrans), shown on the Billing page only when it is configured. */
export function MidtransPlans({ product }: { product: Product }) {
  const [cfg, setCfg] = useState<Cfg | null>(null); const [now, setNow] = useState(0);
  const [cycle, setCycle] = useState<Cycle>("month"); const [busy, setBusy] = useState(""); const [err, setErr] = useState("");
  useEffect(() => {
    let live = true;
    api<Cfg>(`/api/billing/midtrans?product=${product}`).then((r) => { if (live && r.ok) { setCfg(r.data); setNow(Date.now()); } });
    return () => { live = false; };
  }, [product]);
  async function pay(plan: PaidPlan) {
    setBusy(plan); setErr("");
    const r = await api<{ url?: string; error?: string }>("/api/billing/midtrans", jsonInit("POST", { product, plan, cycle }));
    if (r.ok && r.data.url) { window.location.assign(r.data.url); return; }
    setBusy(""); setErr(r.data.error ?? "Could not start the payment.");
  }
  if (!cfg?.enabled) return null;
  const cur = cfg.prepaid ?? null;
  return (
    <section className="rounded-2xl border border-line bg-white p-5 shadow-sm text-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-semibold">Pay once in rupiah</h2>
          <p className="mt-1 text-xs text-muted">Bank transfer, QRIS, e-wallet or card. One payment, no automatic renewal. After the period {PRODUCTS[product].name} returns to the Free plan.</p>
        </div>
        <div className="inline-flex rounded-full border border-line bg-white p-1" role="group" aria-label="Payment period">
          {(Object.keys(CYCLES) as Cycle[]).map((c) => <button key={c} onClick={() => setCycle(c)} aria-pressed={cycle === c} className={`rounded-full px-4 py-1.5 ${cycle === c ? "bg-brand font-semibold text-white" : "text-muted"}`}>{CYCLES[c].label}</button>)}
        </div>
      </div>
      {cur && <p className="mt-3 rounded-xl bg-brand-soft p-3 text-brand">{PRODUCTS[product].name} {PAID_PLANS[cur.plan].name} is paid until {new Date(cur.until).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}. Paying for the same plan adds time; for a higher plan, the remaining days are converted by price.</p>}
      {cfg.paddleLive ? <p className="mt-3 text-muted">You have an active subscription. To pay in rupiah, cancel it first and wait until it has ended.</p> : (
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          {PAID_KEYS.map((k) => {
            const low = isDowngrade(cur, k, now);
            return (
              <div key={k} className="rounded-xl border border-line p-4">
                <div className="font-semibold">{PAID_PLANS[k].name}</div>
                <div className="mt-1 text-xl font-bold">{rupiah(idrPlan(product, k)[cycle])}</div>
                <div className="text-xs text-muted">for {CYCLES[cycle].label}</div>
                <button disabled={!!busy || low} onClick={() => pay(k)} className="mt-3 w-full rounded-full bg-brand px-4 py-2 font-medium text-white disabled:cursor-default disabled:bg-line disabled:text-muted">
                  {busy === k ? "Opening..." : low ? "Available later" : cur?.plan === k ? "Add time" : "Pay in rupiah"}
                </button>
              </div>
            );
          })}
        </div>
      )}
      {err && <p role="alert" className="mt-3 text-red-700">{err}</p>}
      {cfg.env === "sandbox" && <p className="mt-3 text-xs text-muted">Test mode: payments here are simulated and no money is charged.</p>}
    </section>
  );
}
