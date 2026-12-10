export type DirectoryCategoryGroup =
  | "hub"
  | "religion"
  | "community"
  | "language"
  | "state"
  | "nri"
  | "profession"
  | "special";

export interface DirectoryEntry {
  path: string;
  group: DirectoryCategoryGroup;
  slug: string;
  isHub: boolean;
  label: string;
  seoTitle: string;
  seoDescription: string;
  canonicalPath?: string;
  filterPatch: {
    religion?: string;
    community?: string[];
    motherTongue?: string;
    state?: string;
    metroCluster?: string;
    nriCountry?: string;
    professionSector?: string;
    maritalStatus?: string[];
    manglikOnly?: boolean;
    vegetarianOnly?: boolean;
    differentlyAbled?: boolean;
    minAge?: number;
    eliteOnly?: boolean;
  };
}

function makeSeo(label: string, suffix: string): { seoTitle: string; seoDescription: string } {
  const withBrand = `${label} | Verified Profiles · JustShadi`;
  const cleanTitle =
    withBrand.length <= 60
      ? withBrand
      : `${label} | Verified Profiles`.length <= 60
        ? `${label} | Verified Profiles`
        : label.slice(0, 60);

  const baseDesc = `Explore verified ${label} brides & grooms with Gotra exclusion, 36-Guna Kundli matching & DPDP privacy on JustShadi.`;
  const withSuffix = suffix ? `${baseDesc} ${suffix}` : baseDesc;
  const cleanDesc =
    withSuffix.length <= 160
      ? withSuffix
      : baseDesc.length <= 160
        ? baseDesc
        : `${baseDesc.slice(0, 156).replace(/\s+\S*$/, "")}.`;
  return { seoTitle: cleanTitle, seoDescription: cleanDesc };
}

function entry(
  path: string,
  group: DirectoryCategoryGroup,
  slug: string,
  label: string,
  filterPatch: DirectoryEntry["filterPatch"],
  options?: { isHub?: boolean; canonicalPath?: string; descNote?: string }
): DirectoryEntry {
  const { seoTitle, seoDescription } = makeSeo(label, options?.descNote ?? "Join free in 45 seconds.");
  return {
    path,
    group,
    slug,
    isHub: Boolean(options?.isHub),
    label,
    seoTitle,
    seoDescription,
    canonicalPath: options?.canonicalPath,
    filterPatch,
  };
}

