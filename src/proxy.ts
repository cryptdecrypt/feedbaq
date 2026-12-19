import { NextResponse, type NextRequest } from "next/server";

/**
 * Optional split between the marketing site (feedbaq.my.id) and the signed-in app (app.feedbaq.my.id).
 * Inactive unless both MARKETING_HOST and APP_HOST are set, so self-hosted installs keep one origin.
 */
const MARKETING = process.env.MARKETING_HOST;
const APP = process.env.APP_HOST;

const PUBLIC_ON_MARKETING = ["/", "/pro", "/benchmark", "/legal", "/api/health", "/api/auth/google", "/api/auth/me", "/api/billing", "/checkout", "/api/paddle/webhook", "/api/v1", "/_next", "/favicon", "/icon", "/robots", "/sitemap", "/opengraph", "/twitter"];
const isPublic = (p: string) => PUBLIC_ON_MARKETING.some((x) => (x === "/" ? p === "/" : p === x || p.startsWith(x)));

export function proxy(req: NextRequest) {
  if (!MARKETING || !APP) return NextResponse.next();
  const host = (req.headers.get("host") ?? "").toLowerCase().split(":")[0];
  const { pathname, search } = req.nextUrl;
  const proto = req.headers.get("x-forwarded-proto") ?? "https";
  // The signed-in app is never indexed.
  if (host === APP && pathname === "/robots.txt") return new NextResponse("User-agent: *\nDisallow: /\n", { headers: { "content-type": "text/plain" } });
  if (host === MARKETING && !isPublic(pathname) && !pathname.includes(".")) return NextResponse.redirect(`${proto}://${APP}${pathname}${search}`, 307);
  // On the app host, the landing page is replaced by the app's own entry point.
  if (host === APP && pathname === "/") return NextResponse.redirect(`${proto}://${APP}/inbox`, 307);
  if (host === APP && ["/pro", "/benchmark"].some((x) => pathname.startsWith(x))) return NextResponse.redirect(`${proto}://${MARKETING}${pathname}${search}`, 307);
  const res = NextResponse.next();
  if (host === APP) res.headers.set("x-robots-tag", "noindex, nofollow");
  return res;
}

export const config = { matcher: ["/((?!_next/static|_next/image).*)"] };
