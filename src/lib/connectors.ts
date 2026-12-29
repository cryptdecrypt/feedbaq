import { createSign, createPrivateKey, sign as cryptoSign } from "node:crypto";
import type { Row } from "@/lib/importer";
import { safeGet } from "@/lib/safefetch";

/**
 * Connectors that use credentials the customer creates on the platform itself (no partner approval needed on our side).
 * They only appear in the app when listed in CONNECTORS_ENABLED, which is set after a connector passed a test with a real account.
 */
export type ConnectorType = "appstore_connect" | "google_play" | "trustpilot" | "woocommerce";
export const CONNECTORS: ConnectorType[] = ["appstore_connect", "google_play", "trustpilot", "woocommerce"];
export const enabledConnectors = (): ConnectorType[] =>
  (process.env.CONNECTORS_ENABLED ?? "").split(",").map((s) => s.trim()).filter((s): s is ConnectorType => (CONNECTORS as string[]).includes(s));

/** Connectors a given user may see: the enabled ones, plus every connector as "beta" for the owner accounts in CONNECTORS_PREVIEW_EMAILS. */
export function connectorAccess(email: string): { live: ConnectorType[]; beta: ConnectorType[] } {
  const live = enabledConnectors();
  const preview = (process.env.CONNECTORS_PREVIEW_EMAILS ?? "").toLowerCase().split(",").map((s) => s.trim()).filter(Boolean).includes(email.toLowerCase());
  return { live, beta: preview ? CONNECTORS.filter((c) => !live.includes(c)) : [] };
}

type Res<T> = { ok: true; rows: T[] } | { ok: false; error: string };
const b64u = (b: Buffer | string) => Buffer.from(b).toString("base64url");
const get = (url: string, headers: Record<string, string>) => fetch(url, { headers, signal: AbortSignal.timeout(25000) });

// ---- Apple: App Store Connect API (customer reviews), ES256 JWT from the customer's .p8 key
export type AppleCreds = { issuerId: string; keyId: string; privateKey: string };
export function appleToken(c: AppleCreds) {
  const head = b64u(JSON.stringify({ alg: "ES256", kid: c.keyId, typ: "JWT" }));
  const now = Math.floor(Date.now() / 1000);
  const body = b64u(JSON.stringify({ iss: c.issuerId, iat: now, exp: now + 600, aud: "appstoreconnect-v1" }));
  const sig = cryptoSign("sha256", Buffer.from(`${head}.${body}`), { key: createPrivateKey(c.privateKey), dsaEncoding: "ieee-p1363" });
  return `${head}.${body}.${b64u(sig)}`;
}
export async function fetchAppleReviews(appId: string, c: AppleCreds): Promise<Res<Row>> {
  let token: string;
  try { token = appleToken(c); } catch { return { ok: false, error: "The private key (.p8) could not be read." }; }
  const r = await get(`https://api.appstoreconnect.apple.com/v1/apps/${encodeURIComponent(appId)}/customerReviews?limit=200&sort=-createdDate`, { authorization: `Bearer ${token}` });
  if (r.status === 401 || r.status === 403) return { ok: false, error: "Apple rejected the API key. Check the Issuer ID, Key ID and that the key has the Customer Support or Admin role." };
  if (r.status === 404) return { ok: false, error: "App not found. Check the numeric App ID." };
  if (!r.ok) return { ok: false, error: `App Store Connect returned HTTP ${r.status}.` };
  const j = (await r.json()) as { data?: { id?: string; attributes: { rating?: number; title?: string; body?: string; createdDate?: string } }[] };
  return { ok: true, rows: (j.data ?? []).map((d) => {
    const a = d.attributes, title = (a.title ?? "").trim(), body = (a.body ?? "").trim();
    return { text: title && body ? `${title}. ${body}` : body || title, rating: a.rating ?? null, createdAt: a.createdDate ? new Date(a.createdDate) : null, extId: d.id };
  }).filter((x) => x.text) };
}

