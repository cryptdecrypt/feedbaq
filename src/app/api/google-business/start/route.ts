import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { guard, isHttps } from "@/lib/auth";
import { newVerifier } from "@/lib/google";
import { businessConsentUrl, businessEnabled } from "@/lib/google-business";
import { baseUrl } from "@/lib/mail";

export const runtime = "nodejs";

export async function GET(req: Request) {
  const g = await guard("admin");
  if ("res" in g) return NextResponse.redirect(new URL("/login", baseUrl(req)));
  if (!businessEnabled()) return NextResponse.redirect(new URL("/connectors", baseUrl(req)));
  const state = randomBytes(16).toString("hex"), verifier = newVerifier();
  const res = NextResponse.redirect(businessConsentUrl(baseUrl(req), state, verifier));
  // The workspace is part of the cookie, so a connection cannot land in another account after switching users.
  res.cookies.set("rp_gbp", JSON.stringify({ state, verifier, ws: g.user.workspaceId }), { httpOnly: true, sameSite: "lax", secure: isHttps(req), path: "/api/google-business", maxAge: 600 });
  return res;
}
