import { NextResponse } from "next/server";
import { sql } from "drizzle-orm";
import { randomBytes } from "node:crypto";
import { db, ensureSchema } from "@/db";
import { audit, createSession, hashPassword, isHttps } from "@/lib/auth";
import { createAccount, pendingInvite, signupOpen } from "@/lib/account";
import { baseUrl, dashboardUrl } from "@/lib/mail";
import { fetchProfile, googleConfigured } from "@/lib/google";

export const runtime = "nodejs";

function done(req: Request, path: string) {
  const res = NextResponse.redirect(new URL(path, dashboardUrl(req)));
  res.cookies.set("rp_oauth", "", { path: "/api/auth/google", maxAge: 0, ...(process.env.COOKIE_DOMAIN ? { domain: process.env.COOKIE_DOMAIN } : {}) });
  return res;
}

export async function GET(req: Request) {
  await ensureSchema();
  if (!googleConfigured()) return done(req, "/login?error=google_off");
  const sp = new URL(req.url).searchParams;
  const raw = req.headers.get("cookie")?.split(/;\s*/).find((c) => c.startsWith("rp_oauth="))?.slice(9);
  let saved: { state: string; verifier: string; ref?: string; promo?: string } | null = null;
  try { saved = raw ? JSON.parse(decodeURIComponent(raw)) : null; } catch { saved = null; }
  const code = sp.get("code");
  if (sp.get("error") || !code || !saved || sp.get("state") !== saved.state) return done(req, "/login?error=google_failed");

  const profile = await fetchProfile(baseUrl(req), code, saved.verifier).catch(() => null);
  if (!profile) return done(req, "/login?error=google_failed");

  if (await pendingInvite(profile.email)) return done(req, "/login?error=invite_pending");

  const found = (await db.execute(sql`SELECT id, email_verified FROM app_user WHERE email = ${profile.email}`)).rows[0] as { id: number; email_verified: boolean } | undefined;
  let userId: number | null = found?.id ?? null;
  if (found) {
    // Google proved ownership of this email. If the existing account was never verified, someone else may have registered it
    // with a password they know: replace that password so only the Google owner (or a reset) can get in.
    if (!found.email_verified) {
      await db.execute(sql`UPDATE app_user SET email_verified = true, password_hash = ${await hashPassword(randomBytes(32).toString("hex"))} WHERE id = ${found.id}`);
      await db.execute(sql`DELETE FROM session WHERE user_id = ${found.id}`).catch(() => {});
    }
  } else {
    if (!signupOpen()) return done(req, "/login?error=signup_closed");
    userId = await createAccount({ name: profile.name, email: profile.email, password: randomBytes(32).toString("hex"), verified: true, ref: saved.ref || undefined, promo: saved.promo || undefined });
    if (!userId) return done(req, "/login?error=google_failed");
    await audit(userId, "signup.created", `${profile.email} (google)`);
  }
  await audit(userId, "login.google", profile.email);
  const res = done(req, "/inbox");
  await createSession(userId!, isHttps(req));
  return res;
}
