export interface MatchMemberProfile {
  userId: string;
  gender: "bride" | "groom";
  age: number;

  // Matrix 1: Cultural & Identity
  religion: string;
  communitySlug: string;
  maritalStatus: string;
  childrenStatus: string;
  ownGotra?: string | null;
  maternalGotra?: string | null;
  grandmotherGotra?: string | null;

  // Matrix 2: Physical, Health & Demographics
  heightCm?: number | null;
  weightKg?: number | null;
  bodyType?: string | null;
  bloodGroup?: string | null;
  physicalStatus?: string;
  motherTongue?: string | null;
  spokenLanguages: string[];

  // Matrix 3: Geography, Property & Relocation
  citySlug: string;
  stateSlug?: string | null;
  metroCluster?: string | null;
  countryCode: string;
  nativeCity?: string | null;
  ownHouse?: boolean;
  relocationWillingness?: string | null;

  // Matrix 4: Education, Career & Financial Parity
  educationTier?: string | null;
  professionSector?: string | null;
  incomeRank?: number | null; // 1..10 normalized bracket ordinal
  workingAfterMarriage?: string | null;

  // Matrix 5: Lifestyle, Diet, Routine & Hobbies
  diet?: string | null;
  smoking?: string | null;
  drinking?: string | null;
  dailyRoutine?: string | null;
  fitnessLevel?: string | null;
  familyLivingPreference?: string | null;
  petsPreference?: string | null;
  hobbies: string[];

  // Matrix 6: Family Values, Astrology & Match DNA
  familyType?: string | null;
  familyValues?: string | null;
  familyAffluenceRank?: number | null; // 1..5
  manglikStatus: string;
  gunaScoreOutOf36?: number | null;
  matchDnaVector: number[];
  blueShieldVerified: boolean;
  profileCompletionPct: number;
  lastActiveDaysAgo: number;
}

export interface MemberPreferences {
  preferredGender: "bride" | "groom";
  ageMin: number;
  ageMax: number;
  heightMinCm: number;
  heightMaxCm: number;
  weightMinKg?: number | null;
  weightMaxKg?: number | null;
  acceptedReligions: string[];
  acceptedCommunities: string[];
  excludeSameGotra: boolean;
  excludeMaternalGotra: boolean;
  acceptedMaritalStatuses: string[];
  acceptedCities: string[];
  acceptedDiets: string[];
  acceptedEducationTiers: string[];
  acceptedProfessions: string[];
  preferNonSmoker: boolean;
  preferNonDrinker: boolean;
  preferManglikMatch: boolean;
  preferKundliGunaMin: number;
  strictDealbreakers: string[]; // e.g., ["legal_age", "exclude_same_gotra", "marital_status", "diet", "height"]
}

export interface SwipeSignalSummary {
  passedCommunities: Record<string, number>;
  passedCities: Record<string, number>;
  likedProfessions: Record<string, number>;
  likedCommunities: Record<string, number>;
}

export interface MatchEvaluationResult {
  targetUserId: string;
  eligible: boolean;
  disqualificationReasons: string[];
  overallScore: number;
  matrixScores: {
    cultural: number;
    physical: number;
    geography: number;
    career: number;
    lifestyle: number;
    familyAstro: number;
  };
  highlights: string[];
  gaps: string[];
}
