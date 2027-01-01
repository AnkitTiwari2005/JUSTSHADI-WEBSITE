import assert from "node:assert/strict";
import test from "node:test";
import { parseBiodataText } from "./biodata-parser.ts";
import { formatTabSummaryMeta, mapParsedBiodataToForms } from "./biodata-tab-mapper.ts";

test("mapParsedBiodataToForms marks explicit extracted fields AUTO and inferred/missing fields CHECK", () => {
  const parsed = parseBiodataText(
    `
    Manisha Bansal
    DOB :- 18-8-1997
    Martial Status :- Divorce
    Height :- 5,4
    Education :- Mcom(BADM)
    Father Name :- Shri Guljari Lal Bansal
    Occupation :- Business Man
    `,
    { filenameHint: "Manisha Bansal Ballabhgarh.pdf" }
  );

  const mapped = mapParsedBiodataToForms(parsed);
  assert.equal(mapped.coreForm.firstName, "Manisha");
  assert.equal(mapped.coreForm.lastName, "Bansal");
  assert.equal(mapped.coreForm.heightCm, "163");
  assert.equal(mapped.extendedForm.maritalStatus, "divorced");
  assert.ok(mapped.autoFilledKeys.includes("firstName"));
  assert.ok(mapped.autoFilledKeys.includes("dob"));
  assert.ok(mapped.autoFilledKeys.includes("maritalStatus"));
  assert.ok(mapped.autoFilledKeys.includes("fatherOccupation"));
  assert.ok(mapped.checkKeys.includes("gender"), "inferred gender should carry CHECK badge");
  assert.ok(mapped.checkKeys.includes("mobile"), "missing mobile should carry CHECK badge");
});

test("formatTabSummaryMeta builds concise status labels matching workspace pills", () => {
  const base = mapParsedBiodataToForms(
    parseBiodataText("Name: Arpit Jain\nGender: Male\nDOB: 28-02-1993\nMobile: 9811128028")
  );
  const metaToCheck = formatTabSummaryMeta({
    coreForm: base.coreForm,
    loading: false,
    createdLink: null,
    checked: false,
    missingCount: 0,
  });
  assert.equal(metaToCheck.statusText, "To check");
  assert.match(metaToCheck.ageGenderTag, /M$/);

  const metaNeeds = formatTabSummaryMeta({
    coreForm: { ...base.coreForm, mobile: "" },
    loading: false,
    createdLink: null,
    checked: false,
    missingCount: 1,
  });
  assert.equal(metaNeeds.statusText, "Needs details");

  const metaCreated = formatTabSummaryMeta({
    coreForm: base.coreForm,
    loading: false,
    createdLink: { memberCode: "JS-OFF-1" },
    checked: true,
    missingCount: 0,
  });
  assert.equal(metaCreated.statusText, "Profile created");
});

test("the intake form leaves unstated fields blank and keeps stated ones", () => {
  const bare = mapParsedBiodataToForms(parseBiodataText("Name: Ankit Tiwari\nMobile: 9876543210"));
  assert.equal(bare.coreForm.diet, "");
  assert.equal(bare.extendedForm.religion, "");
  assert.equal(bare.extendedForm.maritalStatus, "");
  assert.equal(bare.extendedForm.motherTongue, "");
  assert.ok(bare.checkKeys.includes("maritalStatus"));

  const full = mapParsedBiodataToForms(
    parseBiodataText("Name: Ankit Tiwari\nMarital Status: Unmarried\nDiet: Vegetarian\nReligion: Hindu\nMother Tongue: Hindi")
  );
  assert.equal(full.coreForm.diet, "pure_veg");
  assert.equal(full.extendedForm.religion, "hindu");
  assert.equal(full.extendedForm.maritalStatus, "never_married");
  assert.equal(full.extendedForm.motherTongue, "hindi");
});

test("a community guessed from the surname is offered, not filled in", () => {
  const guessed = mapParsedBiodataToForms(parseBiodataText("Name: Neha Agarwal\nDate of Birth: 12/03/1996\n"));
  assert.equal(guessed.coreForm.communitySlug, "");
  assert.equal(guessed.coreForm.communitySuggestion, "agarwal");
  const written = mapParsedBiodataToForms(parseBiodataText("Name: Neha Agarwal\nCaste: Brahmin\n"));
  assert.equal(written.coreForm.communitySlug, "brahmin");
  assert.equal(written.coreForm.communitySuggestion, "");
});
