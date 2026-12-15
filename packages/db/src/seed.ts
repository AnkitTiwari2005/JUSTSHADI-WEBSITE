import { CONCIERGE_SERVICES, MATRIMONY_DIRECTORIES, MEMBERSHIP_PLANS } from "@justshadi/shared";
import {
  createDb,
  hashPassword,
  platformSettings,
  membershipPlans,
  cmsServices,
  cmsSeoDirectories,
  cmsFaqs,
  cmsStories,
  cmsBlogPosts,
  cmsJobs,
  users,
  profiles,
  partnerPreferences,
  profileMedia,
  profilePrompts,
  dpdpConsents,
  subscriptions,
  savedKundlis,
} from "./index.ts";
import { randomBytes } from "node:crypto";
import { eq } from "drizzle-orm";

function randomPassword(): string {
  // 24 url-safe chars + a guaranteed mixed-class suffix, so it satisfies the app's password-strength rules.
  return `${randomBytes(18).toString("base64url")}aZ#7`;
}

export async function runSeed() {
  const isProd = process.env.NODE_ENV === "production";
  // The seed creates a SUPER_ADMIN and synthetic members. It must never run against production by accident.
  if (isProd && process.env.SEED_ALLOW_PRODUCTION !== "true") {
    throw new Error("Refusing to seed in production. Set SEED_ALLOW_PRODUCTION=true if you really intend to (and set ADMIN_SEED_PASSWORD).");
  }
  const adminPassword = process.env.ADMIN_SEED_PASSWORD || (isProd ? "" : randomPassword());
  if (isProd && adminPassword.length < 14) {
    throw new Error("ADMIN_SEED_PASSWORD (min 14 chars) is required to seed in production.");
  }
  if (!process.env.ADMIN_SEED_PASSWORD) {
    console.warn("[seed] ADMIN_SEED_PASSWORD not set: generated a one-time admin password (shown once below).");
  }
  // Synthetic members share a password, so they are dev/staging only unless explicitly requested.
  const seedDemo = !isProd || process.env.SEED_DEMO_MEMBERS === "true";
  const demoPassword = process.env.SEED_DEMO_PASSWORD || randomPassword();

  const db = createDb();

  await db
    .insert(platformSettings)
    .values({
      id: 1,
      pricingMode: "FREE_PROMO",
      announcementText: "Blue-Shield verified profiles · Free registration in 45 seconds",
      siteSeoTitle: "JustShadi | Trusted Family-First Hindu Matrimony & Kundli",
      siteSeoDescription:
        "Delhi NCR & Pan-India verified matrimonial profiles, bilingual 36-Guna Kundli matching, Gotra exclusion & Family Mode.",
      panditGallery: [
        {
          title: "Kundli & Vivah Consultation Desk",
          imageUrl: "/images/vedic-kundli-brass.webp",
          caption: "Pt. Santosh Kumar Shastri's bilingual Ashtakoot & Muhurat ledger in Sector 15, Rohini.",
        },
        {
          title: "Mandap & Roka Samagam",
          imageUrl: "/images/hero-mandap.webp",
          caption: "Traditional Vedic wedding blessings & family samagam guidance since 2005.",
        },
        {
          title: "Family Advisory Session",
          imageUrl: "/images/concierge-family.webp",
          caption: "Personalised family consultations for North Delhi & NRI alliances.",
        },
        {
          title: "Verified Unions",
          imageUrl: "/images/hero-story-couple.webp",
          caption: "Respectful introductions guided with astrological and cultural diligence.",
        },
      ],
    })
    .onConflictDoNothing();

  for (const plan of MEMBERSHIP_PLANS) {
    await db
      .insert(membershipPlans)
      .values({
        code: plan.code,
        name: plan.name,
        monthlyInr: plan.monthlyInr,
        annualInr: plan.annualInr,
        dailyViewLimit: plan.dailyViewLimit,
        monthlyInterestLimit: plan.monthlyInterestLimit,
        monthlyBoosts: plan.monthlyBoosts,
        features: [...plan.features],
      })
      .onConflictDoNothing();
  }

  for (let i = 0; i < CONCIERGE_SERVICES.length; i++) {
    const svc = CONCIERGE_SERVICES[i]!;
    await db
      .insert(cmsServices)
      .values({
        slug: svc.slug,
        sortOrder: i + 1,
        name: svc.name,
        priceLabel: svc.priceLabel,
        priceInr: svc.priceInr,
        tagline: svc.tagline,
        deliverables: [...svc.deliverables],
      })
      .onConflictDoNothing();
  }

  for (const dir of MATRIMONY_DIRECTORIES) {
    await db
      .insert(cmsSeoDirectories)
      .values({
        path: dir.path,
        directoryGroup: dir.group,
        slug: dir.slug,
        label: dir.label,
        seoTitle: dir.seoTitle,
        seoDescription: dir.seoDescription,
        canonicalPath: dir.canonicalPath ?? dir.path,
        filterPatch: dir.filterPatch,
      })
      .onConflictDoNothing();
  }

  const defaultFaqs = [
    {
      sortOrder: 1,
      question: "How does progressive sign-up work on JustShadi?",
      answer:
        "Create an account in under 45 seconds with 7 basic details. Extra details like height, gotra, family and horoscope are asked only when you unlock those features.",
    },
    {
      sortOrder: 2,
      question: "How does Blue-Shield verification work?",
      answer:
        "Members verify their mobile via OTP and upload a government ID encrypted for review by our Rohini verification desk.",
    },
    {
      sortOrder: 3,
      question: "Can parents co-manage my profile?",
      answer:
        "Yes. Family Mode provides separate parent/guardian delegate logins linked to your profile so families can shortlist collaboratively.",
    },
    {
      sortOrder: 4,
      question: "How does Gotra exclusion protect matches?",
      answer:
        "Enable one-click Exclude My Own Gotra (and optional maternal gotra rules) so same-gotra matches are filtered automatically.",
    },
    {
      sortOrder: 5,
      question: "How are my photos and phone number protected?",
      answer:
        "Photos are stored privately, stripped of location metadata, watermarked, and gated behind signed member permissions. Contact details unlock only after consent.",
    },
    {
      sortOrder: 6,
      question: "How accurate is the 36-Guna Kundli tool?",
      answer:
        "Our bilingual English/Hindi calculator evaluates Ashtakoot (36 gunas), Nadi/Bhakoot cancellations, Manglik exceptions, Dasha and North/South charts.",
    },
    {
      sortOrder: 7,
      question: "Do you serve NRI families?",
      answer:
        "Yes. Filter NRI alliances across USA, UK, Canada, Australia, UAE, Singapore, Germany & New Zealand, or book NRI Matchmaking concierge support.",
    },
    {
      sortOrder: 8,
      question: "What is JustShadi Elite?",
      answer:
        "JustShadi Elite is an invitation-only concierge service for business families and senior professionals with confidential relationship manager curation.",
    },
  ];

  const existingFaqs = await db.select().from(cmsFaqs);
  if (existingFaqs.length === 0) {
    await db.insert(cmsFaqs).values(defaultFaqs);
  }

  const existingStories = await db.select().from(cmsStories);
  if (existingStories.length === 0) {
    await db.insert(cmsStories).values([
      {
        coupleNames: "Rohan & Ananya",
        cityLabel: "New Delhi & Gurugram",
        marriedDateLabel: "Married Nov 2026",
        quote:
          "Our families compared the 36-Guna Ashtakoot chart first, then met calmly with Pt. Shastri ji's desk at Rohini. Everything felt transparent and respectful.",
        photoStorageKey: "/images/hero-story-couple.webp",
        consentDocumentKey: "CONSENT-STORIES-2026-01",
        isFeatured: true,
        isPublished: true,
      },
      {
        coupleNames: "Siddharth & Meera",
        cityLabel: "Pitampura & Noida",
        marriedDateLabel: "Married Dec 2026",
        quote:
          "Family Mode let both sets of parents review biodatas together without sharing private contact details until we agreed.",
        photoStorageKey: "/images/hero-mandap.webp",
        consentDocumentKey: "CONSENT-STORIES-2026-02",
        isFeatured: true,
        isPublished: true,
      },
    ]);
  }

  const defaultPosts = [
    {
      slug: "understanding-36-guna-milan-and-nadi-cancellations",
      title: "Understanding 36-Guna Milan & Classical Nadi Dosha Cancellations",
      excerpt:
        "Why a raw Ashtakoot score never tells the whole story — and how Pt. Santosh Kumar Shastri audits Bhakoot, Nadi, and Manglik exceptions.",
      bodyMarkdown:
        "When Indian families review a horoscope match, seeing 17 or 19 Gunas out of 36 or encountering Nadi Dosha can feel stressful without proper Jyotish context.\n\nIn classical Parashara and Muhurat texts, same-Nadi does not automatically disqualify a match when the couple has different Rashi Lords, friendly Nakshatra padas, or benefics aspecting the 7th house.\n\nJustShadi's bilingual Kundli engine automatically evaluates Varna, Vashya, Tara, Yoni, Graha Maitri, Gana, Bhakoot, and Nadi alongside Bhakoot/Nadi cancellation flags and full North & South Indian Lagna charts.",
      seoTitle: "36-Guna Kundli Matching & Nadi Cancellations | JustShadi Guide",
      seoDescription:
        "Learn how Ashtakoot 36-Guna Milan, Nadi Dosha cancellations, and Manglik exceptions work in modern Hindu matchmaking.",
      isPublished: true,
      publishedAt: new Date("2026-11-15T10:00:00Z"),
    },
    {
      slug: "protecting-matrimonial-photos-under-dpdp-act-2023",
      title: "Why JustShadi Masks Employers & Watermarks Every Portrait Under DPDP 2023",
      excerpt:
        "Public scraping of unwatermarked photos and company names is the #1 privacy failure on legacy matrimony portals. Here is how our architecture fixes it.",
      bodyMarkdown:
        "A matrimonial profile contains sensitive personal information: family background, employment history, city, and photographs.\n\nUnder JustShadi's Privacy-by-Architecture model, logged-out search previews never display exact surnames, employer names, or public Member IDs. Uploaded portraits strip GPS/EXIF metadata, apply per-viewer watermarks, and obey per-member visibility toggles.",
      seoTitle: "Matrimonial Photo Privacy & DPDP Act 2023 | JustShadi Safety",
      seoDescription:
        "How JustShadi protects family privacy with EXIF-stripped watermarked portraits, masked surnames, and DPDP Act 2023 controls.",
      isPublished: true,
      publishedAt: new Date("2026-11-28T10:00:00Z"),
    },
    {
      slug: "family-mode-how-parents-and-children-collaborate",
      title: "Family Mode: Co-Managing Shortlists Without Sharing One Password",
      excerpt:
        "Give parents or elders their own linked login with clean permissions while keeping final consent and chat controls transparent.",
      bodyMarkdown:
        "Traditional matchmaking is a family conversation, yet sharing one password creates confusion over who sent an interest or read a message.\n\nWith Family Mode on JustShadi, sons or daughters link a Father, Mother, or Sibling delegate using their mobile number and grant fine-grained permissions: Can Shortlist, Can Respond to Interests, or Can Chat — with every message cleanly labeled.",
      seoTitle: "Family Mode Co-Login Guide | JustShadi",
      seoDescription:
        "Collaborate respectfully with parents in matrimonial matchmaking using role-scoped Family Mode delegate logins.",
      isPublished: true,
      publishedAt: new Date("2026-12-03T10:00:00Z"),
    },
  ];

  for (const post of defaultPosts) {
    await db.insert(cmsBlogPosts).values(post).onConflictDoNothing();
  }

  const existingJobs = await db.select().from(cmsJobs);
  if (existingJobs.length === 0) {
    await db.insert(cmsJobs).values([
      {
        sortOrder: 1,
        title: "Senior Relationship Manager (Rohini Desk)",
        locationType: "Sector 15, Rohini, New Delhi · Full-time",
        description:
          "Lead curated family introductions, verification interviews, and match feedback calls for Personalised & Elite families.",
        isActive: true,
      },
      {
        sortOrder: 2,
        title: "NRI Matchmaking Advisor (US/UK Hours)",
        locationType: "Hybrid / Delhi NCR · Full-time",
        description:
          "Coordinate overseas Indian alliances across USA, UK, Canada, UAE, and Singapore with time-zone flexibility.",
        isActive: true,
      },
      {
        sortOrder: 3,
        title: "Full-Stack TypeScript Engineer (Next.js / Postgres / Expo)",
        locationType: "Delhi NCR / Remote India · Full-time",
        description:
          "Scale our 6-Matrix matching algorithms, encrypted media pipeline, and Expo mobile apps.",
        isActive: true,
      },
    ]);
  }

  // Seed Staff & Synthetic Staging Member Accounts (idempotent by phoneE164 / memberCode)
  const adminPhone = "9250231375";
  const existingAdmin = await db.select().from(users).where(eq(users.phoneE164, adminPhone));
  if (existingAdmin.length === 0) {
    const [adminUser] = await db
      .insert(users)
      .values({
        memberCode: "JS-STAFF-01",
        phoneE164: adminPhone,
        email: "studio@justshadi.in",
        passwordHash: hashPassword(adminPassword),
        role: "SUPER_ADMIN",
        accountStatus: "ACTIVE",
        officeCreated: true,
        phoneVerifiedAt: new Date(),
      })
      .returning();

    if (adminUser && !process.env.ADMIN_SEED_PASSWORD) {
      console.warn(`[seed] SUPER_ADMIN ${adminPhone} one-time password: ${adminPassword}`);
    }
    if (adminUser) {
      await db.insert(dpdpConsents).values({
        userId: adminUser.id,
        consentType: "TERMS_PRIVACY",
        policyVersion: "2026-12-DPDP",
        ipHash: "seed-internal",
      });
    }
  }

  const demoMembers = [
    {
      memberCode: "JS-SYN-9001",
      phone: "9000000001",
      email: "rohan.demo@justshadi.in",
      firstName: "Rohan",
      lastName: "Garg",
      gender: "groom" as const,
      dob: "1997-04-12",
      communitySlug: "agarwal",
      ownGotra: "Garg",
      maternalGotra: "Bansal",
      citySlug: "delhi",
      stateSlug: "delhi",
      metroCluster: "delhi-ncr",
      heightCm: 178,
      weightKg: 74,
      bodyType: "athletic",
      educationTier: "iit_iim",
      educationDetail: "B.Tech NSUT, MBA IIM",
      professionSector: "business",
      occupationTitle: "Strategy Lead · Family Enterprise",
      employerName: "Garg Industrial Ventures",
      diet: "pure_veg",
      manglikStatus: "non_manglik",
      familyType: "joint",
      familyValues: "moderate",
      blueShieldVerified: true,
      isElite: false,
      photo: "/images/profile-rohan.webp",
      prompts: [
        { slot: 1, q: "Sunday mornings at home look like", a: "Fresh adrak chai with parents, brisk park walk, and reading." },
        { slot: 2, q: "What matters most in a partner", a: "Kindness toward both families and transparent communication." },
      ],
    },
    {
      memberCode: "JS-SYN-9002",
      phone: "9000000002",
      email: "anika.demo@justshadi.in",
      firstName: "Anika",
      lastName: "Gupta",
      gender: "bride" as const,
      dob: "2000-02-18",
      communitySlug: "agarwal",
      ownGotra: "Goyal",
      maternalGotra: "Singhal",
      citySlug: "new-delhi",
      stateSlug: "delhi",
      metroCluster: "delhi-ncr",
      heightCm: 163,
      weightKg: 54,
      bodyType: "slim",
      educationTier: "masters",
      educationDetail: "MBA Finance · Delhi Univ.",
      professionSector: "mba",
      occupationTitle: "Corporate Strategy Manager",
      employerName: "Summit Advisory Pvt Ltd",
      diet: "pure_veg",
      manglikStatus: "non_manglik",
      familyType: "joint",
      familyValues: "moderate",
      blueShieldVerified: true,
      isElite: false,
      photo: "/images/profile-anika.webp",
      prompts: [
        { slot: 1, q: "Sunday mornings at home look like", a: "Chai with parents, temple visit, and planning mountain trips." },
        { slot: 2, q: "What matters most in a partner", a: "Warmth toward family, emotional steadiness, and kindness." },
      ],
    },
    {
      memberCode: "JS-SYN-9003",
      phone: "9000000003",
      email: "rashi.demo@justshadi.in",
      firstName: "Dr. Rashi",
      lastName: "Mittal",
      gender: "bride" as const,
      dob: "1998-07-09",
      communitySlug: "baniya",
      ownGotra: "Mittal",
      maternalGotra: "Goyal",
      citySlug: "gurugram",
      stateSlug: "haryana",
      metroCluster: "delhi-ncr",
      heightCm: 160,
      weightKg: 53,
      bodyType: "average",
      educationTier: "md_ms",
      educationDetail: "MBBS, MD Pediatrics",
      professionSector: "doctors",
      occupationTitle: "Senior Pediatric Resident",
      employerName: "Artemis Specialist Care",
      diet: "pure_veg",
      manglikStatus: "non_manglik",
      familyType: "nuclear",
      familyValues: "moderate",
      blueShieldVerified: true,
      isElite: true,
      photo: "/images/profile-rashi.webp",
      prompts: [
        { slot: 1, q: "Life outside work", a: "Badminton weekends, classical music, and hosting family dinners." },
      ],
    },
    {
      memberCode: "JS-SYN-9004",
      phone: "9000000004",
      email: "samriddhi.demo@justshadi.in",
      firstName: "Samriddhi",
      lastName: "Jain",
      gender: "bride" as const,
      dob: "2001-05-24",
      communitySlug: "jain",
      ownGotra: "Kansal",
      maternalGotra: "Jindal",
      citySlug: "noida",
      stateSlug: "uttar-pradesh",
      metroCluster: "delhi-ncr",
      heightCm: 165,
      weightKg: 56,
      bodyType: "athletic",
      educationTier: "ca_cs_cma",
      educationDetail: "Chartered Accountant (CA)",
      professionSector: "ca-finance",
      occupationTitle: "Advisory Consultant",
      employerName: "BDO Assurance Practice",
      diet: "jain",
      manglikStatus: "anshik_manglik",
      familyType: "joint",
      familyValues: "traditional",
      blueShieldVerified: true,
      isElite: false,
      photo: "/images/profile-samriddhi.webp",
      prompts: [
        { slot: 1, q: "Our family values", a: "Simple living, vegetarian kitchen, and strong roots in Jain traditions." },
      ],
    },
    {
      memberCode: "JS-SYN-9005",
      phone: "9000000005",
      email: "vikram.demo@justshadi.in",
      firstName: "Vikramaditya",
      lastName: "Jain",
      gender: "groom" as const,
      dob: "1997-09-14",
      communitySlug: "jain",
      ownGotra: "Singhal",
      maternalGotra: "Garg",
      citySlug: "delhi",
      stateSlug: "delhi",
      metroCluster: "delhi-ncr",
      heightCm: 180,
      weightKg: 75,
      bodyType: "athletic",
      educationTier: "iit_iim",
      educationDetail: "B.Tech, MS · IIT Delhi",
      professionSector: "it-software",
      occupationTitle: "Principal Software Architect",
      employerName: "CloudScale Labs India",
      diet: "jain",
      manglikStatus: "non_manglik",
      familyType: "joint",
      familyValues: "moderate",
      blueShieldVerified: true,
      isElite: true,
      photo: "/images/profile-vikram.webp",
      prompts: [
        { slot: 1, q: "Two things that matter most", a: "Honesty in communication and warmth between both families." },
      ],
    },
    {
      memberCode: "JS-SYN-9006",
      phone: "9000000006",
      email: "niharika.demo@justshadi.in",
      firstName: "Niharika",
      lastName: "Kapoor",
      gender: "bride" as const,
      dob: "1999-03-11",
      communitySlug: "punjabi",
      ownGotra: "Kaushik",
      maternalGotra: "Chopra",
      citySlug: "faridabad",
      stateSlug: "haryana",
      metroCluster: "delhi-ncr",
      heightCm: 165,
      weightKg: 57,
      bodyType: "athletic",
      educationTier: "bachelors",
      educationDetail: "B.Tech Computer Science",
      professionSector: "it-software",
      occupationTitle: "Senior Product Manager",
      employerName: "FinBridge Technologies",
      diet: "pure_veg",
      manglikStatus: "non_manglik",
      familyType: "nuclear",
      familyValues: "moderate",
      blueShieldVerified: true,
      isElite: false,
      photo: "/images/profile-niharika.webp",
      prompts: [
        { slot: 1, q: "Ideal weekend", a: "Early morning tennis followed by coffee with family." },
      ],
    },
    {
      memberCode: "JS-SYN-9007",
      phone: "9000000007",
      email: "pranav.demo@justshadi.in",
      firstName: "Pranav",
      lastName: "Singhal",
      gender: "groom" as const,
      dob: "1996-08-22",
      communitySlug: "agarwal",
      ownGotra: "Bansal",
      maternalGotra: "Mittal",
      citySlug: "new-delhi",
      stateSlug: "delhi",
      metroCluster: "delhi-ncr",
      heightCm: 183,
      weightKg: 78,
      bodyType: "athletic",
      educationTier: "iit_iim",
      educationDetail: "MBA · Global Business",
      professionSector: "business",
      occupationTitle: "Director · Manufacturing Enterprise",
      employerName: "Singhal Precision Forgings",
      diet: "pure_veg",
      manglikStatus: "manglik",
      familyType: "joint",
      familyValues: "traditional",
      blueShieldVerified: true,
      isElite: true,
      photo: "/images/profile-pranav.webp",
      prompts: [
        { slot: 1, q: "Our home vibe", a: "Warm joint family in North Delhi blending business traditions with travel." },
      ],
    },
    {
      memberCode: "JS-SYN-9008",
      phone: "9000000008",
      email: "devika.demo@justshadi.in",
      firstName: "Devika",
      lastName: "Deshmukh",
      gender: "bride" as const,
      dob: "1999-11-05",
      communitySlug: "maratha",
      ownGotra: "Kashyap",
      maternalGotra: "Bharadwaj",
      citySlug: "pune",
      stateSlug: "maharashtra",
      metroCluster: "pune-mumbai",
      heightCm: 163,
      weightKg: 55,
      bodyType: "slim",
      educationTier: "iit_iim",
      educationDetail: "MBA · IIM Kozhikode",
      professionSector: "mba",
      occupationTitle: "Investment Banking Associate",
      employerName: "Sahyadri Capital Advisors",
      diet: "pure_veg",
      manglikStatus: "non_manglik",
      familyType: "nuclear",
      familyValues: "moderate",
      blueShieldVerified: true,
      isElite: true,
      photo: "/images/profile-devika.webp",
      prompts: [
        { slot: 1, q: "Our family traditions", a: "Warmth, Ganeshotsav together, and quiet Sunday lunches at home." },
      ],
    },
    {
      memberCode: "JS-SYN-9009",
      phone: "9000000009",
      email: "siddharth.demo@justshadi.in",
      firstName: "Siddharth",
      lastName: "Vashistha",
      gender: "groom" as const,
      dob: "1998-06-15",
      communitySlug: "brahmin",
      ownGotra: "Vashistha",
      maternalGotra: "Kaushik",
      citySlug: "new-delhi",
      stateSlug: "delhi",
      metroCluster: "delhi-ncr",
      heightCm: 183,
      weightKg: 77,
      bodyType: "athletic",
      educationTier: "masters",
      educationDetail: "BA Hons · St. Stephen's, MPP",
      professionSector: "government-ias",
      occupationTitle: "Public Policy Advisor",
      employerName: "National Policy Advisory Desk",
      diet: "pure_veg",
      manglikStatus: "non_manglik",
      familyType: "joint",
      familyValues: "moderate",
      blueShieldVerified: true,
      isElite: true,
      photo: "/images/profile-siddharth.webp",
      prompts: [
        { slot: 1, q: "What keeps me grounded", a: "Evening tea conversations with grandparents and public service work." },
      ],
    },
    {
      memberCode: "JS-SYN-9010",
      phone: "9000000010",
      email: "kavya.demo@justshadi.in",
      firstName: "Kavya",
      lastName: "Bhatnagar",
      gender: "bride" as const,
      dob: "2000-04-29",
      communitySlug: "kayastha",
      ownGotra: "Saksena",
      maternalGotra: "Mathur",
      citySlug: "new-delhi",
      stateSlug: "delhi",
      metroCluster: "delhi-ncr",
      heightCm: 165,
      weightKg: 56,
      bodyType: "average",
      educationTier: "law",
      educationDetail: "B.A. LL.B. · NLU Delhi",
      professionSector: "legal",
      occupationTitle: "Corporate Legal Counsel",
      employerName: "IndusLaw Partners",
      diet: "pure_veg",
      manglikStatus: "non_manglik",
      familyType: "nuclear",
      familyValues: "moderate",
      blueShieldVerified: true,
      isElite: false,
      photo: "/images/profile-kavya.webp",
      prompts: [
        { slot: 1, q: "Two non-negotiables", a: "Mutual intellectual curiosity and gentleness toward elders." },
      ],
    },
    {
      memberCode: "JS-SYN-9011",
      phone: "9000000011",
      email: "harpreet.demo@justshadi.in",
      firstName: "Harpreet",
      lastName: "Sandhu",
      gender: "groom" as const,
      dob: "1997-10-08",
      communitySlug: "sikh",
      ownGotra: "Sandhu",
      maternalGotra: "Gill",
      citySlug: "chandigarh",
      stateSlug: "punjab",
      metroCluster: "north-india",
      heightCm: 180,
      weightKg: 76,
      bodyType: "athletic",
      educationTier: "md_ms",
      educationDetail: "MBBS, MS · Orthopedics",
      professionSector: "doctors",
      occupationTitle: "Consultant Orthopedic Surgeon",
      employerName: "Fortis Mohali Centre",
      diet: "pure_veg",
      manglikStatus: "non_manglik",
      familyType: "joint",
      familyValues: "traditional",
      blueShieldVerified: true,
      isElite: true,
      photo: "/images/profile-harpreet.webp",
      prompts: [
        { slot: 1, q: "Life outside medicine", a: "Weekend cycling across Sukhna Lake and evening seva with family." },
      ],
    },
    {
      memberCode: "JS-SYN-9012",
      phone: "9000000012",
      email: "aarav.demo@justshadi.in",
      firstName: "Aarav",
      lastName: "Patel",
      gender: "groom" as const,
      dob: "1996-12-03",
      communitySlug: "gujarati",
      ownGotra: "Kashyap",
      maternalGotra: "Patel",
      citySlug: "ahmedabad",
      stateSlug: "gujarat",
      metroCluster: "nri-uk",
      countryCode: "GB",
      heightCm: 178,
      weightKg: 73,
      bodyType: "slim",
      educationTier: "iit_iim",
      educationDetail: "B.E., MBA · London Business School",
      professionSector: "ca-finance",
      occupationTitle: "FinTech Director · UK & India",
      employerName: "ThamesPay Digital Ltd",
      diet: "pure_veg",
      manglikStatus: "non_manglik",
      familyType: "nuclear",
      familyValues: "moderate",
      blueShieldVerified: true,
      isElite: true,
      photo: "/images/profile-aarav.webp",
      prompts: [
        { slot: 1, q: "Bridging India & UK", a: "Vegetarian home kitchen, Navratri visits home, and long-term roots in India." },
      ],
    },
  ];

  const defaultDemoPwHash = hashPassword(demoPassword);
  if (seedDemo && !process.env.SEED_DEMO_PASSWORD) console.warn(`[seed] synthetic member password (dev only): ${demoPassword}`);

  for (const m of seedDemo ? demoMembers : []) {
    const existing = await db.select().from(users).where(eq(users.phoneE164, m.phone));
    if (existing.length > 0) {
      await db
        .update(profileMedia)
        .set({ storageKeyOriginal: m.photo, storageKeyWatermarked: m.photo })
        .where(eq(profileMedia.userId, existing[0]!.id));
      continue;
    }

    const [created] = await db
      .insert(users)
      .values({
        memberCode: m.memberCode,
        phoneE164: m.phone,
        email: m.email,
        passwordHash: defaultDemoPwHash,
        role: "MEMBER",
        accountStatus: "ACTIVE",
        officeCreated: true,
        phoneVerifiedAt: new Date(),
      })
      .returning();

    if (!created) continue;

    await db.insert(dpdpConsents).values({
      userId: created.id,
      consentType: "TERMS_PRIVACY",
      policyVersion: "2026-12-DPDP",
      ipHash: "seed-synthetic",
    });

    await db.insert(profiles).values({
      userId: created.id,
      createdFor: "myself",
      gender: m.gender,
      firstName: m.firstName,
      lastName: m.lastName,
      dob: m.dob,
      religion: m.communitySlug === "jain" ? "jain" : m.communitySlug === "sikh" ? "sikh" : "hindu",
      communitySlug: m.communitySlug,
      maritalStatus: "never_married",
      childrenStatus: "none",
      ownGotra: m.ownGotra,
      maternalGotra: m.maternalGotra,
      heightCm: m.heightCm,
      weightKg: m.weightKg,
      bodyType: m.bodyType,
      bloodGroup: "O+",
      physicalStatus: "standard",
      motherTongue:
        m.communitySlug === "punjabi" || m.communitySlug === "sikh"
          ? "punjabi"
          : m.communitySlug === "maratha"
            ? "marathi"
            : m.communitySlug === "gujarati"
              ? "gujarati"
              : "hindi",
      spokenLanguages: ["hindi", "english"],
      citySlug: m.citySlug,
      stateSlug: m.stateSlug,
      metroCluster: m.metroCluster,
      countryCode: "countryCode" in m && m.countryCode ? m.countryCode : "IN",
      ownHouse: true,
      relocationWillingness: "within_india_only",
      educationTier: m.educationTier,
      educationDetail: m.educationDetail,
      professionSector: m.professionSector,
      occupationTitle: m.occupationTitle,
      employerName: m.employerName,
      incomeBracketPersonal: "15-25 LPA",
      incomeBracketFamily: "50L+ Annual",
      workingAfterMarriage: "flexible",
      diet: m.diet,
      smoking: "never",
      drinking: "never",
      dailyRoutine: "balanced",
      fitnessLevel: "moderate",
      familyLivingPreference: m.familyType,
      petsPreference: "neutral",
      hobbies: ["travel", "music", "reading"],
      familyType: m.familyType,
      familyValues: m.familyValues,
      familyAffluence: "upper_middle",
      fatherOccupation: "Industrial & Trading Business (Delhi NCR)",
      motherOccupation: "Homemaker & Educator",
      siblingsSummary: "1 Younger Sibling",
      birthTime: "09:15",
      birthTimeUnknown: false,
      birthPlace: "New Delhi, India",
      birthLat: 28.6139,
      birthLng: 77.209,
      birthTz: 5.5,
      manglikStatus: m.manglikStatus,
      matchDnaVector: [5, 4, 4, 4, 5, 4],
      bioShort: `${m.educationDetail} working as ${m.occupationTitle}. Rooted family values, clear priorities, and seeking a respectful partnership.`,
      onboardingStage: 5,
      profileCompletionPct: 95,
      blueShieldVerified: m.blueShieldVerified,
      officeBiodataVerified: true,
      isElite: m.isElite,
      hideEmployerPublicly: true,
      isPaused: false,
    });

    await db.insert(partnerPreferences).values({
      userId: created.id,
      preferredGender: m.gender === "groom" ? "bride" : "groom",
      ageMin: m.gender === "groom" ? 23 : 25,
      ageMax: m.gender === "groom" ? 31 : 34,
      heightMinCm: m.gender === "groom" ? 152 : 168,
      heightMaxCm: m.gender === "groom" ? 175 : 193,
      weightMinKg: m.gender === "groom" ? 45 : 60,
      weightMaxKg: m.gender === "groom" ? 72 : 95,
      acceptedReligions: ["hindu", "jain"],
      acceptedCommunities: ["agarwal", "jain", "baniya", "brahmin", "punjabi"],
      excludeSameGotra: true,
      excludeMaternalGotra: false,
      acceptedMaritalStatuses: ["never_married"],
      acceptedCities: [],
      acceptedDiets: ["pure_veg", "jain", "no_onion_garlic"],
      acceptedEducationTiers: [],
      acceptedProfessions: [],
      preferNonSmoker: true,
      preferNonDrinker: true,
      preferManglikMatch: false,
      preferKundliGunaMin: 18,
      strictDealbreakers: ["legal_age", "exclude_same_gotra", "marital_status"],
    });

    await db.insert(profileMedia).values({
      userId: created.id,
      mediaType: "PHOTO",
      storageKeyOriginal: m.photo,
      storageKeyWatermarked: m.photo,
      isPrimary: true,
      visibility: "ALL_SIGNED_IN",
      approvalStatus: "APPROVED",
      exifStripped: true,
    });

    for (const p of m.prompts) {
      await db.insert(profilePrompts).values({
        userId: created.id,
        slot: p.slot,
        promptQuestion: p.q,
        promptAnswer: p.a,
      });
    }

    await db.insert(subscriptions).values({
      userId: created.id,
      planCode: m.memberCode === "JS-SYN-9001" ? "GOLD" : "FREE",
      billingCycle: "OFFICE_MANUAL",
      status: "ACTIVE",
      paymentReference: "SEED-STAGE",
      endsAt: new Date("2027-06-30T23:59:59Z"),
    });

    await db.insert(savedKundlis).values({
      userId: created.id,
      label: `${m.firstName} — Self Janam Chart`,
      personPayload: {
        name: m.firstName,
        dob: m.dob,
        time: "09:15",
        place: "New Delhi, India",
        lat: 28.6139,
        lng: 77.209,
        tz: 5.5,
      },
      computedSummary: { manglik: m.manglikStatus, rashi: "Vrishabha", nakshatra: "Rohini" },
    });
  }

  console.log(
    `Seeded ${MEMBERSHIP_PLANS.length} plans, ${CONCIERGE_SERVICES.length} services, ${MATRIMONY_DIRECTORIES.length} SEO directories, FAQs, stories, blog, jobs, and synthetic demo accounts.`
  );
}

if (import.meta.url === `file://${process.argv[1]}` || process.argv[1]?.endsWith("seed.ts")) {
  runSeed()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error(err);
      process.exit(1);
    });
}
