import assert from "node:assert/strict";
import test from "node:test";
import { canAccessTab, formatInr, formatIstDateTime, type StaffRole } from "./studioTypes.ts";

test("canAccessTab enforces SUPER_ADMIN > RM > MODERATOR tab boundaries", () => {
  assert.equal(canAccessTab("SUPER_ADMIN", "MODERATOR"), true);
  assert.equal(canAccessTab("SUPER_ADMIN", "RM"), true);
  assert.equal(canAccessTab("SUPER_ADMIN", "SUPER_ADMIN"), true);

  assert.equal(canAccessTab("RM", "MODERATOR"), true);
  assert.equal(canAccessTab("RM", "RM"), true);
  assert.equal(canAccessTab("RM", "SUPER_ADMIN"), false);

  assert.equal(canAccessTab("MODERATOR", "MODERATOR"), true);
  assert.equal(canAccessTab("MODERATOR", "RM"), false);
  assert.equal(canAccessTab("MODERATOR", "SUPER_ADMIN"), false);

  assert.equal(canAccessTab(undefined as unknown as StaffRole, "MODERATOR"), false);
});

test("formatInr formats Indian rupee amounts safely", () => {
  assert.equal(formatInr(0), "₹0");
  assert.equal(formatInr(251), "₹251");
  assert.equal(formatInr(125000), "₹1,25,000");
  assert.equal(formatInr(null), "₹0");
});

test("formatIstDateTime handles missing or invalid timestamps gracefully", () => {
  assert.equal(formatIstDateTime(null), "—");
  assert.equal(formatIstDateTime("not-a-date"), "—");
  const out = formatIstDateTime("2026-12-20T06:00:00.000Z");
  assert.ok(out.includes("Dec") && out.includes("2026"));
});
