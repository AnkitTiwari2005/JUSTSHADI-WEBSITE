export type StaffRole = "SUPER_ADMIN" | "RM" | "MODERATOR";

export type StudioTabId =
  | "overview"
  | "members"
  | "intake"
  | "moderation"
  | "consultations"
  | "leads"
  | "billing"
  | "cms"
  | "audit";

export interface StaffUserSession {
  id: string;
  role: StaffRole;
  email: string | null;
  memberCode: string;
}

export interface ShowcaseMediaConfigDTO {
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

export interface DeskConfigDTO {
  announcementLink?: string;
  supportPhone?: string;
  whatsappDisplay?: string;
  deskHours?: string;
  ga4MeasurementId?: string;
  gscVerification?: string;
  ayanamsa?: "lahiri" | "raman" | "kp";
  acceptableGunaThreshold?: number;
  priorityTokenInr?: number;
  consultMinutes?: number;
  kundliGateEnabled?: boolean;
  intakeSecondCheck?: boolean;
  showcaseMedia?: ShowcaseMediaConfigDTO;
}

export interface PlatformSettingsDTO {
  id: number;
  pricingMode: "FREE_PROMO" | "PAID_ACTIVE";
  defaultPhotoVisibility?: "ALL_SIGNED_IN" | "ACCEPTED_ONLY" | "ON_REQUEST";
  announcementText: string;
  siteSeoTitle: string;
  siteSeoDescription: string;
  panditGallery: { title: string; imageUrl: string; caption: string }[];
  deskConfig?: DeskConfigDTO;
}

export interface OverviewResponse {
  ok: boolean;
  error?: string;
  staffUser: StaffUserSession;
  settings: PlatformSettingsDTO | null;
  kpis: {
    totalProfiles: number;
    blueShieldCount: number;
    pendingMedia: number;
    openReports: number;
    newLeads: number;
    totalInvoices: number;
    totalGstRevenueInr: number;
    jobApplications: number;
    deletionQueue: number;
    upcomingConsults: number;
    activePaidSubs: number;
    newMembers7d: number;
  };
  series: { d: string; members: number; leads: number; bookings: number }[];
  auditLogs: {
    id: string;
    action: string;
    targetTable: string;
    targetId: string | null;
    actorLabel: string;
    createdAt: string;
  }[];
}

export interface StudioMemberRow {
  userId: string;
  memberCode: string;
  phoneE164: string;
  email: string | null;
  accountStatus: string;
  officeCreated: boolean;
  phoneVerifiedAt: string | null;
  lastLoginAt: string | null;
  createdAt: string;
  firstName: string;
  lastName: string;
  gender: string;
  dob: string;
  age: number | null;
  religion: string;
  communitySlug: string;
  ownGotra: string | null;
  citySlug: string;
  occupationTitle: string | null;
  educationDetail: string | null;
  blueShieldVerified: boolean;
  officeBiodataVerified: boolean;
  isElite: boolean;
  isPaused: boolean;
  profileCompletionPct: number;
  primaryPhotoUrl: string;
  photoCount: number;
  activePlanCode: string;
}

export interface StudioMemberDetailResponse {
  ok: boolean;
  error?: string;
  user: {
    id: string;
    memberCode: string;
    phoneE164: string;
    email: string | null;
    role: string;
    accountStatus: string;
    officeCreated: boolean;
    phoneVerifiedAt: string | null;
    activationExpiresAt: string | null;
    lastLoginAt: string | null;
    createdAt: string;
  };
  profile: {
    userId: string;
    firstName: string;
    lastName: string;
    gender: string;
    dob: string;
    religion: string;
    communitySlug: string;
    subCaste: string | null;
    ownGotra: string | null;
    maternalGotra: string | null;
    grandmotherGotra: string | null;
    citySlug: string;
    heightCm: number | null;
    weightKg: number | null;
    educationDetail: string | null;
    college: string | null;
    occupationTitle: string | null;
    employerName: string | null;
    incomeBracketPersonal: string | null;
    diet: string | null;
    manglikStatus: string;
    maritalStatus: string;
    rashi: string | null;
    nakshatra: string | null;
    birthTime?: string | null;
    birthTimeUnknown?: boolean;
    birthPlace?: string | null;
    charan?: number | null;
    complexion?: string | null;
    bloodGroup?: string | null;
    motherTongue?: string | null;
    nativeCity?: string | null;
    stateSlug?: string | null;
    incomeBracketFamily?: string | null;
    fatherOccupation: string | null;
    motherOccupation: string | null;
    siblingsSummary: string | null;
    bioShort: string | null;
    blueShieldVerified: boolean;
    officeBiodataVerified: boolean;
    isElite: boolean;
    isPaused: boolean;
    profileCompletionPct: number;
  } | null;
  preferences: {
    preferredGender: string;
    ageMin: number;
    ageMax: number;
    heightMinCm: number;
    heightMaxCm: number;
    excludeSameGotra: boolean;
    excludeMaternalGotra: boolean;
    preferKundliGunaMin: number;
  } | null;
  media: {
    id: string;
    mediaType: "PHOTO" | "VIDEO_60S" | "GOVT_ID" | "BIODATA_DOC";
    mimeType?: string | null;
    isPrimary: boolean;
    visibility: "ALL_SIGNED_IN" | "ACCEPTED_ONLY" | "ON_REQUEST";
    approvalStatus: "PENDING" | "APPROVED" | "REJECTED";
    previewUrl: string;
    createdAt: string;
  }[];
  sourceBiodatas?: {
    id: string;
    queueNumber: number;
    sourceFormat: string;
    filename: string;
    rawText: string;
    approvedAt: string | null;
    createdAt: string;
  }[];
  subscriptions: {
    id: string;
    planCode: string;
    billingCycle: string;
    status: string;
    endsAt: string;
  }[];
  savedKundlis: {
    id: string;
    label: string;
    computedSummary?: { rashi?: string; nakshatra?: string; manglik?: string } | null;
    createdAt: string;
  }[];
  notes: {
    id: string;
    category: string;
    note: string;
    authorLabel: string;
    createdAt: string;
  }[];
}

export interface StudioModerationResponse {
  ok: boolean;
  profiles: {
    userId: string;
    memberCode: string;
    firstName: string;
    lastName: string;
    gender: string;
    communitySlug: string;
    citySlug: string;
    ownGotra: string | null;
    educationDetail: string | null;
    occupationTitle: string | null;
    blueShieldVerified: boolean;
    officeBiodataVerified?: boolean;
    govtIdStatus?: string | null;
    accountStatus: string;
  }[];
  mediaQueue: {
    id: string;
    userId: string;
    mediaType: "PHOTO" | "VIDEO_60S" | "GOVT_ID";
    approvalStatus: string;
    createdAt: string;
    firstName: string;
    lastName: string;
    previewUrl: string;
  }[];
  counts?: Partial<Record<"PENDING" | "APPROVED" | "REJECTED", number>>;
}

export interface StudioSafetyResponse {
  ok: boolean;
  reports: {
    id: string;
    reporterId: string | null;
    reportedUserId: string;
    reason: string;
    details: string | null;
    status: string;
    createdAt: string;
    reporterLabel: string;
    reportedLabel: string;
    reportedStatus: string;
  }[];
  deletionRequests: {
    id: string;
    memberCode: string;
    updatedAt: string;
  }[];
}

export interface StudioConsultationsResponse {
  ok: boolean;
  bookings: {
    id: string;
    bookingRef: string;
    channel: string;
    topic: string;
    slotDate: string;
    slotTime: string;
    name: string;
    mobile: string;
    email?: string | null;
    city?: string | null;
    notes: string | null;
    kundliSummary: string | null;
    wantsPriorityToken?: boolean;
    priorityStatus: string;
    status: string;
    assignedStaffId: string | null;
    assignedStaffLabel: string | null;
    staffNotes: string | null;
    createdAt: string;
  }[];
  staffList: { id: string; email: string | null; memberCode: string; role: string }[];
  horoscopes: {
    userId: string;
    memberCode: string;
    firstName: string;
    lastName: string;
    gender: string;
    dob: string;
    birthTime: string | null;
    birthTimeUnknown?: boolean;
    birthPlace: string | null;
    birthLat?: number | null;
    birthLng?: number | null;
    birthTz?: number | null;
    rashi: string | null;
    nakshatra: string | null;
    charan: number | null;
    manglikStatus: string;
  }[];
  savedCharts: {
    id: string;
    userId: string;
    label: string;
    personPayload: {
      name?: string;
      dob?: string;
      time?: string;
      timeUnknown?: boolean;
      place?: string;
      lat?: number;
      lng?: number;
      tz?: number;
    };
    computedSummary: { rashi?: string; nakshatra?: string; manglik?: string } | null;
    createdAt: string;
  }[];
}

export interface StudioLeadsResponse {
  ok: boolean;
  leads: {
    id: string;
    source: string;
    name: string;
    mobile: string;
    email: string | null;
    city: string | null;
    topic: string | null;
    message: string | null;
    status: "NEW" | "CALLED" | "SHORTLISTED" | "CONVERTED" | "CLOSED";
    staffNotes: string | null;
    priority: boolean;
    followUpAt: string | null;
    assignedRmId: string | null;
    assignedRmLabel: string | null;
    createdAt: string;
  }[];
  applications: {
    id: string;
    jobId: string;
    jobTitle: string;
    applicantName: string;
    mobile: string;
    email: string;
    city: string | null;
    coverNote: string | null;
    status: "NEW" | "REVIEWED" | "ARCHIVED";
    staffNotes: string | null;
    createdAt: string;
  }[];
  staffList: { id: string; email: string | null; memberCode: string; role: string }[];
}

export interface StudioBillingResponse {
  ok: boolean;
  settings: PlatformSettingsDTO | null;
  plans: {
    code: string;
    name: string;
    monthlyInr: number;
    annualInr: number;
    dailyViewLimit: number | null;
    monthlyInterestLimit: number | null;
    monthlyBoosts: number;
    features: string[];
  }[];
  invoices: {
    id: string;
    invoiceNumber: string;
    subtotalInr: number;
    gstAmountInr: number;
    totalInr: number;
    customerGstin: string | null;
    bookingRef?: string | null;
    issuedAt: string;
    firstName: string | null;
    lastName: string | null;
    memberCode: string | null;
  }[];
  orders: {
    id: string;
    planCode: string | null;
    billingCycle: string | null;
    kind: string;
    bookingRef: string | null;
    razorpayOrderId: string;
    razorpayPaymentId: string | null;
    amountPaise: number;
    status: string;
    createdAt: string;
    memberCode: string | null;
    firstName: string | null;
  }[];
  activeSubscriptionsCount: number;
}

export interface StudioCmsResponse {
  ok: boolean;
  settings: PlatformSettingsDTO | null;
  stories: {
    id: string;
    coupleNames: string;
    cityLabel: string;
    marriedDateLabel: string;
    quote: string;
    photoStorageKey: string;
    consentDocumentKey: string;
    isFeatured: boolean;
    isPublished: boolean;
    createdAt: string;
  }[];
  posts: {
    id: string;
    slug: string;
    title: string;
    excerpt: string;
    bodyMarkdown: string;
    seoTitle: string;
    seoDescription: string;
    isPublished: boolean;
    createdAt: string;
  }[];
  jobs: {
    id: string;
    sortOrder: number;
    title: string;
    locationType: string;
    description: string;
    isActive: boolean;
  }[];
  faqs: {
    id: string;
    sortOrder: number;
    question: string;
    answer: string;
    isPublished: boolean;
  }[];
  services: {
    id: string;
    slug: string;
    name: string;
    priceLabel: string;
    priceInr: number | null;
    tagline: string;
  }[];
  directories: {
    id: string;
    path: string;
    seoTitle: string;
    seoDescription: string;
    introBody: string | null;
  }[];
  siteImages: string[];
}

export interface StudioTeamMember {
  id: string;
  memberCode: string;
  email: string | null;
  phoneE164: string;
  staffRole: StaffRole;
  accountStatus: string;
  activeSessions: number;
  lastLoginAt: string | null;
  createdAt: string;
}

export interface IntakeDraftPrefill {
  leadId?: string;
  firstName?: string;
  lastName?: string;
  mobile?: string;
  citySlug?: string;
  notes?: string;
  nonce?: number;
}

export const SITE_EDITORIAL_IMAGES = [
  "/images/hero-mandap.webp",
  "/images/hero-story-couple.webp",
  "/images/story-haveli-couple.webp",
  "/images/story-sumit-aditi.webp",
  "/images/concierge-family.webp",
  "/images/vedic-kundli-brass.webp",
  "/images/pandit-2.webp",
  "/images/pandit-3.webp",
  "/images/pandit-4.webp",
  "/images/pandit-6.webp",
  "/images/hero-tradition-jain.webp",
  "/images/hero-tradition-maratha.webp",
  "/images/hero-tradition-sikh.webp",
  "/images/hero-tradition-south.webp",
] as const;

export const STUDIO_NAV_GROUPS: {
  heading: string;
  items: {
    id: StudioTabId;
    label: string;
    shortDesc: string;
    minRole: StaffRole;
  }[];
}[] = [
  {
    heading: "Operations",
    items: [
      { id: "overview", label: "Command Overview", shortDesc: "KPIs, 30d trend & audit ledger", minRole: "MODERATOR" },
      { id: "members", label: "Member Directory", shortDesc: "Search, edit, gallery & activation", minRole: "MODERATOR" },
      { id: "intake", label: "Biodata Intake", shortDesc: "Single entry, CSV & smart parser", minRole: "RM" },
      { id: "moderation", label: "Moderation & DPDP", shortDesc: "GOVT_ID check, photos & reports", minRole: "MODERATOR" },
    ],
  },
  {
    heading: "Advisory & Revenue",
    items: [
      { id: "consultations", label: "Pandit Ji & Kundli", shortDesc: "Create Kundli, matching, Manglik & bookings", minRole: "RM" },
      { id: "leads", label: "Leads CRM & HR", shortDesc: "5-stage Kanban & careers desk", minRole: "RM" },
      { id: "billing", label: "Plans, GST & Policy", shortDesc: "Master switches, limits & invoices", minRole: "RM" },
      { id: "cms", label: "Editorial CMS & Team", shortDesc: "Stories, SEO, Analytics & RBAC", minRole: "MODERATOR" },
    ],
  },
  {
    heading: "Governance",
    items: [{ id: "audit", label: "Audit Trail", shortDesc: "Every staff action, searchable", minRole: "SUPER_ADMIN" }],
  },
];

export function canAccessTab(userRole: StaffRole | undefined, minRole: StaffRole): boolean {
  if (!userRole) return false;
  if (userRole === "SUPER_ADMIN") return true;
  if (userRole === "RM") return minRole === "RM" || minRole === "MODERATOR";
  return minRole === "MODERATOR";
}

export function formatIstDateTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function formatInr(amount: number | null | undefined): string {
  const n = Number(amount ?? 0);
  if (!Number.isFinite(n)) return "₹0";
  return `₹${Math.round(n).toLocaleString("en-IN")}`;
}
