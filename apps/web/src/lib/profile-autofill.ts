import { searchKundliCities, type KundliCity } from "@justshadi/kundli";

export interface MemberProfilePayload {
  firstName?: string | null;
  lastName?: string | null;
  gender?: string | null;
  dob?: string | null;
  religion?: string | null;
  communitySlug?: string | null;
  subCaste?: string | null;
  ownGotra?: string | null;
  maternalGotra?: string | null;
  grandmotherGotra?: string | null;
  heightCm?: number | null;
  citySlug?: string | null;
  stateSlug?: string | null;
  nativeCity?: string | null;
  educationDetail?: string | null;
  college?: string | null;
  occupationTitle?: string | null;
  employerName?: string | null;
  incomeBracketPersonal?: string | null;
  familyType?: string | null;
  familyValues?: string | null;
  fatherOccupation?: string | null;
  motherOccupation?: string | null;
  siblingsSummary?: string | null;
  hobbies?: string[] | null;
  birthTime?: string | null;
  birthTimeUnknown?: boolean | null;
  birthPlace?: string | null;
  birthLat?: number | null;
  birthLng?: number | null;
  birthTz?: number | null;
  rashi?: string | null;
  nakshatra?: string | null;
  manglikStatus?: string | null;
  diet?: string | null;
  bioShort?: string | null;
}

export interface MemberUserPayload {
  mobile?: string | null;
  email?: string | null;
}

export interface MemberMediaItem {
  mediaType?: string | null;
  isPrimary?: boolean | null;
  approvalStatus?: string | null;
  url?: string | null;
}

export interface BiodataFieldsShape {
  invocation: string;
  fullName: string;
  dob: string;
  tob: string;
  pob: string;
  height: string;
  community: string;
  gotra: string;
  rashi: string;
  manglik: string;
  education: string;
  occupation: string;
  income: string;
  father: string;
  mother: string;
  siblings: string;
  familyType: string;
  nativePlace: string;
  hobbies: string;
  expectations: string;
  contact: string;
  address: string;
}

export interface KundliAutofillResult {
  name: string;
  gender: "male" | "female";
  dob: string;
  time: string;
  timeUnknown: boolean;
  place: string;
  lat: number;
  lng: number;
  tzOffsetHours: number;
}

function titleCase(raw: string): string {
  return raw
    .trim()
    .replace(/[-_]+/g, " ")
    .replace(/\s+/g, " ")
    .replace(/\b[a-z]/g, (ch) => ch.toUpperCase());
}

/** Converts height in centimetres to `5'10"` format cleanly. */
export function formatHeightCmToFeetInches(cm: number | null | undefined): string {
  if (!cm || !Number.isFinite(cm) || cm < 100 || cm > 240) return "";
  const totalInches = Math.round(cm / 2.54);
  const feet = Math.floor(totalInches / 12);
  const inches = totalInches % 12;
  return `${feet}'${inches}" (${Math.round(cm)} cm)`;
}

