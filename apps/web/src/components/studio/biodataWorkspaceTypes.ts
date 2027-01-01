import type { ExtractedImageCandidate, OcrLanguageMode } from "@/lib/biodata-extract/types";
import type { ExtractedContactNumber, ParsedBiodata } from "@/lib/biodata-parser";

export interface ExtendedIntakeFormState {
  subCaste: string;
  religion: string;
  maritalStatus: string;
  maternalGotra: string;
  grandmotherGotra: string;
  complexion: string;
  bloodGroup: string;
  motherTongue: string;
  stateSlug: string;
  nativeCity: string;
  countryCode: string;
  nriResidencyStatus: string;
  ownHouse: boolean;
  educationTier: string;
  college: string;
  professionSector: string;
  employerName: string;
  incomeBracketPersonal: string;
  birthTime: string;
  birthTimeUnknown: boolean;
  birthPlace: string;
  rashi: string;
  nakshatra: string;
  manglikStatus: string;
  familyType: string;
  fatherOccupation: string;
  motherOccupation: string;
  siblingsSummary: string;
  hobbiesText: string;
  bioShort: string;
}

export const INITIAL_EXTENDED_FORM: ExtendedIntakeFormState = {
  subCaste: "",
  religion: "",
  maritalStatus: "",
  maternalGotra: "",
  grandmotherGotra: "",
  complexion: "",
  bloodGroup: "",
  motherTongue: "",
  stateSlug: "",
  nativeCity: "",
  countryCode: "IN",
  nriResidencyStatus: "",
  ownHouse: false,
  educationTier: "",
  college: "",
  professionSector: "",
  employerName: "",
  incomeBracketPersonal: "",
  birthTime: "",
  birthTimeUnknown: true,
  birthPlace: "",
  rashi: "",
  nakshatra: "",
  manglikStatus: "dont_know",
  familyType: "",
  fatherOccupation: "",
  motherOccupation: "",
  siblingsSummary: "",
  hobbiesText: "",
  bioShort: "",
};

export interface DuplicateMatchItem {
  userId: string;
  memberCode: string;
  firstName: string;
  lastName: string;
  citySlug?: string;
  blueShieldVerified?: boolean;
  officeBiodataVerified?: boolean;
}

export interface CoreIntakeFormState {
  firstName: string;
  lastName: string;
  gender: "bride" | "groom";
  dob: string;
  mobile: string;
  communitySlug: string;
  /** Guessed from the surname or gotra when no community is written. Offered to the desk, never filled in by itself. */
  communitySuggestion?: string;
  ownGotra: string;
  citySlug: string;
  heightCm: string;
  weightKg: string;
  educationDetail: string;
  occupationTitle: string;
  diet: string;
}

export interface CreatedWorkspaceLink {
  userId?: string;
  firstName: string;
  mobile: string;
  memberCode: string;
  activationUrl: string;
  uploadedPhotos?: number;
}

export interface BiodataWorkspaceTab {
  /** The item's photos live in the shared queue and have not been loaded into this tab yet. */
  photosPending?: boolean;
  id: string;
  leadId?: string;
  queueItemId?: string;
  queueNumber?: number;
  queueStatus?: "TO_CHECK" | "IN_PROGRESS" | "SECOND_CHECK" | "APPROVED" | "REJECTED";
  firstCheckedById?: string | null;
  title: string;
  filename: string;
  format: string;
  sourceFile: File | null;
  pdfBytes: Uint8Array | null;
  imagePreviewUrl: string | null;
  pageCount: number;
  usedOcr: boolean;
  ocrLanguage: OcrLanguageMode;
  confidenceNote: string;
  rawText: string;
  parsed: ParsedBiodata | null;
  autoFilledKeys: string[];
  checkKeys: string[];
  additionalMobiles: ExtractedContactNumber[];
  coreForm: CoreIntakeFormState;
  extendedForm: ExtendedIntakeFormState;
  staffNotes: string;
  photos: ExtractedImageCandidate[];
  checked: boolean;
  loading: boolean;
  loadingMessage: string;
  saving: boolean;
  error: string | null;
  createdLink: CreatedWorkspaceLink | null;
  duplicates: DuplicateMatchItem[];
}

export type TabComputedStatus = "loading" | "created" | "needs_details" | "checked" | "to_check";

export function getTabMissingReasons(tab: BiodataWorkspaceTab): string[] {
  const reasons: string[] = [];
  if (!tab.coreForm.firstName.trim()) reasons.push("First name required");
  const digits = tab.coreForm.mobile.replace(/\D/g, "").slice(-10);
  if (!/^[6-9]\d{9}$/.test(digits)) reasons.push("Valid 10-digit mobile required");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(tab.coreForm.dob)) reasons.push("Valid DOB required");
  return reasons;
}

export function getTabStatus(tab: BiodataWorkspaceTab): TabComputedStatus {
  if (tab.loading) return "loading";
  if (tab.createdLink) return "created";
  if (getTabMissingReasons(tab).length > 0) return "needs_details";
  if (tab.checked) return "checked";
  return "to_check";
}

/** Upload picker list for biodata. SVG is left out on purpose: it can carry script. */
export const BIODATA_ACCEPT =
  ".pdf,.docx,.doc,.rtf,.odt,.txt,.html,.htm,.jpg,.jpeg,.png,.webp,.bmp,.gif,.heic,.heif,image/jpeg,image/png,image/webp,image/bmp,image/gif,image/heic,image/heif";
