"use client";
import { use, useState } from "react";
import { PublicShell } from "@/components/PublicShell";
import { input, primary } from "@/components/biz";
import { api, jsonInit } from "@/lib/client";

export default function ReviewPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = use(params);
  const [rating, setRating] = useState(0);
  const [text, setText] = useState("");
  const [state, setState] = useState<"form" | "sending" | "done">("form");
  const [error, setError] = useState("");
  async function send(e: React.FormEvent) {
    e.preventDefault(); setError("");
    if (!rating) return setError("Tap a star to rate your visit.");
    setState("sending");
    const r = await api<{ error?: string }>(`/api/public/${slug}`, jsonInit("POST", { action: "review", rating, text }));
    if (r.ok) setState("done"); else { setState("form"); setError(r.data.error ?? "Could not send. Please try again."); }
  }
  return (
    <PublicShell slug={slug} title="How was your experience?">
      {() => state === "done" ? <p className="pop font-semibold">Thank you! Your review was sent to the team.</p> : (
        <form onSubmit={send} className="space-y-3">
          <div role="radiogroup" aria-label="Rating" className="flex gap-1">
            {[1, 2, 3, 4, 5].map((n) => <button type="button" key={n} role="radio" aria-checked={rating === n} aria-label={`${n} star${n > 1 ? "s" : ""}`} onClick={() => setRating(n)} className={`h-12 w-12 text-4xl leading-none transition-transform active:scale-90 ${n <= rating ? "text-amber-400" : "text-slate-300"}`}>★</button>)}
          </div>
          <textarea required minLength={3} maxLength={2000} rows={4} aria-label="Your review" placeholder="Tell us what happened" className={`${input} py-2`} value={text} onChange={(e) => setText(e.target.value)} />
          <p className="text-xs text-muted">Do not include ID numbers or payment details.</p>
          {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
          <button className={`${primary} w-full`} disabled={state === "sending"}>{state === "sending" ? "Sending…" : "Send review"}</button>
        </form>
      )}
    </PublicShell>
  );
}
