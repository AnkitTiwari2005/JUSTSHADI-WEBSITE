/**
 * Cross-site request forgery defence for cookie-authenticated JSON endpoints.
 *
 * Session cookies are SameSite=Lax, which already blocks cross-site POSTs in current browsers. This adds a second,
 * independent layer (OWASP "Fetch Metadata" + Origin verification) so a mistake in one layer is not a breach:
 *
 *  - Safe methods (GET/HEAD/OPTIONS) are never blocked.
 *  - A request carrying `Sec-Fetch-Site: cross-site|same-site` is refused unless its Origin is explicitly trusted.
 *  - A request carrying an `Origin` header that does not match the host being served (or a trusted origin) is refused.
 *  - Requests with neither header (native mobile apps, curl, server-to-server webhooks) are allowed here; they cannot
 *    be driven by a victim's browser, and they authenticate with a bearer token or a signature instead of a cookie.
 */

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

/** Server-to-server callbacks that authenticate with their own signature and never carry browser cookies. */
export const CSRF_EXEMPT_PATHS: readonly string[] = ["/api/webhooks/razorpay"];

export type CsrfInput = {
  method: string;
  pathname: string;
  /** Host the request was addressed to (Host / X-Forwarded-Host). */
  host: string | null;
  origin: string | null;
  secFetchSite: string | null;
  /** Extra origins that may call the API from a browser (comma separated list in CSRF_TRUSTED_ORIGINS). */
  trustedOrigins?: readonly string[];
};

export type CsrfDecision = { allowed: true } | { allowed: false; reason: string };

function originHost(origin: string): string | null {
  try {
    return new URL(origin).host.toLowerCase();
  } catch {
    return null;
  }
}

export function parseTrustedOrigins(raw: string | undefined | null): string[] {
  return (raw ?? "")
    .split(",")
    .map((s) => s.trim().replace(/\/+$/, "").toLowerCase())
    .filter(Boolean);
}

export function checkCsrf(input: CsrfInput): CsrfDecision {
  if (SAFE_METHODS.has(input.method.toUpperCase())) return { allowed: true };
  if (!input.pathname.startsWith("/api/")) return { allowed: true };
  if (CSRF_EXEMPT_PATHS.includes(input.pathname)) return { allowed: true };

  const trusted = (input.trustedOrigins ?? []).map((o) => o.toLowerCase());
  const origin = input.origin?.trim() || null;
  const trustedOrigin = origin ? trusted.includes(origin.replace(/\/+$/, "").toLowerCase()) : false;
  if (trustedOrigin) return { allowed: true };

  const site = input.secFetchSite?.toLowerCase() ?? null;
  if (site === "cross-site" || site === "same-site") {
    return { allowed: false, reason: `Cross-site request blocked (Sec-Fetch-Site: ${site}).` };
  }

  if (origin) {
    // "null" is sent by sandboxed iframes, file:// pages and some redirects: never legitimate for this API.
    const oHost = origin === "null" ? null : originHost(origin);
    const host = input.host?.toLowerCase() ?? null;
    if (!oHost || !host || oHost !== host) {
      return { allowed: false, reason: "Origin does not match this site." };
    }
  }
  return { allowed: true };
}
