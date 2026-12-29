import { NAKSHATRAS, RASHIS } from "./tables.ts";
import { RASHI_LORDS, type PlanetKey } from "./ephemeris.ts";
import type { FullPersonKundliReport } from "./advanced.ts";

export interface BhavaFaladeshItem {
  house: number; // 1..12
  sanskritNameEn: string;
  sanskritNameHi: string;
  themeEn: string;
  themeHi: string;
  signIndex: number;
  signEn: string;
  signHi: string;
  lordKey: PlanetKey;
  lordPlacedHouse: number;
  lordDignityEn: string;
  lordDignityHi: string;
  occupants: PlanetKey[];
  readingEn: string;
  readingHi: string;
}

export interface NakshatraFaladeshItem {
  index: number; // 0..26
  number: number; // 1..27
  nameEn: string;
  nameHi: string;
  lord: PlanetKey;
  deityEn: string;
  deityHi: string;
  symbolEn: string;
  symbolHi: string;
  natureEn: string;
  natureHi: string;
  faladeshEn: string;
  faladeshHi: string;
}

const PLANET_HI: Record<PlanetKey, string> = {
  Sun: "सूर्य", Moon: "चंद्र", Mars: "मंगल", Mercury: "बुध", Jupiter: "गुरु",
  Venus: "शुक्र", Saturn: "शनि", Rahu: "राहु", Ketu: "केतु",
};

const HI_ORD = (n: number): string =>
  n === 1 ? "प्रथम" : n === 2 ? "द्वितीय" : n === 3 ? "तृतीय" : n === 4 ? "चतुर्थ"
  : n === 5 ? "पंचम" : n === 6 ? "षष्ठ" : n === 7 ? "सप्तम" : n === 8 ? "अष्टम"
  : n === 9 ? "नवम" : n === 10 ? "दशम" : n === 11 ? "एकादश" : "द्वादश";

const EN_ORD = (n: number): string =>
  n === 1 ? "1st" : n === 2 ? "2nd" : n === 3 ? "3rd" : `${n}th`;

interface BhavaTemplate {
  nameEn: string;
  nameHi: string;
  themeEn: string;
  themeHi: string;
  coreEn: string;
  coreHi: string;
  tipEn: string;
  tipHi: string;
}

