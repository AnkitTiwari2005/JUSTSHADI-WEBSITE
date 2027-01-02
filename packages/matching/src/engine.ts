import { COMMUNITY_CANONICAL_MAP, LEGAL_MIN_AGE } from "@justshadi/shared";
import { normalizeGotra, sameGotra } from "@justshadi/shared/utils";
import type {
  MatchEvaluationResult,
  MatchMemberProfile,
  MemberPreferences,
  SwipeSignalSummary,
} from "./types.ts";

const EDUCATION_RANK: Record<string, number> = {
  doctorate: 7,
  md_ms: 7,
  ca_cs_cma: 6,
  iit_iim: 6,
  masters: 5,
  bachelors: 4,
  diploma: 3,
  other: 2,
};

function norm(v?: string | null): string {
  return (v ?? "").trim().toLowerCase();
}

const CITY_SLUG_ALIASES: Record<string, string> = {
  delhi: "new-delhi",
  "new-delhi": "new-delhi",
  ncr: "delhi-ncr",
  "delhi-ncr": "delhi-ncr",
  gurgaon: "gurugram",
  gurugram: "gurugram",
  "greater-noida": "noida",
  bombay: "mumbai",
  bangalore: "bengaluru",
  calcutta: "kolkata",
  madras: "chennai",
};

const DELHI_NCR_CITIES = new Set([
  "new-delhi",
  "delhi",
  "delhi-ncr",
  "gurugram",
  "gurgaon",
  "noida",
  "greater-noida",
  "faridabad",
  "ghaziabad",
  "rohini",
  "dwarka",
]);

function normalizeCityToken(raw?: string | null): string {
  const slug = norm(raw)
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return CITY_SLUG_ALIASES[slug] ?? slug;
}

function cityMatchesPreferences(
  acceptedCities: string[],
  member: Pick<MatchMemberProfile, "citySlug" | "metroCluster" | "stateSlug">
): boolean {
  if (acceptedCities.length === 0) return true;
  const candCity = normalizeCityToken(member.citySlug);
  const candCluster = normalizeCityToken(member.metroCluster);
  const candInNcr = candCluster === "delhi-ncr" || DELHI_NCR_CITIES.has(candCity);

  for (const prefRaw of acceptedCities) {
    const pref = normalizeCityToken(prefRaw);
    if (!pref || pref === "any" || pref === "open" || pref === "all") return true;
    if (pref === "delhi-ncr" && candInNcr) return true;
    if (candCity && pref === candCity) return true;
    if (candCluster && pref === candCluster) return true;
  }
  return false;
}

function canonicalCommunity(slug: string): string {
  const s = norm(slug);
  return COMMUNITY_CANONICAL_MAP[s] ?? s;
}

function clamp(val: number, min = 0, max = 100): number {
  return Math.max(min, Math.min(max, Math.round(val)));
}

function rangeAffinity(val: number | null | undefined, min?: number | null, max?: number | null): number {
  if (val == null || min == null || max == null) return 70;
  if (val >= min && val <= max) return 100;
  const dist = val < min ? min - val : val - max;
  return clamp(100 - dist * 8, 15, 95);
}

function jaccardOverlap(a: string[], b: string[]): number {
  if (a.length === 0 || b.length === 0) return 65;
  const setA = new Set(a.map(norm));
  const setB = new Set(b.map(norm));
  let hits = 0;
  for (const x of setA) {
    if (setB.has(x)) hits++;
  }
  const union = new Set([...setA, ...setB]).size;
  return union === 0 ? 65 : clamp((hits / union) * 100, 35, 100);
}

function matchDnaSimilarity(a: number[], b: number[]): number {
  if (a.length === 0 || b.length === 0 || a.length !== b.length) return 72;
  let sumSq = 0;
  for (let i = 0; i < a.length; i++) {
    const diff = (a[i] ?? 3) - (b[i] ?? 3);
    sumSq += diff * diff;
  }
  const maxSq = a.length * 16; // 1..5 Likert max difference squared = 16
  const agreement = 1 - Math.sqrt(sumSq / maxSq);
  return clamp(35 + agreement * 65, 35, 100);
}