// ---- Google Play: Android Publisher API (reviews of the last 7 days), service account JWT (RS256)
export type PlayCreds = { client_email: string; private_key: string };
export async function playToken(c: PlayCreds): Promise<{ ok: true; access: string } | { ok: false; error: string }> {
  const now = Math.floor(Date.now() / 1000);
  const head = b64u(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const body = b64u(JSON.stringify({ iss: c.client_email, scope: "https://www.googleapis.com/auth/androidpublisher", aud: "https://oauth2.googleapis.com/token", iat: now, exp: now + 3000 }));
  let jwt: string;
  try { const s = createSign("RSA-SHA256"); s.update(`${head}.${body}`); jwt = `${head}.${body}.${b64u(s.sign(c.private_key))}`; }
  catch { return { ok: false, error: "The service account key could not be read." }; }
  const t = await fetch("https://oauth2.googleapis.com/token", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: jwt }), signal: AbortSignal.timeout(25000) });
  if (!t.ok) return { ok: false, error: "Google rejected the service account key." };
  const access = ((await t.json()) as { access_token?: string }).access_token;
  if (!access) return { ok: false, error: "Google did not return an access token." };
  return { ok: true, access };
}
export async function fetchPlayReviews(packageName: string, c: PlayCreds): Promise<Res<Row>> {
  const t = await playToken(c);
  if (!t.ok) return t;
  const access = t.access;
  const r = await get(`https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${encodeURIComponent(packageName)}/reviews?maxResults=100`, { authorization: `Bearer ${access}` });
  if (r.status === 401 || r.status === 403) return { ok: false, error: "The service account has no access to this app. In Play Console, invite its email under Users and permissions with the 'Reply to reviews' permission." };
  if (r.status === 404) return { ok: false, error: "App not found. Check the package name." };
  if (!r.ok) return { ok: false, error: `Google Play returned HTTP ${r.status}.` };
  const j = (await r.json()) as { reviews?: { reviewId?: string; comments?: { userComment?: { text?: string; starRating?: number; lastModified?: { seconds?: string } } }[] }[] };
  return { ok: true, rows: (j.reviews ?? []).flatMap((rv) => {
    const u = rv.comments?.find((c) => c.userComment)?.userComment;
    const text = (u?.text ?? "").replace(/\t/g, " ").trim();
    return u && text ? [{ text, rating: u.starRating ?? null, createdAt: u.lastModified?.seconds ? new Date(Number(u.lastModified.seconds) * 1000) : null, extId: rv.reviewId }] : [];
  }) };
}

// ---- Trustpilot: public Business Units reviews API with the customer's API key
export async function fetchTrustpilotReviews(businessUnitId: string, apiKey: string): Promise<Res<Row>> {
  const r = await get(`https://api.trustpilot.com/v1/business-units/${encodeURIComponent(businessUnitId)}/reviews?perPage=100&orderBy=createdat.desc`, { apikey: apiKey });
  if (r.status === 401 || r.status === 403) return { ok: false, error: "Trustpilot rejected the API key." };
  if (r.status === 404) return { ok: false, error: "Business unit not found. Check the Business Unit ID." };
  if (!r.ok) return { ok: false, error: `Trustpilot returned HTTP ${r.status}.` };
  const j = (await r.json()) as { reviews?: { title?: string; text?: string; stars?: number; createdAt?: string }[] };
  return { ok: true, rows: (j.reviews ?? []).map((x) => {
    const title = (x.title ?? "").trim(), body = (x.text ?? "").trim();
    return { text: title && body ? `${title}. ${body}` : body || title, rating: x.stars ?? null, createdAt: x.createdAt ? new Date(x.createdAt) : null };
  }).filter((x) => x.text) };
}

// ---- WooCommerce: product reviews from the customer's own store with a read-only REST API key
export type WooCreds = { key: string; secret: string };
const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', nbsp: " ", hellip: "…" };
/** WooCommerce returns the review as HTML. */
const plainText = (html: string) => html.replace(/<[^>]*>/g, " ")
  .replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e: string) => {
    if (e[0] !== "#") return ENTITIES[e.toLowerCase()] ?? m;
    const n = e[1].toLowerCase() === "x" ? parseInt(e.slice(2), 16) : Number(e.slice(1));
    return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : m;
  })
  .replace(/\s+/g, " ").trim();
/** Reviewer names and email addresses in the response are dropped: only text, rating and date are kept. */
export async function fetchWooReviews(storeUrl: string, c: WooCreds): Promise<Res<Row>> {
  if (!storeUrl.startsWith("https://")) return { ok: false, error: "The store address must start with https://" };
  const g = await safeGet(`${storeUrl.replace(/\/+$/, "")}/wp-json/wc/v3/products/reviews?per_page=100`, 5_000_000, `Basic ${Buffer.from(`${c.key}:${c.secret}`).toString("base64")}`);
  if (!g.ok) {
    if (g.status === 401 || g.status === 403) return { ok: false, error: "The store rejected the API key. Create a key with Read permission under WooCommerce, Settings, Advanced, REST API." };
    if (g.status === 404) return { ok: false, error: "No WooCommerce API at that address. Check the store address and that permalinks are not set to Plain." };
    return { ok: false, error: g.status ? `The store answered with status ${g.status}.` : g.error.replace("link", "store address") };
  }
  let j: unknown;
  try { j = JSON.parse(g.text); } catch { j = null; }
  if (!Array.isArray(j)) return { ok: false, error: "That address did not return WooCommerce reviews." };
  return { ok: true, rows: (j as { review?: string; rating?: number; date_created_gmt?: string }[]).map((x) => ({
    text: plainText(String(x.review ?? "")), rating: x.rating || null, createdAt: x.date_created_gmt ? new Date(`${x.date_created_gmt}Z`) : null,
  })).filter((x) => x.text) };
}
