# Positioning notes (Dec 2026)

**Core promise:** every review gets one recommended action (Escalate now / Reply / Log idea / Thank / No action / Ignore),
produced by a purpose-built classification model (not a chatbot), at a flat monthly price. Cost per decision: Starter ~0.9c,
Pro ~0.19c, Business ~0.1c.

**Why (from research, Dec 2026; third-party sources, verify before quoting):**
- The model vendor we build on sells one sharp idea: a model that makes fast, structured decisions (choices, scores, probabilities),
  not prose. We apply the same idea to reviews.
- Review-platform complaints cluster on price, per-user/per-location pricing, opaque quotes, contract lock-in and hard cancellation.
  Our answer: public flat price, monthly, cancel anytime, unlimited seats.

**Rules for copy:** never name the model vendor or local LLM on the public site; competitor prices are third-party-reported with a
disclaimer; no claims about connectors we have not built (Google Business Profile is pending API access).

**Implementation:** `src/lib/decision.ts` is the single source of truth. Decisions are stored on `feedback.decision`
(+ `decision_unsure` when a probability is within 0.15 of its threshold or urgency within 0.25 of a cut), backfilled on first read.
