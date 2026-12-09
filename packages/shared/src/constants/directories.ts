export const BRAND_INFO = {
  brandName: "JustShadi",
  legalEntity: "Bhagyodya Matrimonial & Astrology Centre",
  foundedYear: 2005,
  advisorName: "Pt. Santosh Kumar Shastri",
  officeAddress: "Office A7/14, Sector 15, Rohini, Delhi 110089",
  phoneDisplay: "011-41424098",
  phoneHref: "tel:+911141424098",
  whatsappDisplay: "92502 31375",
  whatsappHref: "https://wa.me/919250231375",
  supportEmail: "support@justshadi.in",
  careersEmail: "careers@justshadi.in",
  grievanceEmail: "grievance@justshadi.in",
  hoursIst: "Mon–Sun, 10:00 AM – 8:00 PM IST",
  siteUrl: "https://justshadi.in",
} as const;

export const LEGAL_MIN_AGE = {
  BRIDE: 18,
  GROOM: 21,
} as const;

export const TOP_GOTRAS = [
  "Garg",
  "Goyal",
  "Singhal",
  "Mittal",
  "Bansal",
  "Mangal",
  "Kansal",
  "Jindal",
  "Airan",
  "Kashyap",
  "Tayal",
  "Attri",
  "Bindal",
  "Duggar",
  "Nangal",
  "Bhardwaj",
  "Nahar",
  "Kaushik",
  "Vatsa",
  "Gautam",
  "Goel",
  "Kuchhal",
  "Dharan",
  "Tingal",
  "Nagal",
] as const;

export const METRO_CITY_GROUPS: Record<string, readonly string[]> = {
  "delhi-ncr": [
    "delhi",
    "new-delhi",
    "south-delhi",
    "north-delhi",
    "east-delhi",
    "west-delhi",
    "rohini",
    "gurugram",
    "gurgaon",
    "noida",
    "greater-noida",
    "ghaziabad",
    "faridabad",
  ],
} as const;

export const COMMUNITY_CANONICAL_MAP: Record<string, string> = {
  agarwal: "agarwal",
  aggarwal: "agarwal",
  agrawal: "agarwal",
  jain: "jain",
  digambar: "jain",
  shwetambar: "jain",
  baniya: "baniya",
  vaishya: "baniya",
  varshney: "baniya",
  varshey: "baniya",
  brahmin: "brahmin",
  punjabi: "punjabi",
  khatri: "khatri",
  arora: "punjabi",
  rajput: "rajput",
  kshatriya: "kshatriya",
  kayastha: "kayastha",
  maratha: "maratha",
  jat: "jat",
  yadav: "yadav",
  nair: "nair",
  reddy: "reddy",
  kamma: "kamma",
  gupta: "gupta",
  sindhi: "sindhi",
  marwari: "marwari",
  "scheduled-caste": "scheduled-caste",
  "caste-no-bar": "caste-no-bar",
};

export interface ConciergeServiceMeta {
  slug: string;
  name: string;
  priceLabel: string;
  priceInr: number | null;
  tagline: string;
  deliverables: readonly string[];
}

