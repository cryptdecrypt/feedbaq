import type { Metadata } from "next";
import { LegalPage } from "@/components/LegalPage";

export const metadata: Metadata = { title: "Terms of Service" };

export default function Terms() {
  return (
    <LegalPage title="Terms of Service">
      <p>The hosted Feedbaq service is operated by Renjana Global Mandiri, a business registered in Indonesia. By creating an account or using the service you agree to these terms.</p>
      <div><h2>The service</h2>
        <p>Feedbaq classifies customer reviews by sentiment, topic and urgency and helps your team work through them. Results are produced by AI and can be wrong. Treat them as decision support, and review AI-written reply drafts before you send them.</p></div>
      <div><h2>Your account and content</h2><ul>
        <li>You are responsible for your account, your team members and the content you import.</li>
        <li>You confirm you have the right to process the reviews you import, and that doing so is lawful where you operate.</li>
        <li>You keep ownership of your content. You give us the permission needed to process it to run the service.</li>
      </ul></div>
      <div><h2>Acceptable use</h2><ul>
        <li>No unlawful content, and no attempts to break, overload or probe the service.</li>
        <li>No fake reviews, paid or incentivised reviews, or selectively asking only satisfied customers to post publicly (review gating). Review platforms prohibit these practices and so do we.</li>
        <li>No reselling or sharing access outside your workspace.</li>
      </ul></div>
      <div><h2>Plans and limits</h2>
        <p>The hosted service is sold as three products, Echora, Kasora and Crewora, each with its own plan and subscription; All-in-One is a single subscription that covers all three. Each Echora plan includes a monthly number of classified reviews. When you reach the limit, classification pauses until the next month or until you upgrade. Kasora plans set how many sales and bookings you can record each month, and how many products and customers you can save; at a limit, adding new records of that kind stops while existing records stay available, except sales: the cashier keeps recording past the limit and asks you to upgrade. Online bookings are counted separately, up to the same number. Crewora plans set how many people can be on your team. Reviews from your public review page can use at most half of the monthly review allowance. A sales limit has a 10% margin so a till does not stop mid-queue. Prices and limits are shown on our pricing page and may change with notice. Fees are charged in advance for each billing period and are not refunded, except where the law requires it. You can cancel at any time and keep access until the end of the period you have paid for. See our <a className="text-brand" href="/legal/refunds">Refund Policy</a>.</p></div>
      <div><h2>Payments by Paddle</h2>
        <p>Our order process is conducted by our online reseller Paddle.com. Paddle.com is the Merchant of Record for all orders paid through it, and handles the related customer service enquiries. Payments in rupiah are handled by Midtrans.</p></div>
      <div><h2>Promotional plans</h2>
        <p>A promotional plan, such as a free Pro period, lasts for the period shown when you redeem it and is never charged automatically. When it ends, the products it covered move to the Free plan and your data is kept. A workspace can use a promotional code once.</p></div>
      <div><h2>Payments in rupiah</h2>
        <p>Where one-time payment in rupiah is offered, it covers the period shown at checkout and does not renew. It applies to one product. When the period ends, that product returns to the Free plan. If you buy a higher plan before then, the remaining days are converted by price.</p></div>
      <div><h2>Bug reports and invite rewards</h2><ul>
        <li>You may look for bugs using your own account and data, within the rules on the Report a bug page. Do not access other people&apos;s data, disrupt the service or publish a security problem before it is fixed.</li>
        <li>Rewards are bonus reviews for your workspace. They have no cash value and cannot be transferred. We decide whether a report is valid and how severe it is.</li>
        <li>Invite rewards are for real, separate customers. We may cancel rewards from refunded payments or from inviting yourself.</li>
        <li>No reward depends on the text, rating or number of any review.</li>
      </ul></div>
      <div><h2>Availability and changes</h2>
        <p>We work to keep the service available but do not guarantee uninterrupted operation. We may update or discontinue features, and will give reasonable notice of changes that significantly affect you.</p></div>
      <div><h2>Liability</h2>
        <p>The service is provided as is. To the extent permitted by law, we are not liable for indirect or consequential losses, or for decisions made on the basis of AI output, and our total liability is limited to the fees you paid in the 12 months before the claim.</p></div>
      <div><h2>Ending your use</h2>
        <p>You can stop at any time and ask us to delete your workspace. We may suspend accounts that break these terms.</p></div>
    </LegalPage>
  );
}
