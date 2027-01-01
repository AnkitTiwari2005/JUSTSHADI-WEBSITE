/** Checks every route against the manifest in ./route-policy.ts. */
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { test } from "node:test";

import { ROUTE_POLICY } from "./route-policy.ts";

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
  "/api/profile/me", // GET is read-only; PATCH is checked action by action in delegate-policy.test.ts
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
    assert.match(src, /check(Shared)?RateLimit\(/, `${path} is public, mutates state and has no rate limit`);
  }
});

test("secret-authenticated routes verify in constant time and fail closed", () => {
  for (const path of ["/api/webhooks/razorpay", "/api/webhooks/app-store", "/api/webhooks/play-billing", "/api/cron/maintenance"]) {
    const src = routes.get(path)!;
    assert.match(src, /timingSafe(Hex)?Equal/, `${path} must compare secrets in constant time`);
  }
  assert.match(routes.get("/api/cron/maintenance")!, /CRON_SECRET/);
  assert.match(routes.get("/api/webhooks/razorpay")!, /RAZORPAY_WEBHOOK_SECRET/);
  assert.match(routes.get("/api/webhooks/app-store")!, /APP_STORE_WEBHOOK_SECRET/);
  assert.match(routes.get("/api/webhooks/play-billing")!, /PLAY_BILLING_WEBHOOK_SECRET/);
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
