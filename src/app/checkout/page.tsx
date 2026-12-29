"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Logo } from "@/components/Logo";
import { api } from "@/lib/client";

type Cfg = { subscribed?: boolean; enabled: boolean; env: "sandbox" | "production"; workspaceId: number; workspaceSig: string; email: string; dashboardUrl?: string; clientToken?: string; prices?: Record<string, string>; yearlyPrices?: Record<string, string> };
type PaddleJs = { Environment: { set(e: string): void }; Initialize(o: object): void; Checkout: { open(o: object): void } };

function loadPaddle(): Promise<PaddleJs> {
  const w = window as unknown as { Paddle?: PaddleJs };
  if (w.Paddle) return Promise.resolve(w.Paddle);
  return new Promise((res, rej) => {
    const s = document.createElement("script");
    s.src = "https://cdn.paddle.com/paddle/v2/paddle.js";
    s.onload = () => (w.Paddle ? res(w.Paddle) : rej(new Error("The payment form failed to load.")));
    s.onerror = () => rej(new Error("Could not load the payment form."));
    document.head.appendChild(s);
  });
}

/** Secure checkout. It lives on the public domain, which is the domain the payment provider has approved; the dashboard hands over to it. */
export default function Checkout() {
  const [err, setErr] = useState("");
  const [back, setBack] = useState("/billing");
  useEffect(() => {
    let live = true;
    (async () => {
      const sp = new URLSearchParams(window.location.search);
      const plan = sp.get("plan") ?? "", yearly = sp.get("cycle") === "year", promo = sp.get("promo") ?? "";
      const product = sp.get("product") ?? "echora";
      const r = await api<Cfg>(`/api/billing?product=${encodeURIComponent(product)}`);
      if (!live) return;
      if (!r.ok) { setErr("Please sign in as a workspace admin to change plans."); return; }
      const c = r.data, dash = c.dashboardUrl || "";
      setBack(`${dash}/billing?product=${encodeURIComponent(product)}`);
      if (c.subscribed) { setErr("You already have a subscription. Change or cancel it on the Billing page, so you are not charged twice."); return; }
      const price = (yearly && c.yearlyPrices ? c.yearlyPrices : c.prices)?.[plan];
      if (!c.enabled || !c.clientToken || !price) { setErr("That plan is not available right now."); return; }
      try {
        const p = await loadPaddle();
        if (c.env === "sandbox") p.Environment.set("sandbox");
        p.Initialize({ token: c.clientToken, eventCallback: (e: { name?: string }) => { if (e.name === "checkout.closed") window.location.assign(`${dash}/billing?product=${encodeURIComponent(product)}`); } });
        p.Checkout.open({
          items: [{ priceId: price, quantity: 1 }],
          customData: { workspace_id: String(c.workspaceId), sig: c.workspaceSig },
          customer: { email: c.email },
          ...(promo ? { discountCode: promo } : {}),
          settings: { displayMode: "overlay", successUrl: `${dash}/billing?product=${encodeURIComponent(product)}&paid=1` },
        });
      } catch (e) { setErr(e instanceof Error ? e.message : "Checkout failed."); }
    })();
    return () => { live = false; };
  }, []);
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-sm flex-col justify-center gap-5 p-6 text-center">
      <div className="flex justify-center"><Link href="/"><Logo size={34} /></Link></div>
      {err ? (
        <>
          <p className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">{err}</p>
          <Link href={back} className="text-sm font-semibold text-brand underline">Back to billing</Link>
        </>
      ) : <p className="text-sm text-muted">Opening secure checkout...</p>}
    </main>
  );
}
