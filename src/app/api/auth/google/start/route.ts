import { NextResponse } from "next/server";
import { ensureSchema } from "@/db";
import { baseUrl } from "@/lib/mail";
import { authUrl, googleConfigured, newVerifier } from "@/lib/google";
import { isHttps, rateLimited } from "@/lib/auth";
import { randomBytes } from "node:crypto";

export const runtime = "nodejs";

/** Starts "Sign in with Google": stores state + PKCE verifier (+ optional invite/promo) in a short-lived cookie, then redirects to Google. */
export async function GET(req: Request) {
  await ensureSchema();
  if (!googleConfigured()) return NextResponse.redirect(new URL("/login?error=google_off", baseUrl(req)));
  if (rateLimited(`google|${req.headers.get("x-forwarded-for") ?? "local"}`)) return NextResponse.redirect(new URL("/login?error=rate", baseUrl(req)));
  const sp = new URL(req.url).searchParams;
  const state = randomBytes(16).toString("hex"), verifier = newVerifier();
  const clean = (v: string | null) => (v ?? "").replace(/[^A-Za-z0-9_-]/g, "").slice(0, 40);
  const res = NextResponse.redirect(authUrl(baseUrl(req), state, verifier));
  res.cookies.set("rp_oauth", JSON.stringify({ state, verifier, ref: clean(sp.get("ref")), promo: clean(sp.get("promo")) }), {
    httpOnly: true, sameSite: "lax", secure: isHttps(req), path: "/api/auth/google", maxAge: 600, ...(process.env.COOKIE_DOMAIN ? { domain: process.env.COOKIE_DOMAIN } : {}),
  });
  return res;
}
