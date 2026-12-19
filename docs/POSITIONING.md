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

## Decision thresholds: calibration (Dec 2026)
Data: 64 real reviews (45 Indonesian beauty-clinic Google reviews, 19 more), classified by the production model; "correct" decisions labelled
by one person (the assistant), so treat as indicative. Same data was used to tune and to score, so the numbers are optimistic.
- Before: 79.7% agreement. After (`TH` in `src/lib/decision.ts`): 90.6%; all 8 reviews needing action stay in the reply/escalate queue.
- Finding: urgency and churn cannot cleanly separate "reply" from "escalate" (real-data urgency rarely exceeds ~3.4, complaints cluster at ~3.0).
  Escalate = urgency >= 3.5, or urgency AND churn >= 3.0, or churn >= 3.5 and sentiment <= 1.5. Known miss: a health reaction written mildly.
- ~27% of reviews carry the "?" flag, mostly complaints sitting on the reply/escalate boundary. Re-check with more data before launch.
- Next: label 200+ reviews from at least two businesses by a second person, hold out half, re-tune on one half only.

## Competitor map (checked on official pages, Dec 2026)
- Podium: Core $399/mo, Pro $599/mo, Signature custom; every plan "Talk to Sales".
- Birdeye: per location per month; price shown only after entering a business email.
- ReviewTrackers: no public price (phone number only).
- Trustpilot: pricing page behind a bot check (not read). Reputation: page did not load.
Takeaway: public self-serve price and a self-serve free tier are rare in this segment.

## Promo mechanics (code in `src/lib/promo.ts`)
- Free forever: 200 decisions/month per hosted workspace (the `trial` plan key; shown as "Free").
- Promo codes: table `promo` (code, bonus, max_uses, expires_at); seeded `LAUNCH500` = +500 for the first 200 workspaces. Add more with SQL.
- Invite: each workspace has a code; when the invited workspace classifies its first review both get +200 (referrer capped at 10).
- Bonus decisions are a one-time balance, spent only after the monthly plan limit is used.
- Checkout has a discount-code field passed to Paddle (`discountCode`); the discount itself must be created in the Paddle dashboard.
