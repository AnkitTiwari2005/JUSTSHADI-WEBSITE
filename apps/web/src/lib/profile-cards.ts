/**
 * What a LIST of profiles is allowed to send to the browser.
 *
 * Everything passed to a client component or returned by a list endpoint is readable by whoever receives the page, even
 * when the UI never shows it. So both functions below are explicit whitelists: a field added to the server-side profile
 * object stays on the server until it is deliberately listed here.
 *
 *  - Guests get the public teaser card.
 *  - Members get the card plus what a list screen needs (shortlist/interest state and, for ACCEPTED matches only, the
 *    unlocked contact). Biography, income, family occupations, video and the raw matching attributes are only returned by
 *    the single-profile view, which is what the daily view limit counts.
 */
import type { PublicProfileCardDTO } from "./demo-profiles";
import type { ScoredProfileWithExtras } from "./profile-service";

/** The card shape client components receive. `raw` is deliberately absent. */
export type ProfileCardData = Omit<PublicProfileCardDTO, "raw"> & {
  /** Shown in the compare table. The one value that used to be read from `raw`. */
  gunaScoreOutOf36?: number | null;
};

export type MemberProfileCard = ProfileCardData &
  Pick<ScoredProfileWithExtras, "phoneUnlocked" | "employerUnlocked" | "isShortlisted" | "interestStatus">;

const EDUCATION_TIER_LABELS: Record<string, string> = {
  doctorate: "Doctorate",
  md_ms: "MD / MS",
  ca_cs_cma: "CA / CS / CMA",
  iit_iim: "Premier Degree",
  masters: "Master's",
  bachelors: "Bachelor's",
  diploma: "Diploma",
};

/** Guests see the level of education, never the free-text detail (which usually names the institution). */
export function guestEducationLabel(tier: string | null | undefined): string {
  if (!tier) return "Education not stated";
  return EDUCATION_TIER_LABELS[tier] ?? "Graduate";
}

function baseCard(p: ScoredProfileWithExtras): ProfileCardData {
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
    prompts: p.prompts,
    hobbies: p.hobbies,
    match: p.match,
    gunaScoreOutOf36: p.raw.gunaScoreOutOf36 ?? null,
  };
}

export function toGuestCard(p: ScoredProfileWithExtras): ProfileCardData {
  return {
    ...baseCard(p),
    weightLabel: "",
    prompts: [],
    hobbies: [],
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

export function toMemberCard(p: ScoredProfileWithExtras): MemberProfileCard {
  return {
    ...baseCard(p),
    phoneUnlocked: p.phoneUnlocked,
    employerUnlocked: p.employerUnlocked,
    isShortlisted: p.isShortlisted,
    interestStatus: p.interestStatus,
  };
}
