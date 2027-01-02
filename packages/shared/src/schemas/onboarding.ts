import { z } from "zod";
import "./messages.ts";
import { LEGAL_MIN_AGE } from "../constants/directories.ts";
import {
  isValidIndianMobile,
  normalizeIndianMobile,
  parseIsoDate,
  passwordStrengthIssue,
} from "../utils/validation.ts";

export function computeAgeFromDob(dobStr: string, now: Date = new Date()): number | null {
  const parts = parseIsoDate(dobStr);
  if (!parts) return null;
  let age = now.getUTCFullYear() - parts.year;
  const m = now.getUTCMonth() + 1 - parts.month;
  if (m < 0 || (m === 0 && now.getUTCDate() < parts.day)) {
    age--;
  }
  return age;
}

/** Letters (any script), combining marks, spaces and . ' - only. Blocks markup and digits in names. */
const PERSON_NAME_RE = /^[\p{L}\p{M}][\p{L}\p{M} .'’-]*$/u;
const personName = (min: number, minMsg: string) =>
  z.string().trim().min(min, minMsg).max(60).regex(PERSON_NAME_RE, "Names may contain letters, spaces, . ' and - only.");

export const IndianMobileSchema = z
  .string()
  .trim()
  .transform((v) => normalizeIndianMobile(v))
  .refine((v) => /^[6-9][0-9]{9}$/.test(v), {
    message: "Please enter a valid 10-digit Indian mobile number starting with 6–9.",
  });

/** Stage 0 — Lightweight <45-second initial signup (7 essential inputs + explicit DPDP consent). */
export const Stage0RegisterSchema = z
  .object({
    createdFor: z.enum(["myself", "son", "daughter", "brother", "sister", "relative_friend"]),
    gender: z.enum(["bride", "groom"]),
    firstName: personName(2, "First name must be at least 2 characters"),
    lastName: personName(1, "Last name is required"),
    dob: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date of birth must be YYYY-MM-DD"),
    community: z.string().trim().min(2).max(60),
    city: z.string().trim().min(2).max(80),
    mobile: IndianMobileSchema,
    email: z.string().trim().email("Enter a valid email address").optional().or(z.literal("")),
    password: z.string().min(8, "Password must be at least 8 characters").max(128),
    acceptedTermsPrivacy: z.literal(true, {
      error: () => "You must accept the Terms of Use and Privacy Policy to continue.",
    }),
  })
  .superRefine((data, ctx) => {
    const pwIssue = passwordStrengthIssue(data.password, { mobile: data.mobile, email: data.email });
    if (pwIssue) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["password"], message: pwIssue });
    }
    const age = computeAgeFromDob(data.dob);
    if (age === null) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["dob"], message: "Invalid date of birth." });
      return;
    }
    if (age < 0) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["dob"], message: "Date of birth cannot be in the future." });
      return;
    }
    const minReq = data.gender === "bride" ? LEGAL_MIN_AGE.BRIDE : LEGAL_MIN_AGE.GROOM;
    if (age < minReq) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["dob"],
        message: `Legal minimum age is ${minReq}+ for a ${data.gender} under Indian law.`,
      });
    }
    if (age > 85) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["dob"], message: "Please check birth year." });
    }
  });

/** Stage 1 — Physical & Cultural Tuning triggered on Swipe / Gotra / Height filters. */
export const Stage1PhysicalCulturalSchema = z.object({
  heightCm: z.number().int().min(120).max(225),
  weightKg: z.number().int().min(35).max(160),
  bodyType: z.enum(["slim", "athletic", "average", "heavy"]),
  ownGotra: z.string().trim().min(2).max(60),
  maternalGotra: z.string().trim().max(60).optional(),
  grandmotherGotra: z.string().trim().max(60).optional(),
  maritalStatus: z.enum(["never_married", "divorced", "awaiting_divorce", "widow_widower", "annulled"]),
  childrenStatus: z.enum(["none", "has_children_living_together", "has_children_separate"]).default("none"),
});

/** Stage 2 — Photo + Career triggered on First Right-Swipe / Interest. */
export const Stage2CareerSchema = z.object({
  educationTier: z.enum(["doctorate", "md_ms", "ca_cs_cma", "iit_iim", "masters", "bachelors", "diploma", "other"]),
  educationDetail: z.string().trim().min(2).max(120),
  professionSector: z.string().trim().min(2).max(80),
  occupationTitle: z.string().trim().min(2).max(120),
  bioShort: z.string().trim().min(10).max(500).optional(),
});

/** Stage 3 — Horoscope details triggered when checking Kundli / Compatibility. */
export const Stage3HoroscopeSchema = z.object({
  dob: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date of birth must be YYYY-MM-DD").optional(),
  birthTimeUnknown: z.boolean().default(false),
  birthTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).optional().or(z.literal("")),
  birthPlace: z.string().trim().min(2).max(120),
  birthLat: z.number().min(-90).max(90),
  birthLng: z.number().min(-180).max(180),
  birthTz: z.number().min(-12).max(14),
  manglikStatus: z.enum(["non_manglik", "manglik", "anshik_manglik", "dont_know"]),
  rashi: z.string().trim().max(40).optional(),
  nakshatra: z.string().trim().max(40).optional(),
  charan: z.number().int().min(1).max(4).optional(),
});

