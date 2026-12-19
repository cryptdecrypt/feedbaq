import { createHash, randomBytes } from "node:crypto";

export const googleConfigured = () => Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
export const b64url = (b: Buffer) => b.toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
export const newVerifier = () => b64url(randomBytes(32));
export const challenge = (v: string) => b64url(createHash("sha256").update(v).digest());
export const redirectUri = (base: string) => `${base}/api/auth/google/callback`;

export function authUrl(base: string, state: string, verifier: string) {
  const q = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID!, redirect_uri: redirectUri(base), response_type: "code", scope: "openid email profile",
    state, code_challenge: challenge(verifier), code_challenge_method: "S256", prompt: "select_account",
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${q}`;
}

export type GoogleProfile = { email: string; name: string };

/** Exchanges the code (server to server, with the PKCE verifier) and reads the profile. Returns null unless Google says the email is verified. */
export async function fetchProfile(base: string, code: string, verifier: string): Promise<GoogleProfile | null> {
  const t = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, signal: AbortSignal.timeout(15_000),
    body: new URLSearchParams({
      code, client_id: process.env.GOOGLE_CLIENT_ID!, client_secret: process.env.GOOGLE_CLIENT_SECRET!,
      redirect_uri: redirectUri(base), grant_type: "authorization_code", code_verifier: verifier,
    }),
  });
  if (!t.ok) return null;
  const { access_token } = (await t.json()) as { access_token?: string };
  if (!access_token) return null;
  const u = await fetch("https://openidconnect.googleapis.com/v1/userinfo", { headers: { Authorization: `Bearer ${access_token}` }, signal: AbortSignal.timeout(15_000) });
  if (!u.ok) return null;
  const p = (await u.json()) as { email?: string; email_verified?: boolean; name?: string };
  if (!p.email || p.email_verified !== true) return null;
  return { email: p.email.toLowerCase(), name: (p.name || p.email.split("@")[0]).slice(0, 60) };
}
