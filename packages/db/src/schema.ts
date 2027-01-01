import {
  pgTable,
  pgEnum,
  uuid,
  varchar,
  text,
  integer,
  boolean,
  timestamp,
  date,
  jsonb,
  doublePrecision,
  serial,
  uniqueIndex,
  index,
  primaryKey,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";

export const userRoleEnum = pgEnum("user_role", [
  "MEMBER",
  "PARENT_DELEGATE",
  "SUPER_ADMIN",
  "RM",
  "MODERATOR",
]);

export const accountStatusEnum = pgEnum("account_status", [
  "ACTIVE",
  "PAUSED",
  "SUSPENDED",
  "DELETION_PENDING",
]);

export const genderEnum = pgEnum("profile_gender", ["bride", "groom"]);

export const swipeActionEnum = pgEnum("swipe_action", ["RIGHT_LIKE", "LEFT_PASS"]);

export const interestStatusEnum = pgEnum("interest_status", [
  "PENDING",
  "ACCEPTED",
  "DECLINED",
  "WITHDRAWN",
]);

export const mediaVisibilityEnum = pgEnum("media_visibility", [
  "ALL_SIGNED_IN",
  "ACCEPTED_ONLY",
  "ON_REQUEST",
]);

export const pricingModeEnum = pgEnum("pricing_mode", ["FREE_PROMO", "PAID_ACTIVE"]);

// ---------------------------------------------------------------------------
// 1. Identity, Auth, Family Mode Delegates & DPDP Consents
// ---------------------------------------------------------------------------

export const users = pgTable(
  "users",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    memberCode: varchar("member_code", { length: 24 }).notNull().unique(),
    phoneE164: varchar("phone_e164", { length: 20 }).notNull().unique(),
    email: varchar("email", { length: 160 }).unique(),
    passwordHash: text("password_hash"),
    role: userRoleEnum("role").default("MEMBER").notNull(),
    accountStatus: accountStatusEnum("account_status").default("ACTIVE").notNull(),
    officeCreated: boolean("office_created").default(false).notNull(),
    activationTokenHash: varchar("activation_token_hash", { length: 128 }),
    activationExpiresAt: timestamp("activation_expires_at", { withTimezone: true }),
    /** Set only after the owner proves control of the mobile number via OTP. */
    phoneVerifiedAt: timestamp("phone_verified_at", { withTimezone: true }),
    /** Per-account brute-force protection that works across serverless instances. */
    failedLoginAttempts: integer("failed_login_attempts").default(0).notNull(),
    lockedUntil: timestamp("locked_until", { withTimezone: true }),
    lastLoginAt: timestamp("last_login_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("idx_users_role_status").on(t.role, t.accountStatus), index("idx_users_updated_at").on(t.updatedAt)]
);

export const familyDelegates = pgTable(
  "family_delegates",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    primaryUserId: uuid("primary_user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    delegateUserId: uuid("delegate_user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    relationship: varchar("relationship", { length: 32 }).notNull(),
    permissions: jsonb("permissions")
      .$type<{ canShortlist: boolean; canChat: boolean; canRespondInterest: boolean; canEditProfile?: boolean }>()
      .default({ canShortlist: true, canChat: false, canRespondInterest: false })
      .notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [uniqueIndex("uq_family_delegate_pair").on(t.primaryUserId, t.delegateUserId)]
);

export const sessions = pgTable(
  "sessions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    tokenHash: varchar("token_hash", { length: 128 }).notNull().unique(),
    deviceLabel: varchar("device_label", { length: 120 }),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("idx_sessions_user").on(t.userId)]
);

export const otpVerifications = pgTable(
  "otp_verifications",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    target: varchar("target", { length: 160 }).notNull(),
    purpose: varchar("purpose", { length: 32 }).notNull(),
    otpHash: varchar("otp_hash", { length: 128 }).notNull(),
    /** HMAC of the requesting IP. Lets throttles be per-requester so an anonymous attacker cannot exhaust a victim's OTP budget. */
    ipHash: varchar("ip_hash", { length: 64 }),
    attempts: integer("attempts").default(0).notNull(),
    consumedAt: timestamp("consumed_at", { withTimezone: true }),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("idx_otp_target_purpose").on(t.target, t.purpose), index("idx_otp_target_created").on(t.target, t.createdAt)]
);

export const dpdpConsents = pgTable("dpdp_consents", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
  consentType: varchar("consent_type", { length: 48 }).notNull(),
  policyVersion: varchar("policy_version", { length: 24 }).notNull(),
  ipHash: varchar("ip_hash", { length: 64 }),
  acceptedAt: timestamp("accepted_at", { withTimezone: true }).defaultNow().notNull(),
});