function evaluateHardDealbreakers(
  seeker: MatchMemberProfile,
  seekerPrefs: MemberPreferences,
  candidate: MatchMemberProfile,
  candidatePrefs?: MemberPreferences
): string[] {
  const reasons: string[] = [];
  if (seeker.userId === candidate.userId) {
    reasons.push("Self profile cannot be matched.");
    return reasons;
  }

  // Legal PCMA baseline check
  const minLegalCandidate = candidate.gender === "bride" ? LEGAL_MIN_AGE.BRIDE : LEGAL_MIN_AGE.GROOM;
  if (candidate.age < minLegalCandidate) {
    reasons.push(`Candidate age violates legal minimum (${minLegalCandidate}+).`);
  }

  if (candidate.gender !== seekerPrefs.preferredGender) {
    reasons.push("Gender does not match preference.");
  }

  const strict = new Set(seekerPrefs.strictDealbreakers);
  const candStrict = new Set(candidatePrefs?.strictDealbreakers ?? []);

  // Bidirectional Age Preference check
  if (strict.has("age") && (candidate.age < seekerPrefs.ageMin || candidate.age > seekerPrefs.ageMax)) {
    reasons.push("Age outside your strict range.");
  }
  if (
    candidatePrefs &&
    candStrict.has("age") &&
    (seeker.age < candidatePrefs.ageMin || seeker.age > candidatePrefs.ageMax)
  ) {
    reasons.push("Your age sits outside candidate's strict range.");
  }

  // Gotra exclusions (Own, Maternal Mama, Grandmother — bidirectional)
  const seekerGotra = normalizeGotra(seeker.ownGotra);
  const candGotra = normalizeGotra(candidate.ownGotra);
  // The dashboard stores these toggles as strict-dealbreaker keys; honour both representations (they used to be no-ops).
  const seekerExcludesSameGotra = seekerPrefs.excludeSameGotra || strict.has("exclude_same_gotra");
  const candExcludesSameGotra = Boolean(candidatePrefs?.excludeSameGotra) || candStrict.has("exclude_same_gotra");
  const seekerExcludesMaternal = seekerPrefs.excludeMaternalGotra || strict.has("exclude_maternal_gotra");
  const candExcludesMaternal = Boolean(candidatePrefs?.excludeMaternalGotra) || candStrict.has("exclude_maternal_gotra");
  if ((seekerExcludesSameGotra || candExcludesSameGotra) && seekerGotra && candGotra && seekerGotra === candGotra) {
    reasons.push("Same Gotra excluded by preference.");
  }
  if (seekerExcludesMaternal && candGotra && sameGotra(seeker.maternalGotra, candidate.ownGotra)) {
    reasons.push("Maternal (Mama) Gotra collision excluded.");
  }
  if (
    candExcludesMaternal &&
    seekerGotra &&
    sameGotra(candidate.maternalGotra, seeker.ownGotra)
  ) {
    reasons.push("Candidate's Maternal (Mama) Gotra exclusion applied.");
  }
  if (
    seekerExcludesSameGotra &&
    candGotra &&
    sameGotra(seeker.grandmotherGotra, candidate.ownGotra) &&
    strict.has("grandmother_gotra")
  ) {
    reasons.push("Grandmother Gotra exclusion applied.");
  }

  // Strict Religion check (bidirectional)
  if (strict.has("religion") && seekerPrefs.acceptedReligions.length > 0) {
    const allowedRel = new Set(seekerPrefs.acceptedReligions.map(norm));
    if (!allowedRel.has("any") && !allowedRel.has("inter-faith") && !allowedRel.has(norm(candidate.religion))) {
      reasons.push("Religion outside strict preference.");
    }
  }
  if (candidatePrefs && candStrict.has("religion") && candidatePrefs.acceptedReligions.length > 0) {
    const allowedRel = new Set(candidatePrefs.acceptedReligions.map(norm));
    if (!allowedRel.has("any") && !allowedRel.has("inter-faith") && !allowedRel.has(norm(seeker.religion))) {
      reasons.push("Your religion sits outside candidate's strict preference.");
    }
  }

  // Marital Status (bidirectional)
  if (
    strict.has("marital_status") &&
    seekerPrefs.acceptedMaritalStatuses.length > 0 &&
    !seekerPrefs.acceptedMaritalStatuses.includes(candidate.maritalStatus)
  ) {
    reasons.push("Marital status mismatch.");
  }
  if (
    candidatePrefs &&
    candStrict.has("marital_status") &&
    candidatePrefs.acceptedMaritalStatuses.length > 0 &&
    !candidatePrefs.acceptedMaritalStatuses.includes(seeker.maritalStatus)
  ) {
    reasons.push("Marital status outside candidate's strict preference.");
  }

  // Strict Community (bidirectional)
  if (strict.has("community") && seekerPrefs.acceptedCommunities.length > 0) {
    const allowed = new Set(seekerPrefs.acceptedCommunities.map(canonicalCommunity));
    const candComm = canonicalCommunity(candidate.communitySlug);
    if (!allowed.has("caste-no-bar") && !allowed.has(candComm)) {
      reasons.push("Community outside strict preference.");
    }
  }
  if (candidatePrefs && candStrict.has("community") && candidatePrefs.acceptedCommunities.length > 0) {
    const allowed = new Set(candidatePrefs.acceptedCommunities.map(canonicalCommunity));
    const sComm = canonicalCommunity(seeker.communitySlug);
    if (!allowed.has("caste-no-bar") && !allowed.has(sComm)) {
      reasons.push("Community outside candidate's strict preference.");
    }
  }

  // Strict Diet (bidirectional — critical for Pure Veg / Jain families)
  if (strict.has("diet") && seekerPrefs.acceptedDiets.length > 0 && candidate.diet) {
    if (!seekerPrefs.acceptedDiets.includes(candidate.diet)) {
      reasons.push("Dietary preference mismatch.");
    }
  }
  if (candidatePrefs && candStrict.has("diet") && candidatePrefs.acceptedDiets.length > 0 && seeker.diet) {
    if (!candidatePrefs.acceptedDiets.includes(seeker.diet)) {
      reasons.push("Dietary preference outside candidate's strict filter.");
    }
  }

  // Strict City / Metro Cluster (bidirectional — #27)
  if (strict.has("city") && seekerPrefs.acceptedCities.length > 0) {
    if (!cityMatchesPreferences(seekerPrefs.acceptedCities, candidate)) {
      reasons.push("City outside strict preference.");
    }
  }
  if (candidatePrefs && candStrict.has("city") && candidatePrefs.acceptedCities.length > 0) {
    if (!cityMatchesPreferences(candidatePrefs.acceptedCities, seeker)) {
      reasons.push("Your city sits outside candidate's strict preference.");
    }
  }

  // Strict Physical bounds (Height & Weight — bidirectional)
  if (strict.has("height") && candidate.heightCm != null) {
    if (candidate.heightCm < seekerPrefs.heightMinCm || candidate.heightCm > seekerPrefs.heightMaxCm) {
      reasons.push("Height outside strict bounds.");
    }
  }
  if (candidatePrefs && candStrict.has("height") && seeker.heightCm != null) {
    if (seeker.heightCm < candidatePrefs.heightMinCm || seeker.heightCm > candidatePrefs.heightMaxCm) {
      reasons.push("Your height sits outside candidate's strict bounds.");
    }
  }
  if (strict.has("weight") && candidate.weightKg != null) {
    if (
      (seekerPrefs.weightMinKg != null && candidate.weightKg < seekerPrefs.weightMinKg) ||
      (seekerPrefs.weightMaxKg != null && candidate.weightKg > seekerPrefs.weightMaxKg)
    ) {
      reasons.push("Weight outside strict bounds.");
    }
  }
  if (candidatePrefs && candStrict.has("weight") && seeker.weightKg != null) {
    if (
      (candidatePrefs.weightMinKg != null && seeker.weightKg < candidatePrefs.weightMinKg) ||
      (candidatePrefs.weightMaxKg != null && seeker.weightKg > candidatePrefs.weightMaxKg)
    ) {
      reasons.push("Your weight sits outside candidate's strict bounds.");
    }
  }

  return reasons;
}