const BHAVA_TEMPLATES: readonly BhavaTemplate[] = [
  {
    nameEn: "Tanu Bhava", nameHi: "तनु भाव",
    themeEn: "Self, Personality & Vitality", themeHi: "स्वयं, व्यक्तित्व व ऊर्जा",
    coreEn: "shapes your first impression, inner confidence, physical stamina, and life direction.",
    coreHi: "आपके व्यक्तित्व, आत्मविश्वास, शारीरिक ऊर्जा और जीवन की मुख्य दिशा को दर्शाता है।",
    tipEn: "Consistent morning routines and calm self-reflection keep this house radiant.",
    tipHi: "नियमित दिनचर्या और शांत आत्मचिंतन से यह भाव सदैव सशक्त रहता है।",
  },
  {
    nameEn: "Dhana Bhava", nameHi: "धन भाव",
    themeEn: "Wealth, Family & Speech", themeHi: "धन, कुटुंब व वाणी",
    coreEn: "governs family values, accumulated savings, tone of speech, and food preferences.",
    coreHi: "पारिवारिक संस्कारों, संचित धन, मधुर वाणी और भोजन संबंधी रुचियों का कारक है।",
    tipEn: "Warm, thoughtful speech and steady savings steadily multiply family prosperity.",
    tipHi: "मधुर वाणी और नियमित बचत से पारिवारिक समृद्धि निरंतर बढ़ती है।",
  },
  {
    nameEn: "Sahaja Bhava", nameHi: "सहज भाव",
    themeEn: "Courage, Effort & Siblings", themeHi: "पराक्रम, प्रयास व भाई-बहन",
    coreEn: "reflects initiative, younger siblings, communication skills, and self-made progress.",
    coreHi: "आपके साहस, छोटे भाई-बहनों, संवाद कौशल और स्व-परिश्रम से उन्नति का संकेत देता है।",
    tipEn: "Focused daily effort and respectful sibling bonds turn plans into results.",
    tipHi: "लक्ष्य-केंद्रित प्रयास और भाई-बहनों से सौहार्द योजनाओं को सफल बनाते हैं।",
  },
  {
    nameEn: "Sukha Bhava", nameHi: "सुख भाव",
    themeEn: "Home, Mother & Peace", themeHi: "सुख, माता व गृहस्थ शांति",
    coreEn: "covers maternal blessings, emotional contentment, property, vehicles, and domestic harmony.",
    coreHi: "माता के आशीर्वाद, मानसिक सुख, भूमि-भवन, वाहन और पारिवारिक शांति को दर्शाता है।",
    tipEn: "Honouring parents and keeping the home peaceful strengthens lasting inner calm.",
    tipHi: "माता-पिता का सम्मान और शांत गृह-वातावरण स्थायी मानसिक संतोष देता है।",
  },
  {
    nameEn: "Putra Bhava", nameHi: "पुत्र भाव",
    themeEn: "Wisdom, Creativity & Children", themeHi: "विद्या, बुद्धि व संतान",
    coreEn: "guides education, creative talents, discernment, devotion, and joy through children.",
    coreHi: "शिक्षा, रचनात्मक प्रतिभा, विवेक, ईश-भक्ति और संतान-सुख का प्रमुख भाव है।",
    tipEn: "Continuous learning, creative outlets, and gratitude amplify good fortune here.",
    tipHi: "निरंतर अध्ययन, सृजनात्मक कार्य और कृतज्ञता इस भाव के शुभ फल बढ़ाते हैं।",
  },
  {
    nameEn: "Ripu Bhava", nameHi: "रिपु भाव",
    themeEn: "Service, Routine & Resilience", themeHi: "सेवा, अनुशासन व प्रतिस्पर्धा",
    coreEn: "highlights work ethic, problem-solving, daily discipline, and overcoming everyday hurdles.",
    coreHi: "कार्य-अनुशासन, समस्या समाधान, सेवा भाव और चुनौतियों पर विजय की क्षमता बताता है।",
    tipEn: "Balanced meals, clean habits, and steady budgeting help you stay well ahead.",
    tipHi: "संतुलित आहार, स्वच्छ दिनचर्या और समझदारी भरा बजट आपको आगे रखता है।",
  },
  {
    nameEn: "Kalatra Bhava", nameHi: "कलत्र भाव",
    themeEn: "Marriage & Partnerships", themeHi: "विवाह, जीवनसाथी व साझेदारी",
    coreEn: "represents your life partner, marital harmony, business collaborations, and public dealings.",
    coreHi: "जीवनसाथी के स्वभाव, दांपत्य सामंजस्य, व्यावसायिक साझेदारी और जन-संपर्क का भाव है।",
    tipEn: "Patience, mutual respect, and clear conversation build a warm, enduring union.",
    tipHi: "धैर्य, परस्पर सम्मान और स्पष्ट संवाद से संबंध मधुर व दीर्घकालिक बनते हैं।",
  },
  {
    nameEn: "Randhra Bhava", nameHi: "अष्टम भाव",
    themeEn: "Transformation, Research & Shared Assets", themeHi: "गहन शोध, परिवर्तन व संयुक्त धन",
    coreEn: "governs deep insight, sudden positive turns, in-laws' bonds, legacy assets, and inner strength.",
    coreHi: "गहन विवेक, जीवन के सकारात्मक मोड़, ससुराल पक्ष, विरासत व आंतरिक धैर्य को दर्शाता है।",
    tipEn: "Staying calm through transitions and transparent financial planning brings stability.",
    tipHi: "परिवर्तन के समय धैर्य और पारदर्शी आर्थिक योजना से स्थिरता प्राप्त होती है।",
  },
  {
    nameEn: "Bhagya Bhava", nameHi: "भाग्य भाव",
    themeEn: "Fortune, Dharma & Elders", themeHi: "भाग्य, धर्म व गुरुजन",
    coreEn: "illuminates grace, higher wisdom, mentors, auspicious journeys, and righteous values.",
    coreHi: "सौभाग्य, उच्च ज्ञान, गुरु-कृपा, शुभ यात्राओं और नैतिक मूल्यों को उजागर करता है।",
    tipEn: "Seeking elders' blessings and keeping ethical integrity opens timely doors.",
    tipHi: "बुजुर्गों का आशीर्वाद और सत्य-आचरण समय पर उन्नति के द्वार खोलते हैं।",
  },
  {
    nameEn: "Karma Bhava", nameHi: "कर्म भाव",
    themeEn: "Career, Honour & Public Role", themeHi: "कर्म, प्रतिष्ठा व कार्यक्षेत्र",
    coreEn: "directs profession, reputation, leadership responsibilities, and lasting social standing.",
    coreHi: "आजीविका, सामाजिक मान-सम्मान, नेतृत्व और स्थायी कार्य-प्रतिष्ठा का मुख्य आधार है।",
    tipEn: "Consistent ethics, skill mastery, and patient follow-through earn lasting respect.",
    tipHi: "ईमानदारी, कौशल विकास और धैर्यपूर्ण परिश्रम से स्थायी सम्मान मिलता है।",
  },
  {
    nameEn: "Labha Bhava", nameHi: "लाभ भाव",
    themeEn: "Gains, Aspirations & Circle", themeHi: "लाभ, इच्छापूर्ति व मित्र-मण्डली",
    coreEn: "brings income growth, fulfilled goals, supportive friendships, and elder-sibling bonds.",
    coreHi: "आय वृद्धि, लक्ष्य सिद्धि, सहायक मित्रों और बड़े भाई-बहनों से लाभ दर्शाता है।",
    tipEn: "Nurturing trusted friendships and sharing success generously sustains growth.",
    tipHi: "विश्वसनीय मित्रों का साथ और उदार दृष्टिकोण निरंतर प्रगति बनाए रखता है।",
  },
  {
    nameEn: "Vyaya Bhava", nameHi: "व्यय भाव",
    themeEn: "Travel, Rest & Spiritual Growth", themeHi: "यात्रा, विश्राम व आध्यात्मिकता",
    coreEn: "relates to overseas links, purposeful spending, restful sleep, charity, and quiet wisdom.",
    coreHi: "विदेश योग, सार्थक व्यय, शांत निद्रा, दान-पुण्य और आध्यात्मिक शांति से जुड़ा है।",
    tipEn: "Mindful charity, sound sleep, and planned travel turn expenditure into peace.",
    tipHi: "विवेकपूर्ण दान, अच्छी नींद और नियोजित यात्रा से व्यय भी सुख में बदलता है।",
  },
];

