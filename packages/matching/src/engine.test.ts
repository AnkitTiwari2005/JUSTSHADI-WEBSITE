import test from "node:test";
import assert from "node:assert/strict";
import { evaluateMatch } from "./engine.ts";
import type { MatchMemberProfile, MemberPreferences } from "./types.ts";

const baseSeeker: MatchMemberProfile = {
  userId: "u-seeker",
  gender: "groom",
  age: 28,
  religion: "hindu",
  communitySlug: "agarwal",
  maritalStatus: "never_married",
  childrenStatus: "none",
  ownGotra: "Garg",
  maternalGotra: "Bansal",
  heightCm: 178,
  weightKg: 74,
  bodyType: "athletic",
  bloodGroup: "O+",
  physicalStatus: "standard",
  motherTongue: "hindi",
  spokenLanguages: ["hindi", "english"],
  citySlug: "delhi",
  stateSlug: "delhi",
  metroCluster: "delhi-ncr",
  countryCode: "IN",
  ownHouse: true,
  relocationWillingness: "within_india_only",
  educationTier: "iit_iim",
  professionSector: "business",
  incomeRank: 8,
  workingAfterMarriage: "flexible",
  diet: "pure_veg",
  smoking: "never",
  drinking: "never",
  familyLivingPreference: "joint",
  hobbies: ["travel", "music", "reading"],
  familyValues: "moderate",
  manglikStatus: "non_manglik",
  matchDnaVector: [5, 4, 4, 3, 5, 4],
  blueShieldVerified: true,
  profileCompletionPct: 95,
  lastActiveDaysAgo: 1,
};

const basePrefs: MemberPreferences = {
  preferredGender: "bride",
  ageMin: 24,
  ageMax: 29,
  heightMinCm: 156,
  heightMaxCm: 170,
  weightMinKg: 48,
  weightMaxKg: 66,
  acceptedReligions: ["hindu", "jain"],
  acceptedCommunities: ["agarwal", "baniya"],
  excludeSameGotra: true,
  excludeMaternalGotra: true,
  acceptedMaritalStatuses: ["never_married"],
  acceptedCities: [],
  acceptedDiets: ["pure_veg", "jain"],
  acceptedEducationTiers: [],
  acceptedProfessions: ["business", "ca-finance", "it-software"],
  preferNonSmoker: true,
  preferNonDrinker: true,
  preferManglikMatch: true,
  preferKundliGunaMin: 18,
  strictDealbreakers: ["age", "exclude_same_gotra", "marital_status", "diet", "height", "weight"],
};

test("evaluateMatch scores a high-compatibility NCR bride highly with rich explanation", () => {
  const candidate: MatchMemberProfile = {
    ...baseSeeker,
    userId: "u-cand-1",
    gender: "bride",
    age: 26,
    ownGotra: "Goyal",
    maternalGotra: "Mittal",
    heightCm: 163,
    weightKg: 55,
    citySlug: "gurugram",
    metroCluster: "delhi-ncr",
    gunaScoreOutOf36: 29,
    educationTier: "masters",
    professionSector: "ca-finance",
    communitySlug: "aggarwal", // unnormalized variant should normalize to agarwal!
  };

  const res = evaluateMatch(baseSeeker, basePrefs, candidate);
  assert.equal(res.eligible, true);
  assert.ok(res.overallScore >= 85, `Expected high score, got ${res.overallScore}`);
  assert.ok(res.highlights.some((h) => h.includes("Gotra safe")));
  assert.ok(res.highlights.some((h) => h.includes("NCR")));
});

test("evaluateMatch blocks same own gotra and maternal gotra collisions", () => {
  const sameOwnGotra: MatchMemberProfile = {
    ...baseSeeker,
    userId: "u-cand-same-gotra",
    gender: "bride",
    age: 25,
    ownGotra: "Garg",
    heightCm: 162,
    weightKg: 54,
  };
  const r1 = evaluateMatch(baseSeeker, basePrefs, sameOwnGotra);
  assert.equal(r1.eligible, false);
  assert.equal(r1.overallScore, 0);

  const sameMamaGotra: MatchMemberProfile = {
    ...sameOwnGotra,
    userId: "u-cand-mama-gotra",
    ownGotra: "Bansal", // matches seeker's maternalGotra
  };
  const r2 = evaluateMatch(baseSeeker, basePrefs, sameMamaGotra);
  assert.equal(r2.eligible, false);
});

test("evaluateMatch enforces strict height, weight, and diet bounds", () => {
  const mismatchedCand: MatchMemberProfile = {
    ...baseSeeker,
    userId: "u-cand-bad-diet",
    gender: "bride",
    age: 26,
    ownGotra: "Singhal",
    heightCm: 145, // < 156 strict min
    weightKg: 72, // > 66 strict max
    diet: "non_veg", // violates strict diet
  };
  const res = evaluateMatch(baseSeeker, basePrefs, mismatchedCand);
  assert.equal(res.eligible, false);
  assert.ok(res.disqualificationReasons.length >= 3);
});

