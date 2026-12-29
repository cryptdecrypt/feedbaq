// Landing page FAQ. [question, answer]
export const FAQ: [string, string][] = [
  ["What are Echora, Kasora and Crewora?", "Three products from Feedbaq. Echora reads your customer reviews with AI, Kasora is a cashier with online booking, and Crewora handles staff attendance, shifts and pay. You can use one, two or all three with one login, and each has its own plan."],
  ["Do I have to buy all three?", "No. Each product has its own Free, Starter, Pro and Business plan. Buy the one you need, add another later, and cancel each on its own. If you want all three, All-in-One is one subscription for less than buying them one by one."],
  ["Can I run my staff too?", "Yes, with Crewora. Each employee gets an account with a role, clocks in, asks for leave, overtime, claims, loans or a shift swap, and you approve. Paid Crewora plans add payroll and branches. Payroll does not calculate tax or social insurance and does not transfer money."],
  ["Which platforms can I connect?", "Connect any Google Form, Sheet or CSV link and Echora pulls new reviews every hour, day or week, as you choose. You can also push reviews from your own system with our API, or upload a CSV export from any platform. Reviews get the same decision and alerts however they arrive."],
  ["How accurate is it?", "Clear praise and clear complaints are usually sorted well, and close calls are marked with a question mark so a person can take a second look. Try it on your own reviews with the free plan before you pay anything."],
  ["Is my review data safe?", "Yes. Before anything is analyzed, Feedbaq automatically removes personal details such as emails, phone numbers, links, card numbers and access tokens, so only the text of the review is analyzed. We do not use your reviews to train our own models. Reviews and decisions are stored in your own workspace, you can export them at any time and delete them yourself at any time. Full details are in our Privacy Policy."],
  ["Do you hide negative reviews?", "No. Feedbaq never influences where customers publish reviews and never suppresses low ratings. Every review is analyzed exactly as written."],
  ["Which languages work?", "English, Indonesian, German, Spanish, French, Japanese and Chinese. Other languages may work too: try your own reviews on the free plan."],
];

FAQ.push(["How can I pay?", "With a credit or debit card, Apple Pay or PayPal, billed in US dollars, monthly or yearly (yearly saves 20%), and renewed automatically until you cancel. Payments are handled by Paddle, our payment provider, which also issues the invoice and handles sales tax. You can cancel at any time."]);
FAQ.push(
  ["What happens when I reach my review limit?", "In Echora, AI analysis pauses until the next month, or resumes right away if you upgrade. In Kasora, you are asked to upgrade before recording more. Your data stays."],
  ["Does it pull my Google reviews automatically?", "Not yet. Today you can put your Google review link on your review page and receipts, and bring reviews in through a Google Form or Sheet, the API or a CSV upload."],
);
FAQ.unshift(
  ["Is there a free trial?", "Each product has a Free plan that does not expire and needs no credit card. Echora Free has 100 AI-analyzed reviews a month, Kasora Free has 300 sales a month, and Crewora Free has 5 people. Paid plans add volume and more features; Business also gets priority support."],
  ["What does the AI actually do?", "It reads each review and scores how the customer feels, how urgent it is and whether they may not come back. It spots spam, praise, questions and suggestions, tags your topics, recommends one next step (Escalate now, Reply, Log idea, Thank, No action or Ignore) and drafts a reply when you ask. You can see the scores behind every recommendation."],
  ["Does the AI reply to customers by itself?", "No. It writes a draft. You read it, change what you want and send it yourself."],
  ["Why pay for Echora instead of using a chatbot?", "A chatbot waits for you to paste reviews one by one. Echora collects them on schedule, reads them all, alerts you about the urgent ones and keeps track of who handled what. Upgrade when you need hourly sync and more volume."],
);
FAQ.push(["Can I host Feedbaq myself?", "Yes. Feedbaq is open source under AGPL-3.0: run it on your own server with Docker Compose, with no plan limits. You need your own API key for the review analysis service, and you look after updates and backups. The code and guide are on GitHub."]);

export default FAQ;
