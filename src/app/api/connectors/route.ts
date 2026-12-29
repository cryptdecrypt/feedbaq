import { sheetsEnabled } from "@/lib/sheets";
import { businessEnabled } from "@/lib/google-business";
import { NextResponse } from "next/server";
import { sql } from "drizzle-orm";
import { db, ensureSchema } from "@/db";
import { guard } from "@/lib/auth";
import { connectorAccess } from "@/lib/connectors";
import { secretsConfigured } from "@/lib/secrets";

export const runtime = "nodejs";

export type Tile = { key: string; name: string; desc: string; group: "Review sources" | "Alerts" | "Google apps" | "Marketplaces" | "Developers"; href: string; action: string; connected: number | null; beta?: boolean; soon?: boolean; wanted?: boolean };

/** The connector gallery. Only things that work are listed; credential connectors appear once enabled (or as beta for owner accounts). */
export async function GET() {
  const g = await guard("viewer");
  if ("res" in g) return g.res;
  await ensureSchema();
  const ws = g.user.workspaceId;
  const counts = new Map<string, number>();
  for (const r of (await db.execute(sql`SELECT type, count(*)::int AS n FROM source_conn WHERE workspace_id = ${ws} GROUP BY type`)).rows as { type: string; n: number }[]) counts.set(r.type, r.n);
  const hooks = (await db.execute(sql`SELECT webhook_url AS slack, discord_url AS discord FROM workspace WHERE id = ${ws}`)).rows[0] as { slack: string | null; discord: string | null };
  const telegram = ((await db.execute(sql`SELECT telegram_token IS NOT NULL AS on FROM workspace WHERE id = ${ws}`)).rows[0] as { on: boolean }).on;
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
    ...(secretsConfigured() ? [{ key: "telegram", name: "Telegram", desc: "Get urgent reviews in a Telegram chat or group through your own bot.", group: "Alerts" as const, href: "/integrations#telegram", action: telegram ? "Manage" : "Set up", connected: telegram ? 1 : 0 }] : []),
    { key: "slack", name: "Slack", desc: "Post urgent reviews to a Slack channel the moment they need a person.", group: "Alerts", href: "/integrations#slack", action: hooks.slack ? "Manage" : "Set up", connected: hooks.slack ? 1 : 0 },
    { key: "discord", name: "Discord", desc: "Post urgent reviews to a Discord channel the moment they need a person.", group: "Alerts", href: "/integrations#discord", action: hooks.discord ? "Manage" : "Set up", connected: hooks.discord ? 1 : 0 },
    { key: "api", name: "REST API", desc: "Push reviews from your booking tool, store or website with an API key.", group: "Developers", href: "/integrations", action: keys ? "Manage" : "Create key", connected: keys },
  );
  // Planned connectors: nothing to authorize yet, a customer can only say they want one.
  const wanted = new Set((await db.execute(sql`SELECT connector FROM connector_vote WHERE workspace_id = ${ws}`)).rows.map((r) => (r as { connector: string }).connector));
  const soon: [string, string, Tile["group"], string][] = [
    ["google_business", "Google reviews", "Review sources", "Pull the reviews of your shop's Google Business Profile."],
    ["whatsapp", "WhatsApp", "Alerts", "Send urgent reviews to your WhatsApp."],
    ["gmail", "Gmail", "Google apps", "Send receipts and review replies from your own Gmail address."],
    ["google_calendar", "Google Calendar", "Google apps", "Put new bookings on your calendar."],
    ["google_drive", "Google Drive", "Google apps", "Keep copies of your exports in your Drive."],
    ["google_docs", "Google Docs", "Google apps", "Save review summaries as a document."],
    ["google_sheets", "Google Sheets", "Google apps", "Send sales and reviews to a spreadsheet."],
    ["shopee", "Shopee", "Marketplaces", "Pull product reviews from your Shopee shop."],
    ["tiktok_shop", "TikTok Shop", "Marketplaces", "Pull product reviews from your TikTok Shop."],
    ["tokopedia", "Tokopedia", "Marketplaces", "Pull product reviews from your Tokopedia shop."],
  ];
  if (sheetsEnabled()) {
    const linked = ((await db.execute(sql`SELECT 1 FROM google_sheet WHERE workspace_id = ${ws}`)).rows.length) > 0;
    tiles.push({ key: "google_sheets", name: "Google Sheets", desc: "Send your reviews and sales to a spreadsheet in your Drive.", group: "Google apps", href: "/integrations#sheets", action: linked ? "Manage" : "Set up", connected: linked ? 1 : 0 });
  }
  if (businessEnabled()) tiles.push({ key: "google_business", name: "Google reviews", desc: "Sign in with Google to pull and answer the reviews of your shop.", group: "Review sources", href: "/api/google-business/start", action: "Sign in with Google", connected: counts.get("google_business") ?? 0 });
  for (const [key, name, group, desc] of soon.filter(([k]) => !(k === "google_sheets" && sheetsEnabled()) && !(k === "google_business" && businessEnabled()))) tiles.push({ key, name, desc, group, href: "", action: "Request", connected: null, soon: true, wanted: wanted.has(key) });
  return NextResponse.json({ tiles });
}