test("evaluateMatch distinguishes opposite Match DNA vectors and enforces bidirectional preferences & religion", () => {
  const highDnaCand: MatchMemberProfile = {
    ...baseSeeker,
    userId: "u-dna-match",
    gender: "bride",
    age: 26,
    ownGotra: "Mittal",
    maternalGotra: "Jindal",
    heightCm: 162,
    weightKg: 54,
    matchDnaVector: [5, 4, 4, 3, 5, 4],
  };
  const oppDnaCand: MatchMemberProfile = {
    ...highDnaCand,
    userId: "u-dna-opp",
    matchDnaVector: [1, 1, 1, 1, 1, 1],
  };
  const rSame = evaluateMatch(baseSeeker, basePrefs, highDnaCand);
  const rOpp = evaluateMatch(baseSeeker, basePrefs, oppDnaCand);
  assert.ok(rSame.matrixScores.familyAstro > rOpp.matrixScores.familyAstro);

  const strictReligionPrefs: MemberPreferences = {
    ...basePrefs,
    strictDealbreakers: [...basePrefs.strictDealbreakers, "religion"],
  };
  const sikhCand: MatchMemberProfile = { ...highDnaCand, userId: "u-rel", religion: "sikh" };
  const rRel = evaluateMatch(baseSeeker, strictReligionPrefs, sikhCand);
  assert.equal(rRel.eligible, false);
  assert.ok(rRel.disqualificationReasons.some((d) => d.includes("Religion")));

  // Bidirectional candidate preference check: candidate excludes Garg/Jindal as maternal gotra
  const groomCompatCandPrefs: MemberPreferences = {
    ...basePrefs,
    preferredGender: "groom",
    ageMin: 26,
    ageMax: 33,
    heightMinCm: 170,
    heightMaxCm: 185,
    weightMinKg: 65,
    weightMaxKg: 85,
    excludeMaternalGotra: true,
  };
  const rBi = evaluateMatch(baseSeeker, basePrefs, highDnaCand, groomCompatCandPrefs);
  const blockedBi = evaluateMatch(
    { ...baseSeeker, ownGotra: "Jindal" },
    basePrefs,
    { ...highDnaCand, ownGotra: "Goyal", maternalGotra: "Jindal" },
    groomCompatCandPrefs
  );
  assert.equal(rBi.eligible, true);
  assert.equal(blockedBi.eligible, false);
});

test("same-gotra exclusion honours spelling variants and dashboard strict keys; age preference affects score", () => {
  const seeker: MatchMemberProfile = { ...baseSeeker, ownGotra: "Kashyap" };
  const cand: MatchMemberProfile = { ...baseSeeker, userId: "c1", gender: "bride", age: 26, ownGotra: "Kashyapa Gotra", maternalGotra: "Mittal", heightCm: 163, weightKg: 55 };
  const viaStrictKey = evaluateMatch(
    seeker,
    { ...basePrefs, excludeSameGotra: false, strictDealbreakers: ["exclude_same_gotra"] },
    cand
  );
  assert.equal(viaStrictKey.eligible, false);
  assert.ok(viaStrictKey.disqualificationReasons.some((r) => /gotra/i.test(r)));

  const loose = { ...basePrefs, strictDealbreakers: [] as string[], excludeSameGotra: false, excludeMaternalGotra: false };
  const ok = evaluateMatch(seeker, loose, { ...cand, ownGotra: "Goyal" });
  assert.equal(ok.eligible, true);

  const inRange = evaluateMatch(seeker, loose, { ...cand, ownGotra: "Goyal", age: 27 });
  const outRange = evaluateMatch(seeker, loose, { ...cand, ownGotra: "Goyal", age: 41 });
  assert.ok(inRange.overallScore > outRange.overallScore, "age outside the preferred range must lower the score even if not strict");
});

test("evaluateMatch enforces bidirectional strict city and Delhi NCR cluster dealbreakers (#27)", () => {
  const ncrSeeker: MatchMemberProfile = { ...baseSeeker, citySlug: "delhi", metroCluster: "delhi-ncr" };
  const gurugramCand: MatchMemberProfile = {
    ...baseSeeker,
    userId: "u-ggn",
    gender: "bride",
    age: 26,
    ownGotra: "Mittal",
    maternalGotra: "Singhal",
    heightCm: 163,
    weightKg: 55,
    citySlug: "gurugram",
    metroCluster: "delhi-ncr",
  };
  const mumbaiCand: MatchMemberProfile = {
    ...gurugramCand,
    userId: "u-mum",
    citySlug: "mumbai",
    metroCluster: "mumbai-mmr",
  };
  const strictNcrPrefs: MemberPreferences = {
    ...basePrefs,
    acceptedCities: ["delhi-ncr"],
    strictDealbreakers: [...basePrefs.strictDealbreakers, "city"],
  };

  assert.equal(evaluateMatch(ncrSeeker, strictNcrPrefs, gurugramCand).eligible, true);
  const mumRes = evaluateMatch(ncrSeeker, strictNcrPrefs, mumbaiCand);
  assert.equal(mumRes.eligible, false);
  assert.ok(mumRes.disqualificationReasons.some((r) => /city/i.test(r)));

  const mumbaiCandStrictPrefs: MemberPreferences = {
    ...basePrefs,
    preferredGender: "groom",
    heightMinCm: 170,
    heightMaxCm: 185,
    weightMinKg: 60,
    weightMaxKg: 90,
    acceptedCities: ["mumbai"],
    strictDealbreakers: ["city"],
  };
  const biBlocked = evaluateMatch(ncrSeeker, basePrefs, gurugramCand, mumbaiCandStrictPrefs);
  assert.equal(biBlocked.eligible, false);
  assert.ok(biBlocked.disqualificationReasons.some((r) => /candidate's strict/i.test(r)));
});
