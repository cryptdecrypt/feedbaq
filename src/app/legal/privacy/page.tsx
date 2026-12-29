import type { Metadata } from "next";
import { LegalPage } from "@/components/LegalPage";

export const metadata: Metadata = { title: "Privacy Policy" };

export default function Privacy() {
  return (
    <LegalPage title="Privacy Policy">
      <p>This policy explains what Feedbaq collects, why, and who processes it. It applies to the hosted service, which is operated by Renjana Global Mandiri, a business registered in Indonesia.</p>
      <div><h2>What we collect</h2><ul>
        <li>Account data: your name, email address and a salted hash of your password (we never store the password itself). If you sign in with Google, we receive your name and email address from Google and nothing else.</li>
        <li>Review content you import or connect: the review text, optional rating and source, and the labels we generate (sentiment, topics, urgency).</li>
        <li>Business records, if you use the point of sale, customer or booking tools: your products, sales, expenses and bookings, and the names, phone numbers, email addresses and notes you record about your customers. People who use your public booking or review page give us the name, phone number, booking details or review they type. You are responsible for telling your customers how you use their details; we process them only to provide the service to you and do not send them to the AI classification service, apart from review text as described below.</li>
        <li>Staff records, if you use attendance: employees&apos; job title and phone number, clock-in and clock-out times, shift schedules, leave, overtime, expense claim and loan requests with the reason written, and, for payroll, salary figures and payslips, which only workspace owners and the employee concerned can see. If the owner turns on the location check, your device&apos;s position is used at clock-in and clock-out to measure the distance to the shop; the position is not stored.</li>
        <li>Connector credentials: if you connect a source such as the App Store, Google Play, Trustpilot, your WooCommerce store, your Telegram bot or Google Sheets, the API key or service account you provide is stored encrypted and used only to pull your reviews. You can remove a source at any time, which deletes its credentials.</li>
        <li>Workspace activity: notes, assignments, workflow status and an audit log of actions taken by your team.</li>
        <li>Bug reports: the text, device details and screenshot you choose to send, readable only by our team and by you.</li>
        <li>Payment records: plan, amount, date and status. When you delete your workspace, paid records are kept for bookkeeping without a link to your workspace.</li>
        <li>Technical data: session cookies needed to keep you signed in, and server logs used for security and debugging.</li>
      </ul></div>
      <div><h2>How review text is processed</h2>
        <p>Before a review is classified, we remove email addresses, URLs, phone numbers, card numbers and token-like strings, and we shorten very long text. The cleaned text is sent to a third-party AI classification service hosted in the United States. Reply drafts are produced on our own systems, and the text does not leave them. Redaction reduces personal data but cannot guarantee perfect anonymization, so please do not import reviews that contain sensitive personal data.</p>  <p>Questions typed into the help chat on this site are cleaned the same way and sent to the same provider, to pick the matching answer. Some answers are then written by an AI model running on our own server. We do not store your questions.</p>
      </div>
      <div><h2>Why we process it</h2><ul>
        <li>To provide the service: classify reviews, prioritise them, and run your workflow.</li>
        <li>To keep the service secure, prevent abuse and fix problems.</li>
        <li>To send account emails such as email confirmation and password resets. We do not send marketing email without your consent.</li>
      </ul></div>
      <div><h2>Who else processes data</h2><ul>
        <li>Cloud hosting provider for our servers and database.</li>
        <li>AI classification provider (United States), for the redacted review text described above.</li>
        <li>Email delivery provider, for account emails.</li>
        <li>Payment provider (Paddle, our merchant of record). Card details are handled by the payment provider, not by us.</li>
        <li>Midtrans, if you choose a one-time payment in rupiah: it receives your email address, the order number and the amount.</li>
        <li>Messaging provider (Telegram), for alerts to our team. They contain a report or order number and a shortened report title, not your name or email.</li>
      </ul><p>We do not sell personal data and do not use your reviews to train our own models.</p></div>
      <div><h2>Retention and deletion</h2>
        <p>Your data is kept while your workspace is active. You can export your classified reviews as CSV at any time. Admins can delete all reviews, or the whole workspace with its users, at any time from Settings. Deleted data is removed from our systems immediately, except the unlinked payment records described above; backups are overwritten on a rolling schedule of about 14 days.</p></div>
      <div><h2>Your rights</h2>
        <p>Depending on where you live (for example under the GDPR), you may have the right to access, correct, export or delete your personal data, and to object to or restrict certain processing. Contact us to exercise these rights.</p></div>
      <div><h2>Security</h2>
        <p>Passwords are hashed with scrypt, sessions use HTTP-only cookies, access is limited by role, and actions are recorded in an audit log. No system is perfectly secure; tell us promptly if you suspect a problem.</p></div>
      <div><h2>Changes</h2><p>We will update this page when our practices change and show the date above.</p></div>
    </LegalPage>
  );
}
