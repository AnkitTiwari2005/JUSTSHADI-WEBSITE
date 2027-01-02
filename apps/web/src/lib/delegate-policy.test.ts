/**
 * What a family delegate may do, route by route and method by method.
 *
 * A delegate acts as `ctx.effectiveUserId` (the member), so every handler that changes something has to decide what a
 * delegate may do with it. This table is that decision. A new signed-in write route, or a new method on an old one,
 * fails here until it is added with a rule.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { ROUTE_POLICY } from "./route-policy.ts";

type Rule =
  | { only: "account holder" }
  | { needs: "canShortlist" | "canChat" | "canRespondInterest" | "canEditProfile" }
  | { open: string };

const owner: Rule = { only: "account holder" };

const DELEGATE_RULES: Record<string, Rule> = {
  "POST /api/app/boost": owner,
  "POST /api/app/photo-access": owner,
  "PATCH /api/app/photo-access": owner,
  "DELETE /api/app/safety": owner,
  "GET /api/app/safety": owner,
  "DELETE /api/app/family": owner,
  "PATCH /api/app/family": owner,
  "POST /api/kundli/saved": owner,
  "PATCH /api/kundli/saved": owner,
  "DELETE /api/kundli/saved": owner,
  "POST /api/media/upload": owner,
  "DELETE /api/media/[id]": owner,
  "POST /api/profile/match-dna": owner,
  "GET /api/profile/export": owner,
  "POST /api/billing/create-order": owner,
  "POST /api/mobile/iap/verify": owner,

  "POST /api/app/shortlist": { needs: "canShortlist" },
  "POST /api/app/family-reviews": { needs: "canShortlist" },
  "DELETE /api/app/family-reviews": { needs: "canShortlist" },
  "POST /api/app/swipe": { needs: "canShortlist" },
  "POST /api/app/swipe/undo": { needs: "canRespondInterest" },
  "POST /api/app/interests": { needs: "canRespondInterest" },
  "PATCH /api/app/interests": { needs: "canRespondInterest" },
  "GET /api/app/chat": { needs: "canChat" },
  "POST /api/app/chat": { needs: "canChat" },
  "PATCH /api/app/chat": { needs: "canChat" },
  "PATCH /api/profile/me": { needs: "canEditProfile" },
  "PATCH /api/profile/preferences": { needs: "canEditProfile" },
  "POST /api/profile/stage": { needs: "canEditProfile" },

  "POST /api/app/family": { open: "switching into a profile; inviting is refused inside the handler" },
  "POST /api/app/safety": { open: "a delegate may report; blocking is refused inside the handler" },
  "POST /api/mobile/push-token": { open: "registers the signed-in person's own device" },
  "DELETE /api/mobile/push-token": { open: "unregisters the signed-in person's own device" },
  "POST /api/billing/verify": { open: "completes a payment already made, so a paid order is never stranded" },
};

const APP_DIR = join(import.meta.dirname, "..", "app");
const source = (route: string) =>
  readFileSync(join(APP_DIR, ...route.slice(1).split("/"), "route.ts"), "utf8").replaceAll("\r\n", "\n");

/** The text of one handler, from its declaration to the closing brace in the first column. */
function handler(route: string, method: string): string {
  const src = source(route);
  const start = src.indexOf(`async function handle${method}(`);
  assert.notEqual(start, -1, `${method} ${route}: handler handle${method} not found`);
  return src.slice(start, src.indexOf("\n}\n", start) + 3);
}

test("every signed-in write has a family-delegate rule", () => {
  const missing: string[] = [];
  for (const [route, policy] of Object.entries(ROUTE_POLICY)) {
    if (policy.access !== "member") continue;
    for (const m of source(route).matchAll(/export const (POST|PUT|PATCH|DELETE)\b/g)) {
      if (!DELEGATE_RULES[`${m[1]} ${route}`]) missing.push(`${m[1]} ${route}`);
    }
  }
  assert.deepEqual(missing, []);
});

test("each handler enforces its rule", () => {
  for (const [key, rule] of Object.entries(DELEGATE_RULES)) {
    const [method, route] = key.split(" ") as [string, string];
    const body = handler(route, method);
    if ("only" in rule) assert.match(body, /forbidDelegate\(|if \(ctx\.actingAsDelegate\)|isOwner && ctx\.actingAsDelegate/, `${key} must refuse delegates`);
    if ("needs" in rule) {
      assert.match(body, new RegExp(`permissions\\.${rule.needs}|requireDelegatePermission\\(ctx, "${rule.needs}"\\)`), `${key} must check ${rule.needs}`);
    }
  }
});

test("privacy, pause and employer visibility stay with the account holder even for an editing delegate", () => {
  const patch = handler("/api/profile/me", "PATCH");
  const ownerOnly = patch.indexOf("Only the account holder can change privacy settings or pause the profile.");
  const editing = patch.indexOf('requireDelegatePermission(ctx, "canEditProfile")');
  assert.ok(ownerOnly > 0 && ownerOnly < editing, "the owner-only check must run before the edit permission");
  for (const field of [
    'body.action === "pause_toggle"',
    "body.hideEmployerPublicly",
    "body.photoVisibility",
    "body.contactVisibility",
    "body.notifyViews",
    "body.notifyInterestsMessages",
  ]) {
    assert.ok(patch.slice(0, ownerOnly).includes(field), `${field} must be part of the owner-only check`);
  }
});

test("editing is off unless the member ticks it", () => {
  assert.match(handler("/api/app/family", "POST"), /canEditProfile: body\.permissions\?\.canEditProfile === true/);
});

test("a public route a delegate can call does not act under the member for bookings or receipts", () => {
  assert.doesNotMatch(handler("/api/consultations/book", "POST"), /effectiveUserId/);
  assert.match(handler("/api/billing/status", "GET"), /sub && ctx\.actingAsDelegate \? \{ planCode/);
});