function lordPlacementNote(lordHouse: number): { en: string; hi: string } {
  if ([5, 9].includes(lordHouse)) {
    return { en: "an auspicious Trikona placement inviting grace and growth", hi: "त्रिकोण भाव में श्रेष्ठ स्थिति — सौभाग्य व उन्नति में सहायक है" };
  }
  if ([2, 11].includes(lordHouse)) {
    return { en: "a resourceful wealth/gains placement supporting tangible outcomes", hi: "धन/लाभ भाव से जुड़ाव — सार्थक व व्यावहारिक लाभ देता है" };
  }
  if (lordHouse === 3) {
    return { en: "an action-oriented placement rewarding personal initiative", hi: "पराक्रम भाव में स्थिति — स्व-परिश्रम से श्रेष्ठ फल देती है" };
  }
  if ([1, 4, 7, 10].includes(lordHouse)) {
    return { en: "a strong Kendra placement bringing visibility and stability", hi: "केंद्र भाव में शुभ स्थिति — स्थिरता व स्पष्ट परिणाम प्रदान करती है" };
  }
  return { en: "a reflective placement asking for patience, planning and steady care", hi: "धैर्य व नियोजन की अपेक्षा रखने वाली स्थिति — विवेक से शुभ फल देती है" };
}

export function computeTwelveBhavaFaladesh(report: FullPersonKundliReport): BhavaFaladeshItem[] {
  const asc = report.timeUnknown ? report.avakahada.rashiIndex : report.lagnaSignIndex;

  return BHAVA_TEMPLATES.map((tpl, idx) => {
    const house = idx + 1;
    const signIndex = (asc + idx) % 12;
    const signEn = RASHIS[signIndex]!.en.split(" ")[0]!;
    const signHi = RASHIS[signIndex]!.hi;
    const lordKey = RASHI_LORDS[signIndex]!;
    const lordPlanet = report.planets.find((p) => p.key === lordKey);
    const lordPlacedHouse = lordPlanet ? ((lordPlanet.signIndex - asc + 12) % 12) + 1 : house;
    const lordDignityEn = lordPlanet?.dignityEn ?? "Neutral";
    const lordDignityHi = lordPlanet?.dignityHi ?? "सम";
    const occupants = report.planets
      .filter((p) => ((p.signIndex - asc + 12) % 12) + 1 === house)
      .map((p) => p.key);

    const pNote = lordPlacementNote(lordPlacedHouse);
    const occEn = occupants.length > 0
      ? `Placed here: ${occupants.join(", ")}.`
      : "No planet sits directly here; results follow the house lord.";
    const occHi = occupants.length > 0
      ? `यहाँ स्थित ग्रह: ${occupants.map((k) => PLANET_HI[k]).join(", ")}।`
      : "यहाँ कोई ग्रह सीधे स्थित नहीं है; फल भावेश के बल अनुसार मिलेंगे।";

    const readingEn = `The ${EN_ORD(house)} house (${signEn}) ${tpl.coreEn} Its lord ${lordKey} (${lordDignityEn}) resides in the ${EN_ORD(lordPlacedHouse)} house — ${pNote.en}. ${occEn} ${tpl.tipEn}`;
    const readingHi = `${HI_ORD(house)} भाव (${signHi} राशि) ${tpl.coreHi} भावेश ${PLANET_HI[lordKey]} (${lordDignityHi}) ${HI_ORD(lordPlacedHouse)} भाव में हैं, जो ${pNote.hi}। ${occHi} ${tpl.tipHi}`;

    return {
      house,
      sanskritNameEn: tpl.nameEn,
      sanskritNameHi: tpl.nameHi,
      themeEn: tpl.themeEn,
      themeHi: tpl.themeHi,
      signIndex,
      signEn,
      signHi,
      lordKey,
      lordPlacedHouse,
      lordDignityEn,
      lordDignityHi,
      occupants,
      readingEn,
      readingHi,
    };
  });
}

