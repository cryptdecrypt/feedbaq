import { NextResponse } from "next/server";
import { guard } from "@/lib/auth";
import { ensureSchema } from "@/db";
import { insertRows, type Row } from "@/lib/importer";

export const runtime = "nodejs";

type Entry = { "im:rating"?: { label: string }; title?: { label: string }; content?: { label: string } };

/** Pulls recent public reviews via Apple's official customer-reviews feed. Host is fixed; only a numeric app id and 2-letter country are used. */
export async function POST(req: Request) {
  const g = await guard("editor", req);
  if ("res" in g) return g.res;
  await ensureSchema();
  const body = (await req.json().catch(() => ({}))) as { appId?: string; country?: string };
  const appId = String(body.appId ?? "").trim().replace(/^id/i, "");
  const country = String(body.country ?? "us").trim().toLowerCase();
  if (!/^\d{5,12}$/.test(appId)) return NextResponse.json({ error: "App ID must be numeric (the number after 'id' in the App Store URL)" }, { status: 400 });
  if (!/^[a-z]{2}$/.test(country)) return NextResponse.json({ error: "Country must be a 2-letter code, e.g. us, id, gb" }, { status: 400 });

  const rows: Row[] = [];
  for (let page = 1; page <= 10; page++) {
    const url = `https://itunes.apple.com/${country}/rss/customerreviews/page=${page}/id=${appId}/sortby=mostrecent/json`;
    let json: { feed?: { entry?: Entry[] } };
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(15000), headers: { "user-agent": "Feedbaq-importer" } });
      if (!r.ok) break;
      json = await r.json();
    } catch {
      break;
    }
    const reviews = (json.feed?.entry ?? []).filter((e) => e["im:rating"]);
    if (reviews.length === 0) break;
    for (const e of reviews) {
      const title = e.title?.label?.trim() ?? "";
      const text = e.content?.label?.trim() ?? "";
      rows.push({ text: title && !text.startsWith(title) ? `${title}. ${text}` : text, rating: parseFloat(e["im:rating"]!.label) });
    }
  }
  if (rows.length === 0)
    return NextResponse.json({ error: "No reviews found. Check the App ID and country (the app must have reviews in that storefront)." }, { status: 404 });
  const out = await insertRows(g.user.workspaceId, "appstore", rows);
  return NextResponse.json({ ...out, source: "appstore" });
}
