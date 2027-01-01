import { searchKundliCities } from "@justshadi/kundli";

export const DIET_VALUES = new Set(["pure_veg", "no_onion_garlic", "jain", "eggetarian", "non_veg"]);
export const MARITAL_VALUES = new Set(["never_married", "divorced", "awaiting_divorce", "widow_widower", "annulled"]);
export const MANGLIK_VALUES = new Set(["non_manglik", "manglik", "anshik_manglik", "dont_know"]);
export const EDUCATION_TIERS = new Set([
  "doctorate",
  "md_ms",
  "ca_cs_cma",
  "iit_iim",
  "masters",
  "bachelors",
  "diploma",
  "other",
]);
export const FAMILY_TYPES = new Set(["joint", "nuclear", "extended"]);

export function capStr(val: unknown, maxLen: number): string | undefined {
  if (typeof val !== "string") return undefined;
  const cleaned = val.replace(/\u0000/g, "").replace(/\s+/g, " ").trim();
  if (!cleaned) return undefined;
  return cleaned.length > maxLen ? cleaned.slice(0, maxLen).trim() : cleaned;
}

export function slugOrNull(val: unknown, maxLen: number): string | undefined {
  if (typeof val !== "string") return undefined;
  const cleaned = val
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/^-|-$/g, "");
  return cleaned ? cleaned.slice(0, maxLen) : undefined;
}

export function sanitizeEnum(val: unknown, allowed: Set<string>): string | undefined {
  if (typeof val !== "string") return undefined;
  const trimmed = val.trim().toLowerCase();
  return allowed.has(trimmed) ? trimmed : undefined;
}

export function sanitizeBirthTime(val: unknown): string | undefined {
  if (typeof val !== "string") return undefined;
  const m = val.trim().match(/^(\d{1,2}):(\d{2})(?:\s*(AM|PM))?$/i);
  if (!m) return undefined;
  let hh = Number(m[1]);
  const mm = Number(m[2]);
  const mer = m[3]?.toUpperCase();
  if (mm < 0 || mm > 59) return undefined;
  if (mer) {
    if (hh < 1 || hh > 12) return undefined;
    if (mer === "AM" && hh === 12) hh = 0;
    else if (mer === "PM" && hh !== 12) hh += 12;
  } else if (hh < 0 || hh > 23) {
    return undefined;
  }
  return `${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}`;
}

export function sanitizeHobbies(val: unknown): string[] {
  if (Array.isArray(val)) {
    return val
      .map((item) => capStr(String(item ?? ""), 40))
      .filter((s): s is string => Boolean(s && s.length >= 2))
      .slice(0, 8);
  }
  if (typeof val === "string") {
    return val
      .split(/[,/|]+/)
      .map((item) => capStr(item, 40))
      .filter((s): s is string => Boolean(s && s.length >= 2))
      .slice(0, 8);
  }
  return [];
}

export function resolveBirthCoordinates(
  birthPlace?: string,
  fallbackCitySlug?: string
): { birthLat: number | null; birthLng: number | null; birthTz: number | null } {
  const token = (birthPlace?.split(",")[0] ?? fallbackCitySlug?.replace(/-/g, " ") ?? "").trim();
  if (!token) return { birthLat: null, birthLng: null, birthTz: null };
  const hit = searchKundliCities(token, 1)[0];
  if (!hit) return { birthLat: null, birthLng: null, birthTz: null };
  return { birthLat: hit.lat, birthLng: hit.lng, birthTz: hit.tzOffsetHours };
}

export interface ExtendedProfileInput {
  religion?: string;
  communitySlug?: string;
  subCaste?: string;
  maritalStatus?: string;
  ownGotra?: string;
  maternalGotra?: string;
  grandmotherGotra?: string;
  heightCm?: number;
  weightKg?: number;
  complexion?: string;
  bloodGroup?: string;
  motherTongue?: string;
  citySlug?: string;
  stateSlug?: string;
  metroCluster?: string;
  countryCode?: string;
  nriResidencyStatus?: string;
  nativeCity?: string;
  ownHouse?: boolean;
  educationTier?: string;
  educationDetail?: string;
  college?: string;
  professionSector?: string;
  occupationTitle?: string;
  employerName?: string;
  incomeBracketPersonal?: string;
  diet?: string;
  birthTime?: string;
  birthTimeUnknown?: boolean;
  birthPlace?: string;
  rashi?: string;
  nakshatra?: string;
  charan?: number;
  manglikStatus?: string;
  familyType?: string;
  fatherOccupation?: string;
  motherOccupation?: string;
  siblingsSummary?: string;
  hobbies?: string[];
  bioShort?: string;
}

/**
 * Sanitizes extended biodata fields and resolves Astro coordinates + completion metrics cleanly
 * without allowing arbitrary strings into constrained enum or length-capped DB columns.
 */
