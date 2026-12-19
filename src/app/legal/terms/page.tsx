import type { Metadata } from "next";
import { LegalPage } from "@/components/LegalPage";

export const metadata: Metadata = { title: "Terms of Service" };

export default function Terms() {
  return (
    <LegalPage title="Terms of Service">
      <p>By creating an account or using the hosted Feedbaq service you agree to these terms. The source code is separately available under the AGPL-3.0 licence; these terms cover the hosted service only.</p>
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
        <p>Each plan includes a monthly number of classified reviews. When you reach the limit, classification pauses until the next month or until you upgrade. Prices and limits are shown on our pricing page and may change with notice. Fees are charged in advance each month. Refunds are covered by our <a className="text-brand" href="/legal/refunds">Refund Policy</a>.</p></div>
      <div><h2>Promotional plans</h2>
        <p>A promotional plan, such as a free Pro period, lasts for the period shown when you redeem it and is never charged automatically. When it ends, your workspace is paused (your data is kept and stays viewable) until you choose a plan. A workspace can use a promotional code once.</p></div>
      <div><h2>Availability and changes</h2>
        <p>We work to keep the service available but do not guarantee uninterrupted operation. We may update or discontinue features, and will give reasonable notice of changes that significantly affect you.</p></div>
      <div><h2>Liability</h2>
        <p>The service is provided as is. To the extent permitted by law, we are not liable for indirect or consequential losses, or for decisions made on the basis of AI output, and our total liability is limited to the fees you paid in the 12 months before the claim.</p></div>
      <div><h2>Ending your use</h2>
        <p>You can stop at any time and ask us to delete your workspace. We may suspend accounts that break these terms.</p></div>
    </LegalPage>
  );
}
