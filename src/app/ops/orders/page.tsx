import { PRODUCTS } from "@/lib/products";
import { notFound } from "next/navigation";
import { CheckOrder } from "@/components/OpsActions";
import { ensureSchema } from "@/db";
import { listOrders, midtransEnv, midtransReady } from "@/lib/midtrans";
import { CYCLES, rupiah } from "@/lib/midtrans-plans";
import { opsUser } from "@/lib/ops";

export const dynamic = "force-dynamic";
const fmt = (d: string) => new Date(d).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Jakarta" });

export default async function OpsOrders() {
  if (!(await opsUser())) notFound();
  await ensureSchema();
  const rows = await listOrders();
  return (
    <>
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Rupiah orders</h1>
        <p className="mt-1 text-sm text-muted">Midtrans is {midtransReady() ? `on (${midtransEnv()})` : "off: MIDTRANS_SERVER_KEY is empty or this is not a hosted install"}. Paid orders on hold come first. &quot;Check again&quot; reads the status from Midtrans; it cannot activate an unpaid order.</p>
      </div>
      {rows.length === 0 ? <p className="text-sm text-muted">No orders yet.</p> : (
        <div className="overflow-x-auto rounded-2xl border border-line bg-white">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="bg-slate-50 text-xs text-muted"><tr>{["Order", "Created", "Workspace", "Plan", "Amount", "Status", ""].map((h) => <th key={h} className="p-3">{h}</th>)}</tr></thead>
            <tbody>{rows.map((o) => (
              <tr key={o.id} className="border-t border-line align-top">
                <td className="break-all p-3 font-mono text-xs">{o.id}</td><td className="whitespace-nowrap p-3">{fmt(o.created_at)}</td><td className="p-3">{o.workspace_id ?? "deleted"}</td>
                <td className="p-3">{PRODUCTS[o.product].name} {o.plan}, {CYCLES[o.cycle].label}</td><td className="whitespace-nowrap p-3">{rupiah(o.amount)}</td>
                <td className="p-3">{o.status}{o.pay_type && ` (${o.pay_type})`}{o.status === "paid" && o.hold_reason && <div className="text-red-700">On hold: {o.hold_reason}</div>}</td>
                <td className="p-3">{midtransReady() && !(o.status === "paid" && o.fulfilled_at) && o.status !== "refunded" && <CheckOrder id={o.id} />}</td>
              </tr>))}</tbody>
          </table>
        </div>
      )}
    </>
  );
}
