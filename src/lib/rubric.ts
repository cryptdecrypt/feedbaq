// Rubrik klasifikasi. Hanya tipe `noul` dan `score` yang dipakai karena bentuk
// responsnya sudah terverifikasi. Tipe `score` butuh rubrik berurutan banyak tingkat.

export type Question =
  | { type: "noul"; instructions: string }
  | { type: "score"; criteria: string[] };

export const QUESTIONS: Record<string, Question> = {
  is_bug: {
    type: "noul",
    instructions:
      "The feedback reports something broken: a crash, error, failure, or a feature not working as intended.",
  },
  is_feature_request: {
    type: "noul",
    instructions: "The feedback asks for a new feature, option, integration, or improvement.",
  },
  is_billing: {
    type: "noul",
    instructions: "The feedback is about payments, pricing, subscriptions, charges, or refunds.",
  },
  is_ux: {
    type: "noul",
    instructions: "The feedback is about usability, confusing design, or hard-to-find functionality.",
  },
  is_praise: {
    type: "noul",
    instructions: "The feedback is mainly positive praise with no problem or request.",
  },
  is_spam: {
    type: "noul",
    instructions: "The feedback is spam, gibberish, advertising, or has no relation to the product.",
  },
  needs_human_reply: {
    type: "noul",
    instructions:
      "The author expects or needs a personal response from the team (asks a question, reports an account problem, or wants help).",
  },
  urgency: {
    type: "score",
    criteria: [
      "Casual comment, no problem or action needed",
      "Minor annoyance or cosmetic issue, user can continue normally",
      "A real problem or wish that affects some usage but has a workaround",
      "A significant problem that blocks an important task or repeatedly frustrates the user",
      "Critical: the product is unusable, data or money is lost, or the user is about to leave",
    ],
  },
  sentiment: {
    type: "score",
    criteria: [
      "Very negative, angry or hostile",
      "Negative, disappointed",
      "Neutral or mixed",
      "Positive, satisfied",
      "Very positive, enthusiastic",
    ],
  },
  churn_risk: {
    type: "score",
    criteria: [
      "No sign of leaving",
      "Mild dissatisfaction but still engaged",
      "Considering alternatives or threatening to stop using the product",
      "Says they are cancelling, uninstalling, or switching to a competitor",
      "Already left, demands a refund, or announces cancellation",
    ],
  },
};

export const QUESTION_NAMES = Object.keys(QUESTIONS);

export type Labels = {
  is_bug: number | null;
  is_feature_request: number | null;
  is_billing: number | null;
  is_ux: number | null;
  is_praise: number | null;
  is_spam: number | null;
  needs_human_reply: number | null;
  urgency: number | null;
  sentiment: number | null;
  churn_risk: number | null;
};

export const NOUL_THRESHOLD = 0.5;

/** Kategori utama = noul tertinggi di atas ambang; selain itu "other". */
export function primaryCategory(l: Labels): string {
  const cands: Array<[string, number | null]> = [
    ["bug", l.is_bug],
    ["feature_request", l.is_feature_request],
    ["billing", l.is_billing],
    ["ux", l.is_ux],
    ["praise", l.is_praise],
    ["spam", l.is_spam],
  ];
  let best = "other";
  let bestV = NOUL_THRESHOLD;
  for (const [name, v] of cands) {
    if (typeof v === "number" && v >= bestV) {
      best = name;
      bestV = v;
    }
  }
  return best;
}
