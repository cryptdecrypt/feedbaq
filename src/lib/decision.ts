import type { Labels } from "./rubric";

/** One recommended action per review, derived from the classifier's raw answers. Single source of truth. */
export const DECISIONS = ["escalate", "reply", "idea", "thank", "none", "ignore"] as const;
export type Decision = (typeof DECISIONS)[number];

export const DECISION_META: Record<Decision, { label: string; hint: string; style: string }> = {
  escalate: { label: "Escalate now", hint: "Serious or likely to leave: an owner should act today", style: "bg-red-100 text-red-800" },
  reply: { label: "Reply", hint: "A problem or question: the business should respond", style: "bg-amber-100 text-amber-800" },
  idea: { label: "Log idea", hint: "A suggestion worth tracking", style: "bg-sky-100 text-sky-800" },
  thank: { label: "Thank", hint: "Praise: say thanks or share it", style: "bg-emerald-100 text-emerald-800" },
  none: { label: "No action", hint: "Neutral or minor: nothing to do", style: "bg-slate-100 text-slate-600" },
  ignore: { label: "Ignore", hint: "Spam or unrelated", style: "bg-slate-100 text-slate-500" },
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

export function decide(x: DecisionInput): { decision: Decision; unsure: boolean } {
  const l = x.labels ?? {};
  const u = x.urgency ?? 0, s = x.sentiment ?? 2, c = x.churnRisk ?? 0;
  let decision: Decision;
  if ((l.is_spam ?? 0) >= T || x.category === "spam") decision = "ignore";
  else if (x.category === "praise") decision = "thank";
  else if (u >= 3.5 || (c >= 3.5 && s <= 1.5)) decision = "escalate";
  else if (x.needsHuman || u >= 2.5) decision = "reply";
  else if ((l.is_suggestion ?? 0) >= T || x.category === "suggestion") decision = "idea";
  else decision = "none";

  // Flag for a human glance when the model was close to a boundary that decided the outcome.
  const unsure =
    near(l.needs_human_reply, T, BAND) || near(l.is_praise, T, BAND) || near(l.is_spam, T, BAND) ||
    near(x.urgency, 3.5, 0.25) || near(x.urgency, 2.5, 0.25);
  return { decision, unsure };
}
