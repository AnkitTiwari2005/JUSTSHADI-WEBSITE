import assert from "node:assert/strict";
import test from "node:test";
import {
  buildProfileExtensionFields,
  extractCsvExtensions,
  sanitizeBirthTime,
  sanitizeHobbies,
} from "./studio-import-helpers.ts";

test("buildProfileExtensionFields sanitizes enums, birth time/coords, and richness completion score", () => {
  const res = buildProfileExtensionFields({
    maritalStatus: "DIVORCED",
    manglikStatus: "NON_MANGLIK",
    diet: "JAIN",
    educationTier: "MASTERS",
    professionSector: "Lawyers",
    birthTime: "10:22",
    birthPlace: "Delhi",
    ownHouse: true,
    fatherOccupation: "Book Business",
    motherOccupation: "Homemaker",
    incomeBracketPersonal: "25-35 LPA",
    maternalGotra: "Bansal",
    hobbies: ["Reading", "Music", "Travel"],
  });

  assert.equal(res.maritalStatus, "divorced");
  assert.equal(res.manglikStatus, "non_manglik");
  assert.equal(res.diet, "jain");
  assert.equal(res.educationTier, "masters");
  assert.equal(res.professionSector, "lawyers");
  assert.equal(res.birthTime, "10:22");
  assert.equal(res.birthTimeUnknown, false);
  assert.equal(res.birthLat, 28.6139);
  assert.equal(res.birthTz, 5.5);
  assert.equal(res.ownHouse, true);
  assert.deepEqual(res.hobbies, ["Reading", "Music", "Travel"]);
  assert.ok(res.profileCompletionPct >= 70);
  assert.equal(res.onboardingStage, 4);
});

test("buildProfileExtensionFields safely rejects invalid enums and invalid birth times", () => {
  const res = buildProfileExtensionFields({
    maritalStatus: "INVALID_STATUS",
    diet: "pizza_only",
    birthTime: "29:99",
    charan: 9,
    countryCode: "INVALID",
  });
  assert.equal(res.maritalStatus, "");
  assert.equal(res.diet, null);
  assert.equal(res.birthTime, null);
  assert.equal(res.birthTimeUnknown, true);
  assert.equal(res.charan, null);
  assert.equal(res.countryCode, "IN");
});

test("sanitizeBirthTime, sanitizeHobbies, and extractCsvExtensions normalize inputs cleanly", () => {
  assert.equal(sanitizeBirthTime("4:50"), "04:50");
  assert.equal(sanitizeBirthTime("07:30 AM"), "07:30");
  assert.equal(sanitizeBirthTime("8:45 PM"), "20:45");
  assert.equal(sanitizeBirthTime("12:00 AM"), "00:00");
  assert.equal(sanitizeBirthTime("99:99"), undefined);
  assert.equal(sanitizeBirthTime("13:15 PM"), undefined);
  assert.equal(sanitizeBirthTime("bad"), undefined);
  assert.deepEqual(sanitizeHobbies("Music, Cooking / Reading"), ["Music", "Cooking", "Reading"]);

  const cols: Record<string, string> = {
    maternal_gotra: "Singhal",
    marital_status: "divorced",
    income: "18-24 LPA",
    birth_time: "09:15",
    birth_place: "Jaipur",
    own_house: "yes",
  };
  const csvExt = extractCsvExtensions((...keys) => {
    for (const k of keys) if (cols[k]) return cols[k]!;
    return "";
  });
  assert.equal(csvExt.maternalGotra, "Singhal");
  assert.equal(csvExt.maritalStatus, "divorced");
  assert.equal(csvExt.incomeBracketPersonal, "18-24 LPA");
  assert.equal(csvExt.ownHouse, true);
});

test("nothing is filled in for what a row does not say", () => {
  const res = buildProfileExtensionFields({ citySlug: "jaipur" });
  assert.equal(res.religion, "");
  assert.equal(res.maritalStatus, "");
  assert.equal(res.motherTongue, null);
  assert.equal(res.diet, null);
  assert.equal(res.educationTier, null);
  assert.equal(res.familyType, null);
  // The city somebody lives in is not where they were born.
  assert.equal(res.birthPlace, null);
  assert.equal(res.birthLat, null);
  assert.equal(res.birthLng, null);
});
