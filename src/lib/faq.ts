// Landing page FAQ. [question, answer]
export const FAQ: [string, string][] = [
  ["How accurate is the classification?", "We tested 525 labeled reviews in 7 languages: the sentiment score ranks positive above negative 98% of the time (AUC 0.98), and only 9 of 350 clear positive or negative reviews were flipped. Neutral, 3-star reviews are the hard class. See the benchmark page for the full numbers and limits."],
  ["Is my review data safe?", "Yes. Before anything is analyzed, Feedbaq automatically removes personal details such as emails, phone numbers, links, card numbers and access tokens, so the classifier only sees the text of the review. Your inputs and outputs are not used to train models. Reviews and decisions are stored in your own workspace, you can export them at any time and ask us to delete them, and self-hosting keeps everything on your own server. Full details are in our Privacy Policy."],
  ["Do you hide negative reviews?", "No. Feedbaq never decides where customers write reviews and never holds back low ratings from public platforms. Every review is analyzed as it is."],
  ["Can I self-host it?", "Yes. One Docker Compose file runs the app and its database. You bring your own classification API key, so there is no subscription from us."],
  ["Which languages work?", "We benchmarked English, German, Spanish, French, Japanese, Chinese and Indonesian. Other languages may work but are not yet measured. See the benchmark page for the numbers."],
];

FAQ.push(["How can I pay?", "With a credit or debit card, Apple Pay or PayPal, billed in US dollars and renewed monthly. Payments are handled by Paddle, our payment provider, which also issues the invoice and handles sales tax. You can cancel at any time."]);
FAQ.unshift(
  ["Is there a free trial?", "There is no countdown. Every hosted workspace gets 200 free decisions each month, with no credit card. Paid plans add volume, reply drafts and priority support. You can also self-host for free, forever."],
  ["What exactly is a “decision”?", "One recommended action per review: Escalate now, Reply, Log idea, Thank, No action or Ignore. It is derived from scores for sentiment, urgency, churn risk, whether a reply is needed, and whether the review is praise, a suggestion or spam. You can see and export every score behind it."],
  ["Why not just use ChatGPT?", "A general chatbot can do it, but it is slower, costs far more per review and can answer differently each time. Feedbaq uses a model built for classification to score each review consistently and cheaply. A language model is used only where writing helps: drafting reply suggestions."],
);

export default FAQ;
