import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { guard, isHttps } from "@/lib/auth";
import { newVerifier } from "@/lib/google";
import { baseUrl } from "@/lib/mail";
import { consentUrl, sheetsEnabled } from "@/lib/sheets";

export const runtime = "nodejs";

export async function GET(req: Request) {
  const g = await guard("admin");
  if ("res" in g) return NextResponse.redirect(new URL("/login", baseUrl(req)));
  if (!sheetsEnabled()) return NextResponse.redirect(new URL("/connectors", baseUrl(req)));
  const state = randomBytes(16).toString("hex"), verifier = newVerifier();
  const res = NextResponse.redirect(consentUrl(baseUrl(req), state, verifier));
  // The workspace is part of the cookie, so a connection cannot land in another account after switching users.
  res.cookies.set("rp_sheets", JSON.stringify({ state, verifier, ws: g.user.workspaceId }), { httpOnly: true, sameSite: "lax", secure: isHttps(req), path: "/api/sheets", maxAge: 600 });
  return res;
}
