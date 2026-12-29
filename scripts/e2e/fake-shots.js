// Local screenshots only (node --require): answers for the invented reviews in shots.js, so no paid calls are made.
const real = global.fetch;
const A = [ // [match, urgency, sentiment, churn, yes-questions]
  [/Charged twice/, 3.8, 0.4, 3.7, ["needs_human_reply", "t_price_promo", "t_staff"]],
  [/hair in my drink/, 3.9, 0.6, 3.2, ["needs_human_reply", "t_cleanliness", "t_staff"]],
  [/seen at 10:30/, 2.9, 1.1, 2.4, ["needs_human_reply", "t_wait_schedule"]],
  [/student discount/, 1.0, 2.0, 0.6, ["needs_human_reply", "t_price_promo"]],
  [/oat milk/, 1.0, 2.6, 0.5, ["is_suggestion"]],
  [/Lovely place/, 0.1, 3.8, 0.1, ["is_praise", "t_facilities", "t_staff"]],
  [/Best flat white/, 0.1, 3.9, 0.1, ["is_praise", "t_results"]],
  [/bus stop/, 0.2, 2.0, 0.2, []],
];
global.fetch = async (u, o) => {
  if (!String(u).startsWith("https://api.typesafe.ai/")) return real(u, o);
  const { state, questions } = JSON.parse(o.body), answers = {};
  const [, urgency, sentiment, churn, yes] = A.find(([m]) => m.test(state.text)) ?? A[A.length - 1];
  for (const [k, q] of Object.entries(questions))
    answers[k] = q.type === "score" ? { score: { urgency, sentiment, churn_risk: churn }[k] } : { noul: yes.includes(k) ? 0.95 : 0.02 };
  return new Response(JSON.stringify({ answers }), { status: 200, headers: { "content-type": "application/json" } });
};