export const MATRIMONY_DIRECTORIES: readonly DirectoryEntry[] = [
  // Root + 7 Category Hubs (8 pages)
  entry("/matrimony", "hub", "", "Matrimony Directory", {}, { isHub: true }),
  entry("/matrimony/religion", "religion", "", "Matrimony by Religion", {}, { isHub: true }),
  entry("/matrimony/community", "community", "", "Matrimony by Community", {}, { isHub: true }),
  entry("/matrimony/language", "language", "", "Matrimony by Mother Tongue", {}, { isHub: true }),
  entry("/matrimony/state", "state", "", "Matrimony by State & NCR", {}, { isHub: true }),
  entry("/matrimony/nri", "nri", "", "NRI Matrimony Directory", {}, { isHub: true }),
  entry("/matrimony/profession", "profession", "", "Matrimony by Profession", {}, { isHub: true }),
  entry("/matrimony/special", "special", "", "Special Category Matrimony", {}, { isHub: true }),

  // 6 Religion Pages
  entry("/matrimony/religion/hindu", "religion", "hindu", "Hindu Matrimony", { religion: "hindu" }),
  entry("/matrimony/religion/sikh", "religion", "sikh", "Sikh Matrimony", { religion: "sikh" }),
  entry("/matrimony/religion/jain", "religion", "jain", "Jain Matrimony", { religion: "jain" }),
  entry("/matrimony/religion/buddhist", "religion", "buddhist", "Buddhist Matrimony", { religion: "buddhist" }),
  entry("/matrimony/religion/parsi", "religion", "parsi", "Parsi Matrimony", { religion: "parsi" }),
  entry("/matrimony/religion/inter-religion", "religion", "inter-religion", "Inter-Faith Matrimony", { religion: "inter-faith" }),

  // 18 Community Pages
  entry("/matrimony/community/brahmin", "community", "brahmin", "Brahmin Matrimony", { community: ["brahmin"] }),
  entry("/matrimony/community/rajput", "community", "rajput", "Rajput Matrimony", { community: ["rajput", "kshatriya"] }),
  entry("/matrimony/community/agarwal", "community", "agarwal", "Agarwal Matrimony", { community: ["agarwal"] }),
  entry("/matrimony/community/kayastha", "community", "kayastha", "Kayastha Matrimony", { community: ["kayastha"] }),
  entry("/matrimony/community/maratha", "community", "maratha", "Maratha Matrimony", { community: ["maratha"] }),
  entry("/matrimony/community/jat", "community", "jat", "Jat Matrimony", { community: ["jat"] }),
  entry("/matrimony/community/khatri", "community", "khatri", "Khatri Matrimony", { community: ["khatri", "punjabi"] }),
  entry("/matrimony/community/yadav", "community", "yadav", "Yadav Matrimony", { community: ["yadav"] }),
  entry(
    "/matrimony/community/kshatriya",
    "community",
    "kshatriya",
    "Kshatriya Matrimony",
    { community: ["kshatriya", "rajput"] },
    { canonicalPath: "/matrimony/community/rajput" }
  ),
  entry("/matrimony/community/baniya", "community", "baniya", "Baniya & Vaishya Matrimony", { community: ["baniya"] }),
  entry("/matrimony/community/nair", "community", "nair", "Nair Matrimony", { community: ["nair"] }),
  entry("/matrimony/community/reddy", "community", "reddy", "Reddy Matrimony", { community: ["reddy"] }),
  entry("/matrimony/community/kamma", "community", "kamma", "Kamma Matrimony", { community: ["kamma"] }),
  entry("/matrimony/community/gupta", "community", "gupta", "Gupta Matrimony", { community: ["gupta", "baniya"] }),
  entry("/matrimony/community/sindhi", "community", "sindhi", "Sindhi Community Matrimony", { community: ["sindhi"] }),
  entry("/matrimony/community/marwari", "community", "marwari", "Marwari Matrimony", { community: ["marwari"] }),
  entry("/matrimony/community/scheduled-caste", "community", "scheduled-caste", "SC / ST Matrimony", { community: ["scheduled-caste"] }),
  entry("/matrimony/community/caste-no-bar", "community", "caste-no-bar", "Caste No Bar Matrimony", { community: ["caste-no-bar"] }),

  // 12 Mother Tongue Pages
  entry("/matrimony/language/hindi", "language", "hindi", "Hindi Matrimony", { motherTongue: "hindi" }),
  entry("/matrimony/language/punjabi", "language", "punjabi", "Punjabi Matrimony", { motherTongue: "punjabi" }),
  entry("/matrimony/language/bengali", "language", "bengali", "Bengali Matrimony", { motherTongue: "bengali" }),
  entry("/matrimony/language/marathi", "language", "marathi", "Marathi Matrimony", { motherTongue: "marathi" }),
  entry("/matrimony/language/gujarati", "language", "gujarati", "Gujarati Matrimony", { motherTongue: "gujarati" }),
  entry("/matrimony/language/tamil", "language", "tamil", "Tamil Matrimony", { motherTongue: "tamil" }),
  entry("/matrimony/language/telugu", "language", "telugu", "Telugu Matrimony", { motherTongue: "telugu" }),
  entry("/matrimony/language/kannada", "language", "kannada", "Kannada Matrimony", { motherTongue: "kannada" }),
  entry("/matrimony/language/malayalam", "language", "malayalam", "Malayalam Matrimony", { motherTongue: "malayalam" }),
  entry("/matrimony/language/odia", "language", "odia", "Odia Matrimony", { motherTongue: "odia" }),
  entry("/matrimony/language/urdu", "language", "urdu", "Urdu Matrimony", { motherTongue: "urdu" }),
  entry(
    "/matrimony/language/sindhi-lang",
    "language",
    "sindhi-lang",
    "Sindhi Speaking Matrimony",
    { motherTongue: "sindhi" },
    { canonicalPath: "/matrimony/community/sindhi" }
  ),

  // 14 State & NCR Pages
  entry("/matrimony/state/delhi-ncr", "state", "delhi-ncr", "Delhi NCR Matrimony", { metroCluster: "delhi-ncr" }),
  entry("/matrimony/state/uttar-pradesh", "state", "uttar-pradesh", "Uttar Pradesh Matrimony", { state: "uttar-pradesh" }),
  entry("/matrimony/state/maharashtra", "state", "maharashtra", "Maharashtra Matrimony", { state: "maharashtra" }),
  entry("/matrimony/state/rajasthan", "state", "rajasthan", "Rajasthan Matrimony", { state: "rajasthan" }),
  entry("/matrimony/state/punjab", "state", "punjab", "Punjab Matrimony", { state: "punjab" }),
  entry("/matrimony/state/gujarat", "state", "gujarat", "Gujarat Matrimony", { state: "gujarat" }),
  entry("/matrimony/state/karnataka", "state", "karnataka", "Karnataka Matrimony", { state: "karnataka" }),
  entry("/matrimony/state/tamil-nadu", "state", "tamil-nadu", "Tamil Nadu Matrimony", { state: "tamil-nadu" }),
  entry("/matrimony/state/kerala", "state", "kerala", "Kerala Matrimony", { state: "kerala" }),
  entry("/matrimony/state/west-bengal", "state", "west-bengal", "West Bengal Matrimony", { state: "west-bengal" }),
  entry("/matrimony/state/telangana", "state", "telangana", "Telangana Matrimony", { state: "telangana" }),
  entry("/matrimony/state/bihar", "state", "bihar", "Bihar Matrimony", { state: "bihar" }),
  entry("/matrimony/state/madhya-pradesh", "state", "madhya-pradesh", "Madhya Pradesh Matrimony", { state: "madhya-pradesh" }),
  entry("/matrimony/state/haryana", "state", "haryana", "Haryana Matrimony", { state: "haryana" }),

  // 8 NRI Pages
  entry("/matrimony/nri/usa", "nri", "usa", "USA NRI Matrimony", { nriCountry: "US" }),
  entry("/matrimony/nri/uk", "nri", "uk", "UK NRI Matrimony", { nriCountry: "GB" }),
  entry("/matrimony/nri/canada", "nri", "canada", "Canada NRI Matrimony", { nriCountry: "CA" }),
  entry("/matrimony/nri/australia", "nri", "australia", "Australia NRI Matrimony", { nriCountry: "AU" }),
  entry("/matrimony/nri/uae", "nri", "uae", "UAE & Gulf NRI Matrimony", { nriCountry: "AE" }),
  entry("/matrimony/nri/singapore", "nri", "singapore", "Singapore NRI Matrimony", { nriCountry: "SG" }),
  entry("/matrimony/nri/germany", "nri", "germany", "Germany & Europe NRI Matrimony", { nriCountry: "DE" }),
  entry("/matrimony/nri/new-zealand", "nri", "new-zealand", "New Zealand NRI Matrimony", { nriCountry: "NZ" }),

  // 12 Profession Pages
  entry("/matrimony/profession/doctors", "profession", "doctors", "Doctor Matrimony", { professionSector: "doctors" }),
  entry("/matrimony/profession/engineers", "profession", "engineers", "Engineer Matrimony", { professionSector: "engineers" }),
  entry("/matrimony/profession/ca-finance", "profession", "ca-finance", "CA & Finance Matrimony", { professionSector: "ca-finance" }),
  entry("/matrimony/profession/civil-services", "profession", "civil-services", "Civil Services Matrimony", { professionSector: "civil-services" }),
  entry("/matrimony/profession/defence", "profession", "defence", "Defence Matrimony", { professionSector: "defence" }),
  entry("/matrimony/profession/lawyers", "profession", "lawyers", "Lawyer Matrimony", { professionSector: "lawyers" }),
  entry("/matrimony/profession/business", "profession", "business", "Business Family Matrimony", { professionSector: "business" }),
  entry("/matrimony/profession/it-software", "profession", "it-software", "IT & Software Matrimony", { professionSector: "it-software" }),
  entry("/matrimony/profession/teachers", "profession", "teachers", "Teacher & Professor Matrimony", { professionSector: "teachers" }),
  entry("/matrimony/profession/government", "profession", "government", "Government Job Matrimony", { professionSector: "government" }),
  entry("/matrimony/profession/mba", "profession", "mba", "MBA & Management Matrimony", { professionSector: "mba" }),
  entry("/matrimony/profession/pilots", "profession", "pilots", "Pilot & Aviation Matrimony", { professionSector: "pilots" }),

  // 8 Special Pages
  entry("/matrimony/special/divorcee", "special", "divorcee", "Divorcee Matrimony", { maritalStatus: ["divorced", "awaiting_divorce"] }),
  entry("/matrimony/special/widow-widower", "special", "widow-widower", "Widow & Widower Matrimony", { maritalStatus: ["widow_widower"] }),
  entry("/matrimony/special/second-marriage", "special", "second-marriage", "Second Marriage Matrimony", { maritalStatus: ["divorced", "widow_widower", "annulled"] }),
  entry("/matrimony/special/differently-abled", "special", "differently-abled", "Differently Abled Matrimony", { differentlyAbled: true }),
  entry("/matrimony/special/late-marriage", "special", "late-marriage", "40+ Matrimony", { minAge: 40 }),
  entry("/matrimony/special/elite", "special", "elite", "Elite & Luxury Matrimony", { eliteOnly: true }),
  entry("/matrimony/special/manglik", "special", "manglik", "Manglik Matrimony", { manglikOnly: true }),
  entry("/matrimony/special/vegetarian", "special", "vegetarian", "Pure Vegetarian Matrimony", { vegetarianOnly: true }),
] as const;

export function findDirectoryBySlugPath(slugParts: string[]): DirectoryEntry | undefined {
  const joined = slugParts.length === 0 ? "/matrimony" : `/matrimony/${slugParts.join("/")}`;
  return MATRIMONY_DIRECTORIES.find((d) => d.path === joined);
}
