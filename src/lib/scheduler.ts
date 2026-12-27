import { ensureSchema } from "@/db";
import { syncPrepaid } from "@/lib/midtrans";
import { retryPending } from "@/lib/pipeline";
import { settleReferrals } from "@/lib/referral-paid";
import { runDueSources } from "@/lib/sources";

const g = globalThis as unknown as { __fqSched?: boolean };

/** In-process scheduler: once a minute, pull the sources that are due. One app instance per install. */
export function startScheduler() {
  if (g.__fqSched) return;
  g.__fqSched = true;
  let busy = false;
  const tick = async () => {
    if (busy) return;
    busy = true;
    try { await ensureSchema(); await retryPending(); await runDueSources(); } catch (e) { console.error("scheduler:", (e as Error).message); }
    try { await syncPrepaid(); await settleReferrals(); } catch (e) { console.error("scheduler (billing):", (e as Error).message); }
    busy = false;
  };
  setTimeout(tick, 20_000).unref();
  setInterval(tick, 60_000).unref();
}
