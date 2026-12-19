"use client";
import { useEffect, useMemo, useState } from "react";
import { DECISION_META, DECISION_RANK, decide, type Decision } from "@/lib/decision";

// Invented examples. Scores are what a typical classification looks like; the decision itself comes from the real decide() used in the app.
type Sample = { id: number; text: string; category: string; urgency: number; sentiment: number; churn: number; needsHuman: boolean; labels: Record<string, number> };
const SAMPLES: Sample[] = [
  { id: 1, text: "Buy cheap followers now, link in bio!!", category: "spam", urgency: 0, sentiment: 2, churn: 0, needsHuman: false, labels: { is_spam: 0.99 } },
  { id: 2, text: "Booked for 9:00 and seen at 10:30. Nobody told me anything.", category: "other", urgency: 3.0, sentiment: 0.7, churn: 2.9, needsHuman: true, labels: { needs_human_reply: 0.98 } },
  { id: 3, text: "Best facial I've had. Thank you, Maya!", category: "praise", urgency: 0.1, sentiment: 3.9, churn: 0, needsHuman: false, labels: { is_praise: 0.97 } },
  { id: 4, text: "Allergic reaction two days after treatment. I want a refund and I'm telling everyone.", category: "other", urgency: 3.8, sentiment: 0.3, churn: 3.6, needsHuman: true, labels: { needs_human_reply: 0.97 } },
  { id: 5, text: "Love the new room. Please open on Sundays too!", category: "suggestion", urgency: 1.1, sentiment: 3.2, churn: 0.5, needsHuman: false, labels: { is_suggestion: 0.93 } },
  { id: 6, text: "Do you offer a student discount?", category: "other", urgency: 1.0, sentiment: 2.2, churn: 0.8, needsHuman: true, labels: { needs_human_reply: 0.82 } },
  { id: 7, text: "It was fine. Nothing special.", category: "other", urgency: 0.4, sentiment: 2.0, churn: 1.0, needsHuman: false, labels: {} },
];

const REASON: Record<Decision, string> = {
  escalate: "Urgency and churn risk are both high, so an owner should act today.",
  reply: "The author reports a problem or asks something, so the business should respond.",
  idea: "A clear suggestion with nothing urgent, so it goes to the ideas list instead of the complaint queue.",
  thank: "Praise with no complaint. Say thanks or share it with the team.",
  none: "Neutral or minor. Nothing to do.",
  ignore: "Almost certainly spam, so it stays out of the way.",
};

const ROW = 64; // px, fixed so the glide-into-order animation is exact

export function TriageBoard() {
  const rows = useMemo(
    () =>
      SAMPLES.map((s, i) => {
        const r = decide({ category: s.category, urgency: s.urgency, sentiment: s.sentiment, churnRisk: s.churn, needsHuman: s.needsHuman, labels: s.labels });
        return { ...s, ...r, arrival: i };
      }),
    [],
  );
  const sorted = useMemo(() => [...rows].sort((a, b) => DECISION_RANK[a.decision] - DECISION_RANK[b.decision] || b.urgency - a.urgency), [rows]);
  const [done, setDone] = useState(false);
  const [open, setOpen] = useState<number>(4);

  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const t = setTimeout(() => setDone(true), reduce ? 0 : 900);
    return () => clearTimeout(t);
  }, []);

  const sel = rows.find((r) => r.id === open)!;
  return (
    <div className="rounded-2xl border border-line bg-white shadow-[0_20px_50px_-20px_rgba(15,27,42,0.25)]">
      <div className="flex items-center justify-between border-b border-line px-5 py-3 text-sm">
        <span className="font-semibold">Today&apos;s reviews</span>
        <span className="text-muted">{done ? `${sorted.filter((r) => r.decision === "escalate" || r.decision === "reply").length} need you` : "Reading…"}</span>
      </div>
      <ul className="relative" style={{ height: sorted.length * ROW }} aria-label="Sample reviews sorted by decision">
        {sorted.map((r, pos) => {
          const m = DECISION_META[r.decision];
          const shift = done ? 0 : (r.arrival - pos) * ROW;
          return (
            <li key={r.id} className="board-row absolute inset-x-0" style={{ top: pos * ROW, height: ROW, transform: `translateY(${shift}px)` }}>
              <button onClick={() => setOpen(r.id)} aria-pressed={open === r.id}
                className={`flex h-full w-full items-center gap-3 border-b border-line pr-4 text-left hover:bg-slate-50 ${open === r.id ? "bg-slate-50" : ""}`}>
                <span className={`stamp h-full w-1.5 shrink-0 ${done ? m.bar : "bg-slate-200"}`} />
                <span className="line-clamp-2 flex-1 text-[15px] leading-snug">{r.text}</span>
                <span className={`stamp shrink-0 rounded-md px-2 py-1 text-xs font-semibold ${done ? m.style : "bg-slate-100 text-slate-400"}`}
                  style={{ opacity: done ? 1 : 0.6, transform: done ? "scale(1)" : "scale(0.85)" }}>
                  {done ? m.label : "…"}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      <div className="border-t border-line bg-slate-50/70 px-5 py-4 text-sm" aria-live="polite">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
          <span className="font-semibold">Why “{DECISION_META[sel.decision].label}”?</span>
          {([["Urgency", sel.urgency], ["Sentiment", sel.sentiment], ["Churn risk", sel.churn]] as const).map(([k, v]) => (
            <span key={k} className="flex items-center gap-2 text-muted">
              {k}
              <span className="h-1.5 w-14 overflow-hidden rounded-full bg-slate-200"><span className="block h-full rounded-full bg-foreground" style={{ width: `${(v / 4) * 100}%` }} /></span>
              <span className="w-6 text-foreground">{v.toFixed(1)}</span>
            </span>
          ))}
        </div>
        <p className="mt-2 text-muted">{REASON[sel.decision]}{sel.unsure && " The model was close to a boundary, so it is flagged for a quick human check."}</p>
      </div>
    </div>
  );
}
