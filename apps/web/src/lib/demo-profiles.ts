import { type MatchMemberProfile, type MemberPreferences } from "@justshadi/matching";

export interface PublicProfileCardDTO {
  userId: string;
  displayName: string;
  photoUrl: string;
  gender: "bride" | "groom";
  age: number;
  heightLabel: string;
  weightLabel: string;
  cityLabel: string;
  communityLabel: string;
  ownGotra: string;
  maternalGotra: string;
  educationLabel: string;
  professionLabel: string;
  dietLabel: string;
  manglikLabel: string;
  familyLabel: string;
  blueShieldVerified: boolean;
  officeBiodataVerified: boolean;
  isElite: boolean;
  photoVisibility?: string;
  photoAccessGranted?: boolean;
  prompts: { q: string; a: string }[];
  hobbies: string[];
  raw: MatchMemberProfile;
  match?: import("@justshadi/matching").MatchEvaluationResult;
}

/** Neutral guest baseline used only to rank real database profiles when browsing signed out. */
export const DEMO_SEEKER: MatchMemberProfile = {
  userId: "guest-baseline",
  gender: "groom",
  age: 29,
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
  stateSlug: "uttar-pradesh",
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
  profileCompletionPct: 90,
  lastActiveDaysAgo: 1,
};

export const DEMO_SEEKER_PREFS: MemberPreferences = {
  preferredGender: "bride",
  ageMin: 24,
  ageMax: 30,
  heightMinCm: 155,
  heightMaxCm: 172,
  weightMinKg: 46,
  weightMaxKg: 68,
  acceptedReligions: ["hindu", "jain"],
  acceptedCommunities: ["agarwal", "jain", "baniya", "brahmin", "punjabi"],
  excludeSameGotra: true,
  excludeMaternalGotra: false,
  acceptedMaritalStatuses: ["never_married"],
  acceptedCities: [],
  acceptedDiets: ["pure_veg", "jain"],
  acceptedEducationTiers: [],
  acceptedProfessions: [],
  preferNonSmoker: true,
  preferNonDrinker: true,
  preferManglikMatch: false,
  preferKundliGunaMin: 18,
  strictDealbreakers: ["exclude_same_gotra", "marital_status"],
};

export function getScoredDemoProfiles(): PublicProfileCardDTO[] {
  return [];
}

/** Avoids confusing 0/100 scores in public anonymous previews caused by guest baseline gotra defaults. */
export function getDisplayMatchScore(profile: Pick<PublicProfileCardDTO, "match">, signedIn: boolean): number {
  const rawOverall = profile.match?.overallScore ?? 90;
  if (signedIn || rawOverall > 0) return rawOverall;
  const m = profile.match?.matrixScores;
  if (!m) return 90;
  return Math.round((m.cultural + m.physical + m.geography + m.career + m.lifestyle + m.familyAstro) / 6);
}
