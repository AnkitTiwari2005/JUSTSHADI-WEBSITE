/**
 * Route policy: the single, machine-checked source of truth for "who may call what".
 *
 * Every `route.ts` under src/app MUST be listed here. The test then verifies, from the actual source, that each
 * route enforces what the manifest claims. Adding an endpoint without classifying it — or loosening a guard — fails CI.
 *
 * Access classes (roles in brackets are the only ones the server accepts):
 *   public     – no session needed (must be rate limited if it mutates state, unless it verifies a signature)
 *   member     – any valid session: MEMBER, or PARENT_DELEGATE acting for a primary within granted permissions
 *   staff      – SUPER_ADMIN | RM | MODERATOR
 *   billing    – SUPER_ADMIN | RM
 *   admin      – SUPER_ADMIN only
 *   secret     – machine-to-machine, authenticated by a shared secret / HMAC signature
 */
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { test } from "node:test";

type Access = "public" | "member" | "staff" | "billing" | "admin" | "secret";
type Policy = { access: Access; note?: string };

export const ROUTE_POLICY: Record<string, Policy> = {
  "/.well-known/ai-plugin.json": { access: "public" },
  "/llms.txt": { access: "public" },
  "/llms-full.txt": { access: "public" },
  "/openapi.json": { access: "public" },
  "/api/health": { access: "public", note: "liveness only; leaks no configuration" },

  "/api/auth/register": { access: "public" },
  "/api/auth/login": { access: "public" },
  "/api/auth/logout": { access: "public", note: "idempotent; clears cookies even without a session" },
  "/api/auth/session": { access: "public", note: "returns {user:null} for guests" },
  "/api/auth/otp/send": { access: "public" },
  "/api/auth/otp/verify": { access: "public" },
  "/api/auth/forgot-password": { access: "public" },
  "/api/auth/activate": { access: "public", note: "single-use activation token" },
  "/api/auth/demo-login": { access: "public", note: "hard-disabled unless the staging-demo gate is on" },
  "/api/admin/auth/login": { access: "public", note: "staff-only credential login; rejects non-staff accounts" },
  "/api/admin/auth/otp/send": { access: "public", note: "staff-only OTP dispatch; never exposes otpPreviewCode" },
  "/api/admin/auth/otp/verify": { access: "public", note: "staff-only OTP verify; purpose=admin_login" },
  "/api/lead": { access: "public" },
  "/api/careers/apply": { access: "public" },
  "/api/kundli": { access: "public", note: "pair-with-member mode additionally needs a verified session" },
  "/api/profiles": { access: "public", note: "guests get compact teaser cards only" },
  "/api/consultations/book": { access: "public", note: "guest booking allowed; payment verified by Razorpay signature" },

  "/api/profiles/[id]": { access: "member" },
  "/api/profile/me": { access: "member" },
  "/api/profile/preferences": { access: "member" },
  "/api/profile/stage": { access: "member" },
  "/api/profile/match-dna": { access: "member" },
  "/api/profile/export": { access: "member", note: "account holder only (delegates refused)" },
  "/api/app/interests": { access: "member" },
  "/api/app/chat": { access: "member" },
  "/api/app/family": { access: "member" },
  "/api/app/boost": { access: "member" },
  "/api/app/photo-access": { access: "member" },
  "/api/app/safety": { access: "member" },
  "/api/app/shortlist": { access: "member" },
  "/api/app/swipe": { access: "member" },
  "/api/app/swipe/undo": { access: "member" },
  "/api/kundli/saved": { access: "member" },
  "/api/media/upload": { access: "member" },
  "/api/media/[id]": { access: "member", note: "owner, approved-viewer rules, or staff for ID documents" },
  "/api/mobile/push-token": { access: "member" },
  "/api/billing/create-order": { access: "member" },
  "/api/billing/verify": { access: "member" },
  "/api/billing/status": { access: "public", note: "plans are public; subscription/invoices only appear with a session" },
  "/api/billing/invoice/[id]": { access: "member", note: "owner, or billing staff" },

  "/api/studio/overview": { access: "staff" },
  "/api/studio/audit": { access: "admin", note: "full audit trail viewer + CSV export (Super Admin only)" },
  "/api/studio/moderation": { access: "staff", note: "identity verification actions are billing+" },
  "/api/studio/safety": { access: "staff", note: "suspend is hierarchy-checked; purge is admin only" },
  "/api/studio/billing": { access: "staff", note: "GET billing+; manual_activate billing+ (RM capped); pricing admin only" },
  "/api/studio/cms": { access: "staff", note: "GET staff; POST billing+; destructive/publishing admin only" },
  "/api/studio/leads": { access: "billing" },
  "/api/studio/import": { access: "billing" },
  "/api/studio/intake-queue": { access: "billing", note: "RM & Super Admin biodata queue; 2nd-check toggle & delete admin only" },
  "/api/studio/members": { access: "staff", note: "paginated directory for all staff; edits RM+" },
  "/api/studio/members/[id]": { access: "staff", note: "GOVT_ID & activation gated to RM+; DELETE is Super Admin only; hierarchy enforced" },
  "/api/studio/consultations": { access: "billing", note: "Pandit bookings & saved charts desk for billing/RM+" },
  "/api/studio/team": { access: "admin", note: "SUPER_ADMIN staff roster, invite & revocation desk" },

  "/api/webhooks/razorpay": { access: "secret", note: "HMAC-SHA256 signature + event-id idempotency" },
  "/api/cron/maintenance": { access: "secret", note: "Bearer CRON_SECRET, fails closed" },
};