/** Converts `HH:MM` (24h) to `10:15 AM` (12h) for biodata cards; leaves already-formatted 12h times alone. */
export function formatTime24To12(raw: string | null | undefined): string {
  if (!raw) return "";
  const s = raw.trim();
  if (/\b(am|pm)\b/i.test(s)) return s.toUpperCase();
  const m = s.match(/^([01]?\d|2[0-3]):([0-5]\d)$/);
  if (!m) return s;
  const h24 = parseInt(m[1]!, 10);
  const mm = m[2]!;
  const suffix = h24 >= 12 ? "PM" : "AM";
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${mm} ${suffix}`;
}

function formatManglikLabel(status: string | null | undefined): string {
  switch ((status ?? "").toLowerCase()) {
    case "non_manglik":
      return "Non-Manglik";
    case "anshik_manglik":
      return "Anshik Manglik";
    case "manglik":
      return "Manglik";
    default:
      return "";
  }
}

function pickInvocationForReligion(religion: string | null | undefined): string {
  const r = (religion ?? "").toLowerCase();
  if (r.includes("jain")) return "॥ णमो अरिहंताणं ॥";
  if (r.includes("sikh")) return "ੴ सति नामु";
  return "॥ श्री गणेशाय नमः ॥";
}

function pickPrimaryPhotoUrl(media: MemberMediaItem[] | null | undefined): string | null {
  if (!Array.isArray(media) || media.length === 0) return null;
  const photos = media.filter((m) => (m.mediaType ?? "PHOTO") === "PHOTO" && Boolean(m.url));
  if (photos.length === 0) return null;
  const primaryApproved = photos.find((m) => m.isPrimary && m.approvalStatus === "APPROVED");
  if (primaryApproved?.url) return primaryApproved.url;
  const primary = photos.find((m) => m.isPrimary);
  if (primary?.url) return primary.url;
  const approved = photos.find((m) => m.approvalStatus === "APPROVED");
  return approved?.url ?? photos[0]?.url ?? null;
}

/**
 * Maps a signed-in member's database profile into printable Marriage Biodata card fields
 * without injecting sample placeholders over blank member fields.
 */
export function mapProfileToBiodata(
  profile: MemberProfilePayload,
  user?: MemberUserPayload | null,
  media?: MemberMediaItem[] | null
): { fields: Partial<BiodataFieldsShape>; photoUrl: string | null } {
  const fullName = [profile.firstName, profile.lastName].filter(Boolean).join(" ").trim();

  const religionLabel = profile.religion ? titleCase(profile.religion) : "";
  const commLabel = profile.communitySlug ? titleCase(profile.communitySlug) : "";
  const subLabel = profile.subCaste ? titleCase(profile.subCaste) : "";
  const communityParts: string[] = [];
  if (religionLabel) communityParts.push(religionLabel);
  if (commLabel && commLabel.toLowerCase() !== religionLabel.toLowerCase()) {
    communityParts.push(subLabel && !subLabel.toLowerCase().includes(commLabel.toLowerCase()) ? `${commLabel} (${subLabel})` : commLabel);
  } else if (subLabel && subLabel.toLowerCase() !== religionLabel.toLowerCase()) {
    communityParts.push(subLabel);
  }

  const gotraParts: string[] = [];
  if (profile.ownGotra?.trim()) gotraParts.push(titleCase(profile.ownGotra));
  if (profile.maternalGotra?.trim()) gotraParts.push(`Maternal: ${titleCase(profile.maternalGotra)}`);

  const rashiParts = [profile.rashi?.trim(), profile.nakshatra?.trim()].filter(Boolean) as string[];
  const eduParts = [profile.educationDetail?.trim(), profile.college?.trim() ? `(${profile.college.trim()})` : ""].filter(Boolean);
  const occParts = [profile.occupationTitle?.trim(), profile.employerName?.trim() ? `at ${profile.employerName.trim()}` : ""].filter(Boolean);
  const famParts = [profile.familyType ? titleCase(profile.familyType) : "", profile.familyValues ? `${titleCase(profile.familyValues)} Values` : ""].filter(Boolean);

  const cityLabel = profile.citySlug ? titleCase(profile.citySlug) : "";
  const stateLabel = profile.stateSlug ? titleCase(profile.stateSlug) : "";
  const addressLabel = [cityLabel, stateLabel].filter(Boolean).join(", ");

  const contactParts: string[] = [];
  if (user?.mobile?.trim()) contactParts.push(user.mobile.trim());
  if (user?.email?.trim()) contactParts.push(user.email.trim());

  const fields: Partial<BiodataFieldsShape> = {
    invocation: pickInvocationForReligion(profile.religion),
    ...(fullName ? { fullName } : {}),
    ...(profile.dob?.trim() ? { dob: profile.dob.trim() } : {}),
    tob: profile.birthTimeUnknown ? "Not Known" : formatTime24To12(profile.birthTime),
    pob: profile.birthPlace?.trim() ?? "",
    height: formatHeightCmToFeetInches(profile.heightCm),
    community: communityParts.join(" · "),
    gotra: gotraParts.join(" · "),
    rashi: rashiParts.join(" · "),
    manglik: formatManglikLabel(profile.manglikStatus) || "Non-Manglik",
    education: eduParts.join(" "),
    occupation: occParts.join(" "),
    income: profile.incomeBracketPersonal?.trim() ? titleCase(profile.incomeBracketPersonal) : "",
    father: profile.fatherOccupation?.trim() ?? "",
    mother: profile.motherOccupation?.trim() ?? "",
    siblings: profile.siblingsSummary?.trim() ?? "",
    familyType: famParts.join(" · "),
    nativePlace: profile.nativeCity?.trim() ? titleCase(profile.nativeCity) : "",
    hobbies: Array.isArray(profile.hobbies) && profile.hobbies.length > 0 ? profile.hobbies.map(titleCase).join(", ") : "",
    expectations: "",
    contact: contactParts.join(" · ") || "Available on mutual family consent",
    address: addressLabel,
  };

  return { fields, photoUrl: pickPrimaryPhotoUrl(media) };
}

/** Detects whether a saved `localStorage` draft is still the untouched sample template (`Aarav Gupta`). */
export function isUntouchedBiodataDraft(
  draft: Partial<BiodataFieldsShape> | null | undefined,
  defaults: BiodataFieldsShape
): boolean {
  if (!draft) return true;
  const sameName = (draft.fullName ?? defaults.fullName).trim() === defaults.fullName;
  const sameDob = (draft.dob ?? defaults.dob).trim() === defaults.dob;
  const sameFather = (draft.father ?? defaults.father).trim() === defaults.father;
  return sameName && sameDob && sameFather;
}

/**
 * Maps a signed-in member's database profile into Janam Kundli birth inputs,
 * falling back to city search coordinates if `birthLat`/`birthLng` were not stored yet.
 */
export function mapProfileToKundli(
  profile: MemberProfilePayload,
  lookupCity: (query: string) => KundliCity | undefined = (q) => searchKundliCities(q, 1)[0]
): KundliAutofillResult | null {
  const dob = (profile.dob ?? "").trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dob)) return null;

  const name = [profile.firstName, profile.lastName].filter(Boolean).join(" ").trim() || "Member";
  const gender: "male" | "female" = profile.gender === "bride" ? "female" : "male";

  const rawTime = (profile.birthTime ?? "").trim();
  const valid24 = /^([01]?\d|2[0-3]):([0-5]\d)$/.test(rawTime);
  const timeUnknown = Boolean(profile.birthTimeUnknown) || !valid24;
  const time = valid24
    ? `${rawTime.split(":")[0]!.padStart(2, "0")}:${rawTime.split(":")[1]!.padStart(2, "0")}`
    : "12:00";

  const rawPlace = (profile.birthPlace ?? "").trim() || (profile.citySlug ? titleCase(profile.citySlug) : "New Delhi, Delhi");
  const hasCoords =
    typeof profile.birthLat === "number" &&
    Number.isFinite(profile.birthLat) &&
    typeof profile.birthLng === "number" &&
    Number.isFinite(profile.birthLng);

  if (hasCoords) {
    return {
      name,
      gender,
      dob,
      time,
      timeUnknown,
      place: rawPlace,
      lat: profile.birthLat!,
      lng: profile.birthLng!,
      tzOffsetHours:
        typeof profile.birthTz === "number" && Number.isFinite(profile.birthTz) ? profile.birthTz : 5.5,
    };
  }

  const matched = lookupCity(rawPlace.split(",")[0] ?? rawPlace);
  return {
    name,
    gender,
    dob,
    time,
    timeUnknown,
    place: matched ? `${matched.name}, ${matched.state}${matched.country !== "India" ? `, ${matched.country}` : ""}` : rawPlace,
    lat: matched?.lat ?? 28.6139,
    lng: matched?.lng ?? 77.209,
    tzOffsetHours: matched?.tzOffsetHours ?? 5.5,
  };
}
