import type { SiteLang } from "@/components/LanguageContext";

export interface SiteDictionary {
  nav: {
    search: string;
    swipe: string;
    directories: string;
    directoriesShort: string;
    services: string;
    tools: string;
    pandit: string;
    plans: string;
    saved: string;
    login: string;
    registerFree: string;
    portalSuffix: string;
    studioCms: string;
    studioDesk: string;
    signOut: string;
  };
  hero: {
    estBadge: string;
    titleBefore: string;
    titleEmphasis: string;
    subtitle: string;
    ctaRegister: string;
    ctaSwipe: string;
    lookingFor: string;
    bride: string;
    groom: string;
    ageFrom: string;
    ageTo: string;
    community: string;
    anyCommunity: string;
    city: string;
    anyCity: string;
    submitSearch: string;
    privacyNote: string;
  };
  featured: {
    kicker: string;
    title: string;
    subtitle: string;
    all: string;
    brides: string;
    grooms: string;
    compareBtn: string;
  };
  register: {
    kicker: string;
    title: string;
    subtitle: string;
    profileForLabel: string;
    lookingAsLabel: string;
    firstName: string;
    lastName: string;
    dob: string;
    community: string;
    city: string;
    mobile: string;
    email: string;
    password: string;
    consentPrefix: string;
    submit: string;
    submitting: string;
    alreadyHaveAccount: string;
    signIn: string;
  };
  search: {
    filtersHeading: string;
    resetAll: string;
    keyword: string;
    lookingFor: string;
    allProfiles: string;
    bridesOnly: string;
    groomsOnly: string;
    minAge: string;
    maxAge: string;
    religion: string;
    anyFaith: string;
    maritalStatus: string;
    anyStatus: string;
    community: string;
    anyCommunity: string;
    cityCluster: string;
    allIndiaNri: string;
    diet: string;
    anyDiet: string;
    minHeight: string;
    maxHeight: string;
    minIncome: string;
    communities: string;
    citiesNcr: string;
    educationTier: string;
    professionSector: string;
    dietPreference: string;
    verifiedOnly: string;
    withPhotoOnly: string;
    switchToSwipe: string;
    gotraExclusion: string;
    excludeOwnGotra: string;
    excludeMaternalGotra: string;
    sortBy: string;
    applyBtn: string;
    matchesFoundSuffix: string;
    matchFoundSuffix: string;
    subtitle: string;
    emptyTitle: string;
    emptyBody: string;
  };
  biodata: {
    badge: string;
    title: string;
    subtitle: string;
    themeLabel: string;
    uploadPhoto: string;
    resetSample: string;
    whatsappShare: string;
    downloadPdf: string;
    secPersonal: string;
    secKundli: string;
    secCareer: string;
    secFamily: string;
    secContact: string;
  };
}

