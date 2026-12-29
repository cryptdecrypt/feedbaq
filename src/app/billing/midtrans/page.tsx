import Link from "next/link";
import { redirect } from "next/navigation";
import { currentUser, rateLimited } from "@/lib/auth";
import { midtransReady, orderFor, refreshOrder } from "@/lib/midtrans";
import { CYCLES, PAID_PLANS, rupiah } from "@/lib/midtrans-plans";
import { PRODUCTS } from "@/lib/products";

export const dynamic = "force-dynamic";

/** Where Midtrans sends the buyer back. The address says nothing about the result: the status always comes from our own order. */
export default async function MidtransStatus({ searchParams }: { searchParams: Promise<{ order_id?: string | string[] }> }) {
  const raw = (await searchParams).order_id, id = Array.isArray(raw) ? raw[0] : raw; // Midtrans adds order_id once more
  const user = await currentUser();
  if (!user) redirect("/login");
  let o = id && user.role === "admin" ? await orderFor(user.workspaceId, id) : undefined;
  if (o && !o.fulfilled_at && ["pending", "paid"].includes(o.status) && midtransReady() && !rateLimited(`midtrans-check|${user.workspaceId}`)) {
    await refreshOrder(o.id).catch(() => {}); // the notification may not have arrived yet
    o = await orderFor(user.workspaceId, o.id);
  }
  const [title, text] = !o ? ["Order not found", "Check the address, or open Billing to see your plan."]
    : o.status === "paid" && o.fulfilled_at ? ["Payment received", "Your plan is active."]
    : o.status === "paid" ? ["Payment received, plan not active yet", `${o.hold_reason ?? "We are activating it."} Contact support with the order number below and we will sort it out.`]
    : o.status === "pending" ? ["Waiting for payment", "Follow the payment instructions. Your plan starts by itself when the payment arrives. Reload this page to check."]
    : o.status === "refunded" ? ["Payment refunded", "This order was refunded."]
    : ["Payment not completed", "This order expired or was cancelled. You can create a new one on the Billing page."];
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-md flex-col justify-center gap-4 p-6 text-center">
      <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
      <p className="text-sm text-muted">{text}</p>
      {o && <p className="text-xs text-muted">{PRODUCTS[o.product].name} {PAID_PLANS[o.plan].name}, {CYCLES[o.cycle].label}, {rupiah(o.amount)}<br />Order {o.id}</p>}
      <Link href="/billing" className="text-sm font-semibold text-brand underline">Back to billing</Link>
    </main>
  );
}