// ---------------------------------------------------------------------------
// 2. Member Profiles, Preferences (6-Matrix Coverage), Media & Prompts
// ---------------------------------------------------------------------------

export const profiles = pgTable(
  "profiles",
  {
    userId: uuid("user_id")
      .primaryKey()
      .references(() => users.id, { onDelete: "cascade" }),
    createdFor: varchar("created_for", { length: 32 }).notNull(),
    gender: genderEnum("gender").notNull(),
    firstName: varchar("first_name", { length: 60 }).notNull(),
    lastName: varchar("last_name", { length: 60 }).notNull(),
    dob: date("dob").notNull(),

    // Matrix 1: Cultural & Marital
    religion: varchar("religion", { length: 40 }).default("hindu").notNull(),
    communitySlug: varchar("community_slug", { length: 48 }).notNull(),
    subCaste: varchar("sub_caste", { length: 60 }),
    maritalStatus: varchar("marital_status", { length: 32 }).default("never_married").notNull(),
    childrenStatus: varchar("children_status", { length: 40 }).default("none").notNull(),
    ownGotra: varchar("own_gotra", { length: 60 }),
    maternalGotra: varchar("maternal_gotra", { length: 60 }),
    grandmotherGotra: varchar("grandmother_gotra", { length: 60 }),

    // Matrix 2: Physical, Health & Language
    heightCm: integer("height_cm"),
    weightKg: integer("weight_kg"),
    bodyType: varchar("body_type", { length: 24 }),
    complexion: varchar("complexion", { length: 24 }),
    bloodGroup: varchar("blood_group", { length: 12 }),
    physicalStatus: varchar("physical_status", { length: 32 }).default("standard").notNull(),
    healthNotes: varchar("health_notes", { length: 240 }),
    motherTongue: varchar("mother_tongue", { length: 40 }),
    spokenLanguages: jsonb("spoken_languages").$type<string[]>().default([]).notNull(),

    // Matrix 3: Geography, NRI, Property & Relocation
    citySlug: varchar("city_slug", { length: 80 }).notNull(),
    stateSlug: varchar("state_slug", { length: 60 }),
    metroCluster: varchar("metro_cluster", { length: 48 }),
    countryCode: varchar("country_code", { length: 8 }).default("IN").notNull(),
    nativeCity: varchar("native_city", { length: 80 }),
    nriResidencyStatus: varchar("nri_residency_status", { length: 40 }),
    ownHouse: boolean("own_house").default(false).notNull(),
    relocationWillingness: varchar("relocation_willingness", { length: 32 }),

    // Matrix 4: Education, Career & Finances
    educationTier: varchar("education_tier", { length: 32 }),
    educationDetail: varchar("education_detail", { length: 140 }),
    college: varchar("college", { length: 120 }),
    professionSector: varchar("profession_sector", { length: 48 }),
    occupationTitle: varchar("occupation_title", { length: 120 }),
    employerName: varchar("employer_name", { length: 120 }),
    incomeBracketPersonal: varchar("income_bracket_personal", { length: 48 }),
    incomeBracketFamily: varchar("income_bracket_family", { length: 48 }),
    workingAfterMarriage: varchar("working_after_marriage", { length: 32 }).default("flexible"),

    // Matrix 5: Lifestyle, Habits & Hobbies
    diet: varchar("diet", { length: 32 }),
    smoking: varchar("smoking", { length: 24 }),
    drinking: varchar("drinking", { length: 24 }),
    dailyRoutine: varchar("daily_routine", { length: 24 }),
    fitnessLevel: varchar("fitness_level", { length: 24 }),
    familyLivingPreference: varchar("family_living_preference", { length: 24 }),
    petsPreference: varchar("pets_preference", { length: 24 }),
    hobbies: jsonb("hobbies").$type<string[]>().default([]).notNull(),

    // Matrix 6: Family & Vedic Astrology
    familyType: varchar("family_type", { length: 24 }),
    familyValues: varchar("family_values", { length: 24 }),
    familyAffluence: varchar("family_affluence", { length: 32 }),
    fatherOccupation: varchar("father_occupation", { length: 100 }),
    motherOccupation: varchar("mother_occupation", { length: 100 }),
    siblingsSummary: varchar("siblings_summary", { length: 180 }),
    birthTime: varchar("birth_time", { length: 8 }),
    birthTimeUnknown: boolean("birth_time_unknown").default(false).notNull(),
    birthPlace: varchar("birth_place", { length: 120 }),
    birthLat: doublePrecision("birth_lat"),
    birthLng: doublePrecision("birth_lng"),
    birthTz: doublePrecision("birth_tz"),
    rashi: varchar("rashi", { length: 40 }),
    nakshatra: varchar("nakshatra", { length: 40 }),
    charan: integer("charan"),
    gan: varchar("gan", { length: 24 }),
    nadi: varchar("nadi", { length: 24 }),
    manglikStatus: varchar("manglik_status", { length: 24 }).default("dont_know").notNull(),
    matchDnaVector: jsonb("match_dna_vector").$type<number[]>().default([]).notNull(),

    // Trust, Privacy & Progressive Completion
    bioShort: text("bio_short"),
    onboardingStage: integer("onboarding_stage").default(0).notNull(),
    profileCompletionPct: integer("profile_completion_pct").default(20).notNull(),
    blueShieldVerified: boolean("blue_shield_verified").default(false).notNull(),
    officeBiodataVerified: boolean("office_biodata_verified").default(false).notNull(),
    isElite: boolean("is_elite").default(false).notNull(),
    hideEmployerPublicly: boolean("hide_employer_publicly").default(true).notNull(),
    isPaused: boolean("is_paused").default(false).notNull(),
    boostedUntil: timestamp("boosted_until", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    index("idx_profiles_discovery").on(t.gender, t.communitySlug, t.citySlug, t.isPaused),
    index("idx_profiles_ncr_prof").on(t.metroCluster, t.professionSector, t.diet, t.manglikStatus),
    index("idx_profiles_updated_at").on(t.updatedAt),
  ]
);

export const partnerPreferences = pgTable("partner_preferences", {
  userId: uuid("user_id")
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  preferredGender: genderEnum("preferred_gender").notNull(),
  ageMin: integer("age_min").default(21).notNull(),
  ageMax: integer("age_max").default(34).notNull(),
  heightMinCm: integer("height_min_cm").default(150).notNull(),
  heightMaxCm: integer("height_max_cm").default(190).notNull(),
  weightMinKg: integer("weight_min_kg"),
  weightMaxKg: integer("weight_max_kg"),
  acceptedReligions: jsonb("accepted_religions").$type<string[]>().default([]).notNull(),
  acceptedCommunities: jsonb("accepted_communities").$type<string[]>().default([]).notNull(),
  excludeSameGotra: boolean("exclude_same_gotra").default(true).notNull(),
  excludeMaternalGotra: boolean("exclude_maternal_gotra").default(false).notNull(),
  acceptedMaritalStatuses: jsonb("accepted_marital_statuses").$type<string[]>().default(["never_married"]).notNull(),
  acceptedCities: jsonb("accepted_cities").$type<string[]>().default([]).notNull(),
  acceptedDiets: jsonb("accepted_diets").$type<string[]>().default([]).notNull(),
  acceptedEducationTiers: jsonb("accepted_education_tiers").$type<string[]>().default([]).notNull(),
  acceptedProfessions: jsonb("accepted_professions").$type<string[]>().default([]).notNull(),
  preferNonSmoker: boolean("prefer_non_smoker").default(true).notNull(),
  preferNonDrinker: boolean("prefer_non_drinker").default(false).notNull(),
  preferManglikMatch: boolean("prefer_manglik_match").default(true).notNull(),
  preferKundliGunaMin: integer("prefer_kundli_guna_min").default(18).notNull(),
  strictDealbreakers: jsonb("strict_dealbreakers")
    .$type<string[]>()
    .default(["legal_age", "exclude_same_gotra", "marital_status"])
    .notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const profileMedia = pgTable(
  "profile_media",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    mediaType: varchar("media_type", { length: 24 }).notNull(), // PHOTO | VIDEO_60S | GOVT_ID
    storageKeyOriginal: text("storage_key_original").notNull(),
    storageKeyWatermarked: text("storage_key_watermarked"),
    isPrimary: boolean("is_primary").default(false).notNull(),
    visibility: mediaVisibilityEnum("visibility").default("ALL_SIGNED_IN").notNull(),
    approvalStatus: varchar("approval_status", { length: 24 }).default("PENDING").notNull(),
    exifStripped: boolean("exif_stripped").default(true).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("idx_media_user").on(t.userId, t.mediaType)]
);

export const profilePrompts = pgTable(
  "profile_prompts",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    slot: integer("slot").notNull(),
    promptQuestion: varchar("prompt_question", { length: 160 }).notNull(),
    promptAnswer: text("prompt_answer").notNull(),
  },
  (t) => [uniqueIndex("uq_prompt_user_slot").on(t.userId, t.slot)]
);

// ---------------------------------------------------------------------------
// 3. Discovery Swipes, Interests, Shortlists, Chat & Safety Reports
// ---------------------------------------------------------------------------

export const swipes = pgTable(
  "swipes",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    actorId: uuid("actor_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    targetId: uuid("target_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    action: swipeActionEnum("action").notNull(),
    note: varchar("note", { length: 240 }),
    isUndone: boolean("is_undone").default(false).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [uniqueIndex("uq_swipe_pair").on(t.actorId, t.targetId), index("idx_swipes_target").on(t.targetId)]
);

export const interests = pgTable(
  "interests",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    senderId: uuid("sender_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    receiverId: uuid("receiver_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    actingDelegateId: uuid("acting_delegate_id").references(() => users.id, { onDelete: "set null" }),
    status: interestStatusEnum("status").default("PENDING").notNull(),
    message: varchar("message", { length: 300 }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    respondedAt: timestamp("responded_at", { withTimezone: true }),
  },
  (t) => [uniqueIndex("uq_interest_pair").on(t.senderId, t.receiverId), index("idx_interests_receiver").on(t.receiverId, t.status)]
);

export const shortlists = pgTable(
  "shortlists",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    targetId: uuid("target_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [uniqueIndex("uq_shortlist_pair").on(t.userId, t.targetId), index("idx_shortlist_target").on(t.targetId)]
);

/** Shared multi-family votes, reaction chips (e.g. Mom Liked) & private shortlist notes scoped to a primary profile. */
export const familyReviews = pgTable(
  "family_reviews",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    primaryUserId: uuid("primary_user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    reviewerUserId: uuid("reviewer_user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    targetUserId: uuid("target_user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    /** YES | HOLD | PASS */
    vote: varchar("vote", { length: 16 }).default("HOLD").notNull(),
    tags: jsonb("tags").$type<string[]>().default([]).notNull(),
    note: varchar("note", { length: 300 }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex("uq_family_review_pair").on(t.primaryUserId, t.reviewerUserId, t.targetUserId),
    index("idx_family_review_target").on(t.primaryUserId, t.targetUserId),
  ]
);

/** Owner-controlled contact visibility & notification channel toggles separated safely from core profiles row. */
export const memberPrivacySettings = pgTable("member_privacy_settings", {
  userId: uuid("user_id")
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  /** ACCEPTED_ONLY | FAMILY_APPROVAL | CHAT_ONLY */
  contactVisibility: varchar("contact_visibility", { length: 24 }).default("ACCEPTED_ONLY").notNull(),
  notifyViews: boolean("notify_views").default(true).notNull(),
  notifyInterestsMessages: boolean("notify_interests_messages").default(true).notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const profileViews = pgTable(
  "profile_views",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    viewerId: uuid("viewer_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    viewedId: uuid("viewed_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    viewedAt: timestamp("viewed_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("idx_views_target").on(t.viewedId, t.viewedAt), index("idx_views_viewer").on(t.viewerId, t.viewedAt)]
);

export const photoAccessRequests = pgTable(
  "photo_access_requests",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    requesterId: uuid("requester_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    ownerId: uuid("owner_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    status: varchar("status", { length: 24 }).default("PENDING").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [uniqueIndex("uq_photo_access_pair").on(t.requesterId, t.ownerId), index("idx_photo_access_owner").on(t.ownerId, t.status)]
);

export const chatThreads = pgTable(
  "chat_threads",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userAId: uuid("user_a_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    userBId: uuid("user_b_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    lastMessageAt: timestamp("last_message_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [uniqueIndex("uq_chat_pair").on(t.userAId, t.userBId), index("idx_chat_user_b").on(t.userBId)]
);

export const chatMessages = pgTable(
  "chat_messages",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    threadId: uuid("thread_id")
      .notNull()
      .references(() => chatThreads.id, { onDelete: "cascade" }),
    senderId: uuid("sender_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    actingDelegateId: uuid("acting_delegate_id").references(() => users.id, { onDelete: "set null" }),
    body: text("body").notNull(),
    readAt: timestamp("read_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("idx_chat_thread_time").on(t.threadId, t.createdAt)]
);

export const userBlocks = pgTable(
  "user_blocks",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    blockerId: uuid("blocker_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    blockedId: uuid("blocked_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [uniqueIndex("uq_block_pair").on(t.blockerId, t.blockedId), index("idx_block_blocked").on(t.blockedId)]
);

export const safetyReports = pgTable("safety_reports",
  {
  id: uuid("id").defaultRandom().primaryKey(),
  reporterId: uuid("reporter_id").references(() => users.id, { onDelete: "set null" }),
  reportedUserId: uuid("reported_user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  reason: varchar("reason", { length: 80 }).notNull(),
  details: text("details"),
  status: varchar("status", { length: 24 }).default("OPEN").notNull(), // OPEN | RESOLVED | SUSPENDED
  resolvedById: uuid("resolved_by_id").references(() => users.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  resolvedAt: timestamp("resolved_at", { withTimezone: true }),
},
  (t) => [index("idx_safety_status").on(t.status, t.createdAt), index("idx_safety_reported").on(t.reportedUserId)]
);

// ---------------------------------------------------------------------------
// 4. Kundli, Billing, Leads CRM & CMS Admin Tables
// ---------------------------------------------------------------------------

export const savedKundlis = pgTable(
  "saved_kundlis",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    label: varchar("label", { length: 80 }).notNull(),
    personPayload: jsonb("person_payload").notNull(),
    computedSummary: jsonb("computed_summary"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("idx_saved_kundli_user").on(t.userId)]
);

export interface ShowcaseMediaConfig {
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
}

export interface DeskConfig {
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
  showcaseMedia?: ShowcaseMediaConfig;
}

export const platformSettings = pgTable("platform_settings", {
  id: integer("id").primaryKey().default(1),
  pricingMode: pricingModeEnum("pricing_mode").default("FREE_PROMO").notNull(),
  announcementText: varchar("announcement_text", { length: 180 }).notNull(),
  siteSeoTitle: varchar("site_seo_title", { length: 120 }).default("JustShadi | Trusted Family-First Hindu Matrimony & Kundli").notNull(),
  siteSeoDescription: varchar("site_seo_description", { length: 240 })
    .default("Delhi NCR and Pan-India verified matrimonial profiles, 36-Guna Kundli matching, Gotra exclusion & Family Mode.")
    .notNull(),
  panditGallery: jsonb("pandit_gallery")
    .$type<{ title: string; imageUrl: string; caption: string }[]>()
    .default([])
    .notNull(),
  defaultPhotoVisibility: mediaVisibilityEnum("default_photo_visibility").default("ALL_SIGNED_IN").notNull(),
  deskConfig: jsonb("desk_config").$type<DeskConfig>().default({}).notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const membershipPlans = pgTable("membership_plans", {
  code: varchar("code", { length: 24 }).primaryKey(), // FREE | SILVER | GOLD | PLATINUM | ELITE
  name: varchar("name", { length: 60 }).notNull(),
  monthlyInr: integer("monthly_inr").notNull(),
  annualInr: integer("annual_inr").notNull(),
  dailyViewLimit: integer("daily_view_limit"),
  monthlyInterestLimit: integer("monthly_interest_limit"),
  monthlyBoosts: integer("monthly_boosts").default(0).notNull(),
  features: jsonb("features").$type<string[]>().default([]).notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const subscriptions = pgTable(
  "subscriptions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    planCode: varchar("plan_code", { length: 24 })
      .notNull()
      .references(() => membershipPlans.code),
    billingCycle: varchar("billing_cycle", { length: 16 }).notNull(), // MONTHLY | ANNUAL | OFFICE_MANUAL
    status: varchar("status", { length: 24 }).default("ACTIVE").notNull(),
    activatedManuallyById: uuid("activated_manually_by_id").references(() => users.id, { onDelete: "set null" }),
    paymentReference: varchar("payment_reference", { length: 120 }),
    startsAt: timestamp("starts_at", { withTimezone: true }).defaultNow().notNull(),
    endsAt: timestamp("ends_at", { withTimezone: true }).notNull(),
    // Rupees this period stands for (paid + credit carried in), used for upgrade credit. Null on free and pre-0006 rows.
    valueInr: integer("value_inr"),
  },
  (t) => [index("idx_sub_user_status").on(t.userId, t.status)]
);

export const razorpayOrders = pgTable("razorpay_orders",
  {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
  planCode: varchar("plan_code", { length: 24 }).notNull(),
  billingCycle: varchar("billing_cycle", { length: 16 }).notNull(),
  /** MEMBERSHIP orders create subscriptions + GST invoices; CONSULTATION_TOKEN orders must never do so. */
  kind: varchar("kind", { length: 24 }).default("MEMBERSHIP").notNull(),
  bookingRef: varchar("booking_ref", { length: 24 }),
  /** Buyer GSTIN captured at checkout so webhook-fulfilled invoices carry it too. */
  customerGstin: varchar("customer_gstin", { length: 24 }),
  /** Two-digit GST state code the buyer gave at checkout. */
  billingState: varchar("billing_state", { length: 2 }),
  razorpayOrderId: varchar("razorpay_order_id", { length: 80 }).notNull().unique(),
  razorpayPaymentId: varchar("razorpay_payment_id", { length: 80 }).unique(),
  amountPaise: integer("amount_paise").notNull(),
  status: varchar("status", { length: 24 }).default("CREATED").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
},
  (t) => [index("idx_orders_user").on(t.userId, t.createdAt)]
);

export const gstInvoices = pgTable("gst_invoices",
  {
  id: uuid("id").defaultRandom().primaryKey(),
  invoiceNumber: varchar("invoice_number", { length: 40 }).notNull().unique(),
  userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
  subscriptionId: uuid("subscription_id").references(() => subscriptions.id, { onDelete: "set null" }),
  subtotalInr: integer("subtotal_inr").notNull(),
  gstAmountInr: integer("gst_amount_inr").notNull(),
  totalInr: integer("total_inr").notNull(),
  customerGstin: varchar("customer_gstin", { length: 24 }),
  /** Two-digit GST state code that decides CGST+SGST versus IGST. */
  placeOfSupply: varchar("place_of_supply", { length: 2 }),
  /** Set on consultation-token invoices, which have no subscription. */
  bookingRef: varchar("booking_ref", { length: 24 }),
  storageKeyPdf: text("storage_key_pdf"),
  issuedAt: timestamp("issued_at", { withTimezone: true }).defaultNow().notNull(),
},
  (t) => [index("idx_invoices_user").on(t.userId, t.issuedAt)]
);

export const crmLeads = pgTable(
  "crm_leads",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    source: varchar("source", { length: 32 }).notNull(),
    name: varchar("name", { length: 100 }),
    mobile: varchar("mobile", { length: 30 }),
    email: varchar("email", { length: 160 }),
    profileFor: varchar("profile_for", { length: 40 }),
    city: varchar("city", { length: 80 }),
    serviceSlug: varchar("service_slug", { length: 80 }),
    topic: varchar("topic", { length: 80 }),
    message: text("message"),
    status: varchar("status", { length: 24 }).default("NEW").notNull(), // NEW | CALLED | SHORTLISTED | CONVERTED | CLOSED
    priority: boolean("priority").default(false).notNull(),
    followUpAt: timestamp("follow_up_at", { withTimezone: true }),
    assignedRmId: uuid("assigned_rm_id").references(() => users.id, { onDelete: "set null" }),
    staffNotes: text("staff_notes"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("idx_crm_status_source").on(t.status, t.source), index("idx_crm_mobile").on(t.mobile)]
);

export const cmsStories = pgTable("cms_stories", {
  id: uuid("id").defaultRandom().primaryKey(),
  coupleNames: varchar("couple_names", { length: 120 }).notNull(),
  cityLabel: varchar("city_label", { length: 80 }).notNull(),
  marriedDateLabel: varchar("married_date_label", { length: 40 }).notNull(),
  quote: text("quote").notNull(),
  photoStorageKey: text("photo_storage_key"),
  consentDocumentKey: text("consent_document_key"),
  isFeatured: boolean("is_featured").default(false).notNull(),
  isPublished: boolean("is_published").default(false).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const cmsBlogPosts = pgTable("cms_blog_posts", {
  id: uuid("id").defaultRandom().primaryKey(),
  slug: varchar("slug", { length: 120 }).notNull().unique(),
  title: varchar("title", { length: 180 }).notNull(),
  excerpt: text("excerpt").notNull(),
  bodyMarkdown: text("body_markdown").notNull(),
  seoTitle: varchar("seo_title", { length: 80 }),
  seoDescription: varchar("seo_description", { length: 180 }),
  isPublished: boolean("is_published").default(false).notNull(),
  publishedAt: timestamp("published_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const cmsJobs = pgTable("cms_jobs", {
  id: uuid("id").defaultRandom().primaryKey(),
  sortOrder: integer("sort_order").default(1).notNull(),
  title: varchar("title", { length: 120 }).notNull(),
  locationType: varchar("location_type", { length: 80 }).notNull(),
  description: text("description").notNull(),
  isActive: boolean("is_active").default(true).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const cmsJobApplications = pgTable("cms_job_applications", {
  id: uuid("id").defaultRandom().primaryKey(),
  jobId: uuid("job_id")
    .notNull()
    .references(() => cmsJobs.id, { onDelete: "cascade" }),
  applicantName: varchar("applicant_name", { length: 100 }).notNull(),
  mobile: varchar("mobile", { length: 30 }).notNull(),
  email: varchar("email", { length: 160 }).notNull(),
  note: text("note"),
  resumeKey: text("resume_key"),
  status: varchar("status", { length: 24 }).default("NEW").notNull(), // NEW | REVIEWED | ARCHIVED
  staffNotes: text("staff_notes"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const memberNotes = pgTable(
  "member_notes",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    authorUserId: uuid("author_user_id").references(() => users.id, { onDelete: "set null" }),
    category: varchar("category", { length: 24 }).default("GENERAL").notNull(), // GENERAL | VERIFICATION | MATCHMAKING | SAFETY
    note: text("note").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("idx_member_notes_user").on(t.userId, t.createdAt)]
);

export const cmsSeoDirectories = pgTable("cms_seo_directories", {
  path: varchar("path", { length: 140 }).primaryKey(),
  directoryGroup: varchar("directory_group", { length: 32 }).notNull(),
  slug: varchar("slug", { length: 64 }).notNull(),
  label: varchar("label", { length: 120 }).notNull(),
  seoTitle: varchar("seo_title", { length: 80 }).notNull(),
  seoDescription: varchar("seo_description", { length: 180 }).notNull(),
  canonicalPath: varchar("canonical_path", { length: 140 }),
  introBody: text("intro_body"),
  filterPatch: jsonb("filter_patch").notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const cmsFaqs = pgTable("cms_faqs", {
  id: uuid("id").defaultRandom().primaryKey(),
  sortOrder: integer("sort_order").default(1).notNull(),
  question: varchar("question", { length: 240 }).notNull(),
  answer: text("answer").notNull(),
  isPublished: boolean("is_published").default(true).notNull(),
});

export const auditLogs = pgTable(
  "audit_logs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    actorUserId: uuid("actor_user_id").references(() => users.id, { onDelete: "set null" }),
    action: varchar("action", { length: 80 }).notNull(),
    targetTable: varchar("target_table", { length: 60 }).notNull(),
    targetId: varchar("target_id", { length: 80 }),
    metadata: jsonb("metadata"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("idx_audit_actor_time").on(t.actorUserId, t.createdAt)]
);

export const cmsServices = pgTable("cms_services", {
  slug: varchar("slug", { length: 64 }).primaryKey(),
  sortOrder: integer("sort_order").default(1).notNull(),
  name: varchar("name", { length: 120 }).notNull(),
  priceLabel: varchar("price_label", { length: 60 }).notNull(),
  priceInr: integer("price_inr"),
  tagline: text("tagline").notNull(),
  deliverables: jsonb("deliverables").$type<string[]>().default([]).notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const mediaBlobs = pgTable("media_blobs", {
  id: uuid("id").defaultRandom().primaryKey(),
  mediaKey: varchar("media_key", { length: 160 }).notNull().unique(),
  mimeType: varchar("mime_type", { length: 80 }).notNull(),
  dataBase64: text("data_base64").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const pushTokens = pgTable(
  "push_tokens",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    expoPushToken: varchar("expo_push_token", { length: 240 }).notNull().unique(),
    platform: varchar("platform", { length: 16 }).default("android").notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("idx_push_user").on(t.userId)]
);

export const notifications = pgTable(
  "notifications",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    kind: varchar("kind", { length: 32 }).notNull(),
    title: varchar("title", { length: 160 }).notNull(),
    body: text("body").notNull(),
    href: varchar("href", { length: 200 }).default("/app").notNull(),
    /** The member whose action produced this notification (null for system and staff notices). */
    actorId: uuid("actor_id").references(() => users.id, { onDelete: "cascade" }),
    readAt: timestamp("read_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("idx_notif_user_time").on(t.userId, t.createdAt), index("idx_notif_actor").on(t.actorId)]
);

/** Razorpay delivers webhooks at-least-once; this table makes processing idempotent by event id. */
export const webhookEvents = pgTable("webhook_events", {
  eventId: varchar("event_id", { length: 120 }).primaryKey(),
  provider: varchar("provider", { length: 24 }).default("razorpay").notNull(),
  eventType: varchar("event_type", { length: 60 }),
  receivedAt: timestamp("received_at", { withTimezone: true }).defaultNow().notNull(),
});

/** Gapless, per-financial-year invoice sequence (GST rules require sequential numbering). */
export const invoiceCounters = pgTable("invoice_counters", {
  fiscalYear: varchar("fiscal_year", { length: 9 }).primaryKey(),
  lastNumber: integer("last_number").default(0).notNull(),
});

/** Pandit-Ji consultation bookings. The partial unique index gives race-free, one-booking-per-slot capacity. */
export const consultationBookings = pgTable(
  "consultation_bookings",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    bookingRef: varchar("booking_ref", { length: 24 }).notNull().unique(),
    slotDate: date("slot_date", { mode: "string" }).notNull(),
    slotTime: varchar("slot_time", { length: 16 }).notNull(),
    channel: varchar("channel", { length: 24 }).notNull(),
    topic: varchar("topic", { length: 80 }).notNull(),
    name: varchar("name", { length: 100 }).notNull(),
    mobile: varchar("mobile", { length: 20 }).notNull(),
    email: varchar("email", { length: 160 }),
    city: varchar("city", { length: 80 }),
    notes: text("notes"),
    kundliSummary: text("kundli_summary"),
    wantsPriorityToken: boolean("wants_priority_token").default(false).notNull(),
    /** NONE | PENDING | PAID — only PAID after the Razorpay signature/webhook is verified. */
    priorityStatus: varchar("priority_status", { length: 12 }).default("NONE").notNull(),
    /** RESERVED | CANCELLED | COMPLETED */
    status: varchar("status", { length: 12 }).default("RESERVED").notNull(),
    assignedStaffId: uuid("assigned_staff_id").references(() => users.id, { onDelete: "set null" }),
    staffNotes: text("staff_notes"),
    razorpayOrderId: varchar("razorpay_order_id", { length: 80 }),
    leadId: uuid("lead_id").references(() => crmLeads.id, { onDelete: "set null" }),
    userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
    consentAcceptedAt: timestamp("consent_accepted_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex("uq_consult_active_slot").on(t.slotDate, t.slotTime).where(sql`${t.status} <> 'CANCELLED'`),
    index("idx_consult_date").on(t.slotDate),
  ]
);

/** One row per interest request actually sent (including re-sends): the source for quotas and the re-send limit. */
export const interestSends = pgTable(
  "interest_sends",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    senderId: uuid("sender_id").references(() => users.id, { onDelete: "cascade" }).notNull(),
    receiverId: uuid("receiver_id").references(() => users.id, { onDelete: "cascade" }).notNull(),
    sentAt: timestamp("sent_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("idx_interest_sends_sender").on(t.senderId, t.sentAt)]
);

/** Request counts shared by every server instance (see apps/web/src/lib/shared-rate-limit.ts). Keys are hashes. */
export const rateLimitCounters = pgTable(
  "rate_limit_counters",
  {
    bucketKey: varchar("bucket_key", { length: 64 }).notNull(),
    windowStart: timestamp("window_start", { withTimezone: true }).notNull(),
    hits: integer("hits").default(1).notNull(),
  },
  (t) => [primaryKey({ columns: [t.bucketKey, t.windowStart] }), index("idx_rate_limit_counters_window").on(t.windowStart)]
);

export interface IntakeQueueDraftPayload {
  coreForm?: Record<string, unknown>;
  extendedForm?: Record<string, unknown>;
  staffNotes?: string;
  autoFilledKeys?: string[];
  checkKeys?: string[];
  additionalMobiles?: { label: string; mobile: string }[];
  leadId?: string;
}

/** Persistent office biodata intake queue bridging batch uploads, cross-device tabs, maker-checker 2nd check & team metrics. */
export const biodataIntakeItems = pgTable(
  "biodata_intake_items",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    queueNumber: serial("queue_number").notNull(),
    /** TO_CHECK | IN_PROGRESS | SECOND_CHECK | APPROVED | REJECTED */
    status: varchar("status", { length: 20 }).default("TO_CHECK").notNull(),
    sourceFormat: varchar("source_format", { length: 32 }).default("Manual").notNull(),
    filename: varchar("filename", { length: 180 }).default("").notNull(),
    candidateName: varchar("candidate_name", { length: 140 }).default("").notNull(),
    gender: varchar("gender", { length: 12 }),
    age: integer("age"),
    cityLabel: varchar("city_label", { length: 80 }),
    mobile: varchar("mobile", { length: 20 }),
    rawText: text("raw_text").default("").notNull(),
    draftPayload: jsonb("draft_payload").$type<IntakeQueueDraftPayload>().default({}).notNull(),
    photoKeys: jsonb("photo_keys").$type<string[]>().default([]).notNull(),
    photoCount: integer("photo_count").default(0).notNull(),
    claimedById: uuid("claimed_by_id").references(() => users.id, { onDelete: "set null" }),
    firstCheckedById: uuid("first_checked_by_id").references(() => users.id, { onDelete: "set null" }),
    reviewedById: uuid("reviewed_by_id").references(() => users.id, { onDelete: "set null" }),
    approvedUserId: uuid("approved_user_id").references(() => users.id, { onDelete: "set null" }),
    rejectionReason: varchar("rejection_reason", { length: 300 }),
    approvedAt: timestamp("approved_at", { withTimezone: true }),
    createdById: uuid("created_by_id").references(() => users.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    index("idx_intake_queue_status_updated").on(t.status, t.updatedAt),
    index("idx_intake_queue_claimed").on(t.claimedById, t.status),
    index("idx_intake_queue_approved").on(t.reviewedById, t.approvedAt),
  ]
);