// ==========================================
// 27 NAKSHATRA FALADESH (ASHWINI TO REVATI)
// ==========================================
const NAK_DETAILS: readonly [string, string, string, string, string, string, string, string][] = [
  // [deityEn, deityHi, symbolEn, symbolHi, natureEn, natureHi, faladeshEn, faladeshHi]
  ["Ashwini Kumaras", "अश्विनी कुमार", "Horse Head", "अश्व मुख", "Swift & Healing", "क्षिप्र व सेवाभावी",
   "Quick-minded, energetic, pioneering, and eager to help others. Strong start in healing, travel, or fresh ventures; steady patience completes big goals.",
   "तीव्र बुद्धि, ऊर्जावान, साहसी और दूसरों की सहायता करने वाले। चिकित्सा, यात्रा व नए कार्यों में विशेष सफलता; धैर्य से बड़े लक्ष्य पूर्ण होते हैं।"],
  ["Yama (Dharma)", "यम (धर्मराज)", "Yoni / Vessel", "योनि / पात्र", "Determined", "दृढ़निश्चयी",
   "Creative, disciplined, truthful, and protective of loved ones. Balances ambition with fairness, bringing steady rise through responsibility.",
   "रचनात्मक, अनुशासित, सत्यप्रिय और परिवार के प्रति समर्पित। महत्वाकांक्षा और न्याय के संतुलन से जिम्मेदारियों के साथ निरंतर उन्नति।"],
  ["Agni", "अग्निदेव", "Flame / Razor", "अग्नि शिखा", "Sharp & Bright", "तेजस्वी",
   "Direct, principled, skilled, and warmly hospitable. Excels at turning complex ideas into clear action; gentle speech softens strong views.",
   "स्पष्टवादी, सिद्धांतप्रिय, कुशल और अतिथि-सत्कार में श्रेष्ठ। कठिन विचारों को सरल रूप देने में दक्ष; सौम्य वाणी संबंधों को और मधुर बनाती है।"],
  ["Brahma / Prajapati", "ब्रह्मा / प्रजापति", "Chariot", "रथ", "Fixed & Artistic", "स्थिर व कलात्मक",
   "Graceful, warm-hearted, aesthetically gifted, and fond of comfort and beauty. Builds lasting prosperity through patience and steady craft.",
   "सौम्य, आकर्षक, कलाप्रेमी और सुख-सुविधाओं से युक्त। धैर्य और निरंतर लगन से स्थायी समृद्धि, मान-सम्मान व पारिवारिक सुख की प्राप्ति।"],
  ["Soma (Moon)", "सोम (चंद्रदेव)", "Deer Head", "मृगशिरा", "Gentle & Curious", "मृदु व जिज्ञासु",
   "Curious, perceptive, observant, and fond of learning and travel. Thrives in research, design, or advisory roles; clear focus prevents restlessness.",
   "जिज्ञासु, बुद्धिमान, संवेदनशील और अध्ययन व यात्रा के प्रेमी। शोध, डिज़ाइन व परामर्श में उत्कृष्ट; एकाग्रता से अस्थिरता दूर रहती है।"],
  ["Rudra", "रुद्र (शिव)", "Teardrop / Diamond", "अश्रुबिंदु / हीरा", "Intense & Sharp", "गहन व तीक्ष्ण",
   "Analytical, resilient, expressive, and capable of deep renewal after change. Shines in technology, research, or problem-solving with calm balance.",
   "विश्लेषणात्मक, जुझारू, स्पष्ट अभिव्यक्ति वाले और कठिन परिस्थितियों में उबरने में सक्षम। तकनीकी, शोध व जटिल कार्य शांत मन से साधते हैं।"],
  ["Aditi", "अदिति", "Bow & Quiver", "धनुष-बाण", "Renewing & Kind", "पुनर्निर्माणकारी",
   "Optimistic, forgiving, family-oriented, and naturally restorative. Bounces back with grace and succeeds in teaching, counselling, or hospitality.",
   "आशावादी, क्षमाशील, परिवार-प्रेमी और सकारात्मक दृष्टिकोण रखने वाले। शिक्षा, मार्गदर्शन व सेवा कार्यों में स्वाभाविक सफलता और सम्मान।"],
  ["Brihaspati", "बृहस्पति", "Lotus / Udder", "कमल / पुष्प", "Nourishing", "पोषक व शुभ",
   "Highly auspicious, calm, dutiful, charitable, and respected for integrity. Brings steady growth in finance, governance, education, and family welfare.",
   "अत्यंत शुभ, शांत, कर्तव्यनिष्ठ, परोपकारी और सत्यनिष्ठ। शिक्षा, वित्त, प्रबंधन व पारिवारिक उन्नति में स्थायी और सम्मानजनक प्रगति।"],
  ["Sarpas (Nagas)", "सर्प (नागदेव)", "Coiled Serpent", "सर्प कुंडली", "Perceptive", "गहन व कूटनीतिज्ञ",
   "Intuitive, strategic, focused, and deeply loyal to trusted circles. Excels at psychology, strategy, or specialized craft when trust is nurtured.",
   "तीक्ष्ण अंतर्दृष्टि, दूरदर्शी, एकाग्र और अपनों के प्रति निष्ठावान। मनोविज्ञान, रणनीति व विशेष कला में श्रेष्ठ; विश्वास से संबंध प्रगाढ़ रहते हैं।"],
  ["Pitris (Ancestors)", "पितर", "Royal Throne", "राज सिंहासन", "Regal & Noble", "राजसी व गौरवपूर्ण",
   "Dignified, traditional, generous, and proud of family heritage. Naturally drawn to leadership and honouring elders, bringing lasting respect.",
   "गरिमामय, परंपरा-प्रेमी, उदार और कुल-गौरव से युक्त। नेतृत्व क्षमता और बुजुर्गों के सम्मान से समाज में स्थायी प्रतिष्ठा मिलती है।"],
  ["Bhaga", "भगदेव", "Front of Bed", "पलंग का अग्रभाग", "Warm & Creative", "सौम्य व रचनात्मक",
   "Sociable, affectionate, artistic, and fond of celebration and good company. Flourishes in creative, media, or hospitality fields with steady discipline.",
   "मिलनसार, स्नेहिल, कला-संपन्न और आनंदप्रिय। रचनात्मक, कला व जन-संपर्क कार्यों में विशेष सफलता; अनुशासन से आय व सुख बढ़ते हैं।"],
  ["Aryaman", "अर्यमा", "Back of Bed", "पलंग का पृष्ठभाग", "Steadfast & Helpful", "स्थिर व सहयोगी",
   "Dependable, warm, principled, and gifted at building lasting partnerships. Succeeds in marriage harmony, administration, law, and community service.",
   "विश्वसनीय, सिद्धांतवादी, सहयोगी और स्थायी संबंध निभाने वाले। दांपत्य सुख, प्रशासन, कानून व समाजसेवा में विशेष यश व उन्नति।"],
  ["Savitr (Sun)", "सविता (सूर्य)", "Open Hand", "हस्त (हाथ)", "Skillful & Witty", "कुशल व विनोदी",
   "Deft, humorous, resourceful, and talented with hands, speech, or craft. Strong in business, medicine, design, or precision trades with steady calm.",
   "हस्तकौशल में निपुण, हाज़िरजवाब, व्यावहारिक और बुद्धिमान। व्यापार, कला, चिकित्सा व सूक्ष्म कार्यों में श्रेष्ठ; धैर्य से लक्ष्य पूर्ण होते हैं।"],
  ["Tvashtar", "त्वष्टा (विश्वकर्मा)", "Bright Jewel", "उज्ज्वल रत्न", "Artistic & Bold", "कलात्मक व आकर्षक",
   "Charismatic, detail-minded, visionary, and naturally drawn to beauty and structure. Shines in architecture, design, engineering, and craftsmanship.",
   "आकर्षक, सूक्ष्मदर्शी, कल्पनाशील और सौंदर्य-बोध से समृद्ध। वास्तुकला, डिज़ाइन, इंजीनियरिंग व शिल्प में अद्वितीय पहचान बनाते हैं।"],
  ["Vayu", "वायुदेव", "Coral / Young Shoot", "कोमल अंकुर / मूंगा", "Independent & Adaptable", "स्वतंत्र व अनुकूल",
   "Flexible, diplomatic, courteous, and eager for self-reliant progress. Strong in commerce, travel, communication, and international ventures.",
   "लचीले, विनम्र, कूटनीतिक और स्वावलंबी प्रगति के इच्छुक। व्यापार, यात्रा, संवाद व विदेश से जुड़े कार्यों में विशेष सफलता प्राप्त करते हैं।"],
  ["Indra-Agni", "इंद्राग्नि", "Triumphal Arch", "तोरण द्वार", "Goal-Driven", "लक्ष्य-साधक",
   "Focused, ambitious, persistent, and committed to long-term milestones. Achieves notable stature through steady planning and calm perseverance.",
   "एकाग्र, महत्वाकांक्षी, दृढ़निश्चयी और दीर्घकालिक लक्ष्यों के प्रति समर्पित। धैर्य और नियोजन से समाज में उच्च स्थान व सफलता प्राप्त करते हैं।"],
  ["Mitra", "मित्रदेव", "Lotus / Staff", "कमल / तोरण", "Friendly & Devoted", "मैत्रीपूर्ण व निष्ठावान",
   "Warm, loyal, cooperative, and gifted at uniting diverse people. Excels in teamwork, diplomacy, finance, and lifelong friendships.",
   "सौहार्दपूर्ण, निष्ठावान, सहयोगी और सभी को साथ लेकर चलने वाले। समूह कार्य, कूटनीति, वित्त व आजीवन मित्रता में विशेष सुख।"],
  ["Indra", "इंद्रदेव", "Earring / Umbrella", "कुंडल / छत्र", "Senior & Protective", "वरिष्ठ व रक्षक",
   "Responsible, sharp, courageous, and protective of family and juniors. Excels in senior management, research, or advisory roles with humility.",
   "जिम्मेदार, तीक्ष्ण बुद्धि, साहसी और अपनों की रक्षा करने वाले। वरिष्ठ नेतृत्व, प्रबंधन व परामर्श में विनम्रता के साथ उत्कृष्ट सफलता।"],
  ["Nirriti", "निरृति", "Tied Roots", "बंधी जड़ें", "Investigative", "मूलान्वेषी",
   "Truth-seeking, fearless, philosophical, and eager to understand root causes. Succeeds in research, medicine, law, and spiritual inquiry.",
   "सत्य-खोजी, निर्भीक, दार्शनिक और हर विषय की गहराई में जाने वाले। शोध, चिकित्सा, कानून व आध्यात्मिक ज्ञान में विशेष उन्नति।"],
  ["Apas (Water)", "अपः (जलदेव)", "Elephant Tusk / Fan", "गजदंत / पंखा", "Invincible & Bright", "ऊर्जावान व प्रभावशाली",
   "Popular, persuasive, proud, and refreshed by change and beauty. Strong in leadership, public speaking, arts, and service-led careers.",
   "लोकप्रिय, प्रभावशाली, स्वाभिमानी और सौंदर्य व नवीनता के प्रेमी। नेतृत्व, वक्तृत्व, कला व जनसेवा के क्षेत्र में विशेष यश।"],
  ["Vishvadevas", "विश्वेदेव", "Small Bed / Tusk", "गजदंत / पीढ़ा", "Righteous & Lasting", "धर्मनिष्ठ व स्थायी",
   "Ethical, patient, sincere, and respected for lasting commitments. Achieves durable success in leadership, governance, law, and community building.",
   "नैतिक, धैर्यवान, सच्चे और दीर्घकालिक वचनों के पक्के। नेतृत्व, शासन, कानून व सामाजिक कार्यों में स्थायी व सम्मानजनक सफलता।"],
  ["Vishnu", "भगवान विष्णु", "Ear / Three Steps", "कर्ण / त्रिविक्रम", "Listening & Wise", "श्रवणशील व ज्ञानी",
   "Thoughtful, attentive, cultured, and deeply receptive to wisdom and music. Excels in media, teaching, counselling, hospitality, and administration.",
   "विवेकशील, सुसंस्कृत, अच्छे श्रोता और ज्ञान व संगीत के प्रेमी। शिक्षा, मीडिया, परामर्श, प्रशासन व सेवा क्षेत्र में विशेष सफलता।"],
  ["Vasus", "अष्ट वसु", "Drum / Flute", "मृदंग / बाँसुरी", "Rhythmic & Wealthy", "लयबद्ध व संपन्न",
   "Talented, generous, musical, and capable of steady material progress. Works best with rhythmic routine, teamwork, and transparent trust.",
   "प्रतिभाशाली, उदार, संगीत-प्रेमी और भौतिक समृद्धि अर्जित करने वाले। नियमित दिनचर्या, सहयोग व विश्वास से उन्नति निरंतर होती है।"],
  ["Varuna", "वरुणदेव", "Empty Circle", "रिक्त वृत्त", "Healing & Reflective", "चिंतनशील व उपचारक",
   "Independent, honest, analytical, and drawn to healing, science, or astronomy. Quiet reflection sharpens judgment and brings lasting respect.",
   "स्वतंत्र, ईमानदार, विश्लेषणात्मक और चिकित्सा, विज्ञान या ज्योतिष की ओर रुझान। शांत चिंतन से निर्णय सटीक और सम्मान स्थायी होता है।"],
  ["Aja Ekapada", "अज एकपाद", "Front of Cot / Sword", "मंच का अग्रभाग", "Inspiring & Passionate", "प्रेरक व ओजस्वी",
   "Idealistic, imaginative, articulate, and motivated by meaningful causes. Shines in teaching, writing, philosophy, and transformational work.",
   "आदर्शवादी, कल्पनाशील, स्पष्ट वक्ता और सार्थक कार्यों से प्रेरित। लेखन, शिक्षण, दर्शन व मार्गदर्शक भूमिकाओं में श्रेष्ठ परिणाम।"],
  ["Ahir Budhnya", "अहिर्बुध्न्य", "Back of Cot", "मंच का पृष्ठभाग", "Calm & Deep", "शांत व गंभीर",
   "Wise, composed, charitable, and steadily grounded in patience and faith. Brings stability in mentorship, finance, research, and family peace.",
   "ज्ञानी, धैर्यशील, दानशील और आस्था व शांत स्वभाव से परिपूर्ण। मार्गदर्शन, वित्त, शोध व पारिवारिक सुख-शांति में विशेष स्थिरता।"],
  ["Pushan", "पूषनदेव", "Fish / Drum", "मत्स्य / मृदंग", "Nurturing & Prosperous", "पोषक व समृद्ध",
   "Gentle, compassionate, creative, and supportive of journeys and new beginnings. Strong in commerce, arts, teaching, and nurturing friendships.",
   "दयालु, कोमल, रचनात्मक और यात्राओं व शुभ आरंभ के सहायक। व्यापार, कला, शिक्षा और सौहार्दपूर्ण संबंधों से समृद्धि प्राप्त होती है।"],
];

