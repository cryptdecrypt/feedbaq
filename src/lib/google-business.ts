import { challenge } from "@/lib/google";
import { googleToken } from "@/lib/sheets";
import { googleRow, type GoogleReview } from "@/lib/store-reply";

/**
 * "Sign in with Google" for Google reviews. Hidden until GOOGLE_BUSINESS=on, which is set only after Google approved
 * this project for the Business Profile APIs and the redirect URI below is registered.
 * shortcut: not yet run against the real API (no approval), test with a real profile before switching on.
 */
export const BUSINESS_SCOPE = "https://www.googleapis.com/auth/business.manage";
export const businessEnabled = () => process.env.GOOGLE_BUSINESS === "on" && Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET) && /^[0-9a-f]{64}$/i.test(process.env.SECRETS_KEY ?? "");
export const businessRedirect = (base: string) => `${base}/api/google-business/callback`;

export const businessConsentUrl = (base: string, state: string, verifier: string) => `https://accounts.google.com/o/oauth2/v2/auth?${new URLSearchParams({
  client_id: process.env.GOOGLE_CLIENT_ID!, redirect_uri: businessRedirect(base), response_type: "code", scope: BUSINESS_SCOPE,
  access_type: "offline", prompt: "consent", state, code_challenge: challenge(verifier), code_challenge_method: "S256",
})}`;

export async function businessRefreshToken(base: string, code: string, verifier: string) {
  const t = await googleToken({ code, code_verifier: verifier, grant_type: "authorization_code", redirect_uri: businessRedirect(base) });
  return t?.refresh_token && t.scope?.split(" ").includes(BUSINESS_SCOPE) ? t.refresh_token : null;
}
export const businessAccess = async (refresh: string) => (await googleToken({ refresh_token: refresh, grant_type: "refresh_token" }))?.access_token ?? null;

async function getJson<T>(url: string, token: string): Promise<T | null> {
  const r = await fetch(url, { headers: { authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(25000) });
  return r.ok ? ((await r.json()) as T) : null;
}

/** Every shop the signed-in person manages (first page of each list: 20 accounts, 100 shops). */
export async function businessLocations(token: string) {
  const out: { location: string; title: string }[] = [];
  const a = await getJson<{ accounts?: { name: string }[] }>("https://mybusinessaccountmanagement.googleapis.com/v1/accounts", token);
  for (const acc of a?.accounts ?? []) {
    const l = await getJson<{ locations?: { name: string; title?: string }[] }>(`https://mybusinessbusinessinformation.googleapis.com/v1/${acc.name}/locations?readMask=name,title&pageSize=100`, token);
    for (const x of l?.locations ?? []) out.push({ location: `${acc.name}/${x.name}`, title: x.title ?? "Google reviews" });
  }
  return out;
}

export async function fetchGoogleReviews(location: string, refresh: string) {
  const token = await businessAccess(refresh);
  if (!token) return { ok: false as const, error: "Google no longer accepts this connection. Connect Google reviews again." };
  const j = await getJson<{ reviews?: GoogleReview[] }>(`https://mybusiness.googleapis.com/v4/${location}/reviews?pageSize=50&orderBy=updateTime%20desc`, token);
  return j ? { ok: true as const, rows: (j.reviews ?? []).flatMap((v) => googleRow(v) ?? []) } : { ok: false as const, error: "Google did not return the reviews. Try again in a few minutes." };
}
