import { NextResponse, type NextRequest } from "next/server";
import { checkCsrf, parseTrustedOrigins } from "./lib/csrf";

/**
 * Runs only for /api/*. Rejects cross-site state-changing requests before they reach a route handler
 * (see lib/csrf.ts).
 */
export function middleware(req: NextRequest) {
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
  return NextResponse.next();
}

export const config = { matcher: ["/api/:path*"] };