/**
 * Evaluates full 6-Matrix 100-Point Bidirectional Compatibility between two profiles.
 */
export function evaluateMatch(
  seeker: MatchMemberProfile,
  seekerPrefs: MemberPreferences,
  candidate: MatchMemberProfile,
  candidatePrefs?: MemberPreferences,
  swipeHistory?: SwipeSignalSummary
): MatchEvaluationResult {
  const disqualificationReasons = evaluateHardDealbreakers(seeker, seekerPrefs, candidate, candidatePrefs);
  const highlights: string[] = [];
  const gaps: string[] = [];

  // -------------------------------------------------------------------------
  // Matrix 1: Cultural, Identity & Marital (20%)
  // -------------------------------------------------------------------------
  let cultural = 75;
  // A blank religion, community or marital status is "not stated": it is not scored as a mismatch.
  if (candidate.religion && seekerPrefs.acceptedReligions.length > 0) {
    const rels = seekerPrefs.acceptedReligions.map(norm);
    if (!rels.includes("any") && !rels.includes("inter-faith") && !rels.includes(norm(candidate.religion))) {
      cultural -= 20;
      gaps.push("Different religious preference");
    }
  }
  const sComm = canonicalCommunity(seeker.communitySlug);
  const cComm = canonicalCommunity(candidate.communitySlug);
  if (!candidate.communitySlug) {
    // Unknown community: neither a bonus nor a penalty.
  } else if (seekerPrefs.acceptedCommunities.length === 0 || seekerPrefs.acceptedCommunities.map(canonicalCommunity).includes(cComm)) {
    cultural += sComm === cComm ? 20 : 12;
    if (sComm === cComm) highlights.push(`Same community (${candidate.communitySlug})`);
  } else {
    cultural -= 25;
    gaps.push("Different community preference");
  }
  // "Gotra safe" only when BOTH gotras are known (an unspecified gotra is unknown, not safe) and genuinely different.
  if (normalizeGotra(seeker.ownGotra) && normalizeGotra(candidate.ownGotra) && !sameGotra(seeker.ownGotra, candidate.ownGotra)) {
    cultural = clamp(cultural + 5);
    highlights.push("Gotra safe");
  }
  if (candidate.maritalStatus && seeker.maritalStatus !== candidate.maritalStatus && seekerPrefs.acceptedMaritalStatuses.includes(candidate.maritalStatus) === false) {
    cultural -= 15;
  }
  cultural = clamp(cultural);

  // -------------------------------------------------------------------------
  // Matrix 2: Physical, Health & Demographics (15%) — Height, Weight, Build, Blood Group, Health, Languages
  // -------------------------------------------------------------------------
  const candHeightScore = rangeAffinity(candidate.heightCm, seekerPrefs.heightMinCm, seekerPrefs.heightMaxCm);
  const mutualHeightScore = candidatePrefs
    ? rangeAffinity(seeker.heightCm, candidatePrefs.heightMinCm, candidatePrefs.heightMaxCm)
    : 85;
  const candWeightScore = rangeAffinity(candidate.weightKg, seekerPrefs.weightMinKg, seekerPrefs.weightMaxKg);
  const langScore = jaccardOverlap(seeker.spokenLanguages, candidate.spokenLanguages);
  const healthBonus = seeker.physicalStatus === candidate.physicalStatus ? 95 : 70;
  const bodyBonus = candidate.bodyType ? 88 : 75;
  // Age preference now counts in the SCORE even when it is not a strict dealbreaker (it used to be ignored unless strict).
  const candAgeScore = rangeAffinity(candidate.age, seekerPrefs.ageMin, seekerPrefs.ageMax);
  const mutualAgeScore = candidatePrefs ? rangeAffinity(seeker.age, candidatePrefs.ageMin, candidatePrefs.ageMax) : 85;
  const physical = clamp(
    candHeightScore * 0.25 +
      mutualHeightScore * 0.15 +
      candWeightScore * 0.15 +
      candAgeScore * 0.12 +
      mutualAgeScore * 0.08 +
      langScore * 0.1 +
      healthBonus * 0.1 +
      bodyBonus * 0.05
  );
  if (candAgeScore < 65) gaps.push("Age outside your preferred range");
  if (candHeightScore === 100 && candWeightScore >= 90) {
    highlights.push("Matches height & build preferences");
  } else if (candHeightScore < 65) {
    gaps.push("Height slightly outside ideal range");
  }

  // -------------------------------------------------------------------------
  // Matrix 3: Geography, Property & Relocation (15%)
  // -------------------------------------------------------------------------
  let geography = 60;
  if (norm(seeker.citySlug) === norm(candidate.citySlug)) {
    geography = 100;
    highlights.push(`Same city (${candidate.citySlug})`);
  } else if (seeker.metroCluster && seeker.metroCluster === candidate.metroCluster) {
    geography = 92;
    highlights.push(`Same NCR / metro cluster`);
  } else if (seeker.stateSlug && seeker.stateSlug === candidate.stateSlug) {
    geography = 78;
  } else if (candidate.relocationWillingness === "open_anywhere" || candidate.relocationWillingness === "open_abroad") {
    geography = 82;
    highlights.push("Open to relocation");
  }
  if (seekerPrefs.acceptedCities.length > 0 && !cityMatchesPreferences(seekerPrefs.acceptedCities, candidate) && geography < 85) {
    geography -= 15;
    gaps.push("Different preferred city");
  }
  if (candidate.ownHouse) geography = clamp(geography + 4);
  geography = clamp(geography);

  // -------------------------------------------------------------------------
  // Matrix 4: Education, Career & Finances (15%)
  // -------------------------------------------------------------------------
  const sEdu = EDUCATION_RANK[seeker.educationTier ?? "bachelors"] ?? 4;
  const cEdu = EDUCATION_RANK[candidate.educationTier ?? "bachelors"] ?? 4;
  let career = clamp(100 - Math.abs(sEdu - cEdu) * 9, 55, 100);
  if (seekerPrefs.acceptedProfessions.length > 0 && candidate.professionSector) {
    if (seekerPrefs.acceptedProfessions.map(norm).includes(norm(candidate.professionSector))) {
      career = clamp(career + 8);
    } else {
      career = clamp(career - 12);
    }
  }
  if (seeker.incomeRank != null && candidate.incomeRank != null) {
    const diff = Math.abs(seeker.incomeRank - candidate.incomeRank);
    career = clamp(career - diff * 3);
  }
  if (career >= 88 && candidate.professionSector) {
    highlights.push(`Strong career alignment`);
  }

  // -------------------------------------------------------------------------
  // Matrix 5: Lifestyle, Diet, Routine, Habits & Hobbies (15%)
  // -------------------------------------------------------------------------
  let lifestyle = 75;
  if (seeker.diet && candidate.diet) {
    if (seeker.diet === candidate.diet) {
      lifestyle += 18;
      highlights.push(`Both ${candidate.diet.replace(/_/g, " ")}`);
    } else {
      lifestyle -= 20;
      gaps.push("Dietary habits differ");
    }
  }
  if (seekerPrefs.preferNonSmoker && candidate.smoking === "regularly") lifestyle -= 25;
  if (seekerPrefs.preferNonDrinker && candidate.drinking === "regularly") lifestyle -= 20;
  if (seeker.familyLivingPreference && candidate.familyLivingPreference === seeker.familyLivingPreference) {
    lifestyle += 6;
  }
  const hobbyOverlap = jaccardOverlap(seeker.hobbies, candidate.hobbies);
  lifestyle = clamp(lifestyle * 0.8 + hobbyOverlap * 0.2);

  // -------------------------------------------------------------------------
  // Matrix 6: Family Values, Astrology (36-Guna/Manglik), Match DNA & Swipe Feedback (20%)
  // -------------------------------------------------------------------------
  let familyAstro = 72;
  if (seeker.familyValues && seeker.familyValues === candidate.familyValues) {
    familyAstro += 8;
  }
  if (candidate.gunaScoreOutOf36 != null) {
    const gunaPct = clamp((candidate.gunaScoreOutOf36 / 36) * 100);
    familyAstro = Math.round(familyAstro * 0.55 + gunaPct * 0.45);
    if (candidate.gunaScoreOutOf36 >= 24) {
      highlights.push(`${candidate.gunaScoreOutOf36}/36 Gunas aligned`);
    } else if (candidate.gunaScoreOutOf36 < seekerPrefs.preferKundliGunaMin) {
      gaps.push(`Kundli score (${candidate.gunaScoreOutOf36}/36) below target`);
    }
  }
  if (seekerPrefs.preferManglikMatch) {
    const sm = norm(seeker.manglikStatus);
    const cm = norm(candidate.manglikStatus);
    if (sm === "manglik" && cm === "non_manglik") {
      familyAstro -= 18;
      gaps.push("Manglik compatibility check advised");
    } else if (sm === "manglik" && cm === "manglik") {
      familyAstro += 10;
      highlights.push("Manglik compatible");
    }
  }
  const dnaScore = matchDnaSimilarity(seeker.matchDnaVector, candidate.matchDnaVector);
  familyAstro = Math.round(familyAstro * 0.75 + dnaScore * 0.25);

  // Verification, profile quality & Swipe behavioral reinforcement
  if (candidate.blueShieldVerified) familyAstro += 5;
  if (candidate.lastActiveDaysAgo <= 7) familyAstro += 3;
  if (swipeHistory) {
    const passHits = (swipeHistory.passedCommunities[cComm] ?? 0) + (swipeHistory.passedCities[norm(candidate.citySlug)] ?? 0);
    const likeHits =
      (swipeHistory.likedCommunities[cComm] ?? 0) +
      (swipeHistory.likedProfessions[norm(candidate.professionSector)] ?? 0);
    familyAstro += Math.min(8, likeHits * 2) - Math.min(12, passHits * 2);
  }
  familyAstro = clamp(familyAstro);

  const overallScore = clamp(
    cultural * 0.2 +
      physical * 0.15 +
      geography * 0.15 +
      career * 0.15 +
      lifestyle * 0.15 +
      familyAstro * 0.2
  );

  return {
    targetUserId: candidate.userId,
    eligible: disqualificationReasons.length === 0,
    disqualificationReasons,
    overallScore: disqualificationReasons.length === 0 ? overallScore : 0,
    matrixScores: {
      cultural,
      physical,
      geography,
      career,
      lifestyle,
      familyAstro,
    },
    highlights: highlights.slice(0, 4),
    gaps: gaps.slice(0, 3),
  };
}