/** Public mutating routes that legitimately have no per-client rate limit, with the reason. */
const PUBLIC_MUTATION_WITHOUT_RATE_LIMIT: Record<string, string> = {
  "/api/auth/logout": "idempotent cookie clearing, no data written",
};

/** Routes that never touch another principal's data, so family-delegate handling is not applicable. */
const DELEGATE_NA = new Set<string>([
  "/api/auth/logout",
  "/api/mobile/push-token",
  "/api/billing/status",
  "/api/billing/invoice/[id]",
  "/api/billing/create-order",
  "/api/billing/verify",
  "/api/media/[id]",
  "/api/kundli",
  "/api/profile/me", // GET is read-only for self; PATCH uses requireDelegatePermission / forbids delegate explicitly
]);

const APP_DIR = join(import.meta.dirname, "..", "app");

function discover(): Map<string, string> {
  const out = new Map<string, string>();
  const walk = (dir: string) => {
    for (const name of readdirSync(dir)) {
      const full = join(dir, name);
      if (statSync(full).isDirectory()) walk(full);
      else if (name === "route.ts") {
        const rel = "/" + relative(APP_DIR, dir).split(sep).join("/");
        out.set(rel.replace(/\/\([^)]*\)/g, ""), readFileSync(full, "utf8"));
      }
    }
  };
  walk(APP_DIR);
  return out;
}

const routes = discover();
const methodsOf = (src: string) =>
  [...src.matchAll(/export\s+(?:async\s+function|const)\s+(GET|POST|PUT|PATCH|DELETE)\b/g)].map((m) => m[1] as string);
const mutates = (src: string) => methodsOf(src).some((m) => m !== "GET");

test("every route is classified in the policy manifest (and the manifest has no stale entries)", () => {
  const found = [...routes.keys()].sort();
  const declared = Object.keys(ROUTE_POLICY).sort();
  assert.deepEqual(
    found.filter((r) => !declared.includes(r)),
    [],
    "unclassified routes: add them to ROUTE_POLICY"
  );
  assert.deepEqual(
    declared.filter((r) => !found.includes(r)),
    [],
    "stale ROUTE_POLICY entries"
  );
});