export const CONCIERGE_SERVICES: readonly ConciergeServiceMeta[] = [
  {
    slug: "personalised-matchmaking",
    name: "Personalised Matchmaking",
    priceLabel: "From ₹24,999",
    priceInr: 24999,
    tagline: "A dedicated relationship manager who shortlists, calls and introduces families for you.",
    deliverables: [
      "Dedicated senior advisor",
      "Hand-curated introductions every week",
      "Confidential family coordination",
    ],
  },
  {
    slug: "elite-matchmaking",
    name: "JustShadi Elite",
    priceLabel: "By invitation",
    priceInr: null,
    tagline: "Invite-only matchmaking for business houses, senior leaders and discreet families.",
    deliverables: [
      "Strictly confidential off-directory curation",
      "Senior matchmaker desk",
      "Verified executive & industrialist circle",
    ],
  },
  {
    slug: "nri-matchmaking",
    name: "NRI Matchmaking",
    priceLabel: "From ₹34,999",
    priceInr: 34999,
    tagline: "Time-zone aware matchmaking for global Indian families seeking NRI alliances.",
    deliverables: [
      "US, UK, Canada, UAE & ANZ coordination",
      "Residency & family verification checks",
      "India-abroad family bridge meetings",
    ],
  },
  {
    slug: "kundli-matching",
    name: "Kundli & Guna Milan Reports",
    priceLabel: "Custom consultation",
    priceInr: null,
    tagline: "36-Guna compatibility analysis and detailed personal readings by Pt. Santosh Kumar Shastri's desk.",
    deliverables: [
      "Ashtakoot & Manglik exception audit",
      "Nadi/Bhakoot cancellation review",
      "Bilingual Hindi & English call",
    ],
  },
  {
    slug: "background-verification",
    name: "Background Verification",
    priceLabel: "From ₹4,999",
    priceInr: 4999,
    tagline: "Discreet checks of identity, education, employment and family details before you commit.",
    deliverables: [
      "Government ID & residential check",
      "Education & employment validation",
      "Confidential summary report",
    ],
  },
  {
    slug: "profile-photoshoot",
    name: "Profile Photoshoot",
    priceLabel: "From ₹6,999",
    priceInr: 6999,
    tagline: "Editorial portrait photography and profile bio writing that respect your family ethos.",
    deliverables: [
      "Natural studio/outdoor portraits",
      "Professionally written biodata & prompts",
      "Watermark-ready portrait set",
    ],
  },
  {
    slug: "video-introductions",
    name: "Video Introductions",
    priceLabel: "Guided session",
    priceInr: null,
    tagline: "Warm 60-second video profiles filmed and edited for respectful family introductions.",
    deliverables: [
      "Guided interview prompts",
      "Clean editing & privacy gating",
      "Visible only to approved matches",
    ],
  },
  {
    slug: "pre-marital-counselling",
    name: "Pre-Marital Counselling",
    priceLabel: "Custom session",
    priceInr: null,
    tagline: "Guided conversations on values, careers, finances and family expectations before roka.",
    deliverables: [
      "Confidential couple alignment call",
      "Family expectations framework",
      "Follow-up guidance",
    ],
  },
  {
    slug: "wedding-planning",
    name: "Wedding Planning Desk",
    priceLabel: "Advisory support",
    priceInr: null,
    tagline: "Structured milestone planning, auspicious vivah muhurat dates and budget clarity from roka to vidaai.",
    deliverables: [
      "Auspicious muhurat calendar",
      "Ceremony checklist & budget guide",
      "Coordinated celebration advisory",
    ],
  },
] as const;

export interface MembershipPlanMeta {
  code: "FREE" | "SILVER" | "GOLD" | "PLATINUM" | "ELITE";
  name: string;
  monthlyInr: number;
  annualInr: number;
  dailyViewLimit: number | null;
  monthlyInterestLimit: number | null;
  monthlyBoosts: number;
  canChat: boolean;
  canUnlockContact: boolean;
  canSeeProfileViews: boolean;
  canSaveUnlimitedKundlis: boolean;
  includesVerification: boolean;
  features: readonly string[];
}

export const MEMBERSHIP_PLANS: readonly MembershipPlanMeta[] = [
  {
    code: "FREE",
    name: "Free",
    monthlyInr: 0,
    annualInr: 0,
    dailyViewLimit: 50,
    monthlyInterestLimit: 5,
    monthlyBoosts: 0,
    canChat: false,
    canUnlockContact: false,
    canSeeProfileViews: false,
    canSaveUnlimitedKundlis: false,
    includesVerification: false,
    features: [
      "Up to 50 profile views per day",
      "Up to 5 interests per month",
      "6-Matrix compatibility score & Swipe Discovery",
      "Free 36-Guna Kundli & Biodata Maker",
    ],
  },
  {
    code: "SILVER",
    name: "Silver",
    monthlyInr: 799,
    annualInr: 6699,
    dailyViewLimit: null,
    monthlyInterestLimit: null,
    monthlyBoosts: 0,
    canChat: true,
    canUnlockContact: true,
    canSeeProfileViews: false,
    canSaveUnlimitedKundlis: false,
    includesVerification: false,
    features: [
      "Unlimited profile views & interests",
      "Contact details unlock with mutual consent",
      "Priority search placement & in-app chat",
      "All Swipe filters + Gotra exclusion",
    ],
  },
  {
    code: "GOLD",
    name: "Gold",
    monthlyInr: 1499,
    annualInr: 12999,
    dailyViewLimit: null,
    monthlyInterestLimit: null,
    monthlyBoosts: 1,
    canChat: true,
    canUnlockContact: true,
    canSeeProfileViews: true,
    canSaveUnlimitedKundlis: true,
    includesVerification: false,
    features: [
      "Everything in Silver",
      "Unlimited saved Kundli charts & full reports",
      "See Who Viewed Your Profile",
      "1 Monthly Profile Boost & Verified priority",
    ],
  },
  {
    code: "PLATINUM",
    name: "Platinum",
    monthlyInr: 2999,
    annualInr: 24999,
    dailyViewLimit: null,
    monthlyInterestLimit: null,
    monthlyBoosts: 4,
    canChat: true,
    canUnlockContact: true,
    canSeeProfileViews: true,
    canSaveUnlimitedKundlis: true,
    includesVerification: true,
    features: [
      "Everything in Gold",
      "Dedicated Relationship Manager guidance",
      "Weekly curated family shortlists & intros",
      "Background Verification & Featured placement",
    ],
  },
] as const;
