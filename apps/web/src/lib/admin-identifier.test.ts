import assert from "node:assert/strict";
import test from "node:test";
import { adminOtpTargetKey, formatStaffRoleLabel, parseStaffIdentifier } from "./admin-identifier.ts";

test("parseStaffIdentifier accepts staff email, JS-STAFF-* codes, and 10-digit Indian mobiles", () => {
  assert.deepEqual(parseStaffIdentifier("  Studio@JustShadi.IN "), {
    kind: "email",
    normalized: "studio@justshadi.in",
  });
  assert.deepEqual(parseStaffIdentifier("js-staff-01"), {
    kind: "code",
    normalized: "JS-STAFF-01",
  });
  assert.deepEqual(parseStaffIdentifier("JS-STF-9F1A"), {
    kind: "code",
    normalized: "JS-STF-9F1A",
  });
  assert.deepEqual(parseStaffIdentifier("+91 92502 31375"), {
    kind: "mobile",
    normalized: "9250231375",
  });
});

test("parseStaffIdentifier rejects blank, oversized, malformed emails, and invalid phone numbers", () => {
  assert.equal(parseStaffIdentifier(""), null);
  assert.equal(parseStaffIdentifier("   "), null);
  assert.equal(parseStaffIdentifier("not-an-id"), null);
  assert.equal(parseStaffIdentifier("bad@@email.com"), null);
  assert.equal(parseStaffIdentifier("12345"), null);
  assert.equal(parseStaffIdentifier(`${"a".repeat(155)}@x.com`), null);
});

test("adminOtpTargetKey isolates staff challenges from plain member phone numbers", () => {
  assert.equal(adminOtpTargetKey("user-uuid-1"), "admin:user-uuid-1");
  assert.equal(formatStaffRoleLabel("SUPER_ADMIN"), "Rohini Super Admin");
  assert.equal(formatStaffRoleLabel("RM"), "Relationship Manager");
  assert.equal(formatStaffRoleLabel("MODERATOR"), "Studio Moderator");
});
