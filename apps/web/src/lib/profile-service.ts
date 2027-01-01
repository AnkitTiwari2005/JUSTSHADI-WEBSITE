import { cache } from "react";
import { revalidateTag, unstable_cache } from "next/cache";
import { and, count, desc, eq, gte, inArray, ne, or, sql } from "drizzle-orm";
import { parseIncomeRank } from "./income.ts";
import {
  cmsBlogPosts,
  cmsFaqs,
  cmsJobs,
  cmsSeoDirectories,
  cmsServices,
  cmsStories,
  interests,
  interestSends,
  membershipPlans,
  partnerPreferences,
  photoAccessRequests,
  platformSettings,
  profileMedia,
  profilePrompts,
  profileViews,
  profiles,
  shortlists,
  swipes,
  userBlocks,
  users,
} from "@justshadi/db";
import {
  evaluateMatch,
  type MatchMemberProfile,
  type MemberPreferences,
  type SwipeSignalSummary,
} from "@justshadi/matching";
import { COMMUNITY_CANONICAL_MAP, CONCIERGE_SERVICES, MEMBERSHIP_PLANS, computeAgeFromDob } from "@justshadi/shared";
import { getDb, hasDatabase } from "./db";
import { discoverableOnly } from "./guards";
import { istMonthStart } from "./time";
import {
  DEMO_SEEKER,
  DEMO_SEEKER_PREFS,
  type PublicProfileCardDTO,
} from "./demo-profiles";
import { guestEducationLabel } from "./profile-cards";
import { publicName, publicNameParts } from "@justshadi/shared";

function formatHeightFeetInches(cm: number | null | undefined): string {
  if (!cm) return "Height not stated";
  const totalInches = Math.round(cm / 2.54);
  const feet = Math.floor(totalInches / 12);
  const inches = totalInches % 12;
  return `${feet}'${inches}"`;
}

function titleCaseSlug(slug: string | null | undefined): string {
  if (!slug) return "";
  return slug
    .split("-")
    .map((w) => (w ? w[0]!.toUpperCase() + w.slice(1) : ""))
    .join(" ");
}

function labelDiet(diet: string | null | undefined): string {
  if (diet === "pure_veg") return "Pure Veg";
  if (diet === "jain") return "Jain Vegetarian";
  if (diet === "no_onion_garlic") return "No Onion/Garlic";
  if (diet === "eggetarian") return "Eggetarian";
  if (diet === "non_veg") return "Non-Veg";
  return "Diet not stated";
}

function labelManglik(status: string | null | undefined): string {
  if (status === "manglik") return "Manglik";
  if (status === "anshik_manglik") return "Anshik Manglik";
  if (status === "non_manglik") return "Non-Manglik";
  return "Horoscope Confidential";
}

export function dbProfileToMatchMember(
  row: {
    userId: string;
    gender: "bride" | "groom";
    dob: string;
    age?: number;
    religion: string;
    communitySlug: string;
    maritalStatus: string;
    childrenStatus: string;
    ownGotra: string | null;
    maternalGotra: string | null;
    heightCm: number | null;
    weightKg: number | null;
    bodyType: string | null;
    bloodGroup: string | null;
    physicalStatus: string;
    motherTongue: string | null;
    spokenLanguages: string[];
    citySlug: string;
    stateSlug: string | null;
    metroCluster: string | null;
    countryCode: string;
    ownHouse: boolean;
    relocationWillingness: string | null;
    educationTier: string | null;
    professionSector: string | null;
    incomeBracketPersonal: string | null;
    workingAfterMarriage: string | null;
    diet: string | null;
    smoking: string | null;
    drinking: string | null;
    dailyRoutine: string | null;
    fitnessLevel: string | null;
    familyLivingPreference: string | null;
    petsPreference: string | null;
    hobbies: string[];
    familyType: string | null;
    familyValues: string | null;
    manglikStatus: string;
    matchDnaVector: number[];
    blueShieldVerified: boolean;
    profileCompletionPct: number;
  },
  lastActiveAt: Date | string | null
): MatchMemberProfile {
  const age = row.age ?? computeAgeFromDob(row.dob) ?? 26;
  const activeMs = lastActiveAt ? new Date(lastActiveAt).getTime() : NaN;
  const daysAgo = Number.isFinite(activeMs)
    ? Math.max(0, Math.floor((Date.now() - activeMs) / (24 * 60 * 60 * 1000)))
    : 1;

  return {
    userId: row.userId,
    gender: row.gender,
    age,
    religion: row.religion,
    communitySlug: COMMUNITY_CANONICAL_MAP[row.communitySlug.toLowerCase()] ?? row.communitySlug,
    maritalStatus: row.maritalStatus,
    childrenStatus: row.childrenStatus,
    ownGotra: row.ownGotra ?? undefined,
    maternalGotra: row.maternalGotra ?? undefined,
    heightCm: row.heightCm ?? (row.gender === "groom" ? 175 : 162),
    weightKg: row.weightKg ?? (row.gender === "groom" ? 72 : 55),
    bodyType: row.bodyType ?? undefined,
    bloodGroup: row.bloodGroup ?? undefined,
    physicalStatus: row.physicalStatus,
    motherTongue: row.motherTongue ?? "",
    spokenLanguages: row.spokenLanguages,
    citySlug: row.citySlug,
    stateSlug: row.stateSlug ?? undefined,
    metroCluster: row.metroCluster ?? undefined,
    countryCode: row.countryCode,
    ownHouse: row.ownHouse,
    relocationWillingness: row.relocationWillingness ?? "flexible",
    educationTier: row.educationTier ?? "bachelors",
    professionSector: row.professionSector ?? "other",
    incomeRank: parseIncomeRank(row.incomeBracketPersonal),
    workingAfterMarriage: row.workingAfterMarriage ?? "flexible",
    diet: row.diet ?? "",
    smoking: row.smoking ?? "never",
    drinking: row.drinking ?? "never",
    dailyRoutine: row.dailyRoutine ?? undefined,
    fitnessLevel: row.fitnessLevel ?? undefined,
    familyLivingPreference: row.familyLivingPreference ?? "joint",
    petsPreference: row.petsPreference ?? undefined,
    hobbies: row.hobbies,
    familyType: row.familyType ?? undefined,
    familyValues: row.familyValues ?? undefined,
    manglikStatus: row.manglikStatus,
    matchDnaVector: row.matchDnaVector,
    blueShieldVerified: row.blueShieldVerified,
    profileCompletionPct: row.profileCompletionPct,
    lastActiveDaysAgo: daysAgo,
  };
}

export function dbPrefsToEnginePrefs(
  prefs: {
    preferredGender: "bride" | "groom";
    ageMin: number;
    ageMax: number;
    heightMinCm: number;
    heightMaxCm: number;
    weightMinKg: number | null;
    weightMaxKg: number | null;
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
    strictDealbreakers: string[];
  } | null,
  fallbackGender: "bride" | "groom"
): MemberPreferences {
  if (!prefs) {
    return {
      ...DEMO_SEEKER_PREFS,
      preferredGender: fallbackGender,
    };
  }
  return {
    preferredGender: prefs.preferredGender,
    ageMin: prefs.ageMin,
    ageMax: prefs.ageMax,
    heightMinCm: prefs.heightMinCm,
    heightMaxCm: prefs.heightMaxCm,
    weightMinKg: prefs.weightMinKg ?? undefined,
    weightMaxKg: prefs.weightMaxKg ?? undefined,
    acceptedReligions: prefs.acceptedReligions,
    acceptedCommunities: prefs.acceptedCommunities,
    excludeSameGotra: prefs.excludeSameGotra,
    excludeMaternalGotra: prefs.excludeMaternalGotra,
    acceptedMaritalStatuses: prefs.acceptedMaritalStatuses,
    acceptedCities: prefs.acceptedCities,
    acceptedDiets: prefs.acceptedDiets,
    acceptedEducationTiers: prefs.acceptedEducationTiers,
    acceptedProfessions: prefs.acceptedProfessions,
    preferNonSmoker: prefs.preferNonSmoker,
    preferNonDrinker: prefs.preferNonDrinker,
    preferManglikMatch: prefs.preferManglikMatch,
    preferKundliGunaMin: prefs.preferKundliGunaMin,
    strictDealbreakers: prefs.strictDealbreakers,
  };
}

export interface ScoredProfileWithExtras extends PublicProfileCardDTO {
  phoneUnlocked?: string;
  employerUnlocked?: string;
  interestStatus?: string;
  isShortlisted?: boolean;
  bioShort?: string;
  videoUrl?: string;
  incomePersonal?: string;
  incomeFamily?: string;
  fatherOccupation?: string;
  motherOccupation?: string;
  siblingsSummary?: string;
  photoVisibility?: string;
  photoAccessGranted?: boolean;
}