export const NAKSHATRA_FALADESH_27: readonly NakshatraFaladeshItem[] = NAKSHATRAS.map((n, idx) => {
  const d = NAK_DETAILS[idx]!;
  return {
    index: idx,
    number: idx + 1,
    nameEn: n.en,
    nameHi: n.hi,
    lord: n.lord as PlanetKey,
    deityEn: d[0],
    deityHi: d[1],
    symbolEn: d[2],
    symbolHi: d[3],
    natureEn: d[4],
    natureHi: d[5],
    faladeshEn: d[6],
    faladeshHi: d[7],
  };
});

// ==========================================
// GANDAMOOL NAKSHATRAS & 4-PADA RESULTS
// (Classical 6 Nakshatras ruled by Ketu & Mercury; dignified, non-alarmist phrasing)
// ==========================================
export interface GandamoolEntry {
  nakshatraIndex: number; // 0, 8, 9, 17, 18, 26
  nameEn: string;
  nameHi: string;
  lord: PlanetKey;
  padas: readonly [{ en: string; hi: string }, { en: string; hi: string }, { en: string; hi: string }, { en: string; hi: string }];
}

export const GANDAMOOL_NAKSHATRAS: readonly GandamoolEntry[] = [
  {
    nakshatraIndex: 0,
    nameEn: "Ashwini",
    nameHi: "अश्विनी",
    lord: "Ketu",
    padas: [
      { en: "Care & shanti puja for father", hi: "पिता हेतु सावधानी व शांति" },
      { en: "Wealth & prosperity", hi: "धन-ऐश्वर्यवान" },
      { en: "Ministerial / leadership stature", hi: "मंत्री पद / उच्च दायित्व" },
      { en: "Honour & recognition", hi: "राज्य सम्मान व प्रतिष्ठा" },
    ],
  },
  {
    nakshatraIndex: 8,
    nameEn: "Ashlesha",
    nameHi: "आश्लेषा",
    lord: "Mercury",
    padas: [
      { en: "Auspicious with shanti puja", hi: "शांति से शुभ फल" },
      { en: "Mindfulness in wealth matters", hi: "धन संचय में सावधानी" },
      { en: "Care & shanti puja for mother", hi: "माता हेतु सावधानी व शांति" },
      { en: "Care & shanti puja for father", hi: "पिता हेतु सावधानी व शांति" },
    ],
  },
  {
    nakshatraIndex: 9,
    nameEn: "Magha",
    nameHi: "मघा",
    lord: "Ketu",
    padas: [
      { en: "Care & shanti puja for mother", hi: "माता हेतु सावधानी व शांति" },
      { en: "Care & shanti puja for father", hi: "पिता हेतु सावधानी व शांति" },
      { en: "Comfort & prosperity", hi: "सुख व समृद्धि" },
      { en: "Wealth, well-being & prosperity", hi: "धन, सुख व समृद्धि" },
    ],
  },
  {
    nakshatraIndex: 17,
    nameEn: "Jyeshtha",
    nameHi: "ज्येष्ठा",
    lord: "Mercury",
    padas: [
      { en: "Care for elder brother", hi: "बड़े भाई हेतु सावधानी" },
      { en: "Care for younger brother", hi: "छोटे भाई हेतु सावधानी" },
      { en: "Care & shanti puja for mother", hi: "माता हेतु सावधानी व शांति" },
      { en: "Personal shanti puja advised", hi: "स्वयं हेतु शांति पूजा" },
    ],
  },
  {
    nakshatraIndex: 18,
    nameEn: "Mula",
    nameHi: "मूल",
    lord: "Ketu",
    padas: [
      { en: "Care & shanti puja for father", hi: "पिता हेतु सावधानी व शांति" },
      { en: "Care & shanti puja for mother", hi: "माता हेतु सावधानी व शांति" },
      { en: "Growth in wealth & well-being", hi: "धन व समृद्धि में वृद्धि" },
      { en: "Favourable with shanti puja", hi: "शांति से शुभदायक" },
    ],
  },
  {
    nakshatraIndex: 26,
    nameEn: "Revati",
    nameHi: "रेवती",
    lord: "Mercury",
    padas: [
      { en: "Engaged in governance / service", hi: "राज्यकार्य व सेवा में रत" },
      { en: "Advisory / leadership honour", hi: "उच्च पद / मंत्रित्व प्राप्ति" },
      { en: "Growth in wealth & abundance", hi: "धन-धान्य वृद्धि" },
      { en: "Success through steady effort", hi: "धैर्य व प्रयास से सफलता" },
    ],
  },
];
