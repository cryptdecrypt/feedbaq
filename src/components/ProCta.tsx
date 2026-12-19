"use client";
import Link from "next/link";
import { useEffect, useState } from "react";

/** Sign-up link that keeps the ad's utm_* parameters and applies the Pro trial code. */
export function ProCta({ className, children }: { className: string; children: React.ReactNode }) {
  const [qs, setQs] = useState("promo=PRO30");
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const keep = new URLSearchParams({ promo: "PRO30" });
    for (const k of ["utm_source", "utm_campaign", "utm_medium", "ref"]) { const v = q.get(k); if (v) keep.set(k, v.slice(0, 40)); }
    Promise.resolve().then(() => setQs(keep.toString()));
  }, []);
  return <Link href={`/signup?${qs}`} className={className}>{children}</Link>;
}
