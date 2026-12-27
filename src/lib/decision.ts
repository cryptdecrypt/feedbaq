import type { Labels } from "./rubric";

/** One recommended action per review, derived from the classifier's raw answers. Single source of truth. */
export const DECISIONS = ["escalate", "reply", "idea", "thank", "none", "ignore"] as const;
export type Decision = (typeof DECISIONS)[number];

export const DECISION_META: Record<Decision, { label: string; hint: string; style: string; bar: string }> = {
  escalate: { bar: "bg-[var(--d-escalate)]", label: "Escalate now", hint: "Serious or likely to leave: an owner should act today", style: "bg-red-100 text-red-800" },
  reply: { bar: "bg-[var(--d-reply)]", label: "Reply", hint: "A problem or question: the business should respond", style: "bg-amber-100 text-amber-800" },
  idea: { bar: "bg-[var(--d-idea)]", label: "Log idea", hint: "A suggestion worth tracking", style: "bg-sky-100 text-sky-800" },
  thank: { bar: "bg-[var(--d-thank)]", label: "Thank", hint: "Praise: say thanks or share it", style: "bg-emerald-100 text-emerald-800" },
  none: { bar: "bg-[var(--d-none)]", label: "No action", hint: "Neutral or minor: nothing to do", style: "bg-slate-100 text-slate-600" },
  ignore: { bar: "bg-[var(--d-none)]", label: "Ignore", hint: "Spam or unrelated", style: "bg-slate-100 text-slate-500" },
};

/** Priority order for the action queue (lower = first). */
export const DECISION_RANK: Record<Decision, number> = { escalate: 0, reply: 1, idea: 2, thank: 3, none: 4, ignore: 5 };

const T = 0.5; // noul threshold
const BAND = 0.15; // probability this close to the threshold counts as uncertain
const near = (v: number | null | undefined, edge: number, w: number) => v != null && Math.abs(v - edge) <= w;

export type DecisionInput = {
  category: string | null;
  urgency: number | null;
  sentiment: number | null;
  churnRisk: number | null;
  needsHuman: boolean | null;
  labels: Labels | null;
};

/** Thresholds, calibrated on 64 real Indonesian/English reviews (Dec 2026). Real-data urgency/churn rarely exceed ~3.4. */
export const TH = {
  spamIgnore: 0.8, // dropping a real review is costlier than keeping spam, so demand more certainty than the 0.5 category cut
  escalateUrgency: 3.5, // very high urgency alone
  strongComplaint: 3.0, // urgency AND churn both at least this -> escalate
  churnLeaving: 3.5, // explicit leaving, if also angry
  angry: 1.5,
  reply: 2.5, // urgency at which a reply is warranted even without the needs-reply flag
  suggestion: 0.8, // strong suggestion wins over praise/needs-reply when nothing is urgent
  praiseSentiment: 2.0,
  // Friendly wording must not hide a question or a suggestion. In the Dec 2026 English set real praise never scored above 0.16 (suggestion) or 0.51 (needs reply).
  praiseButAsks: 0.8,
  praiseButSuggests: 0.4,
};

export function decide(x: DecisionInput): { decision: Decision; unsure: boolean } {
  const l = x.labels ?? {};
  const u = x.urgency ?? 0, s = x.sentiment ?? 2, c = x.churnRisk ?? 0;
  const praise = x.category === "praise" || ((l.is_praise ?? 0) >= T && s >= TH.praiseSentiment && u < TH.reply);
  let decision: Decision;
  if ((l.is_spam ?? 0) >= TH.spamIgnore) decision = "ignore";
  else if (u >= TH.escalateUrgency || (u >= TH.strongComplaint && c >= TH.strongComplaint) || (c >= TH.churnLeaving && s <= TH.angry)) decision = "escalate";
  else if (u >= TH.reply) decision = "reply";
  else if ((l.is_suggestion ?? 0) >= TH.suggestion) decision = "idea";
  else if (praise) decision = (l.needs_human_reply ?? 0) >= TH.praiseButAsks ? "reply" : (l.is_suggestion ?? 0) >= TH.praiseButSuggests ? "idea" : "thank";
  else if (x.needsHuman) decision = "reply";
  else if ((l.is_suggestion ?? 0) >= T || x.category === "suggestion") decision = "idea";
  else decision = "none";

  // Flag for a human glance when the model was close to a boundary that decided the outcome.
  const unsure =
    near(l.needs_human_reply, T, BAND) || near(l.is_praise, T, BAND) || near(l.is_spam, T, BAND) || near(l.is_spam, TH.spamIgnore, 0.08) ||
    near(x.urgency, TH.escalateUrgency, 0.25) || near(x.urgency, TH.strongComplaint, 0.25) || near(x.urgency, TH.reply, 0.25);
  return { decision, unsure };
}
