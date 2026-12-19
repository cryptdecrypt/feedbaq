// Landing page FAQ. [question, answer]
export const FAQ: [string, string][] = [
  ["Which platforms can I connect?", "Today you can connect any Google Form, Sheet or CSV link, and pulls run every hour, day or week as you choose. You can also push reviews with our API and upload exports from Trustpilot, Google Play, the App Store or any spreadsheet. Platforms such as the App Store, Google Business Profile, Shopee, TikTok Shop, Tokopedia, Lazada and Amazon only share review data with approved partners, so we add each connector as approval is granted. Inside the app you vote for the one you need first."],
  ["How accurate is the classification?", "Validated on 525 labeled reviews in 7 languages, Feedbaq ranks positive above negative feedback 98% of the time (AUC 0.98) and misclassified only 9 of 350 clear positive or negative reviews. Neutral, 3-star reviews are the most nuanced class. The full methodology, margins of error and per-language results are published on the benchmark page."],
  ["Is my review data safe?", "Yes. Before anything is analyzed, Feedbaq automatically removes personal details such as emails, phone numbers, links, card numbers and access tokens, so the classifier only sees the text of the review. Your inputs and outputs are not used to train models. Reviews and decisions are stored in your own workspace, you can export them at any time and delete them yourself at any time, and self-hosting keeps everything on your own server. Full details are in our Privacy Policy."],
  ["Do you hide negative reviews?", "No. Feedbaq never influences where customers publish reviews and never suppresses low ratings. Every review is analyzed exactly as written."],
  ["Can I self-host it?", "Yes. A single Docker Compose file deploys the application and its database. You supply your own classification API key and run it on your own infrastructure, with no subscription from us."],
  ["Which languages work?", "Feedbaq has been benchmarked in English, German, Spanish, French, Japanese, Chinese and Indonesian. Other languages may work well but have not yet been measured. Results by language are on the benchmark page."],
];

FAQ.push(["How can I pay?", "With a credit or debit card, Apple Pay or PayPal, billed in US dollars and renewed monthly. Payments are handled by Paddle, our payment provider, which also issues the invoice and handles sales tax. You can cancel at any time."]);
FAQ.unshift(
  ["Is there a free trial?", "There is no countdown. Every hosted workspace receives 200 free decisions each month, with no credit card required. Paid plans add volume, AI reply drafts and priority support. You can also self-host at no cost."],
  ["What exactly is a “decision”?", "One recommended action per review: Escalate now, Reply, Log idea, Thank, No action or Ignore. It is derived from scores for sentiment, urgency, churn risk, whether a reply is needed, and whether the review is praise, a suggestion or spam. You can see and export every score behind it."],
  ["Why not just use ChatGPT?", "A general-purpose chatbot can label reviews, but it is slower and less predictable, and can answer differently each time. Feedbaq uses a model built for classification, so every review is scored consistently and quickly. Language models are used only where they add value: drafting reply suggestions."],
);

export default FAQ;