export const SITE_DICTIONARY: Record<SiteLang, SiteDictionary> = {
  en: {
    nav: {
      search: "Search",
      swipe: "Swipe Deck",
      directories: "Directories (86)",
      directoriesShort: "Directories",
      services: "Services",
      tools: "Kundli & Tools",
      pandit: "Pandit Ji",
      plans: "Plans",
      saved: "Saved",
      login: "Log in",
      registerFree: "Register Free",
      portalSuffix: "Portal",
      studioCms: "Studio CMS",
      studioDesk: "Studio Desk",
      signOut: "Sign Out",
    },
    hero: {
      estBadge: "Est. 2005 · New Delhi",
      titleBefore: "Where family heritage meets",
      titleEmphasis: "verified certainty.",
      subtitle:
        "India's family-first matrimony platform. We offer Blue-Shield ID verification, Pandit-guided bilingual 36-Guna Kundli matching, Gotra exclusion filters, and privacy controls built with dignity.",
      ctaRegister: "Register Free · 45 Seconds",
      ctaSwipe: "Try Swipe Deck",
      lookingFor: "Looking for a",
      bride: "Bride",
      groom: "Groom",
      ageFrom: "Age from",
      ageTo: "Age to",
      community: "Community",
      anyCommunity: "Any community",
      city: "City / NCR",
      anyCity: "Any city",
      submitSearch: "Show Verified Matches",
      privacyNote: "Member IDs, surnames & employer names stay family-gated until mutual consent.",
    },
    featured: {
      kicker: "Curated for Families",
      title: "Featured Verified Profiles",
      subtitle:
        "Illustrative preview profiles showing watermark safeguards, Blue-Shield checks, Gotra clarity & 6-Matrix fit.",
      all: "All",
      brides: "Brides",
      grooms: "Grooms",
      compareBtn: "Compare (2–3)",
    },
    register: {
      kicker: "Stage 0 · Zero Friction · Free Forever",
      title: "Begin your family journey in 45 seconds",
      subtitle:
        "Start only with essential details. Photos, career specifics, Gotra matrices, and Kundli timing open gently later in your member portal.",
      profileForLabel: "Creating Profile For",
      lookingAsLabel: "Gender",
      firstName: "First Name",
      lastName: "Surname (Stays Private Publicly)",
      dob: "Date of Birth",
      community: "Community / Samaj",
      city: "Current City",
      mobile: "Indian Mobile (OTP Verified)",
      email: "Email (Optional for Alerts)",
      password: "Password",
      consentPrefix: "I accept the DPDP 2023 Privacy Policy & Terms and confirm marriageable legal age (18+ / 21+).",
      submit: "Create Free Profile & Send OTP →",
      submitting: "Creating Profile...",
      alreadyHaveAccount: "Already registered with JustShadi?",
      signIn: "Sign in cleanly →",
    },
    search: {
      filtersHeading: "Filters",
      resetAll: "Reset all",
      keyword: "Keyword (Role / City / Degree)",
      lookingFor: "Looking For",
      allProfiles: "All Profiles",
      bridesOnly: "Brides Only",
      groomsOnly: "Grooms Only",
      minAge: "Min Age",
      maxAge: "Max Age",
      religion: "Religion",
      anyFaith: "Any faith",
      maritalStatus: "Marital Status",
      anyStatus: "Any status",
      community: "Community",
      anyCommunity: "Any community",
      cityCluster: "City / NCR Cluster",
      allIndiaNri: "All India & NRI",
      diet: "Dietary Boundary",
      anyDiet: "Any diet",
      minHeight: "Min Height",
      maxHeight: "Max Height",
      minIncome: "Min Income",
      communities: "Communities",
      citiesNcr: "Cities & NCR",
      educationTier: "Education Tier",
      professionSector: "Profession Sector",
      dietPreference: "Diet Preference",
      verifiedOnly: "Blue-Shield ID Verified only",
      withPhotoOnly: "With portrait photo only",
      switchToSwipe: "Switch to Swipe Mode →",
      gotraExclusion: "Gotra Exclusion Protection",
      excludeOwnGotra: "Exclude own Gotra",
      excludeMaternalGotra: "Exclude Mama (maternal) Gotra",
      sortBy: "Sort Matches By",
      applyBtn: "Apply Multi-Facet Filters",
      matchesFoundSuffix: "Verified Matches Found",
      matchFoundSuffix: "Verified Match Found",
      subtitle: "Ranked cleanly by 6-Matrix compatibility · Surname, employer & contact details stay gated",
      emptyTitle: "No profiles match every active filter",
      emptyBody:
        "Try relaxing city, income, or dietary filters, or request an offline shortlist screened directly by our Rohini matchmakers.",
    },
    biodata: {
      badge: "Free Family Utility · A4 Export",
      title: "Indian Marriage Biodata Studio",
      subtitle: "Design a dignified family biodata in seconds with optional photo upload, clean print PDF, or one-tap WhatsApp summary.",
      themeLabel: "Royal Stationery Theme",
      uploadPhoto: "Upload Portrait",
      resetSample: "Reset Sample",
      whatsappShare: "Share on WhatsApp",
      downloadPdf: "Download A4 PDF",
      secPersonal: "Personal Details",
      secKundli: "Horoscope & Gotra",
      secCareer: "Education & Career",
      secFamily: "Family Background",
      secContact: "Contact & Expectations",
    },
  },
  hi: {
    nav: {
      search: "खोजें",
      swipe: "स्वाइप डेक",
      directories: "समुदाय (86)",
      directoriesShort: "समुदाय",
      services: "सेवाएँ",
      tools: "कुंडली व टूल्स",
      pandit: "पंडित जी",
      plans: "सदस्यता",
      saved: "सहेजे गए",
      login: "लॉग इन",
      registerFree: "निःशुल्क पंजीकरण",
      portalSuffix: "पोर्टल",
      studioCms: "स्टूडियो CMS",
      studioDesk: "स्टूडियो डेस्क",
      signOut: "लॉग आउट",
    },
    hero: {
      estBadge: "स्थापित 2005 · नई दिल्ली",
      titleBefore: "जहाँ पारिवारिक संस्कार मिलते हैं",
      titleEmphasis: "सत्यापित विश्वास से।",
      subtitle:
        "भारत का परिवार-प्रथम वैवाहिक मंच — ब्लू-शील्ड आईडी सत्यापित प्रोफ़ाइल, पंडित-निर्देशित द्विभाषी 36-गुण कुंडली मिलान, स्व व मामा गोत्र सुरक्षा और गोपनीय नियंत्रण।",
      ctaRegister: "45 सेकंड में निःशुल्क पंजीकरण",
      ctaSwipe: "स्वाइप डेक देखें",
      lookingFor: "जीवनसाथी तलाश",
      bride: "वधू",
      groom: "वर",
      ageFrom: "न्यूनतम आयु",
      ageTo: "अधिकतम आयु",
      community: "समुदाय / समाज",
      anyCommunity: "सभी समुदाय",
      city: "शहर / NCR",
      anyCity: "कोई भी शहर",
      submitSearch: "सत्यापित रिश्ते देखें",
      privacyNote: "सदस्य आईडी, उपनाम और कार्यस्थल की जानकारी आपसी सहमति तक सुरक्षित रहती है।",
    },
    featured: {
      kicker: "परिवारों हेतु चयनित",
      title: "प्रमुख सत्यापित प्रोफ़ाइल",
      subtitle: "वॉटरमार्क सुरक्षा, ब्लू-शील्ड सत्यापन, गोत्र स्पष्टता और 6-मैट्रिक्स स्कोर के साथ।",
      all: "सभी",
      brides: "वधू",
      grooms: "वर",
      compareBtn: "तुलना करें (2–3)",
    },
    register: {
      kicker: "चरण 0 · 45 सेकंड · निःशुल्क शुरुआत",
      title: "45 सेकंड में पारिवारिक शुरुआत करें",
      subtitle: "पहले केवल मुख्य जानकारी दें। फ़ोटो, करियर, गोत्र एवं कुंडली विवरण बाद में आसानी से पोर्टल में खुलते हैं।",
      profileForLabel: "प्रोफ़ाइल किसके लिए बना रहे हैं",
      lookingAsLabel: "वर / वधू",
      firstName: "प्रथम नाम",
      lastName: "उपनाम (सार्वजनिक रूप से गोपनीय)",
      dob: "जन्म तिथि",
      community: "समुदाय / जाति",
      city: "वर्तमान शहर",
      mobile: "मोबाइल नंबर (OTP सत्यापित)",
      email: "ईमेल (वैकल्पिक)",
      password: "पासवर्ड",
      consentPrefix: "मैं DPDP 2023 गोपनीयता नीति एवं शर्तें स्वीकार करता/करती हूँ और कानूनी विवाह आयु (18+ / 21+) की पुष्टि करता/करती हूँ।",
      submit: "निःशुल्क प्रोफ़ाइल बनाएँ व OTP भेजें →",
      submitting: "प्रोफ़ाइल बन रही है...",
      alreadyHaveAccount: "क्या आप पहले से पंजीकृत हैं?",
      signIn: "यहाँ लॉग इन करें →",
    },
    search: {
      filtersHeading: "फ़िल्टर",
      resetAll: "रीसेट करें",
      keyword: "खोज शब्द (पेशा / शहर / डिग्री)",
      lookingFor: "प्रोफ़ाइल तलाश",
      allProfiles: "सभी प्रोफ़ाइल",
      bridesOnly: "केवल वधू",
      groomsOnly: "केवल वर",
      minAge: "न्यूनतम आयु",
      maxAge: "अधिकतम आयु",
      religion: "धर्म",
      anyFaith: "सभी धर्म",
      maritalStatus: "वैवाहिक स्थिति",
      anyStatus: "कोई भी",
      community: "समुदाय",
      anyCommunity: "सभी समुदाय",
      cityCluster: "शहर / NCR क्षेत्र",
      allIndiaNri: "संपूर्ण भारत व NRI",
      diet: "खान-पान प्राथमिकता",
      anyDiet: "कोई भी",
      minHeight: "न्यूनतम कद",
      maxHeight: "अधिकतम कद",
      minIncome: "न्यूनतम आय",
      communities: "समुदाय / समाज",
      citiesNcr: "शहर एवं NCR",
      educationTier: "शैक्षणिक योग्यता",
      professionSector: "कार्यक्षेत्र / पेशा",
      dietPreference: "आहार चयन",
      verifiedOnly: "केवल ब्लू-शील्ड सत्यापित",
      withPhotoOnly: "केवल फ़ोटो सहित प्रोफ़ाइल",
      switchToSwipe: "स्वाइप मोड में देखें →",
      gotraExclusion: "गोत्र निषेध सुरक्षा",
      excludeOwnGotra: "स्वयं का गोत्र हटाएँ",
      excludeMaternalGotra: "मामा गोत्र हटाएँ",
      sortBy: "क्रमबद्ध करें",
      applyBtn: "फ़िल्टर लागू करें",
      matchesFoundSuffix: "सत्यापित रिश्ते उपलब्ध",
      matchFoundSuffix: "सत्यापित रिश्ता उपलब्ध",
      subtitle: "6-मैट्रिक्स अनुकूलता के अनुसार क्रमबद्ध · उपनाम व संपर्क विवरण गोपनीय",
      emptyTitle: "इन सभी फ़िल्टर से कोई रिश्ता नहीं मिला",
      emptyBody: "कृपया शहर या आय फ़िल्टर थोड़ा शिथिल करें, अथवा रोहिणी सलाहकार डेस्क से ऑफ़लाइन सूची मँगवाएँ।",
    },
    biodata: {
      badge: "निःशुल्क पारिवारिक सुविधा · A4 PDF",
      title: "वैवाहिक बायोडाटा स्टूडियो",
      subtitle: "राजसी पत्रिका शैली में सुंदर पारिवारिक बायोडाटा तैयार करें, A4 PDF डाउनलोड करें या सीधे WhatsApp पर भेजें।",
      themeLabel: "स्टेशनरी थीम चुनें",
      uploadPhoto: "फ़ोटो अपलोड करें",
      resetSample: "नमूना रीसेट",
      whatsappShare: "WhatsApp पर भेजें",
      downloadPdf: "A4 PDF डाउनलोड",
      secPersonal: "व्यक्तिगत विवरण",
      secKundli: "कुंडली एवं गोत्र",
      secCareer: "शिक्षा एवं करियर",
      secFamily: "पारिवारिक पृष्ठभूमि",
      secContact: "संपर्क एवं अपेक्षाएँ",
    },
  },
};
