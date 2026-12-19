import { createHash, timingSafeEqual } from "node:crypto";

/** Rupiah prepaid plans via Midtrans Snap. Server key only: Snap is a hosted redirect, nothing sensitive reaches the browser. */
export const midtransEnabled = () => !!process.env.MIDTRANS_SERVER_KEY;
const live = () => process.env.MIDTRANS_ENV === "production";
export const snapUrl = () => (live() ? "https://app.midtrans.com" : "https://app.sandbox.midtrans.com") + "/snap/v1/transactions";

/** Monthly price in IDR. A year is paid up front at 10 months. */
export const IDR_MONTHLY: Record<string, number> = { starter: 65000, pro: 195000, business: 570000 };
export const idrAmount = (plan: string, period: string): number | null => {
  const m = IDR_MONTHLY[plan];
  return m ? (period === "year" ? m * 10 : period === "month" ? m : null) : null;
};

/** Midtrans notification: signature_key = SHA512(order_id + status_code + gross_amount + serverKey). */
export function verifyNotification(n: { order_id?: string; status_code?: string; gross_amount?: string; signature_key?: string }, serverKey: string): boolean {
  if (!n.order_id || !n.status_code || !n.gross_amount || !n.signature_key || !serverKey) return false;
  const want = createHash("sha512").update(n.order_id + n.status_code + n.gross_amount + serverKey).digest();
  let got: Buffer;
  try { got = Buffer.from(n.signature_key, "hex"); } catch { return false; }
  return got.length === want.length && timingSafeEqual(got, want);
}

/** Maps a Midtrans transaction_status to our payment status. */
export function mapStatus(status: string, fraud?: string): "paid" | "failed" | "pending" {
  if (status === "settlement" || (status === "capture" && (!fraud || fraud === "accept"))) return "paid";
  if (["expire", "cancel", "deny", "failure"].includes(status)) return "failed";
  return "pending";
}
