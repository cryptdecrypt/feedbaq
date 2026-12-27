"use client";
import { useState } from "react";
import { fiveStarsNeeded } from "@/lib/rating";

const field = "mt-1 block min-h-12 w-full rounded-xl border border-line bg-white px-4 text-base outline-none focus:border-brand";

export function Calculator() {
  const [v, setV] = useState({ rating: "4.2", count: "80", target: "4.5" });
  const [r, c, t] = [Number(v.rating), Number(v.count), Number(v.target)];
  const valid = r >= 1 && r <= 5 && Number.isInteger(c) && c >= 1 && t >= 1 && t <= 5;
  const need = valid ? fiveStarsNeeded(r, c, t) : null;
  const input = (key: keyof typeof v, label: string, step: string, min: number, max?: number) => (
    <label className="text-sm font-semibold">{label}
      <input type="number" inputMode="decimal" step={step} min={min} max={max} value={v[key]} onChange={(e) => setV({ ...v, [key]: e.target.value })} className={field} />
    </label>
  );
  return (
    <div className="mt-8 rounded-3xl border border-line bg-white p-6 shadow-xl shadow-indigo-900/5">
      <div className="grid gap-4 sm:grid-cols-3">{input("rating", "Rating now", "0.1", 1, 5)}{input("count", "Number of reviews", "1", 1)}{input("target", "Rating you want", "0.1", 1, 5)}</div>
      <p className="mt-6 text-lg" aria-live="polite">
        {!valid ? "Enter a rating between 1 and 5 and at least one review."
          : need === null ? "A perfect 5.0 cannot be reached once there is any lower review. Try 4.9."
          : need === 0 ? "You are already there."
          : <>You need <b className="font-display text-4xl text-brand">{need.toLocaleString("en-US")}</b> more 5-star {need === 1 ? "review" : "reviews"} to reach {t}.</>}
      </p>
    </div>
  );
}
