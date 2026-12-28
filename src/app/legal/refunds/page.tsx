import type { Metadata } from "next";
import { LegalPage } from "@/components/LegalPage";
import { SUPPORT } from "@/lib/site";

export const metadata: Metadata = { title: "Refund Policy" };

export default function Refunds() {
  return (
    <LegalPage title="Refund Policy">
      <p>Payments for Feedbaq plans are not refunded. The Free plan does not expire, so you can try the service before you pay.</p>
      <div><h2>Cancelling</h2>
        <p>You can cancel at any time. You are not charged again, and you keep access until the end of the period you have paid for.</p></div>
      <div><h2>Charged by mistake?</h2>
        <p>Email {SUPPORT} from the address on your account. Subscriptions are sold by Paddle, the Merchant of Record, which may review payment requests under its own buyer terms.</p></div>
      <div><h2>Your rights</h2>
        <p>Nothing here limits the rights you have under the consumer protection laws where you live.</p></div>
    </LegalPage>
  );
}