/** Synthetic demo members are a dev/staging aid. In production a DB outage must show an empty/error state, never fake people. */
export function demoDataAllowed(): boolean {
  return false;
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

interface DirectoryUserLite {
  id: string;
  memberCode: string;
  lastLoginAt: Date | string | null;
}

interface DirectoryProfileLite {
  userId: string;
  gender: "bride" | "groom";
  firstName: string;
  lastName: string;
  dob: string;
  age?: number;
  religion: string;
  communitySlug: string;
  maritalStatus: string;
  childrenStatus: string;
  ownGotra: string | null;
  maternalGotra: string | null;
  heightCm: number | null;
  weightKg: number | null;
  bodyType: string | null;
  bloodGroup: string | null;
  physicalStatus: string;
  motherTongue: string | null;
  spokenLanguages: string[];
  citySlug: string;
  stateSlug: string | null;
  metroCluster: string | null;
  countryCode: string;
  ownHouse: boolean;
  relocationWillingness: string | null;
  educationTier: string | null;
  educationDetail: string | null;
  professionSector: string | null;
  occupationTitle: string | null;
  employerName: string | null;
  hideEmployerPublicly: boolean;
  incomeBracketPersonal: string | null;
  workingAfterMarriage: string | null;
  diet: string | null;
  smoking: string | null;
  drinking: string | null;
  dailyRoutine: string | null;
  fitnessLevel: string | null;
  familyLivingPreference: string | null;
  petsPreference: string | null;
  hobbies: string[];
  familyType: string | null;
  familyValues: string | null;
  manglikStatus: string;
  matchDnaVector: number[];
  blueShieldVerified: boolean;
  officeBiodataVerified: boolean;
  isElite: boolean;
  profileCompletionPct: number;
  bioShort?: string | null;
  incomeBracketFamily?: string | null;
  fatherOccupation?: string | null;
  motherOccupation?: string | null;
  siblingsSummary?: string | null;
}

interface DirectoryMediaLite {
  id: string;
  userId: string;
  mediaType: string;
  storageKeyWatermarked: string | null;
  isPrimary: boolean;
  visibility: "ALL_SIGNED_IN" | "ACCEPTED_ONLY" | "ON_REQUEST";
}

interface HydrateCandidateInput {
  user: DirectoryUserLite;
  profile: DirectoryProfileLite;
  mediaRows: DirectoryMediaLite[];
  prompts: { q: string; a: string }[];
  viewerId: string | null;
  seekerMember: MatchMemberProfile;
  seekerPrefs: MemberPreferences;
  seekerGenderView?: "bride" | "groom";
  acceptedPartnerIds: Set<string>;
  acceptedMetaByUser: Map<string, { phoneE164: string; memberCode: string; employerName: string | null }>;
  grantedPhotoOwnerIds: Set<string>;
  shortlistedIds: Set<string>;
  candPrefRow: Parameters<typeof dbPrefsToEnginePrefs>[0];
  swipeSignals?: SwipeSignalSummary;
}

function hydrateCandidateRowToDTO({
  user,
  profile,
  mediaRows,
  prompts,
  viewerId,
  seekerMember,
  seekerPrefs,
  seekerGenderView,
  acceptedPartnerIds,
  acceptedMetaByUser,
  grantedPhotoOwnerIds,
  shortlistedIds,
  candPrefRow,
  swipeSignals,
}: HydrateCandidateInput): ScoredProfileWithExtras {
  const primaryPhoto =
    mediaRows.find((m) => m.mediaType === "PHOTO" && m.isPrimary) ??
    mediaRows.find((m) => m.mediaType === "PHOTO");
  const videoRow = mediaRows.find((m) => m.mediaType === "VIDEO_60S");

  const isAccepted = acceptedPartnerIds.has(user.id);
  const isSeedShowcase = Boolean(primaryPhoto?.storageKeyWatermarked?.startsWith("/images/"));
  const photoAccessGranted = !primaryPhoto
    ? true
    : !viewerId
      ? isSeedShowcase && primaryPhoto.visibility === "ALL_SIGNED_IN"
      : primaryPhoto.visibility === "ALL_SIGNED_IN" ||
        (primaryPhoto.visibility === "ACCEPTED_ONLY" && isAccepted) ||
        grantedPhotoOwnerIds.has(user.id);

  let photoUrl = "/images/no-portrait.svg";
  if (primaryPhoto) {
    if (isSeedShowcase && primaryPhoto.storageKeyWatermarked) {
      photoUrl = primaryPhoto.storageKeyWatermarked;
    } else {
      photoUrl = `/api/media/${primaryPhoto.id}`;
    }
  }

  const raw = dbProfileToMatchMember(profile, user.lastLoginAt);
  const effectivePrefs =
    seekerGenderView || viewerId
      ? {
          ...seekerPrefs,
          preferredGender:
            seekerGenderView === "bride"
              ? ("groom" as const)
              : viewerId
                ? seekerPrefs.preferredGender
                : profile.gender,
        }
      : { ...seekerPrefs, preferredGender: profile.gender };

  const candEnginePrefs = candPrefRow
    ? dbPrefsToEnginePrefs(candPrefRow, profile.gender === "groom" ? "bride" : "groom")
    : undefined;
  const match = evaluateMatch(seekerMember, effectivePrefs, raw, candEnginePrefs, swipeSignals);

  // Strict privacy protection: public cards NEVER reveal the full first name, employer, mobile, or memberCode
  const safeOccupation = profile.occupationTitle || "Occupation not stated";
  const effectiveEmployer = (isAccepted ? acceptedMetaByUser.get(user.id)?.employerName : undefined) ?? profile.employerName;
  const showEmployer = Boolean(viewerId) && (isAccepted || !profile.hideEmployerPublicly);
  const professionLabel =
    showEmployer && effectiveEmployer
      ? `${safeOccupation} · ${effectiveEmployer}`
      : `${safeOccupation} · Employer Private`;

  const safeRaw: MatchMemberProfile = viewerId
    ? raw
    : {
        ...raw,
        ownGotra: undefined,
        maternalGotra: undefined,
        grandmotherGotra: undefined,
        bloodGroup: undefined,
        ownHouse: undefined,
        incomeRank: undefined,
        matchDnaVector: [],
      };

  return {
    userId: user.id,
    displayName: publicName(profile.firstName, profile.lastName),
    photoUrl: photoAccessGranted ? photoUrl : "/images/hero-mandap.webp",
    gender: profile.gender,
    age: raw.age,
    heightLabel: formatHeightFeetInches(profile.heightCm),
    // Only what the profile actually says; nothing is filled in for a blank.
    weightLabel: viewerId ? [profile.weightKg ? `${profile.weightKg} kg` : "", titleCaseSlug(profile.bodyType)].filter(Boolean).join(" · ") : "",
    cityLabel: titleCaseSlug(profile.citySlug) || "City not stated",
    communityLabel: titleCaseSlug(profile.communitySlug) || "Community not stated",
    ownGotra: viewerId ? (profile.ownGotra ?? "Not Specified") : "Signed-in members",
    maternalGotra: viewerId ? (profile.maternalGotra ?? "Not Specified") : "Signed-in members",
    educationLabel: viewerId
      ? profile.educationDetail || titleCaseSlug(profile.educationTier) || "Education not stated"
      : guestEducationLabel(profile.educationTier),
    professionLabel,
    dietLabel: labelDiet(profile.diet),
    manglikLabel: labelManglik(profile.manglikStatus),
    familyLabel: [profile.familyType ? `${titleCaseSlug(profile.familyType)} Family` : "Family type not stated", titleCaseSlug(profile.citySlug)].filter(Boolean).join(" · "),
    blueShieldVerified: profile.blueShieldVerified,
    officeBiodataVerified: profile.officeBiodataVerified,
    isElite: profile.isElite,
    prompts: viewerId ? prompts : [],
    hobbies: viewerId ? profile.hobbies : [],
    raw: safeRaw,
    match,
    isShortlisted: shortlistedIds.has(user.id),
    phoneUnlocked: (() => {
      if (!isAccepted) return undefined;
      const meta = acceptedMetaByUser.get(user.id);
      const ph = meta?.phoneE164 ?? "";
      const code = meta?.memberCode || user.memberCode;
      if (!ph || ph.startsWith("OFF-")) return `92502 31375 (Bhagyodya Desk · Ref ${code})`;
      return ph;
    })(),
    employerUnlocked: isAccepted ? (effectiveEmployer ?? undefined) : undefined,
    bioShort: viewerId ? (profile.bioShort ?? undefined) : undefined,
    videoUrl: viewerId && videoRow ? `/api/media/${videoRow.id}` : undefined,
    incomePersonal: viewerId ? (profile.incomeBracketPersonal ?? undefined) : undefined,
    incomeFamily: viewerId ? (profile.incomeBracketFamily ?? undefined) : undefined,
    fatherOccupation: viewerId ? (profile.fatherOccupation ?? undefined) : undefined,
    motherOccupation: viewerId ? (profile.motherOccupation ?? undefined) : undefined,
    siblingsSummary: viewerId ? (profile.siblingsSummary ?? undefined) : undefined,
    photoVisibility: primaryPhoto?.visibility ?? "NO_PHOTO",
    photoAccessGranted,
  };
}

/**
 * Shrinks a profile for the in-memory guest directory. SERVER ONLY: it keeps `raw` so pages can filter on it; anything sent
 * to a browser goes through toGuestCard() / toMemberCard() in ./profile-cards.
 */
function compactHomeProfile(p: ScoredProfileWithExtras): PublicProfileCardDTO {
  return {
    userId: p.userId,
    displayName: p.displayName,
    photoUrl: p.photoUrl,
    gender: p.gender,
    age: p.age,
    heightLabel: p.heightLabel,
    weightLabel: p.weightLabel,
    cityLabel: p.cityLabel,
    communityLabel: p.communityLabel,
    ownGotra: p.ownGotra,
    maternalGotra: p.maternalGotra,
    educationLabel: p.educationLabel,
    professionLabel: p.professionLabel,
    dietLabel: p.dietLabel,
    manglikLabel: p.manglikLabel,
    familyLabel: p.familyLabel,
    blueShieldVerified: p.blueShieldVerified,
    officeBiodataVerified: p.officeBiodataVerified,
    isElite: p.isElite,
    photoVisibility: p.photoVisibility,
    photoAccessGranted: p.photoAccessGranted,
    prompts: p.prompts.slice(0, 1).map((pr) => ({ q: pr.q, a: pr.a.slice(0, 140) })),
    hobbies: [],
    raw: {
      userId: p.raw.userId,
      gender: p.raw.gender,
      age: p.raw.age,
      religion: p.raw.religion,
      communitySlug: p.raw.communitySlug,
      maritalStatus: p.raw.maritalStatus,
      childrenStatus: p.raw.childrenStatus,
      physicalStatus: p.raw.physicalStatus,
      motherTongue: p.raw.motherTongue,
      citySlug: p.raw.citySlug,
      stateSlug: p.raw.stateSlug,
      metroCluster: p.raw.metroCluster,
      countryCode: p.raw.countryCode,
      professionSector: p.raw.professionSector,
      diet: p.raw.diet,
      spokenLanguages: [],
      hobbies: [],
      manglikStatus: p.raw.manglikStatus,
      gunaScoreOutOf36: p.raw.gunaScoreOutOf36,
      matchDnaVector: [],
      blueShieldVerified: p.raw.blueShieldVerified,
      profileCompletionPct: p.raw.profileCompletionPct,
      lastActiveDaysAgo: p.raw.lastActiveDaysAgo,
    },
    match: p.match
      ? {
          targetUserId: p.match.targetUserId,
          eligible: p.match.eligible,
          disqualificationReasons: [],
          overallScore: p.match.overallScore,
          matrixScores: p.match.matrixScores,
          highlights: p.match.highlights.slice(0, 2),
          gaps: [],
        }
      : undefined,
  };
}

export async function getSingleProfileById(
  targetId: string,
  viewerUserId: string | null = null
): Promise<ScoredProfileWithExtras | null> {
  if (targetId.startsWith("syn-") || !hasDatabase()) {
    return null;
  }
  if (!UUID_RE.test(targetId)) {
    return null;
  }

  try {
    const db = getDb();
    const viewerId = viewerUserId ?? null;

    const targetRowPromise = db
      .select({ user: users, profile: profiles })
      .from(profiles)
      .innerJoin(users, eq(profiles.userId, users.id))
      .where(
        and(
          eq(users.id, targetId),
          eq(users.accountStatus, "ACTIVE"),
          eq(profiles.isPaused, false),
          eq(users.role, "MEMBER"),
          discoverableOnly()
        )
      )
      .limit(1);

    const mediaPromise = db
      .select()
      .from(profileMedia)
      .where(and(eq(profileMedia.userId, targetId), eq(profileMedia.approvalStatus, "APPROVED")));

    const promptsPromise = db
      .select()
      .from(profilePrompts)
      .where(eq(profilePrompts.userId, targetId));

    const [
      targetRows,
      mediaRows,
      promptRows,
      viewerProfs,
      viewerUsers,
      viewerPrefsRows,
      candPrefsRows,
      blockRows,
      acceptedRows,
      photoReqRows,
      shortlistRows,
    ] = await Promise.all([
      targetRowPromise,
      mediaPromise,
      promptsPromise,
      viewerId ? db.select().from(profiles).where(eq(profiles.userId, viewerId)).limit(1) : Promise.resolve([]),
      viewerId ? db.select().from(users).where(eq(users.id, viewerId)).limit(1) : Promise.resolve([]),
      viewerId ? db.select().from(partnerPreferences).where(eq(partnerPreferences.userId, viewerId)).limit(1) : Promise.resolve([]),
      viewerId ? db.select().from(partnerPreferences).where(eq(partnerPreferences.userId, targetId)).limit(1) : Promise.resolve([]),
      viewerId
        ? db
            .select()
            .from(userBlocks)
            .where(
              or(
                and(eq(userBlocks.blockerId, viewerId), eq(userBlocks.blockedId, targetId)),
                and(eq(userBlocks.blockerId, targetId), eq(userBlocks.blockedId, viewerId))
              )
            )
            .limit(1)
        : Promise.resolve([]),
      viewerId
        ? db
            .select()
            .from(interests)
            .where(
              and(
                eq(interests.status, "ACCEPTED"),
                or(
                  and(eq(interests.senderId, viewerId), eq(interests.receiverId, targetId)),
                  and(eq(interests.senderId, targetId), eq(interests.receiverId, viewerId))
                )
              )
            )
            .limit(1)
        : Promise.resolve([]),
      viewerId
        ? db
            .select()
            .from(photoAccessRequests)
            .where(
              and(
                eq(photoAccessRequests.requesterId, viewerId),
                eq(photoAccessRequests.ownerId, targetId),
                eq(photoAccessRequests.status, "APPROVED")
              )
            )
            .limit(1)
        : Promise.resolve([]),
      viewerId
        ? db
            .select()
            .from(shortlists)
            .where(and(eq(shortlists.userId, viewerId), eq(shortlists.targetId, targetId)))
            .limit(1)
        : Promise.resolve([]),
    ]);

    const found = targetRows[0];
    if (!found || blockRows.length > 0) return null;

    let seekerMember: MatchMemberProfile = DEMO_SEEKER;
    let seekerPrefs: MemberPreferences = DEMO_SEEKER_PREFS;
    const viewerProf = viewerProfs[0];
    if (viewerProf) {
      seekerMember = dbProfileToMatchMember(viewerProf, viewerUsers[0]?.lastLoginAt ?? null);
      const opposite = viewerProf.gender === "groom" ? "bride" : "groom";
      seekerPrefs = dbPrefsToEnginePrefs(viewerPrefsRows[0] ?? null, opposite);
    }

    const prompts = promptRows
      .sort((a, b) => a.slot - b.slot)
      .map((p) => ({ q: p.promptQuestion, a: p.promptAnswer }));

    return hydrateCandidateRowToDTO({
      user: found.user,
      profile: found.profile,
      mediaRows,
      prompts,
      viewerId,
      seekerMember,
      seekerPrefs,
      acceptedPartnerIds: new Set(acceptedRows.length ? [targetId] : []),
      acceptedMetaByUser: new Map(
        acceptedRows.length
          ? [[found.user.id, { phoneE164: found.user.phoneE164, memberCode: found.user.memberCode, employerName: found.profile.employerName }]]
          : []
      ),
      grantedPhotoOwnerIds: new Set(photoReqRows.length ? [targetId] : []),
      shortlistedIds: new Set(shortlistRows.length ? [targetId] : []),
      candPrefRow: candPrefsRows[0] ?? null,
    });
  } catch (err) {
    console.error("[profile-service] single-profile query failed:", err);
    return null;
  }
}

type DirectoryPrefLite = NonNullable<Parameters<typeof dbPrefsToEnginePrefs>[0]> & { userId: string };

type UnpackedCatalog = {
  rows: { user: DirectoryUserLite; profile: DirectoryProfileLite }[];
  allMedia: DirectoryMediaLite[];
  allPrompts: { userId: string; q: string; a: string }[];
  candPrefsRows: DirectoryPrefLite[];
};

const VIS_VALUES: readonly ("ALL_SIGNED_IN" | "ACCEPTED_ONLY" | "ON_REQUEST")[] = [
  "ALL_SIGNED_IN",
  "ACCEPTED_ONLY",
  "ON_REQUEST",
];

async function fetchDirectoryCatalogPackedFromDb() {
  const db = getDb();
  const rows = await db
    .select({
      user: {
        id: users.id,
        lastLoginAt: users.lastLoginAt,
      },
      profile: {
        userId: profiles.userId,
        gender: profiles.gender,
        firstName: profiles.firstName,
        lastName: profiles.lastName,
        dob: profiles.dob,
        religion: profiles.religion,
        communitySlug: profiles.communitySlug,
        maritalStatus: profiles.maritalStatus,
        childrenStatus: profiles.childrenStatus,
        ownGotra: profiles.ownGotra,
        maternalGotra: profiles.maternalGotra,
        heightCm: profiles.heightCm,
        weightKg: profiles.weightKg,
        bodyType: profiles.bodyType,
        physicalStatus: profiles.physicalStatus,
        motherTongue: profiles.motherTongue,
        spokenLanguages: profiles.spokenLanguages,
        citySlug: profiles.citySlug,
        stateSlug: profiles.stateSlug,
        metroCluster: profiles.metroCluster,
        countryCode: profiles.countryCode,
        ownHouse: profiles.ownHouse,
        relocationWillingness: profiles.relocationWillingness,
        educationTier: profiles.educationTier,
        educationDetail: profiles.educationDetail,
        professionSector: profiles.professionSector,
        occupationTitle: profiles.occupationTitle,
        employerName: profiles.employerName,
        hideEmployerPublicly: profiles.hideEmployerPublicly,
        incomeBracketPersonal: profiles.incomeBracketPersonal,
        workingAfterMarriage: profiles.workingAfterMarriage,
        diet: profiles.diet,
        smoking: profiles.smoking,
        drinking: profiles.drinking,
        dailyRoutine: profiles.dailyRoutine,
        fitnessLevel: profiles.fitnessLevel,
        familyLivingPreference: profiles.familyLivingPreference,
        petsPreference: profiles.petsPreference,
        hobbies: profiles.hobbies,
        familyType: profiles.familyType,
        familyValues: profiles.familyValues,
        manglikStatus: profiles.manglikStatus,
        matchDnaVector: profiles.matchDnaVector,
        blueShieldVerified: profiles.blueShieldVerified,
        officeBiodataVerified: profiles.officeBiodataVerified,
        isElite: profiles.isElite,
        profileCompletionPct: profiles.profileCompletionPct,
      },
    })
    .from(profiles)
    .innerJoin(users, eq(profiles.userId, users.id))
    .where(
      and(
        eq(users.accountStatus, "ACTIVE"),
        eq(profiles.isPaused, false),
        eq(users.role, "MEMBER"),
        discoverableOnly()
      )
    );

  if (rows.length === 0) {
    return { r: [], m: [], p: [], c: [] } as const;
  }

  const targetIds = rows.map((r) => r.profile.userId);
  const [allMedia, rawPrompts, candPrefsRows] = await Promise.all([
    db
      .select({
        id: profileMedia.id,
        userId: profileMedia.userId,
        mediaType: profileMedia.mediaType,
        storageKeyWatermarked: profileMedia.storageKeyWatermarked,
        isPrimary: profileMedia.isPrimary,
        visibility: profileMedia.visibility,
      })
      .from(profileMedia)
      .where(and(inArray(profileMedia.userId, targetIds), eq(profileMedia.approvalStatus, "APPROVED"))),
    db
      .select({
        userId: profilePrompts.userId,
        promptQuestion: profilePrompts.promptQuestion,
        promptAnswer: profilePrompts.promptAnswer,
      })
      .from(profilePrompts)
      .where(and(inArray(profilePrompts.userId, targetIds), eq(profilePrompts.slot, 1))),
    db
      .select({
        userId: partnerPreferences.userId,
        preferredGender: partnerPreferences.preferredGender,
        ageMin: partnerPreferences.ageMin,
        ageMax: partnerPreferences.ageMax,
        heightMinCm: partnerPreferences.heightMinCm,
        heightMaxCm: partnerPreferences.heightMaxCm,
        weightMinKg: partnerPreferences.weightMinKg,
        weightMaxKg: partnerPreferences.weightMaxKg,
        acceptedReligions: partnerPreferences.acceptedReligions,
        acceptedCommunities: partnerPreferences.acceptedCommunities,
        excludeSameGotra: partnerPreferences.excludeSameGotra,
        excludeMaternalGotra: partnerPreferences.excludeMaternalGotra,
        acceptedMaritalStatuses: partnerPreferences.acceptedMaritalStatuses,
        acceptedCities: partnerPreferences.acceptedCities,
        acceptedDiets: partnerPreferences.acceptedDiets,
        acceptedEducationTiers: partnerPreferences.acceptedEducationTiers,
        acceptedProfessions: partnerPreferences.acceptedProfessions,
        preferNonSmoker: partnerPreferences.preferNonSmoker,
        preferNonDrinker: partnerPreferences.preferNonDrinker,
        preferManglikMatch: partnerPreferences.preferManglikMatch,
        preferKundliGunaMin: partnerPreferences.preferKundliGunaMin,
        strictDealbreakers: partnerPreferences.strictDealbreakers,
      })
      .from(partnerPreferences)
      .where(inArray(partnerPreferences.userId, targetIds)),
  ]);

  // Pack rows as positional tuples so JSON serialization stays well below Next.js 2 MB cache ceiling.
  const packedRows = rows.map(({ user, profile: pr }) => {
    const flags =
      (pr.ownHouse ? 1 : 0) |
      (pr.hideEmployerPublicly ? 2 : 0) |
      (pr.blueShieldVerified ? 4 : 0) |
      (pr.officeBiodataVerified ? 8 : 0) |
      (pr.isElite ? 16 : 0);
    const name = publicNameParts(pr.firstName, pr.lastName);
    const computedAge = computeAgeFromDob(pr.dob) ?? 26;
    return [
      user.id, // 0
      "", // 1: memberCode omitted from shared cache
      user.lastLoginAt ? new Date(user.lastLoginAt).toISOString() : null, // 2
      pr.gender === "groom" ? 1 : 0, // 3
      name.initial, // 4: initial only, never the full first name in shared cache
      name.surname, // 5
      computedAge, // 6: integer age only, never exact DOB in shared cache
      pr.religion, // 7
      pr.communitySlug, // 8
      pr.maritalStatus, // 9
      pr.childrenStatus, // 10
      pr.ownGotra, // 11
      pr.maternalGotra, // 12
      pr.heightCm, // 13
      pr.weightKg, // 14
      pr.bodyType, // 15
      null, // 16: bloodGroup omitted from shared cache
      pr.physicalStatus, // 17
      pr.motherTongue, // 18
      pr.spokenLanguages, // 19
      pr.citySlug, // 20
      pr.stateSlug, // 21
      pr.metroCluster, // 22
      pr.countryCode, // 23
      pr.relocationWillingness, // 24
      pr.educationTier, // 25
      pr.educationDetail, // 26
      pr.professionSector, // 27
      pr.occupationTitle, // 28
      pr.hideEmployerPublicly ? null : pr.employerName, // 29: hidden employers kept out of shared cache
      pr.incomeBracketPersonal, // 30
      pr.workingAfterMarriage, // 31
      pr.diet, // 32
      pr.smoking, // 33
      pr.drinking, // 34
      pr.dailyRoutine, // 35
      pr.fitnessLevel, // 36
      pr.familyLivingPreference, // 37
      pr.petsPreference, // 38
      pr.hobbies, // 39
      pr.familyType, // 40
      pr.familyValues, // 41
      pr.manglikStatus, // 42
      pr.matchDnaVector, // 43
      flags, // 44
      pr.profileCompletionPct, // 45
    ] as const;
  });

  const packedMedia = allMedia.map((m) => [
    m.id,
    m.userId,
    m.mediaType,
    m.storageKeyWatermarked?.startsWith("/images/") ? m.storageKeyWatermarked : null,
    m.isPrimary ? 1 : 0,
    VIS_VALUES.indexOf(m.visibility),
  ] as const);

  const packedPrompts = rawPrompts.map((p) => [
    p.userId,
    p.promptQuestion,
    p.promptAnswer.length > 96 ? `${p.promptAnswer.slice(0, 93)}...` : p.promptAnswer,
  ] as const);

  const packedPrefs = candPrefsRows.map((c) => [
    c.userId, // 0
    c.preferredGender === "groom" ? 1 : 0, // 1
    c.ageMin, // 2
    c.ageMax, // 3
    c.heightMinCm, // 4
    c.heightMaxCm, // 5
    c.weightMinKg, // 6
    c.weightMaxKg, // 7
    c.acceptedReligions, // 8
    c.acceptedCommunities, // 9
    (c.excludeSameGotra ? 1 : 0) |
      (c.excludeMaternalGotra ? 2 : 0) |
      (c.preferNonSmoker ? 4 : 0) |
      (c.preferNonDrinker ? 8 : 0) |
      (c.preferManglikMatch ? 16 : 0), // 10
    c.acceptedMaritalStatuses, // 11
    c.acceptedCities, // 12
    c.acceptedDiets, // 13
    c.acceptedEducationTiers, // 14
    c.acceptedProfessions, // 15
    c.preferKundliGunaMin, // 16
    c.strictDealbreakers, // 17
  ] as const);

  return { r: packedRows, m: packedMedia, p: packedPrompts, c: packedPrefs };
}

function unpackCatalog(packed: Awaited<ReturnType<typeof fetchDirectoryCatalogPackedFromDb>>): UnpackedCatalog {
  const rows = packed.r.map((t) => {
    const flags = t[44];
    return {
      user: {
        id: t[0],
        memberCode: t[1],
        lastLoginAt: t[2],
      },
      profile: {
        userId: t[0],
        gender: (t[3] === 1 ? "groom" : "bride") as "bride" | "groom",
        firstName: t[4],
        lastName: t[5],
        dob: "",
        age: t[6],
        religion: t[7],
        communitySlug: t[8],
        maritalStatus: t[9],
        childrenStatus: t[10],
        ownGotra: t[11],
        maternalGotra: t[12],
        heightCm: t[13],
        weightKg: t[14],
        bodyType: t[15],
        bloodGroup: t[16],
        physicalStatus: t[17],
        motherTongue: t[18],
        spokenLanguages: t[19],
        citySlug: t[20],
        stateSlug: t[21],
        metroCluster: t[22],
        countryCode: t[23],
        relocationWillingness: t[24],
        educationTier: t[25],
        educationDetail: t[26],
        professionSector: t[27],
        occupationTitle: t[28],
        employerName: t[29],
        incomeBracketPersonal: t[30],
        workingAfterMarriage: t[31],
        diet: t[32],
        smoking: t[33],
        drinking: t[34],
        dailyRoutine: t[35],
        fitnessLevel: t[36],
        familyLivingPreference: t[37],
        petsPreference: t[38],
        hobbies: t[39],
        familyType: t[40],
        familyValues: t[41],
        manglikStatus: t[42],
        matchDnaVector: t[43],
        ownHouse: Boolean(flags & 1),
        hideEmployerPublicly: Boolean(flags & 2),
        blueShieldVerified: Boolean(flags & 4),
        officeBiodataVerified: Boolean(flags & 8),
        isElite: Boolean(flags & 16),
        profileCompletionPct: t[45],
      },
    };
  });

  const allMedia: DirectoryMediaLite[] = packed.m.map((m) => ({
    id: m[0],
    userId: m[1],
    mediaType: m[2],
    storageKeyWatermarked: m[3],
    isPrimary: Boolean(m[4]),
    visibility: VIS_VALUES[m[5]] ?? "ALL_SIGNED_IN",
  }));

  const allPrompts = packed.p.map((p) => ({
    userId: p[0],
    q: p[1],
    a: p[2],
  }));

  const candPrefsRows: DirectoryPrefLite[] = packed.c.map((c) => {
    const f = c[10];
    return {
      userId: c[0],
      preferredGender: c[1] === 1 ? "groom" : "bride",
      ageMin: c[2],
      ageMax: c[3],
      heightMinCm: c[4],
      heightMaxCm: c[5],
      weightMinKg: c[6],
      weightMaxKg: c[7],
      acceptedReligions: c[8],
      acceptedCommunities: c[9],
      excludeSameGotra: Boolean(f & 1),
      excludeMaternalGotra: Boolean(f & 2),
      preferNonSmoker: Boolean(f & 4),
      preferNonDrinker: Boolean(f & 8),
      preferManglikMatch: Boolean(f & 16),
      acceptedMaritalStatuses: c[11],
      acceptedCities: c[12],
      acceptedDiets: c[13],
      acceptedEducationTiers: c[14],
      acceptedProfessions: c[15],
      preferKundliGunaMin: c[16],
      strictDealbreakers: c[17],
    };
  });

  return { rows, allMedia, allPrompts, candPrefsRows };
}

const getDiscoverableCatalogCached = unstable_cache(
  fetchDirectoryCatalogPackedFromDb,
  ["directory-catalog-v5"],
  { revalidate: 30, tags: ["directory-profiles"] }
);

let memCatalog: { expiresAt: number; builtAt: number; data: UnpackedCatalog } | null = null;
let catalogDirty = false;
let catalogGeneration = 0;
let catalogInflight: Promise<UnpackedCatalog> | null = null;
let lastTagRevalidateAt = 0;
let tagRevalidatePending = false;

/** A directory rebuild costs O(all discoverable members). Cap it so a user who edits (or an attacker who loops) cannot keep it cold. */
const MIN_CATALOG_REBUILD_MS = 2_000;

function tryRevalidateDirectoryTag(): void {
  try {
    revalidateTag("directory-profiles");
    lastTagRevalidateAt = Date.now();
    tagRevalidatePending = false;
  } catch {
    // Called during render or outside a request scope: keep it pending; the next route-handler call or the TTL clears it.
    tagRevalidatePending = true;
  }
}

/**
 * Call after anything that changes what the directory shows (pause, suspend, erase, verification, media, privacy edits).
 *
 * This is deliberately cheap and coalescing: any member can trigger it with an ordinary profile edit, so it must never
 * translate 1:1 into an expensive rebuild. It marks the catalog dirty; the next reader rebuilds, at most once per
 * MIN_CATALOG_REBUILD_MS per instance, and concurrent readers share one rebuild (single-flight).
 * Removals that must be instant (suspended / paused / erased / non-member) are handled separately and immediately by the
 * read-time `recentlyHiddenMemberIds` filter, so the coalescing window never delays a safety action.
 */
const RECENT_FILTER_TTL_MS = 2_000;
const LOCAL_OVERRIDE_TTL_MS = 90_000;
const localHiddenOverrides = new Map<string, number>();
const localEmployerHiddenOverrides = new Map<string, number>();
let recentHiddenCache: { expiresAt: number; ids: Set<string> } | null = null;
let recentHiddenInflight: Promise<Set<string>> | null = null;
let recentEmployerHiddenCache: { expiresAt: number; ids: Set<string> } | null = null;
let recentEmployerHiddenInflight: Promise<Set<string>> | null = null;

function pruneAndMergeOverrides(baseIds: Set<string>, overrides: Map<string, number>): Set<string> {
  if (overrides.size === 0) return baseIds;
  const now = Date.now();
  const merged = new Set(baseIds);
  for (const [id, exp] of overrides) {
    if (exp <= now) overrides.delete(id);
    else merged.add(id);
  }
  return merged;
}

export type InvalidateDirectoryOptions = {
  hiddenUserId?: string;
  shownUserId?: string;
  employerHiddenUserId?: string;
  employerShownUserId?: string;
};

export function invalidateDirectoryCache(options?: InvalidateDirectoryOptions): void {
  const overrideExp = Date.now() + LOCAL_OVERRIDE_TTL_MS;
  if (options?.hiddenUserId) {
    localHiddenOverrides.set(options.hiddenUserId, overrideExp);
    publicDirectoryMemo.clear();
  }
  if (options?.shownUserId) {
    localHiddenOverrides.delete(options.shownUserId);
  }
  if (options?.employerHiddenUserId) {
    localEmployerHiddenOverrides.set(options.employerHiddenUserId, overrideExp);
    publicDirectoryMemo.clear();
  }
  if (options?.employerShownUserId) {
    localEmployerHiddenOverrides.delete(options.employerShownUserId);
  }
  catalogDirty = true;
  if (Date.now() - lastTagRevalidateAt >= MIN_CATALOG_REBUILD_MS) tryRevalidateDirectoryTag();
  else tagRevalidatePending = true;
}

/**
 * Members whose visibility was REMOVED in the last few minutes. Coalesced in-memory (2 s single-flight) so repeated
 * warm reads pay zero remote DB round-trips while instant local overrides still remove a newly hidden member immediately.
 */
async function recentlyHiddenMemberIds(): Promise<Set<string>> {
  const now = Date.now();
  if (recentHiddenCache && recentHiddenCache.expiresAt > now) {
    return pruneAndMergeOverrides(recentHiddenCache.ids, localHiddenOverrides);
  }
  if (!recentHiddenInflight) {
    recentHiddenInflight = (async () => {
      try {
        const db = getDb();
        const rows = await db
          .select({ id: users.id })
          .from(users)
          .leftJoin(profiles, eq(profiles.userId, users.id))
          .where(
            and(
              sql`${users.updatedAt} > now() - interval '10 minutes'`,
              or(ne(users.accountStatus, "ACTIVE"), ne(users.role, "MEMBER"), eq(profiles.isPaused, true))
            )
          );
        const ids = new Set(rows.map((r) => r.id));
        recentHiddenCache = { expiresAt: Date.now() + RECENT_FILTER_TTL_MS, ids };
        return ids;
      } finally {
        recentHiddenInflight = null;
      }
    })();
  }
  const baseIds = await recentHiddenInflight;
  return pruneAndMergeOverrides(baseIds, localHiddenOverrides);
}

async function loadCatalog(): Promise<UnpackedCatalog> {
  const now = Date.now();
  const rebuildDue = catalogDirty && (!memCatalog || now - memCatalog.builtAt >= MIN_CATALOG_REBUILD_MS);
  if (memCatalog && memCatalog.expiresAt > now && !rebuildDue) return memCatalog.data;
  if (catalogInflight) return catalogInflight;
  catalogInflight = (async () => {
    try {
      if (rebuildDue) {
        catalogDirty = false;
        if (tagRevalidatePending) tryRevalidateDirectoryTag();
      }
      const data = unpackCatalog(await getDiscoverableCatalogCached());
      const built = Date.now();
      memCatalog = { expiresAt: built + 30_000, builtAt: built, data };
      catalogGeneration++;
      return data;
    } finally {
      catalogInflight = null;
    }
  })();
  return catalogInflight;
}

/** Members who switched "hide employer" ON recently: applied immediately via local override + 2 s coalesced DB filter. */
async function recentlyEmployerHiddenIds(): Promise<Set<string>> {
  const now = Date.now();
  if (recentEmployerHiddenCache && recentEmployerHiddenCache.expiresAt > now) {
    return pruneAndMergeOverrides(recentEmployerHiddenCache.ids, localEmployerHiddenOverrides);
  }
  if (!recentEmployerHiddenInflight) {
    recentEmployerHiddenInflight = (async () => {
      try {
        const rows = await getDb()
          .select({ id: profiles.userId })
          .from(profiles)
          .where(and(eq(profiles.hideEmployerPublicly, true), sql`${profiles.updatedAt} > now() - interval '10 minutes'`));
        const ids = new Set(rows.map((r) => r.id));
        recentEmployerHiddenCache = { expiresAt: Date.now() + RECENT_FILTER_TTL_MS, ids };
        return ids;
      } finally {
        recentEmployerHiddenInflight = null;
      }
    })();
  }
  const baseIds = await recentEmployerHiddenInflight;
  return pruneAndMergeOverrides(baseIds, localEmployerHiddenOverrides);
}

async function getDiscoverableCatalog(): Promise<UnpackedCatalog> {
  const catalog = await loadCatalog();
  const [hidden, employerHidden] = await Promise.all([recentlyHiddenMemberIds(), recentlyEmployerHiddenIds()]);
  if (hidden.size === 0 && employerHidden.size === 0) return catalog;
  const rows = catalog.rows
    .filter((r) => !hidden.has(r.profile.userId))
    .map((r) =>
      employerHidden.has(r.profile.userId) && !r.profile.hideEmployerPublicly
        ? { ...r, profile: { ...r.profile, hideEmployerPublicly: true, employerName: null } }
        : r
    );
  return { ...catalog, rows };
}

async function fetchDirectoryProfilesCore(options?: {
  viewerUserId?: string | null;
  seekerGenderView?: "bride" | "groom";
  excludeSwiped?: boolean;
  minIncomeRank?: number;
  sortByIncome?: boolean;
  excludeOwnGotra?: string;
  excludeMaternalGotra?: string;
}): Promise<ScoredProfileWithExtras[]> {
  if (!hasDatabase()) {
    return [];
  }

  try {
    const db = getDb();
    const viewerId = options?.viewerUserId ?? null;

    const blockedIds = new Set<string>();
    const swipedLeftIds = new Set<string>();
    const swipedRightIds = new Set<string>();
    const shortlistedIds = new Set<string>();
    const acceptedPartnerIds = new Set<string>();
    const acceptedMetaByUser = new Map<string, { phoneE164: string; memberCode: string; employerName: string | null }>();
    const grantedPhotoOwnerIds = new Set<string>();
    const swipeSignals: SwipeSignalSummary = {
      passedCommunities: {},
      passedCities: {},
      likedProfessions: {},
      likedCommunities: {},
    };

    let seekerMember: MatchMemberProfile =
      options?.seekerGenderView === "bride"
        ? { ...DEMO_SEEKER, gender: "bride", age: 26, ownGotra: "Mittal" }
        : DEMO_SEEKER;
    let seekerPrefs: MemberPreferences =
      options?.seekerGenderView === "bride"
        ? { ...DEMO_SEEKER_PREFS, preferredGender: "groom", heightMinCm: 170, heightMaxCm: 192 }
        : DEMO_SEEKER_PREFS;

    let catalog: UnpackedCatalog;

    if (viewerId) {
      // Everything about the viewer in four statements, sent together: the member's own rows, their links to other
      // members, accepted matches (with contact details) and swipes. Fewer round trips means a faster page.
      const [viewerRows, links, partnerRows, userSwipes, fetchedCatalog] = await Promise.all([
        db
          .select({ user: users, profile: profiles, prefs: partnerPreferences })
          .from(users)
          .leftJoin(profiles, eq(profiles.userId, users.id))
          .leftJoin(partnerPreferences, eq(partnerPreferences.userId, users.id))
          .where(eq(users.id, viewerId))
          .limit(1),
        db
          .select({ kind: sql<string>`'block'`, a: userBlocks.blockerId, b: userBlocks.blockedId })
          .from(userBlocks)
          .where(or(eq(userBlocks.blockerId, viewerId), eq(userBlocks.blockedId, viewerId)))
          .unionAll(
            db
              .select({ kind: sql<string>`'short'`, a: shortlists.userId, b: shortlists.targetId })
              .from(shortlists)
              .where(eq(shortlists.userId, viewerId))
          )
          .unionAll(
            db
              .select({ kind: sql<string>`'photo'`, a: photoAccessRequests.requesterId, b: photoAccessRequests.ownerId })
              .from(photoAccessRequests)
              .where(and(eq(photoAccessRequests.requesterId, viewerId), eq(photoAccessRequests.status, "APPROVED")))
          ),
        db
          .select({
            id: users.id,
            phoneE164: users.phoneE164,
            memberCode: users.memberCode,
            employerName: profiles.employerName,
          })
          .from(interests)
          .innerJoin(
            users,
            sql`${users.id} = case when ${interests.senderId} = ${viewerId} then ${interests.receiverId} else ${interests.senderId} end`
          )
          .leftJoin(profiles, eq(profiles.userId, users.id))
          .where(
            and(
              eq(interests.status, "ACCEPTED"),
              or(eq(interests.senderId, viewerId), eq(interests.receiverId, viewerId))
            )
          ),
        db
          .select()
          .from(swipes)
          .where(and(eq(swipes.actorId, viewerId), eq(swipes.isUndone, false))),
        getDiscoverableCatalog(),
      ]);

      catalog = fetchedCatalog;
      const viewerProf = viewerRows[0]?.profile;
      const viewerUser = viewerRows[0]?.user;
      const viewerPrefsRow = viewerRows[0]?.prefs;

      if (viewerProf) {
        seekerMember = dbProfileToMatchMember(viewerProf, viewerUser?.lastLoginAt ?? null);
        const opposite = viewerProf.gender === "groom" ? "bride" : "groom";
        seekerPrefs = dbPrefsToEnginePrefs(viewerPrefsRow ?? null, opposite);
      }

      for (const link of links) {
        if (link.kind === "block") blockedIds.add(link.a === viewerId ? link.b : link.a);
        else if (link.kind === "short") shortlistedIds.add(link.b);
        else grantedPhotoOwnerIds.add(link.b);
      }
      for (const pr of partnerRows) {
        acceptedPartnerIds.add(pr.id);
        acceptedMetaByUser.set(pr.id, {
          phoneE164: pr.phoneE164,
          memberCode: pr.memberCode,
          employerName: pr.employerName ?? null,
        });
      }
      for (const sw of userSwipes) {
        if (sw.action === "LEFT_PASS") swipedLeftIds.add(sw.targetId);
        if (sw.action === "RIGHT_LIKE") swipedRightIds.add(sw.targetId);
      }
    } else {
      catalog = await getDiscoverableCatalog();
    }

    const { rows, allMedia, allPrompts, candPrefsRows } = catalog;
    if (rows.length === 0) {
      return [];
    }

    const candPrefsByUser = new Map(candPrefsRows.map((p) => [p.userId, p]));

    for (const r of rows) {
      if (swipedLeftIds.has(r.profile.userId)) {
        swipeSignals.passedCommunities[r.profile.communitySlug] =
          (swipeSignals.passedCommunities[r.profile.communitySlug] ?? 0) + 1;
        swipeSignals.passedCities[r.profile.citySlug] =
          (swipeSignals.passedCities[r.profile.citySlug] ?? 0) + 1;
      }
      if (swipedRightIds.has(r.profile.userId)) {
        swipeSignals.likedCommunities[r.profile.communitySlug] =
          (swipeSignals.likedCommunities[r.profile.communitySlug] ?? 0) + 1;
        if (r.profile.professionSector) {
          swipeSignals.likedProfessions[r.profile.professionSector] =
            (swipeSignals.likedProfessions[r.profile.professionSector] ?? 0) + 1;
        }
      }
    }

    const mediaByUser = new Map<string, DirectoryMediaLite[]>();
    for (const m of allMedia) {
      const list = mediaByUser.get(m.userId) ?? [];
      list.push(m);
      mediaByUser.set(m.userId, list);
    }

    const promptsByUser = new Map<string, { q: string; a: string }[]>();
    for (const p of allPrompts) {
      const list = promptsByUser.get(p.userId) ?? [];
      list.push({ q: p.q, a: p.a });
      promptsByUser.set(p.userId, list);
    }

    const cards: ScoredProfileWithExtras[] = [];
    const serverIncomeRanks = new Map<string, number>();
    const excludeOwnNorm = options?.excludeOwnGotra?.trim().toLowerCase() ?? "";
    const excludeMaternalNorm = options?.excludeMaternalGotra?.trim().toLowerCase() ?? "";

    for (const { user, profile } of rows) {
      if (viewerId && user.id === viewerId) continue;
      if (blockedIds.has(user.id)) continue;
      if (options?.excludeSwiped && (swipedLeftIds.has(user.id) || swipedRightIds.has(user.id))) continue;
      if (excludeOwnNorm && (profile.ownGotra ?? "").trim().toLowerCase() === excludeOwnNorm) continue;
      if (excludeMaternalNorm && (profile.maternalGotra ?? "").trim().toLowerCase() === excludeMaternalNorm) continue;

      const raw = dbProfileToMatchMember(profile, user.lastLoginAt);
      const rawIncomeRank = raw.incomeRank ?? 0;
      if (options?.minIncomeRank && rawIncomeRank < options.minIncomeRank) continue;
      serverIncomeRanks.set(user.id, rawIncomeRank);

      cards.push(
        hydrateCandidateRowToDTO({
          user,
          profile,
          mediaRows: mediaByUser.get(user.id) ?? [],
          prompts: promptsByUser.get(user.id) ?? [],
          viewerId,
          seekerMember,
          seekerPrefs,
          seekerGenderView: options?.seekerGenderView,
          acceptedPartnerIds,
          acceptedMetaByUser,
          grantedPhotoOwnerIds,
          shortlistedIds,
          candPrefRow: viewerId ? candPrefsByUser.get(user.id) ?? null : null,
          swipeSignals,
        })
      );
    }

    if (options?.sortByIncome) {
      cards.sort((a, b) => (serverIncomeRanks.get(b.userId) ?? 0) - (serverIncomeRanks.get(a.userId) ?? 0));
    } else {
      // Pin curated /images/ showcase photos first, then photo-bearing members, then high-fit cards
      cards.sort((a, b) => {
        const aShow = a.photoUrl.includes("no-portrait") ? 0 : 1;
        const bShow = b.photoUrl.includes("no-portrait") ? 0 : 1;
        if (aShow !== bShow) return bShow - aShow;
        return (b.match?.overallScore ?? 0) - (a.match?.overallScore ?? 0);
      });
    }

    return cards;
  } catch (err) {
    console.error("[profile-service] directory query failed:", err);
    return [];
  }
}

function compactPublicCacheEntry(p: ScoredProfileWithExtras): ScoredProfileWithExtras {
  const c = compactHomeProfile(p);
  return {
    ...c,
    prompts: [],
    match: c.match
      ? {
          ...c.match,
          highlights: [],
        }
      : undefined,
  };
}

/**
 * Guest directory. The full scored list is several MB at realistic sizes, which Next's data cache REFUSES to store
 * (2 MB item limit) — it was silently recomputed on every guest request, an unauthenticated amplifier. Keep it in
 * per-instance memory instead: single-flight, tied to the catalog generation, small bounded key space.
 */
const publicDirectoryMemo = new Map<string, { gen: number; expiresAt: number; promise: Promise<ScoredProfileWithExtras[]> }>();
const PUBLIC_MEMO_MAX_KEYS = 12;

async function getPublicDirectoryMemo(
  seekerGenderView: "bride" | "groom" | null,
  minIncomeRank: number | null,
  sortByIncome: boolean,
  excludeOwnGotra: string | null,
  excludeMaternalGotra: string | null
): Promise<ScoredProfileWithExtras[]> {
  const runPublicCore = () =>
    fetchDirectoryProfilesCore({
      viewerUserId: null,
      seekerGenderView: seekerGenderView ?? undefined,
      minIncomeRank: minIncomeRank ?? undefined,
      sortByIncome,
      excludeOwnGotra: excludeOwnGotra ?? undefined,
      excludeMaternalGotra: excludeMaternalGotra ?? undefined,
    }).then((items) => items.map(compactPublicCacheEntry));

  if (!hasDatabase()) return runPublicCore();
  try {
    await loadCatalog(); // refreshes the catalog (single-flight) and bumps the generation when it was rebuilt
  } catch (err) {
    console.error("[profile-service] public catalog refresh failed:", err);
    return runPublicCore();
  }
  const key = JSON.stringify([seekerGenderView, minIncomeRank, sortByIncome, excludeOwnGotra, excludeMaternalGotra]);
  const now = Date.now();
  let entry = publicDirectoryMemo.get(key);
  if (!entry || entry.gen !== catalogGeneration || entry.expiresAt <= now) {
    const promise = runPublicCore();
    entry = { gen: catalogGeneration, expiresAt: now + 60_000, promise };
    if (publicDirectoryMemo.size >= PUBLIC_MEMO_MAX_KEYS) {
      const oldest = publicDirectoryMemo.keys().next().value;
      if (oldest !== undefined) publicDirectoryMemo.delete(oldest);
    }
    publicDirectoryMemo.set(key, entry);
    promise.catch(() => {
      if (publicDirectoryMemo.get(key) === entry) publicDirectoryMemo.delete(key);
    });
  }
  const items = await entry.promise;
  // Safety removals apply to the memo at read time as well.
  const hidden = await recentlyHiddenMemberIds().catch(() => new Set<string>());
  return hidden.size === 0 ? items : items.filter((i) => !hidden.has(i.userId));
}

export async function getDirectoryProfiles(options?: {
  viewerUserId?: string | null;
  seekerGenderView?: "bride" | "groom";
  excludeSwiped?: boolean;
  minIncomeRank?: number;
  sortByIncome?: boolean;
  excludeOwnGotra?: string;
  excludeMaternalGotra?: string;
}): Promise<ScoredProfileWithExtras[]> {
  if (!options?.viewerUserId && !options?.excludeSwiped) {
    return getPublicDirectoryMemo(
      options?.seekerGenderView ?? null,
      options?.minIncomeRank ?? null,
      Boolean(options?.sortByIncome),
      options?.excludeOwnGotra?.trim().toLowerCase() || null,
      options?.excludeMaternalGotra?.trim().toLowerCase() || null
    );
  }
  return fetchDirectoryProfilesCore(options);
}

export interface MemberQuotaSummary {
  pricingMode: "FREE_PROMO" | "PAID_ACTIVE";
  planCode: string;
  planName: string;
  dailyViewLimit: number | null;
  viewsUsedToday: number;
  monthlyInterestLimit: number | null;
  interestsUsedThisMonth: number;
  monthlyBoosts: number;
  boostedUntil: string | null;
}

export async function getMemberQuotaSummary(userId: string, planCode: string): Promise<MemberQuotaSummary> {
  if (!hasDatabase()) {
    return {
      pricingMode: "FREE_PROMO",
      planCode,
      planName: "Free",
      dailyViewLimit: 50,
      viewsUsedToday: 0,
      monthlyInterestLimit: 5,
      interestsUsedThisMonth: 0,
      monthlyBoosts: 0,
      boostedUntil: null,
    };
  }
  const db = getDb();
  const dayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const monthStart = istMonthStart();

  const [[settings], [plan], [prof], [viewsRow], [intRow]] = await Promise.all([
    db.select().from(platformSettings).where(eq(platformSettings.id, 1)).limit(1),
    db.select().from(membershipPlans).where(eq(membershipPlans.code, planCode)).limit(1),
    db.select().from(profiles).where(eq(profiles.userId, userId)).limit(1),
    db
      .select({ value: count() })
      .from(profileViews)
      .where(and(eq(profileViews.viewerId, userId), gte(profileViews.viewedAt, dayAgo))),
    db
      .select({ value: count() })
      .from(interestSends)
      .where(and(eq(interestSends.senderId, userId), gte(interestSends.sentAt, monthStart))),
  ]);

  const pricingMode = settings?.pricingMode ?? "FREE_PROMO";

  return {
    pricingMode,
    planCode,
    planName: plan?.name ?? "Free",
    dailyViewLimit: pricingMode === "FREE_PROMO" ? null : (plan?.dailyViewLimit ?? 50),
    viewsUsedToday: Number(viewsRow?.value ?? 0),
    monthlyInterestLimit: pricingMode === "FREE_PROMO" ? null : (plan?.monthlyInterestLimit ?? 5),
    interestsUsedThisMonth: Number(intRow?.value ?? 0),
    monthlyBoosts: plan?.monthlyBoosts ?? 0,
    boostedUntil: prof?.boostedUntil ? prof.boostedUntil.toISOString() : null,
  };
}

function normalizeLegacyWebpPath<T extends string | null | undefined>(url: T): T {
  if (typeof url === "string" && url.startsWith("/images/") && /\.(jpg|jpeg|png)$/i.test(url)) {
    return url.replace(/\.(jpg|jpeg|png)$/i, ".webp") as T;
  }
  return url;
}

const fetchSiteRuntimeDataCached = unstable_cache(
  async () => {
    const fallback = {
      pricingMode: "FREE_PROMO" as const,
      announcementText: "Blue-Shield verified profiles · Free registration in 45 seconds",
      panditGallery: [
        { title: "Kundli Desk", imageUrl: "/images/vedic-kundli-brass.webp", caption: "Bilingual Ashtakoot & Muhurat review" },
        { title: "Mandap Ceremony", imageUrl: "/images/hero-mandap.webp", caption: "Respectful Vedic blessings since 2005" },
      ],
      stories: [
        {
          id: "demo-s1",
          coupleNames: "Rohan & Ananya",
          cityLabel: "New Delhi & Gurugram",
          marriedDateLabel: "Married Nov 2026",
          quote:
            "Our families compared the 36-Guna Ashtakoot chart first, then met calmly with Pt. Shastri ji's desk at Rohini. Everything felt transparent and respectful.",
          photoStorageKey: "/images/hero-story-couple.webp",
        },
      ],
      faqs: [] as { id: string; question: string; answer: string }[],
      services: [...CONCIERGE_SERVICES],
      jobs: [] as { id: string; sortOrder: number; title: string; locationType: string; description: string }[],
      posts: [] as { id: string; slug: string; title: string; excerpt: string; publishedAt: Date | null }[],
      siteSeoTitle: "JustShadi | Trusted Family-First Hindu Matrimony & Kundli",
      siteSeoDescription:
        "Delhi NCR and Pan-India verified matrimonial profiles, 36-Guna Kundli matching, Gotra exclusion & Family Mode.",
      defaultPhotoVisibility: "ALL_SIGNED_IN" as const,
      deskConfig: {} as {
        announcementLink?: string;
        supportPhone?: string;
        whatsappDisplay?: string;
        whatsappE164?: string;
        deskHours?: string;
        ga4MeasurementId?: string;
        gscVerification?: string;
        ayanamsa?: "lahiri" | "raman" | "kp";
        acceptableGunaThreshold?: number;
        priorityTokenInr?: number;
        consultMinutes?: number;
        kundliGateEnabled?: boolean;
        intakeSecondCheck?: boolean;
        showcaseMedia?: {
          type: "image" | "video";
          videoBlobKey?: string;
          posterBlobKey?: string;
          mimeType?: string;
          byteSize?: number;
          originalByteSize?: number;
          durationSec?: number;
          width?: number;
          height?: number;
          mutedByDefault?: boolean;
          updatedAt?: string;
        };
      },
      verifiedMemberCount: 0, // unknown without a database: never publish an invented member count
      plans: MEMBERSHIP_PLANS.map((p) => ({
        ...p,
        features: [...p.features],
      })),
    };

    if (!hasDatabase()) return fallback;
    try {
      const db = getDb();
      const [[settings], stories, faqs, services, jobs, posts, [profCount], dbPlans] = await Promise.all([
        db.select().from(platformSettings).where(eq(platformSettings.id, 1)).limit(1),
        db.select().from(cmsStories).where(eq(cmsStories.isPublished, true)).orderBy(desc(cmsStories.createdAt)),
        db.select().from(cmsFaqs).where(eq(cmsFaqs.isPublished, true)).orderBy(cmsFaqs.sortOrder),
        db.select().from(cmsServices).orderBy(cmsServices.sortOrder),
        db.select().from(cmsJobs).where(eq(cmsJobs.isActive, true)).orderBy(cmsJobs.sortOrder),
        db
          .select()
          .from(cmsBlogPosts)
          .where(eq(cmsBlogPosts.isPublished, true))
          .orderBy(desc(cmsBlogPosts.publishedAt)),
        db.select({ value: count() }).from(profiles),
        db.select().from(membershipPlans),
      ]);

      const planByCode = new Map(dbPlans.map((p) => [p.code, p]));
      const mergedPlans = MEMBERSHIP_PLANS.map((base) => {
        const dbPlan = planByCode.get(base.code);
        if (!dbPlan) return { ...base, features: [...base.features] };
        return {
          ...base,
          name: dbPlan.name || base.name,
          monthlyInr: Number.isFinite(dbPlan.monthlyInr) ? dbPlan.monthlyInr : base.monthlyInr,
          annualInr: Number.isFinite(dbPlan.annualInr) ? dbPlan.annualInr : base.annualInr,
          dailyViewLimit: dbPlan.dailyViewLimit === undefined ? base.dailyViewLimit : dbPlan.dailyViewLimit,
          monthlyInterestLimit:
            dbPlan.monthlyInterestLimit === undefined ? base.monthlyInterestLimit : dbPlan.monthlyInterestLimit,
          monthlyBoosts: typeof dbPlan.monthlyBoosts === "number" ? dbPlan.monthlyBoosts : base.monthlyBoosts,
          features:
            Array.isArray(dbPlan.features) && dbPlan.features.length > 0 ? dbPlan.features : [...base.features],
        };
      });

      return {
        pricingMode: settings?.pricingMode ?? fallback.pricingMode,
        announcementText: settings?.announcementText ?? fallback.announcementText,
        panditGallery: settings?.panditGallery?.length
          ? settings.panditGallery.map((g) => ({ ...g, imageUrl: normalizeLegacyWebpPath(g.imageUrl) }))
          : fallback.panditGallery,
        siteSeoTitle: settings?.siteSeoTitle ?? fallback.siteSeoTitle,
        siteSeoDescription: settings?.siteSeoDescription ?? fallback.siteSeoDescription,
        defaultPhotoVisibility: settings?.defaultPhotoVisibility ?? fallback.defaultPhotoVisibility,
        deskConfig: (settings?.deskConfig ?? fallback.deskConfig) as typeof fallback.deskConfig,
        stories: stories.length
          ? stories.map((s) => ({ ...s, photoStorageKey: normalizeLegacyWebpPath(s.photoStorageKey) }))
          : fallback.stories,
        faqs,
        services: services.length ? services : fallback.services,
        jobs,
        posts,
        verifiedMemberCount: Number(profCount?.value ?? 0),
        plans: mergedPlans,
      };
    } catch (err) {
      console.error("[site-runtime] database read failed, serving fallback content:", err);
      return fallback;
    }
  },
  ["site-runtime-v3"],
  { revalidate: 120, tags: ["site-runtime"] }
);

export const getSiteRuntimeData = cache(async () => {
  const data = await fetchSiteRuntimeDataCached();
  return {
    ...data,
    posts: data.posts.map((p) => ({
      ...p,
      publishedAt: p.publishedAt ? new Date(p.publishedAt) : null,
    })),
  };
});

const fetchSeoDirectoryOverrides = unstable_cache(
  async () =>
    getDb()
      .select({ path: cmsSeoDirectories.path, seoTitle: cmsSeoDirectories.seoTitle, seoDescription: cmsSeoDirectories.seoDescription })
      .from(cmsSeoDirectories),
  ["seo-directory-overrides"],
  { revalidate: 120, tags: ["site-runtime"] }
);

/** Cached: it was read from the database on every visit to a directory page. Saving in the CMS clears it. */
export async function getSeoDirectoryOverride(path: string): Promise<{ seoTitle: string; seoDescription: string } | null> {
  if (!hasDatabase()) return null;
  try {
    const row = (await fetchSeoDirectoryOverrides()).find((r) => r.path === path);
    if (!row || (!row.seoTitle && !row.seoDescription)) return null;
    return { seoTitle: row.seoTitle, seoDescription: row.seoDescription };
  } catch {
    return null;
  }
}