export function buildProfileExtensionFields(row: ExtendedProfileInput) {
  const birthTime = sanitizeBirthTime(row.birthTime) ?? null;
  const birthPlace = capStr(row.birthPlace, 120) ?? null;
  // Only a stated birth place gives birth coordinates: the city someone lives in now says nothing about where they were born.
  const birthCoords = birthPlace ? resolveBirthCoordinates(birthPlace) : { birthLat: null, birthLng: null, birthTz: null };
  const birthTimeUnknown = typeof row.birthTimeUnknown === "boolean" ? row.birthTimeUnknown : !birthTime;

  // Blank means "not stated". These columns are NOT NULL, so blank is stored as "" instead of a made-up value.
  const maritalStatus = sanitizeEnum(row.maritalStatus, MARITAL_VALUES) ?? "";
  const manglikStatus = sanitizeEnum(row.manglikStatus, MANGLIK_VALUES) ?? "dont_know";
  const diet = sanitizeEnum(row.diet, DIET_VALUES) ?? null;
  const educationTier = sanitizeEnum(row.educationTier, EDUCATION_TIERS) ?? null;
  const familyType = sanitizeEnum(row.familyType, FAMILY_TYPES) ?? null;

  const charan =
    typeof row.charan === "number" && Number.isInteger(row.charan) && row.charan >= 1 && row.charan <= 4
      ? row.charan
      : null;

  const countryRaw = capStr(row.countryCode, 4)?.toUpperCase();
  const countryCode = countryRaw && /^[A-Z]{2}$/.test(countryRaw) ? countryRaw : "IN";

  const ext = {
    religion: slugOrNull(row.religion, 32) ?? "",
    subCaste: capStr(row.subCaste, 60) ?? null,
    maritalStatus,
    maternalGotra: capStr(row.maternalGotra, 60) ?? null,
    grandmotherGotra: capStr(row.grandmotherGotra, 60) ?? null,
    complexion: capStr(row.complexion, 24) ?? null,
    bloodGroup: capStr(row.bloodGroup, 8) ?? null,
    motherTongue: slugOrNull(row.motherTongue, 32) ?? null,
    stateSlug: slugOrNull(row.stateSlug, 60) ?? null,
    metroCluster: slugOrNull(row.metroCluster, 40) ?? null,
    countryCode,
    nriResidencyStatus: capStr(row.nriResidencyStatus, 40) ?? null,
    nativeCity: capStr(row.nativeCity, 80) ?? null,
    ownHouse: Boolean(row.ownHouse),
    educationTier,
    college: capStr(row.college, 120) ?? null,
    professionSector: slugOrNull(row.professionSector, 48) ?? null,
    employerName: capStr(row.employerName, 120) ?? null,
    incomeBracketPersonal: capStr(row.incomeBracketPersonal, 48) ?? null,
    diet,
    birthTime,
    birthTimeUnknown,
    birthPlace,
    birthLat: birthCoords.birthLat,
    birthLng: birthCoords.birthLng,
    birthTz: birthCoords.birthTz,
    rashi: capStr(row.rashi, 40) ?? null,
    nakshatra: capStr(row.nakshatra, 40) ?? null,
    charan,
    manglikStatus,
    familyType,
    fatherOccupation: capStr(row.fatherOccupation, 100) ?? null,
    motherOccupation: capStr(row.motherOccupation, 100) ?? null,
    siblingsSummary: capStr(row.siblingsSummary, 180) ?? null,
    hobbies: sanitizeHobbies(row.hobbies),
    bioShort: capStr(row.bioShort, 480) ?? null,
  };

  // Compute realistic profileCompletionPct (50 baseline -> up to 92 when full biodata is present)
  const richnessSignals = [
    row.ownGotra,
    ext.maternalGotra,
    row.heightCm,
    row.weightKg,
    row.educationDetail,
    row.occupationTitle,
    ext.diet,
    ext.birthTime,
    ext.birthPlace,
    ext.fatherOccupation,
    ext.motherOccupation,
    ext.incomeBracketPersonal,
    ext.bioShort,
  ].filter(Boolean).length;
  const profileCompletionPct = Math.min(92, 50 + richnessSignals * 3);
  const onboardingStage = richnessSignals >= 7 ? 4 : richnessSignals >= 3 ? 3 : 2;

  return { ...ext, profileCompletionPct, onboardingStage };
}

/**
 * Extracts optional CSV column extensions cleanly using flexible header aliases
 * so staff bulk spreadsheets can include maternal_gotra, marital_status, income, birth details, and family info.
 */
export function extractCsvExtensions(getCol: (...names: string[]) => string): Partial<ExtendedProfileInput> {
  const ownHouseRaw = getCol("own_house", "property").toLowerCase();
  return {
    religion: capStr(getCol("religion"), 32),
    subCaste: capStr(getCol("sub_caste", "subcaste"), 60),
    maritalStatus: getCol("marital_status", "marital") || undefined,
    maternalGotra: capStr(getCol("maternal_gotra", "mama_gotra"), 60),
    grandmotherGotra: capStr(getCol("grandmother_gotra", "dadi_gotra"), 60),
    complexion: capStr(getCol("complexion"), 24),
    bloodGroup: capStr(getCol("blood_group"), 8),
    stateSlug: getCol("state", "state_slug") || undefined,
    nativeCity: capStr(getCol("native_city", "native_place", "origin"), 80),
    ownHouse: ownHouseRaw ? /yes|true|1|own/.test(ownHouseRaw) : undefined,
    educationTier: getCol("education_tier") || undefined,
    college: capStr(getCol("college", "university"), 120),
    professionSector: getCol("profession_sector", "sector") || undefined,
    employerName: capStr(getCol("employer", "company"), 120),
    incomeBracketPersonal: capStr(getCol("income", "annual_income"), 48),
    birthTime: getCol("birth_time", "tob") || undefined,
    birthPlace: capStr(getCol("birth_place", "pob"), 120),
    rashi: capStr(getCol("rashi"), 40),
    nakshatra: capStr(getCol("nakshatra"), 40),
    manglikStatus: getCol("manglik", "manglik_status") || undefined,
    familyType: getCol("family_type") || undefined,
    fatherOccupation: capStr(getCol("father_occupation", "father"), 100),
    motherOccupation: capStr(getCol("mother_occupation", "mother"), 100),
    siblingsSummary: capStr(getCol("siblings", "siblings_summary"), 180),
    hobbies: sanitizeHobbies(getCol("hobbies")),
    bioShort: capStr(getCol("bio", "about", "bio_short"), 480),
  };
}
