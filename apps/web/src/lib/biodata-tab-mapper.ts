import type { ParsedBiodata } from "./biodata-parser.ts";
import {
  INITIAL_EXTENDED_FORM,
  type CoreIntakeFormState,
  type ExtendedIntakeFormState,
} from "../components/studio/biodataWorkspaceTypes.ts";

export interface MappedParsedFields {
  coreForm: CoreIntakeFormState;
  extendedForm: ExtendedIntakeFormState;
  staffNotes: string;
  autoFilledKeys: string[];
  checkKeys: string[];
}

export const INITIAL_CORE_FORM: CoreIntakeFormState = {
  firstName: "",
  lastName: "",
  gender: "bride",
  dob: "",
  mobile: "",
  communitySlug: "",
  ownGotra: "",
  citySlug: "",
  heightCm: "",
  weightKg: "",
  educationDetail: "",
  occupationTitle: "",
  diet: "",
};

/**
 * Maps ParsedBiodata into Core + Extended intake forms while computing AUTO vs CHECK provenance keys
 * so Rohini desk staff see immediately which fields were extracted vs inferred or missing.
 */
export function mapParsedBiodataToForms(
  parsed: ParsedBiodata,
  selectedMobile?: string
): MappedParsedFields {
  const mobile = selectedMobile || parsed.mobile || "";
  const coreForm: CoreIntakeFormState = {
    firstName: parsed.firstName || "",
    lastName: parsed.lastName || "",
    gender: parsed.gender,
    dob: parsed.dob || "",
    mobile,
    // Only a community written in the biodata is filled in. A guess from the surname or gotra is a suggestion.
    communitySlug: parsed.subCaste ? parsed.communitySlug : "",
    communitySuggestion: parsed.subCaste ? "" : parsed.communitySlug,
    ownGotra: parsed.ownGotra || "",
    citySlug: parsed.citySlug,
    heightCm: parsed.heightCm || "",
    weightKg: parsed.weightKg || "",
    educationDetail: parsed.education || "",
    occupationTitle: parsed.occupation || "",
    diet: parsed.diet || "",
  };

  const extendedForm: ExtendedIntakeFormState = {
    ...INITIAL_EXTENDED_FORM,
    subCaste: parsed.subCaste || "",
    // Blank when the biodata does not say: the desk fills it, the reader never does.
    religion: parsed.confidence.religionStated ? parsed.religion : "",
    maritalStatus: parsed.confidence.maritalStated ? parsed.maritalStatus : "",
    maternalGotra: parsed.maternalGotra || "",
    grandmotherGotra: parsed.grandmotherGotra || "",
    complexion: parsed.complexion || "",
    bloodGroup: parsed.bloodGroup || "",
    motherTongue: parsed.confidence.motherTongueStated ? parsed.motherTongue : "",
    stateSlug: parsed.stateSlug || "",
    nativeCity: parsed.nativeCity || "",
    countryCode: parsed.countryCode || "IN",
    nriResidencyStatus: parsed.nriResidencyStatus || "",
    ownHouse: Boolean(parsed.ownHouse),
    educationTier: parsed.educationTier || "",
    college: parsed.college || "",
    professionSector: parsed.professionSector || "",
    employerName: parsed.employerName || "",
    incomeBracketPersonal: parsed.incomeBracketPersonal || "",
    birthTime: parsed.birthTime || "",
    birthTimeUnknown: parsed.birthTimeUnknown,
    birthPlace: parsed.birthPlace || "",
    rashi: parsed.rashi || "",
    nakshatra: parsed.nakshatra || "",
    manglikStatus: parsed.manglikStatus || "dont_know",
    familyType: parsed.familyType || "",
    fatherOccupation: parsed.fatherOccupation || "",
    motherOccupation: parsed.motherOccupation || "",
    siblingsSummary: parsed.siblingsSummary || "",
    hobbiesText: parsed.hobbies.join(", "),
    bioShort: parsed.bioShort || "",
  };

  const autoFilledKeys: string[] = [];
  const checkKeys: string[] = [];

  if (parsed.firstName) autoFilledKeys.push("firstName");
  else checkKeys.push("firstName");

  if (parsed.lastName) autoFilledKeys.push("lastName");

  if (parsed.confidence.gender === "explicit") autoFilledKeys.push("gender");
  else checkKeys.push("gender");

  if (parsed.dob && !parsed.confidence.dobEstimated) autoFilledKeys.push("dob");
  else checkKeys.push("dob");

  if (mobile && (selectedMobile || !parsed.confidence.mobileNeedsCheck)) autoFilledKeys.push("mobile");
  else checkKeys.push("mobile");

  if (parsed.ownGotra) autoFilledKeys.push("ownGotra");
  if (parsed.maternalGotra) autoFilledKeys.push("maternalGotra");
  if (parsed.grandmotherGotra) autoFilledKeys.push("grandmotherGotra");
  // Only a community written in the biodata is a fact. One guessed from a surname or gotra (or the default) is not.
  if (parsed.subCaste && parsed.communitySlug) autoFilledKeys.push("communitySlug");
  else checkKeys.push("communitySlug");
  if (parsed.subCaste) autoFilledKeys.push("subCaste");
  if (parsed.confidence.religionStated) autoFilledKeys.push("religion");
  else checkKeys.push("religion");
  if (!parsed.confidence.motherTongueStated) checkKeys.push("motherTongue");
  if (parsed.confidence.maritalStated) autoFilledKeys.push("maritalStatus");
  else checkKeys.push("maritalStatus");
  if (parsed.citySlug && !parsed.confidence.cityInferred) autoFilledKeys.push("citySlug");
  else checkKeys.push("citySlug");
  if (parsed.stateSlug) autoFilledKeys.push("stateSlug");
  if (parsed.nativeCity) autoFilledKeys.push("nativeCity");
  if (parsed.heightCm) autoFilledKeys.push("heightCm");
  if (parsed.weightKg) autoFilledKeys.push("weightKg");
  if (parsed.complexion) autoFilledKeys.push("complexion");
  if (parsed.education) autoFilledKeys.push("educationDetail");
  if (parsed.educationTier) autoFilledKeys.push("educationTier");
  if (parsed.occupation) autoFilledKeys.push("occupationTitle");
  if (parsed.professionSector) autoFilledKeys.push("professionSector");
  if (parsed.employerName) autoFilledKeys.push("employerName");
  if (parsed.diet) autoFilledKeys.push("diet");
  else checkKeys.push("diet");
  if (parsed.fatherOccupation) autoFilledKeys.push("fatherOccupation");
  if (parsed.motherOccupation) autoFilledKeys.push("motherOccupation");
  if (parsed.siblingsSummary) autoFilledKeys.push("siblingsSummary");
  if (parsed.birthTime) autoFilledKeys.push("birthTime");
  if (parsed.birthPlace) autoFilledKeys.push("birthPlace");
  if (parsed.manglikStatus && parsed.manglikStatus !== "dont_know") autoFilledKeys.push("manglikStatus");
  if (parsed.rashi || parsed.nakshatra) autoFilledKeys.push("rashi");
  if (parsed.incomeBracketPersonal) autoFilledKeys.push("incomeBracketPersonal");
  if (parsed.bioShort) autoFilledKeys.push("bioShort");

  const staffNotes = parsed.unmappedLines.length > 0 ? parsed.unmappedLines.slice(0, 6).join("\n") : "";

  return {
    coreForm,
    extendedForm,
    staffNotes,
    autoFilledKeys,
    checkKeys,
  };
}

/** Formats tab display title and short age/gender subtitle (e.g. "29F · Needs details"). */
export function formatTabSummaryMeta(tab: {
  coreForm: CoreIntakeFormState;
  loading: boolean;
  createdLink: unknown;
  checked: boolean;
  missingCount: number;
}): { ageGenderTag: string; statusText: string } {
  let ageStr = "";
  if (/^\d{4}-\d{2}-\d{2}$/.test(tab.coreForm.dob)) {
    const yr = Number(tab.coreForm.dob.slice(0, 4));
    const age = Math.max(0, new Date().getFullYear() - yr);
    if (age >= 15 && age <= 85) ageStr = String(age);
  }
  const gChar = tab.coreForm.gender === "groom" ? "M" : "F";
  const ageGenderTag = ageStr ? `${ageStr}${gChar}` : gChar;

  if (tab.loading) return { ageGenderTag, statusText: "Reading..." };
  if (tab.createdLink) return { ageGenderTag, statusText: "Profile created" };
  if (tab.missingCount > 0) return { ageGenderTag, statusText: "Needs details" };
  if (tab.checked) return { ageGenderTag, statusText: "Checked" };
  return { ageGenderTag, statusText: "To check" };
}
