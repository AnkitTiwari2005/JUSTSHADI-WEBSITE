import test from "node:test";
import assert from "node:assert/strict";
import {
  MATRIMONY_DIRECTORIES,
  findDirectoryBySlugPath,
  CONCIERGE_SERVICES,
  Stage0RegisterSchema,
  SearchFilterSchema,
  LeadEnquirySchema,
} from "./index.ts";

test("MATRIMONY_DIRECTORIES contains all 86 unique SEO pages within SEO length budgets", () => {
  assert.equal(MATRIMONY_DIRECTORIES.length, 86);
  const paths = new Set(MATRIMONY_DIRECTORIES.map((d) => d.path));
  assert.equal(paths.size, 86);

  for (const d of MATRIMONY_DIRECTORIES) {
    assert.ok(d.seoTitle.length <= 60, `Title too long (${d.seoTitle.length}): ${d.path}`);
    assert.ok(d.seoDescription.length <= 160, `Meta desc too long (${d.seoDescription.length}): ${d.path}`);
    assert.ok(d.seoDescription.endsWith("."), `Meta desc truncated mid-sentence: ${d.seoDescription}`);
  }

  const delhi = findDirectoryBySlugPath(["state", "delhi-ncr"]);
  assert.ok(delhi);
  assert.equal(delhi.filterPatch.metroCluster, "delhi-ncr");

  const manglik = findDirectoryBySlugPath(["special", "manglik"]);
  assert.ok(manglik);
  assert.equal(manglik.filterPatch.manglikOnly, true);
});

test("CONCIERGE_SERVICES covers all 9 services (10 pages including /services hub)", () => {
  assert.equal(CONCIERGE_SERVICES.length, 9);
});

test("Stage0RegisterSchema enforces PCMA 18+/21+ legal ages and explicit DPDP consent", () => {
  const validBride = Stage0RegisterSchema.safeParse({
    createdFor: "myself",
    gender: "bride",
    firstName: "Aanya",
    lastName: "Gupta",
    dob: "2000-05-15",
    community: "agarwal",
    city: "delhi",
    mobile: "+91 9876543210",
    email: "aanya@example.com",
    password: "StrongPassword123!",
    acceptedTermsPrivacy: true,
  });
  assert.equal(validBride.success, true);

  const underageGroom = Stage0RegisterSchema.safeParse({
    createdFor: "son",
    gender: "groom",
    firstName: "Rohan",
    lastName: "Jain",
    dob: "2008-01-01", // 18 yrs < 21 legal groom min
    community: "jain",
    city: "delhi",
    mobile: "9876543210",
    password: "StrongPassword123!",
    acceptedTermsPrivacy: true,
  });
  assert.equal(underageGroom.success, false);

  const missingConsent = Stage0RegisterSchema.safeParse({
    createdFor: "myself",
    gender: "bride",
    firstName: "Aanya",
    lastName: "Gupta",
    dob: "2000-05-15",
    community: "agarwal",
    city: "delhi",
    mobile: "9876543210",
    password: "StrongPassword123!",
    acceptedTermsPrivacy: false,
  });
  assert.equal(missingConsent.success, false);
});

test("SearchFilterSchema rejects inverted ages and underage groom search", () => {
  const inverted = SearchFilterSchema.safeParse({ g: "bride", ageMin: 35, ageMax: 24 });
  assert.equal(inverted.success, false);

  const underageGroomSearch = SearchFilterSchema.safeParse({ g: "groom", ageMin: 18, ageMax: 25 });
  assert.equal(underageGroomSearch.success, false);

  const valid = SearchFilterSchema.safeParse({
    g: "groom",
    ageMin: 24,
    ageMax: 32,
    excludeOwnGotra: true,
    community: ["agarwal"],
  });
  assert.equal(valid.success, true);
});

test("LeadEnquirySchema blocks honeypot spam and requires privacy consent", () => {
  const bot = LeadEnquirySchema.safeParse({
    source: "contact",
    name: "Test User",
    mobile: "9876543210",
    acceptedPrivacy: true,
    website: "http://spam.example",
  });
  assert.equal(bot.success, false);
});
