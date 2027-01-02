import { NextResponse, type NextRequest } from "next/server";
import { contentSecurityPolicy } from "./lib/csp";
import { checkCsrf, parseTrustedOrigins } from "./lib/csrf";

/**
 * For /api/*: rejects cross-site state-changing requests before they reach a route handler (see lib/csrf.ts).
 * For the pages listed below: a nonce-based Content-Security-Policy (see lib/csp.ts).
 */
export function middleware(req: NextRequest) {
  if (!req.nextUrl.pathname.startsWith("/api/")) return pageWithNonce(req);
  const decision = checkCsrf({
    method: req.method,
    pathname: req.nextUrl.pathname,
    host: req.headers.get("x-forwarded-host") ?? req.headers.get("host"),
    origin: req.headers.get("origin"),
    secFetchSite: req.headers.get("sec-fetch-site"),
    trustedOrigins: parseTrustedOrigins(process.env.CSRF_TRUSTED_ORIGINS),
  });
  if (!decision.allowed) {
    return NextResponse.json({ ok: false, error: "Request blocked.", code: "CSRF_BLOCKED" }, { status: 403 });
  }
  const res = NextResponse.next();
  // API responses can carry personal data chosen by the session cookie; never let a shared cache or the bfcache keep them.
  // Media and the public homepage video have their own, deliberate cache policies and set them in the route.
  const path = req.nextUrl.pathname;
  if (!path.startsWith("/api/media/") && !path.startsWith("/api/health") && path !== "/api/public/showcase-video") {
    res.headers.set("Cache-Control", "private, no-store");
  }
  return res;
}

function pageWithNonce(req: NextRequest) {
  const isProd = process.env.NODE_ENV === "production";
  const nonce = btoa(crypto.randomUUID());
  const csp = contentSecurityPolicy({ isProd, vercelToolbar: !isProd || process.env.VERCEL_ENV === "preview", nonce });
  // Next.js reads the nonce from the request's policy and puts it on its own scripts.
  const headers = new Headers(req.headers);
  headers.set("Content-Security-Policy", csp);
  const res = NextResponse.next({ request: { headers } });
  res.headers.set("Content-Security-Policy", csp);
  return res;
}

// Pages here must be rendered per request: a prerendered page has no nonce and its scripts would be blocked.
export const config = {
  matcher: [
    "/api/:path*",
    "/app",
    "/app/(chat|family|interests|profile|settings|swipe|upgrade)",
    "/app/profile/:id",
    "/studio",
    "/admin",
    "/login",
    "/register",
    "/search",
    "/activate/:token",
  ],
};
