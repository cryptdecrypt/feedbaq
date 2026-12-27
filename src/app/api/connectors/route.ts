import { NextResponse } from "next/server";
import { sql } from "drizzle-orm";
import { db, ensureSchema } from "@/db";
import { guard } from "@/lib/auth";
import { connectorAccess } from "@/lib/connectors";
import { secretsConfigured } from "@/lib/secrets";

export const runtime = "nodejs";

export type Tile = { key: string; name: string; desc: string; group: "Review sources" | "Alerts" | "Developers"; href: string; action: string; connected: number | null; beta?: boolean };

/** The connector gallery. Only things that work are listed; credential connectors appear once enabled (or as beta for owner accounts). */
export async function GET() {
  const g = await guard("viewer");
  if ("res" in g) return g.res;
  await ensureSchema();
  const ws = g.user.workspaceId;
  const counts = new Map<string, number>();
  for (const r of (await db.execute(sql`SELECT type, count(*)::int AS n FROM source_conn WHERE workspace_id = ${ws} GROUP BY type`)).rows as { type: string; n: number }[]) counts.set(r.type, r.n);
  const hook = ((await db.execute(sql`SELECT webhook_url FROM workspace WHERE id = ${ws}`)).rows[0] as { webhook_url: string | null }).webhook_url;
  const keys = ((await db.execute(sql`SELECT count(*)::int AS n FROM api_key WHERE workspace_id = ${ws}`)).rows[0] as { n: number }).n;
  const tiles: Tile[] = [
    { key: "feed_url", name: "Google Forms and Sheets", desc: "Pull new responses from a published Sheet or CSV link every hour, day or week.", group: "Review sources", href: "/sources?add=feed_url", action: "Connect", connected: counts.get("feed_url") ?? 0 },
  ];
  if (secretsConfigured()) {
    const a = connectorAccess(g.user.email), betaLabel = (process.env.CONNECTORS_BETA ?? "").split(",").map((x) => x.trim());
    const defs: Record<string, { name: string; desc: string }> = {
      appstore_connect: { name: "App Store", desc: "Pull customer reviews of your iOS app with your App Store Connect API key." },
      google_play: { name: "Google Play", desc: "Pull reviews of your Android app (last 7 days) with a Play Console service account." },
      trustpilot: { name: "Trustpilot", desc: "Pull your Trustpilot reviews with your business API key." },
      woocommerce: { name: "WooCommerce", desc: "Pull product reviews from your WooCommerce store with a read-only API key." },
    };
    for (const k of [...a.live, ...a.beta]) tiles.push({ key: k, ...defs[k], group: "Review sources", href: `/sources?add=${k}`, action: "Connect", connected: counts.get(k) ?? 0, beta: a.beta.includes(k) || betaLabel.includes(k) });
  }
  tiles.push(
    { key: "form", name: "Review page and QR", desc: "Customers scan a QR or open your link and their review lands in the Inbox.", group: "Review sources", href: "/business", action: "Get the link", connected: null },
    { key: "csv", name: "CSV upload", desc: "Upload a file once: exports from Trustpilot, Google Play, the App Store or any spreadsheet.", group: "Review sources", href: "/import", action: "Upload", connected: null },
    { key: "alerts", name: "Slack and Discord", desc: "Send escalations to a channel the moment a review needs a person.", group: "Alerts", href: "/integrations", action: hook ? "Manage" : "Set up", connected: hook ? 1 : 0 },
    { key: "api", name: "REST API", desc: "Push reviews from your booking tool, store or website with an API key.", group: "Developers", href: "/integrations", action: keys ? "Manage" : "Create key", connected: keys },
  );
  return NextResponse.json({ tiles });
}
