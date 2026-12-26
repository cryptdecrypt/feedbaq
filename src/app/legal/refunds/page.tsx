import type { Metadata } from "next";
import { LegalPage } from "@/components/LegalPage";

export const metadata: Metadata = { title: "Refund Policy" };

export default function Refunds() {
  return (
    <LegalPage title="Refund Policy">
      <p>This policy covers paid plans of the hosted Feedbaq service.</p>
      <div><h2>14-day refund</h2>
        <p>If you are not satisfied, ask for a refund within 14 days of your first payment for a plan and we will refund that payment in full, no questions asked.</p></div>
      <div><h2>Renewals</h2>
        <p>Plans renew monthly until you cancel. You can cancel at any time and keep access until the end of the period you have paid for. Renewal payments are not refunded after the 14-day window, except where the law requires otherwise or where we charged you in error.</p></div>
      <div><h2>One-time payments in rupiah</h2>
        <p>Where offered, these do not renew. The same 14-day refund applies to your first payment. After a full refund, the paid time from that order ends. These payments are handled by Midtrans, not Paddle.</p></div>
      <div><h2>How to ask</h2>
        <p>Email us from the address on your account with your workspace name and the date of the payment. Refunds go back to the original payment method. Subscriptions are handled by our payment provider, Paddle, which acts as the seller of record, so the refund may also be processed through them. It usually appears within 5 to 10 business days.</p></div>
      <div><h2>Your rights</h2>
        <p>Nothing here limits the rights you have under the consumer protection laws where you live.</p></div>
    </LegalPage>
  );
}
