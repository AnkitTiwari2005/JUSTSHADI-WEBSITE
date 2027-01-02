import assert from "node:assert/strict";
import test from "node:test";
import {
  isValidIsoDate,
  normalizeIndianMobile,
  parseIsoDate,
  passwordStrengthIssue,
  safeRedirectPath,
} from "./validation.ts";
import { Stage0RegisterSchema, computeAgeFromDob, LeadEnquirySchema } from "../schemas/onboarding.ts";

test("parseIsoDate rejects impossible calendar dates that JS Date silently rolls over", () => {
  for (const bad of ["2000-02-30", "2001-02-29", "2000-13-01", "2000-00-10", "2000-04-31", "1899-12-31", "2101-01-01", "2000-1-1", "garbage"]) {
    assert.equal(isValidIsoDate(bad), false, bad);
  }
  for (const good of ["2000-02-29", "1996-02-29", "2001-02-28", "1998-12-31"]) {
    assert.deepEqual(parseIsoDate(good) !== null, true, good);
  }
  assert.equal(isValidIsoDate("1900-02-29"), false, "1900 is not a leap year");
  assert.equal(isValidIsoDate("2000-02-29"), true, "2000 is a leap year");
});

test("normalizeIndianMobile keeps valid numbers that merely start with 91", () => {
  assert.equal(normalizeIndianMobile("9198765432"), "9198765432");
  assert.equal(normalizeIndianMobile("+91 98765 43210"), "9876543210");
  assert.equal(normalizeIndianMobile("919876543210"), "9876543210");
  assert.equal(normalizeIndianMobile("09876543210"), "9876543210");
  assert.equal(normalizeIndianMobile("98765-43210"), "9876543210");
});

test("passwordStrengthIssue rejects weak passwords and accepts reasonable ones", () => {
  for (const weak of ["12345678", "aaaaaaaa", "password1", "abcdefgh", "qwertyuiop", "short1A", "JustShadi123"]) {
    assert.notEqual(passwordStrengthIssue(weak), null, weak);
  }
  assert.equal(passwordStrengthIssue("Tulsi#Kunj_91"), null);
  assert.notEqual(passwordStrengthIssue("Rahul@9876543210", { mobile: "9876543210" }), null);
  assert.notEqual(passwordStrengthIssue("rohit.sharma77", { email: "rohit.sharma77@x.in" }), null);
});

test("safeRedirectPath blocks open-redirect payloads", () => {
  const evil = ["/\\evil.com", "//evil.com", "/\t/evil.com", "https://evil.com", "javascript:alert(1)", "/%5Cevil.com", "/a\nb", "", "evil.com", "/\u0000x"];
  for (const e of evil) assert.equal(safeRedirectPath(e), "/app", JSON.stringify(e));
  assert.equal(safeRedirectPath(undefined), "/app");
  assert.equal(safeRedirectPath(42 as unknown), "/app");
  assert.equal(safeRedirectPath("/app/profile/abc?x=1#top"), "/app/profile/abc?x=1#top");
  assert.equal(safeRedirectPath("/register", "/home"), "/register");
  assert.equal(safeRedirectPath("//evil.com", "/home"), "/home");
});

test("Stage0RegisterSchema rejects impossible DOBs, weak passwords and markup in names", () => {
  const base = {
    createdFor: "myself", gender: "groom", firstName: "Rohan", lastName: "Garg", dob: "1998-05-15",
    community: "agarwal", city: "New Delhi", mobile: "9876543210", email: "", password: "Tulsi#Kunj_91", acceptedTermsPrivacy: true,
  };
  assert.equal(Stage0RegisterSchema.safeParse(base).success, true);
  assert.equal(Stage0RegisterSchema.safeParse({ ...base, dob: "2000-02-30" }).success, false);
  assert.equal(Stage0RegisterSchema.safeParse({ ...base, dob: "2001-02-29" }).success, false);
  assert.equal(Stage0RegisterSchema.safeParse({ ...base, dob: "2999-01-01" }).success, false);
  assert.equal(Stage0RegisterSchema.safeParse({ ...base, password: "12345678" }).success, false);
  assert.equal(Stage0RegisterSchema.safeParse({ ...base, firstName: "<script>x</script>" }).success, false);
  assert.equal(Stage0RegisterSchema.safeParse({ ...base, firstName: "Śrī Rām-Chandra" }).success, true);
  const r = Stage0RegisterSchema.safeParse({ ...base, mobile: "9198765432" });
  assert.equal(r.success, true);
  if (r.success) assert.equal(r.data.mobile, "9198765432");
});

test("computeAgeFromDob returns null for impossible dates and is exact at the birthday boundary", () => {
  assert.equal(computeAgeFromDob("2000-02-30"), null);
  const now = new Date("2026-05-15T00:00:00Z");
  assert.equal(computeAgeFromDob("2005-05-15", now), 21);
  assert.equal(computeAgeFromDob("2005-05-16", now), 20);
});

test("LeadEnquirySchema validates the optional mobile", () => {
  const base = { source: "contact", name: "Asha Verma", email: "a@b.in", acceptedPrivacy: true } as const;
  assert.equal(LeadEnquirySchema.safeParse({ ...base, mobile: "9876543210" }).success, true);
  assert.equal(LeadEnquirySchema.safeParse({ ...base, mobile: "not a number" }).success, false);
  assert.equal(LeadEnquirySchema.safeParse({ ...base, mobile: "+14155550123" }).success, true);
});

test("normalizeGotra / sameGotra treat spelling variants and Devanagari gotras as the same gotra", async () => {
  const { normalizeGotra, sameGotra, isUnreadableGotra } = await import("./validation.ts");
  assert.equal(sameGotra("Kashyap", "Kashyapa Gotra"), true);
  assert.equal(sameGotra("  KASYAP ", "kashyap"), true);
  assert.equal(sameGotra("Bharadwaj", "Bhardwaja"), true);
  assert.equal(sameGotra("Goel", "Goyal"), true);
  assert.equal(sameGotra("Singla", "Singhal"), true);
  assert.equal(sameGotra("Mangla", "Mangal"), true);
  assert.equal(sameGotra("Aeron", "Airan"), true);
  assert.equal(sameGotra("गर्ग", "Garg"), true);
  assert.equal(sameGotra("बंसल गोत्र", "Bansal"), true);
  assert.equal(sameGotra("भारद्वाज", "Bhardwaj"), true);
  assert.equal(sameGotra("गोयल", "Goel"), true);
  assert.equal(sameGotra("Vatsa", "Garg"), false);
  assert.equal(sameGotra("Not Specified", "Not Specified"), false, "unknown must never count as a match");
  assert.equal(sameGotra("", undefined), false);
  assert.equal(normalizeGotra("Signed-in members"), "");
  assert.equal(isUnreadableGotra("???"), true);
  assert.equal(isUnreadableGotra("गर्ग"), false);
});

test("LeadEnquirySchema accepts every source the website's enquiry forms send", () => {
  // The Elite page sends "elite"; leaving it out made every Elite enquiry fail.
  for (const source of ["contact", "callback", "service", "elite", "pandit_ji", "newsletter"]) {
    const parsed = LeadEnquirySchema.safeParse({
      source,
      name: "Asha",
      mobile: "9876543210",
      email: "asha@example.com",
      acceptedPrivacy: true,
    });
    assert.equal(parsed.success, true, source);
  }
});
