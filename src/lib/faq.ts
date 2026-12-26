// Landing page FAQ. [question, answer]
export const FAQ: [string, string][] = [
  ["Which platforms can I connect?", "Connect any Google Form, Sheet or CSV link and Feedbaq pulls new reviews every hour, day or week, as you choose. You can also push reviews from your own system with our API, or upload a CSV export from any platform. Reviews get the same decision and alerts however they arrive."],
  ["How accurate is it?", "Clear praise and clear complaints are sorted reliably, and close calls are marked with a question mark so a person can take a second look. Try it on your own reviews with the free plan before you pay anything."],
  ["Is my review data safe?", "Yes. Before anything is analyzed, Feedbaq automatically removes personal details such as emails, phone numbers, links, card numbers and access tokens, so only the text of the review is analyzed. We do not use your reviews to train our own models. Reviews and decisions are stored in your own workspace, you can export them at any time and delete them yourself at any time. Full details are in our Privacy Policy."],
  ["Do you hide negative reviews?", "No. Feedbaq never influences where customers publish reviews and never suppresses low ratings. Every review is analyzed exactly as written."],
  ["Which languages work?", "English, Indonesian, German, Spanish, French, Japanese and Chinese. Other languages may work too: try your own reviews on the free plan."],
];

FAQ.push(["How can I pay?", "With a credit or debit card, Apple Pay or PayPal, billed in US dollars and renewed monthly. Payments are handled by Paddle, our payment provider, which also issues the invoice and handles sales tax. You can cancel at any time."]);
FAQ.unshift(
  ["Is there a free trial?", "The Free plan does not expire. Every hosted workspace receives 100 free decisions each month, with no credit card required. Paid plans add volume, hourly sync, more AI reply drafts, unlimited team members, pay later and full sales history; Business also gets priority support."],
  ["What exactly is a “decision”?", "One recommended action per review: Escalate now, Reply, Log idea, Thank, No action or Ignore. It is derived from scores for sentiment, urgency, churn risk, whether a reply is needed, and whether the review is praise, a suggestion or spam. You can see and export every score behind it."],
  ["Why pay for Feedbaq instead of using a chatbot?", "A chatbot waits for you to paste reviews one by one. Feedbaq collects them on schedule, gives each one a clear next step, alerts your team about urgent ones and keeps track of who handled what. Upgrade when you need hourly sync and more volume."],
);

export default FAQ;
