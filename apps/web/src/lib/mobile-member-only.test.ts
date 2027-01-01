/** Verifies server-side member-only exclusions for mobile clients. */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { ROUTE_POLICY } from "./route-policy.ts";

const APP_DIR = join(import.meta.dirname, "..", "app");
const readRoute = (route: string) =>
  readFileSync(join(APP_DIR, ...route.slice(1).split("/"), "route.ts"), "utf8");

test("member auth endpoints reject staff with STAFF_PORTAL_REQUIRED", () => {
  for (const route of ["/api/auth/login", "/api/auth/otp/verify"]) {
    const src = readRoute(route);
    assert.match(src, /isStaffRole\(/, `${route} must check isStaffRole`);
    assert.match(src, /STAFF_PORTAL_REQUIRED/, `${route} must emit STAFF_PORTAL_REQUIRED`);
  }
  const activate = readRoute("/api/auth/activate");
  assert.match(activate, /wantsBodyToken\(req\)[\s\S]*isStaffRole/, "/api/auth/activate must reject mobile staff activation");
  const session = readRoute("/api/auth/session");
  assert.match(session, /wantsBodyToken\(req\)\s*&&\s*isStaffRole\(/, "/api/auth/session must reject mobile staff sessions");
});

test("all member portal routes reject staff accounts", () => {
  const STAFF_ALLOWED_MEDIA = new Set(["/api/media/[id]", "/api/billing/invoice/[id]", "/api/billing/status"]);
  for (const [route, policy] of Object.entries(ROUTE_POLICY)) {
    if (policy.access !== "member" || STAFF_ALLOWED_MEDIA.has(route)) continue;
    const src = readRoute(route);
    assert.match(src, /forbidStaff\(/, `${route} must enforce forbidStaff(ctx)`);
  }
});
