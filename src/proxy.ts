import { NextResponse, type NextRequest } from "next/server";
import { PRODUCTS, productOfHost, productRedirect } from "@/lib/products";

/**
 * Optional split between the marketing site (feedbaq.my.id) and the signed-in app (app.feedbaq.my.id).
 * Inactive unless both MARKETING_HOST and APP_HOST are set, so self-hosted installs keep one origin.
 */
const MARKETING = process.env.MARKETING_HOST;
const APP = process.env.APP_HOST;
/** Optional operator dashboard on its own host (ops.feedbaq.my.id). */
const OPS = process.env.OPS_HOST;
/** Optional: one subdomain per product (echora.<root>, kasora.<root>, crewora.<root>). */
const ROOT = process.env.PRODUCT_ROOT ?? "";
const ON_OPS = ["/ops", "/api/ops", "/api/auth/me", "/api/health", "/_next", "/favicon", "/icon"];

const PUBLIC_ON_MARKETING = ["/", "/docs", "/pro", "/tools", "/legal", "/api/health", "/api/auth/google", "/api/auth/me", "/api/billing", "/api/assistant", "/checkout", "/api/paddle/webhook", "/api/midtrans/webhook", "/api/v1", "/_next", "/favicon", "/icon", "/robots", "/sitemap", "/opengraph", "/twitter"];
const isPublic = (p: string) => PUBLIC_ON_MARKETING.some((x) => (x === "/" ? p === "/" : p === x || p.startsWith(x)));

export function proxy(req: NextRequest) {
  const host = (req.headers.get("host") ?? "").toLowerCase().split(":")[0];
  const { pathname, search } = req.nextUrl;
  const proto = req.headers.get("x-forwarded-proto") ?? "https";
  if (OPS) {
    const opsPath = pathname === "/ops" || pathname.startsWith("/ops/");
    if (host === OPS) {
      if (pathname === "/robots.txt") return new NextResponse("User-agent: *\nDisallow: /\n", { headers: { "content-type": "text/plain" } });
      if (!ON_OPS.some((x) => pathname === x || pathname.startsWith(x))) return NextResponse.redirect(`${proto}://${OPS}/ops`, 307);
      const res = NextResponse.next();
      res.headers.set("x-robots-tag", "noindex, nofollow");
      return res;
    }
    if (opsPath) return NextResponse.redirect(`${proto}://${OPS}${pathname}${search}`, 307);
  }
  if (!MARKETING || !APP) return NextResponse.next();
  const moved = productRedirect(host, pathname, ROOT, APP);
  if (moved) return NextResponse.redirect(`${proto}://${moved}${pathname}${search}`, 307);
  const product = ROOT && host.endsWith(`.${ROOT}`) ? productOfHost(host) : null;
  if (product) {
    if (pathname === "/robots.txt") return new NextResponse("User-agent: *\nDisallow: /\n", { headers: { "content-type": "text/plain" } });
    if (pathname === "/") return NextResponse.redirect(`${proto}://${host}${PRODUCTS[product].start}`, 307);
    if (["/pro", "/tools"].some((x) => pathname.startsWith(x))) return NextResponse.redirect(`${proto}://${MARKETING}${pathname}${search}`, 307);
    const res = NextResponse.next();
    res.headers.set("x-robots-tag", "noindex, nofollow");
    return res;
  }
  // The signed-in app is never indexed.
  if (host === APP && pathname === "/robots.txt") return new NextResponse("User-agent: *\nDisallow: /\n", { headers: { "content-type": "text/plain" } });
  if (host === MARKETING && !isPublic(pathname) && !pathname.includes(".")) return NextResponse.redirect(`${proto}://${APP}${pathname}${search}`, 307);
  // On the app host, the landing page is replaced by the app's own entry point.
  if (host === APP && pathname === "/") return NextResponse.redirect(`${proto}://${APP}/home`, 307);
  if (host === APP && ["/pro", "/tools"].some((x) => pathname.startsWith(x))) return NextResponse.redirect(`${proto}://${MARKETING}${pathname}${search}`, 307);
  const res = NextResponse.next();
  if (host === APP) res.headers.set("x-robots-tag", "noindex, nofollow");
  return res;
}

export const config = { matcher: ["/((?!_next/static|_next/image).*)"] };
