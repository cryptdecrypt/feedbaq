// Landing page FAQ. [question, answer]
export const FAQ: [string, string][] = [
  ["How accurate is the classification?", "We tested 525 labeled reviews in 7 languages: the sentiment score ranks positive above negative 98% of the time (AUC 0.98), and only 9 of 350 clear positive or negative reviews were flipped. Neutral, 3-star reviews are the hard class. See the benchmark page for the full numbers and limits."],
  ["Where does my review data go?", "Review text is stripped of emails, URLs, phone numbers, card numbers and tokens, then processed by a third-party AI classification service hosted in the United States. Redaction reduces personal data but cannot guarantee perfect anonymization, so avoid importing reviews that contain sensitive data."],
  ["Do you hide negative reviews?", "No. Feedbaq never decides where customers write reviews and never holds back low ratings from public platforms. Every review is analyzed as it is."],
  ["Can I self-host it?", "Yes. One Docker Compose file runs the app and its database. You bring your own classification API key, so there is no subscription from us."],
  ["Which languages work?", "We benchmarked English, German, Spanish, French, Japanese, Chinese and Indonesian. Other languages may work but are not yet measured. See the benchmark page for the numbers."],
];

FAQ.push(["How can I pay?", "Cards (credit and debit) from anywhere are billed in US dollars and renew monthly. In Indonesia you can also pay in rupiah with QRIS, e-wallets, bank transfer (virtual account) or an Indonesian card. Rupiah plans are paid in advance for one month or one year and do not renew by themselves, so you choose when to pay again. When a paid period ends, the workspace moves back to the free plan and your data stays."]);
FAQ.unshift(
  ["Is there a free trial?", "There is no countdown. Every hosted workspace gets 200 free decisions each month, with no credit card. Paid plans add volume, reply drafts and priority support. You can also self-host for free, forever."],
  ["What exactly is a “decision”?", "One recommended action per review: Escalate now, Reply, Log idea, Thank, No action or Ignore. It is derived from scores for sentiment, urgency, churn risk, whether a reply is needed, and whether the review is praise, a suggestion or spam. You can see and export every score behind it."],
  ["Why not just use ChatGPT?", "A general chatbot can do it, but it is slower, costs far more per review and can answer differently each time. Feedbaq uses a model built for classification to score each review consistently and cheaply. A language model is used only where writing helps: drafting reply suggestions."],
);

export default FAQ;