test("member routes require a session; staff routes check the role on the server", () => {
  for (const [path, src] of routes) {
    const p = ROUTE_POLICY[path];
    assert.ok(p, path);
    if (p.access === "member") {
      assert.match(src, /getSessionContext\(/, `${path} must resolve the session`);
      assert.match(src, /401/, `${path} must answer 401 to guests`);
    }
    if (p.access === "staff") assert.match(src, /requireStudio\(req,\s*"(staff|billing|admin)"\)|isStaffRole\(|isBillingOrRmRole\(|isSuperAdmin\(/, `${path} must check a staff role`);
    if (p.access === "billing") assert.match(src, /requireStudio\(req,\s*"(billing|admin)"\)|isBillingOrRmRole\(|isSuperAdmin\(/, `${path} must check billing role`);
    if (p.access === "admin") assert.match(src, /requireStudio\(req,\s*"admin"\)|isSuperAdmin\(/, `${path} must check super admin`);
  }
});

test("studio routes: every state-changing handler writes an audit record", () => {
  for (const [path, src] of routes) {
    if (!path.startsWith("/api/studio/") || !mutates(src)) continue;
    assert.match(src, /writeAuditLog(Strict)?\(/, `${path} mutates state without an audit record`);
  }
});

test("studio routes never trust a client-supplied role or actor id", () => {
  for (const [path, src] of routes) {
    if (!path.startsWith("/api/studio/")) continue;
    assert.doesNotMatch(src, /body\.(role|actorId|actorUserId)\b/, `${path} reads an authority field from the request body`);
  }
});

test("public state-changing routes are rate limited (or verify a signature)", () => {
  for (const [path, src] of routes) {
    const p = ROUTE_POLICY[path]!;
    if (p.access !== "public" || !mutates(src)) continue;
    if (PUBLIC_MUTATION_WITHOUT_RATE_LIMIT[path]) continue;
    assert.match(src, /checkRateLimit\(/, `${path} is public, mutates state and has no rate limit`);
  }
});

test("secret-authenticated routes verify in constant time and fail closed", () => {
  for (const path of ["/api/webhooks/razorpay", "/api/cron/maintenance"]) {
    const src = routes.get(path)!;
    assert.match(src, /timingSafe(Hex)?Equal/, `${path} must compare secrets in constant time`);
  }
  assert.match(routes.get("/api/cron/maintenance")!, /CRON_SECRET/);
  assert.match(routes.get("/api/webhooks/razorpay")!, /RAZORPAY_WEBHOOK_SECRET/);
});

test("any route that acts on the effective (primary) user has explicit family-delegate handling", () => {
  for (const [path, src] of routes) {
    if (ROUTE_POLICY[path]!.access !== "member" || DELEGATE_NA.has(path)) continue;
    if (!/effectiveUserId/.test(src) || !mutates(src)) continue;
    assert.match(
      src,
      /forbidDelegate\(|requireDelegatePermission\(|actingAsDelegate/,
      `${path} writes as the effective user but never checks the delegate's permissions`
    );
  }
});

test("routes with an [id] segment validate it before touching the database", () => {
  for (const [path, src] of routes) {
    if (!path.includes("[")) continue;
    assert.match(src, /isUuid\(|UUID_RE|uuid/i, `${path} must validate its path parameter`);
  }
});

test("no route handler exposes raw error objects or stack traces to clients", () => {
  for (const [path, src] of routes) {
    assert.doesNotMatch(src, /\.stack\b/, `${path} must not return stack traces`);
    assert.doesNotMatch(src, /error:\s*err\b(?!\w)/, `${path} must not return a raw error object`);
  }
});

test("every route handler is wrapped in safeRoute so a failure is always well-formed JSON", () => {
  for (const [path, src] of routes) {
    for (const m of methodsOf(src)) {
      assert.match(src, new RegExp(`export\\s+const\\s+${m}\\s*=\\s*safeRoute\\(`), `${path} ${m} must be exported through safeRoute(...)`);
    }
  }
});

test("studio routes never write audit rows with the swallow-errors helper", () => {
  for (const [path, src] of routes) {
    if (!path.startsWith("/api/studio/")) continue;
    assert.doesNotMatch(src, /\bwriteAuditLog\(/, `${path} must use writeAuditLogStrict (an admin action must never go unlogged)`);
  }
});