/** Stage 4 — Family, Income, Blood Group & Lifestyle triggered on Family Mode / Lifestyle Filters. */
export const Stage4FamilyLifestyleSchema = z.object({
  bloodGroup: z.enum(["A+", "A-", "B+", "B-", "O+", "O-", "AB+", "AB-", "unknown"]).optional(),
  physicalStatus: z.enum(["standard", "differently_abled"]).default("standard"),
  healthNotes: z.string().trim().max(240).optional(),
  familyType: z.enum(["joint", "nuclear", "extended"]),
  familyValues: z.enum(["traditional", "moderate", "liberal"]),
  fatherOccupation: z.string().trim().min(2).max(100),
  motherOccupation: z.string().trim().min(2).max(100),
  siblingsSummary: z.string().trim().max(160),
  incomeBracketPersonal: z.string().trim().min(2).max(60),
  incomeBracketFamily: z.string().trim().max(60).optional(),
  diet: z.enum(["pure_veg", "no_onion_garlic", "jain", "eggetarian", "non_veg"]),
  smoking: z.enum(["never", "occasionally", "regularly"]),
  drinking: z.enum(["never", "socially", "regularly"]),
  dailyRoutine: z.enum(["early_bird", "night_owl", "balanced"]).optional(),
  fitnessLevel: z.enum(["daily", "moderate", "light"]).optional(),
  petsPreference: z.enum(["love_pets", "neutral", "no_pets"]).optional(),
  ownHouse: z.boolean().default(false),
  relocationWillingness: z.enum(["open_anywhere", "within_india_only", "same_city_preferred", "open_abroad"]),
  workingAfterMarriage: z.enum(["yes", "flexible", "homemaker_preferred"]).default("flexible"),
});

/** Search query parameters enforcing ageMin <= ageMax and PCMA Groom >= 21. */
export const SearchFilterSchema = z
  .object({
    g: z.enum(["all", "bride", "groom"]).default("all"),
    ageMin: z.coerce.number().int().min(18).max(70).optional(),
    ageMax: z.coerce.number().int().min(18).max(75).optional(),
    heightMinCm: z.coerce.number().int().min(120).max(225).optional(),
    heightMaxCm: z.coerce.number().int().min(120).max(225).optional(),
    weightMinKg: z.coerce.number().int().min(35).max(160).optional(),
    weightMaxKg: z.coerce.number().int().min(35).max(160).optional(),
    religion: z.string().trim().max(40).optional(),
    community: z.array(z.string().trim().max(40)).optional(),
    city: z.array(z.string().trim().max(60)).optional(),
    gotra: z.array(z.string().trim().max(60)).optional(),
    excludeOwnGotra: z.boolean().default(false),
    diet: z.array(z.string().trim().max(30)).optional(),
    manglikOnly: z.boolean().default(false),
    maritalStatus: z.array(z.string().trim().max(30)).optional(),
    educationTier: z.array(z.string().trim().max(40)).optional(),
    professionSector: z.array(z.string().trim().max(40)).optional(),
    verifiedOnly: z.boolean().default(false),
    q: z.string().trim().max(100).optional(),
    sort: z.enum(["match_score", "newest", "youngest", "verified"]).default("match_score"),
    page: z.coerce.number().int().min(1).max(500).default(1),
  })
  .superRefine((f, ctx) => {
    if (f.g === "groom" && f.ageMin !== undefined && f.ageMin < LEGAL_MIN_AGE.GROOM) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["ageMin"],
        message: "Minimum legal age to search grooms is 21.",
      });
    }
    if (f.ageMin !== undefined && f.ageMax !== undefined && f.ageMin > f.ageMax) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["ageMin"],
        message: "Minimum age cannot exceed maximum age.",
      });
    }
  });

export const LeadEnquirySchema = z
  .object({
    source: z.enum(["contact", "callback", "exit_review", "advisor", "service", "elite", "pandit_ji", "newsletter"]),
    name: z.string().trim().min(2, "Please enter your name.").max(80).optional(),
    mobile: z
      .string()
      .trim()
      .max(20)
      .refine((v) => v === "" || isValidIndianMobile(v) || /^\+?\d{8,15}$/.test(v.replace(/[\s()-]/g, "")), {
        message: "Please enter a valid mobile number.",
      })
      .optional(),
    email: z.string().trim().email("Please enter a valid email address.").optional().or(z.literal("")),
    profileFor: z.string().trim().max(40).optional(),
    city: z.string().trim().max(60).optional(),
    serviceSlug: z.string().trim().max(80).optional(),
    topic: z.string().trim().max(80).optional(),
    message: z.string().trim().max(2000).optional(),
    acceptedPrivacy: z.literal(true, {
      error: () => "Please confirm you agree to our Privacy Policy.",
    }),
    website: z.string().max(0, "Spam check triggered.").optional(), // Honeypot must remain empty
  })
  .superRefine((data, ctx) => {
    if (data.source === "newsletter") {
      if (!data.email) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["email"], message: "Email is required." });
      }
      return;
    }
    if (!data.name) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["name"], message: "Please enter your name." });
    }
    if (!data.mobile && !data.email) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["mobile"],
        message: "Please provide a mobile number or email so our team can reach you.",
      });
    }
  });

/** The parts of a biodata a member can edit from "My Profile" that the onboarding steps do not cover. Every field is optional: only what is sent changes. */
export const MemberBasicsSchema = z.object({
  city: z.string().trim().min(2, "Enter your city").max(80).optional(),
  community: z.string().trim().min(2, "Enter your community").max(48).optional(),
  subCaste: z.string().trim().max(60).optional(),
  nativeCity: z.string().trim().max(80).optional(),
  motherTongue: z.string().trim().max(40).optional(),
  college: z.string().trim().max(120).optional(),
  complexion: z.enum(["", "very_fair", "fair", "wheatish", "dusky"]).optional(),
  hobbies: z.array(z.string().trim().min(1).max(40)).max(12, "List up to 12 interests").optional(),
  bioShort: z.string().trim().max(500, "Keep the note under 500 characters").optional(),
});
