import { NextResponse } from "next/server";
import { z } from "zod";
import { ensureSchema } from "@/db";
import { audit, createSession, isHttps, rateLimited } from "@/lib/auth";
import { createAccount, issueToken, signupOpen } from "@/lib/account";
import { dashboardUrl, mailConfigured, sendMail } from "@/lib/mail";
import { HOSTED } from "@/lib/plans";

export const runtime = "nodejs";
const Body = z.object({
  name: z.string().trim().min(1).max(60), email: z.string().trim().toLowerCase().email().max(120),
  password: z.string().min(10).max(200), workspace: z.string().trim().max(60).optional(),
  ref: z.string().trim().max(40).optional(), promo: z.string().trim().max(40).optional(), src: z.string().trim().max(80).optional(),
});

/** Public sign-up: creates a new workspace with its admin. Needs ALLOW_SIGNUP=true. */
export async function POST(req: Request) {
  await ensureSchema();
  if (!signupOpen()) return NextResponse.json({ error: "Sign-up is not open" }, { status: 403 });
  const origin = req.headers.get("origin");
  if (origin && new URL(origin).host !== req.headers.get("host")) return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  if (rateLimited(`signup|${req.headers.get("x-forwarded-for") ?? "local"}`)) return NextResponse.json({ error: "Too many attempts, try again later" }, { status: 429 });
  const p = Body.safeParse(await req.json().catch(() => null));
  if (!p.success) return NextResponse.json({ error: "Enter a name, a valid email, and a password of at least 10 characters" }, { status: 400 });
  const needVerify = HOSTED && mailConfigured;
  const id = await createAccount({ ...p.data, verified: !needVerify });
  if (!id) return NextResponse.json({ error: "Could not create the account. If you already registered, sign in instead." }, { status: 409 });
  await audit(id, "signup.created", p.data.email);
  if (needVerify) {
    const t = await issueToken(id, "verify", 48);
    await sendMail(p.data.email, "Confirm your email for Feedbaq", `Welcome to Feedbaq.\n\nConfirm your email to activate your account:\n${dashboardUrl(req)}/verify?token=${t}\n\nThe link is valid for 48 hours.`);
    return NextResponse.json({ ok: true, verify: true });
  }
  await createSession(id, isHttps(req));
  return NextResponse.json({ ok: true });
}
