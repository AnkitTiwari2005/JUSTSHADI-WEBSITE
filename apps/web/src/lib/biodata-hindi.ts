/** Hindi (Devanagari) support for the biodata parser. */

export const hasDevanagari = (s: string) => /[\u0900-\u097F]/.test(s);

/** ०-९ → 0-9, so dates, times and phone numbers written in Hindi digits are read like any other. */
export function asciiDigits(s: string): string {
  return s.replace(/[\u0966-\u096F]/g, (d) => String(d.charCodeAt(0) - 0x0966));
}

/** Labels as they appear on Hindi biodata forms, mapped to the parser's field keys. */
export const HINDI_KEY_ALIASES = {
  fullName: ["वर का नाम", "वधू का नाम", "कन्या का नाम", "प्रत्याशी का नाम", "लड़के का नाम", "लड़की का नाम", "शुभ नाम"],
  gender: ["लिंग"],
  dob: ["जन्म दिनांक", "जन्म तारीख", "जन्म की तारीख", "जन्म दिन", "दिनांक"],
  birthTime: ["जन्म का समय"],
  birthPlace: ["जन्म का स्थान", "जन्म स्थल"],
  birthDateTime: ["जन्म तिथि एवं समय", "जन्म तिथि व समय"],
  birthTimeAndPlace: ["जन्म समय एवं स्थान", "जन्म समय व स्थान"],
  height: ["लम्बाई", "क़द", "कद काठी"],
  weight: ["वज़न", "भार"],
  complexion: ["वर्ण", "रंग रूप"],
  bloodGroup: ["रक्त समूह", "ब्लड ग्रुप"],
  subCaste: ["उपजाति", "उप जाति"],
  motherTongue: ["मातृभाषा", "मातृ भाषा"],
  ownGotra: ["गौत्र", "स्वयं का गोत्र", "स्वयं गोत्र", "पिता का गोत्र"],
  maternalGotra: ["ननिहाल गोत्र", "ननिहाल का गोत्र", "ननिहाल", "मामा का गोत्र", "नाना गोत्र", "नानी का गोत्र", "माता का गोत्र"],
  grandmotherGotra: ["दादी गोत्र", "दादी का गोत्र"],
  maritalStatus: ["वैवाहिक स्थिति", "वैवाहिक स्थिती", "विवाह स्थिति"],
  diet: ["आहार", "खान पान"],
  hobbies: ["शौक", "रुचि", "रूचि", "अभिरुचि"],
  education: ["शैक्षणिक योग्यता", "शैक्षिक योग्यता", "पढ़ाई"],
  college: ["कॉलेज", "महाविद्यालय", "विश्वविद्यालय"],
  occupation: ["पेशा", "पद", "कार्यरत", "व्यवसाय/नौकरी", "नौकरी/व्यवसाय"],
  employer: ["कंपनी", "कम्पनी", "संस्थान"],
  income: ["मासिक आय", "वेतन", "सालाना आय", "आमदनी"],
  fatherName: ["पिताजी का नाम", "पिता श्री", "पिताश्री", "पिताजी"],
  fatherOccupation: ["पिता का व्यवसाय", "पिता का पेशा", "पिता का कार्य", "पिताजी का व्यवसाय"],
  motherName: ["माताजी का नाम", "मातुश्री", "माताजी"],
  motherOccupation: ["माता का व्यवसाय", "माता का पेशा", "माता का कार्य", "माताजी का व्यवसाय"],
  siblings: ["भाई बहन", "भाई-बहन", "भाई/बहन", "भाई एवं बहन"],
  brother: ["बड़ा भाई", "छोटा भाई"],
  sister: ["बड़ी बहन", "छोटी बहन"],
  city: ["शहर", "वर्तमान शहर"],
  state: ["राज्य"],
  nativePlace: ["मूल निवास", "पैतृक निवास", "पैतृक गाँव", "पैतृक गांव", "गृह नगर", "मूल निवासी"],
  address: ["वर्तमान पता", "स्थायी पता", "घर का पता", "निवास"],
  mobile: ["मोबाइल नंबर", "मोबाइल न", "मोबाईल", "मोबाईल नंबर", "फोन", "फ़ोन", "फोन नंबर", "सम्पर्क", "सम्पर्क सूत्र", "संपर्क नंबर", "व्हाट्सएप"],
  fatherMobile: ["पिता का मोबाइल", "पिता का मोबाइल नंबर", "पिताजी का मोबाइल"],
  motherMobile: ["माता का मोबाइल", "माता का मोबाइल नंबर"],
  email: ["ईमेल", "ई-मेल"],
} as const;

const HINDI_MONTHS: Array<[RegExp, string]> = [
  [/जनवरी/g, "January"], [/फ(?:़)?रवरी/g, "February"], [/मार्च/g, "March"], [/अप्रैल/g, "April"],
  [/मई(?![\u0900-\u097F])/g, "May"], [/जून/g, "June"], [/जुलाई/g, "July"], [/अगस्त/g, "August"],
  [/सितं?म?्?बर/g, "September"], [/अक्ट(?:ू|ु)बर/g, "October"], [/नवं?म?्?बर/g, "November"], [/दिसं?म?्?बर/g, "December"],
];

export const latinMonths = (s: string) => HINDI_MONTHS.reduce((out, [re, en]) => out.replace(re, en), s);

export function latinHeightUnits(s: string): string {
  return s
    .replace(/(?:फ़ुट|फुट|फ़ीट|फीट)/g, " ft ")
    .replace(/(?:इंच|इन्च|ईंच)/g, " in ")
    .replace(/(?:से\.?\s*मी\.?|सेंटीमीटर|सेमी)/g, " cm ");
}

export type DayPeriod = "am" | "pm" | "night" | "";

/** "प्रातः", "शाम" and friends (and their English forms) say which half of the day a time belongs to. */
export function dayPeriod(s: string): DayPeriod {
  if (/प्रात|सुबह|सवेरे|पूर्वाह्न|\bmorning\b/i.test(s)) return "am";
  if (/दोपहर|अपराह्न|शाम|सायं|सांय|\bafternoon\b|\bevening\b|\bnoon\b/i.test(s)) return "pm";
  if (/रात|\bnight\b|\bmidnight\b/i.test(s)) return "night";
  return "";
}

export const DAY_PERIOD_WORDS_RE =
  /प्रातः?:?|प्रात|सुबह|सवेरे|पूर्वाह्न|दोपहर|अपराह्न|शाम|सायंकाल|सायं|सांय|रात्रि|रात|बजकर|बजे|मिनट|\b(?:in the )?(?:early )?(?:morning|afternoon|evening|night|noon|midnight)\b/gi;

const PLACES: Array<[string, string]> = [
  ["नई दिल्ली", "New Delhi"], ["दिल्ली", "Delhi"], ["ग्रेटर नोएडा", "Greater Noida"], ["नोएडा", "Noida"],
  ["गाज़ियाबाद", "Ghaziabad"], ["गाजियाबाद", "Ghaziabad"], ["गुरुग्राम", "Gurugram"], ["गुड़गांव", "Gurugram"],
  ["गुड़गाँव", "Gurugram"], ["फरीदाबाद", "Faridabad"], ["फ़रीदाबाद", "Faridabad"], ["रोहिणी", "Rohini"],
  ["लखनऊ", "Lucknow"], ["कानपुर", "Kanpur"], ["वाराणसी", "Varanasi"], ["बनारस", "Varanasi"], ["आगरा", "Agra"],
  ["मेरठ", "Meerut"], ["प्रयागराज", "Prayagraj"], ["इलाहाबाद", "Prayagraj"], ["बरेली", "Bareilly"],
  ["मुरादाबाद", "Moradabad"], ["अलीगढ़", "Aligarh"], ["मथुरा", "Mathura"], ["गोरखपुर", "Gorakhpur"],
  ["झांसी", "Jhansi"], ["झाँसी", "Jhansi"], ["जयपुर", "Jaipur"], ["जोधपुर", "Jodhpur"], ["उदयपुर", "Udaipur"],
  ["कोटा", "Kota"], ["अजमेर", "Ajmer"], ["बीकानेर", "Bikaner"], ["अलवर", "Alwar"], ["भीलवाड़ा", "Bhilwara"],
  ["भरतपुर", "Bharatpur"], ["चंडीगढ़", "Chandigarh"], ["मोहाली", "Mohali"], ["पंचकूला", "Panchkula"],
  ["रोहतक", "Rohtak"], ["हिसार", "Hisar"], ["करनाल", "Karnal"], ["पानीपत", "Panipat"], ["सोनीपत", "Sonipat"],
  ["अंबाला", "Ambala"], ["अम्बाला", "Ambala"], ["देहरादून", "Dehradun"], ["हरिद्वार", "Haridwar"],
  ["मुंबई", "Mumbai"], ["मुम्बई", "Mumbai"], ["पुणे", "Pune"], ["नागपुर", "Nagpur"], ["नासिक", "Nashik"],
  ["इंदौर", "Indore"], ["इन्दौर", "Indore"], ["भोपाल", "Bhopal"], ["ग्वालियर", "Gwalior"], ["जबलपुर", "Jabalpur"],
  ["रायपुर", "Raipur"], ["पटना", "Patna"], ["रांची", "Ranchi"], ["राँची", "Ranchi"], ["कोलकाता", "Kolkata"],
  ["बेंगलुरु", "Bengaluru"], ["बैंगलोर", "Bengaluru"], ["हैदराबाद", "Hyderabad"], ["चेन्नई", "Chennai"],
  ["अहमदाबाद", "Ahmedabad"], ["सूरत", "Surat"], ["वडोदरा", "Vadodara"], ["अमृतसर", "Amritsar"],
  ["लुधियाना", "Ludhiana"], ["जालंधर", "Jalandhar"],
  ["उत्तर प्रदेश", "Uttar Pradesh"], ["मध्य प्रदेश", "Madhya Pradesh"], ["हिमाचल प्रदेश", "Himachal Pradesh"],
  ["राजस्थान", "Rajasthan"], ["हरियाणा", "Haryana"], ["महाराष्ट्र", "Maharashtra"], ["पंजाब", "Punjab"],
  ["गुजरात", "Gujarat"], ["बिहार", "Bihar"], ["उत्तराखंड", "Uttarakhand"], ["उत्तराखण्ड", "Uttarakhand"],
  ["झारखंड", "Jharkhand"], ["पश्चिम बंगाल", "West Bengal"], ["कर्नाटक", "Karnataka"], ["तेलंगाना", "Telangana"],
];

/** Well-known Indian places written in Hindi become their English names; anything else is left as written. */
export function latinPlaces(s: string): string {
  if (!hasDevanagari(s)) return s;
  return PLACES.reduce(
    (out, [hi, en]) => out.replace(new RegExp(`(?<![\\u0900-\\u097F])${hi.normalize("NFC")}(?![\\u0900-\\u097F])`, "g"), en),
    s.normalize("NFC")
  );
}

const HINDI_COMMUNITIES: Array<[RegExp, string]> = [
  [/अग्रवाल/, "agarwal"],
  [/जैन/, "jain"],
  [/गुप्ता/, "gupta"],
  [/सिख/, "sikh"],
  [/ब्राह्मण|ब्राम्हण|ब्राहमण/, "brahmin"],
  [/कायस्थ/, "kayastha"],
  [/वैश्य|बनिया|महेश्वरी|माहेश्वरी|खंडेलवाल|खण्डेलवाल/, "baniya"],
  [/राजपूत|क्षत्रिय/, "rajput"],
  [/खत्री/, "khatri"],
  [/पंजाबी|अरोड़ा/, "punjabi"],
  [/गुर्जर|गुज्जर/, "gujjar"],
  [/जाट(?![\u0900-\u097F])/, "jat"],
  [/यादव/, "yadav"],
  [/सिंधी|सिन्धी/, "sindhi"],
  [/मारवाड़ी/, "marwari"],
  [/मराठा/, "maratha"],
  [/पटेल|गुजराती/, "gujarati"],
];

export const hindiCommunity = (s: string): string => HINDI_COMMUNITIES.find(([re]) => re.test(s.normalize("NFC")))?.[1] ?? "";

/** Degree and job words the English-only tier and sector rules need to see. Used for classification, not stored. */
export function latinCareerWords(s: string): string {
  if (!hasDevanagari(s)) return s;
  const map: Array<[RegExp, string]> = [
    [/एम\.?\s*बी\.?\s*बी\.?\s*एस/g, "MBBS"], [/एम\.?\s*बी\.?\s*ए/g, "MBA"], [/एम\.?\s*सी\.?\s*ए/g, "MCA"],
    [/बी\.?\s*सी\.?\s*ए/g, "BCA"], [/बी\.?\s*टेक/g, "B.Tech"], [/एम\.?\s*टेक/g, "M.Tech"], [/बी\.?\s*कॉम/g, "B.Com"],
    [/एम\.?\s*कॉम/g, "M.Com"], [/एम\.?\s*एस\.?\s*सी/g, "M.Sc"], [/बी\.?\s*एस\.?\s*सी/g, "B.Sc"],
    [/पी\.?\s*एच\.?\s*डी/g, "PhD"], [/स्नातकोत्तर|परास्नातक/g, "master"], [/स्नातक/g, "graduate"], [/डिप्लोमा/g, "diploma"],
    [/अध्यापक|अध्यापिका|शिक्षक|शिक्षिका|प्राध्यापक/g, "teacher"], [/अभियंता|इंजीनियर/g, "engineer"],
    [/डॉक्टर|चिकित्सक/g, "doctor"], [/वकील|अधिवक्ता/g, "advocate"], [/व्यापार/g, "business"],
    [/सरकारी/g, "government"], [/सॉफ्टवेयर/g, "software"],
  ];
  return map.reduce((out, [re, en]) => out.replace(re, ` ${en} `), s);
}

const CONSONANTS: Record<string, string> = {
  क: "k", ख: "kh", ग: "g", घ: "gh", ङ: "n", च: "ch", छ: "chh", ज: "j", झ: "jh", ञ: "n", ट: "t", ठ: "th", ड: "d",
  ढ: "dh", ण: "n", त: "t", थ: "th", द: "d", ध: "dh", न: "n", प: "p", फ: "ph", ब: "b", भ: "bh", म: "m", य: "y",
  र: "r", ल: "l", व: "v", श: "sh", ष: "sh", स: "s", ह: "h",
};
const VOWELS: Record<string, string> = { अ: "a", आ: "a", इ: "i", ई: "i", उ: "u", ऊ: "u", ए: "e", ऐ: "ai", ओ: "o", औ: "au", ऋ: "ri" };
const MATRAS: Record<string, string> = { "ा": "a", "ि": "i", "ी": "i", "ु": "u", "ू": "u", "े": "e", "ै": "ai", "ो": "o", "ौ": "au", "ृ": "ri" };

/** Rough Latin spellings of a Hindi first name, enough to look it up in the English name lists. */
export function romanSpellings(name: string): string[] {
  let out = "";
  const chars = [...name.normalize("NFD").replace(/\u093C/g, "")];
  for (let i = 0; i < chars.length; i++) {
    const c = chars[i]!;
    const next = chars[i + 1];
    if (CONSONANTS[c]) {
      out += CONSONANTS[c];
      // The inherent "a" is dropped before a vowel sign, a virama, and at the end of the word.
      if (next !== undefined && !MATRAS[next] && next !== "\u094D") out += "a";
    } else if (MATRAS[c]) out += MATRAS[c];
    else if (VOWELS[c]) out += VOWELS[c];
    else if (c === "\u0902" || c === "\u0901") out += "n";
  }
  if (!out) return [];
  // Common Indian spellings: deepak (दीपक), pooja (पूजा), pradeep (प्रदीप).
  const long = name.includes("ी") ? [out.replace("i", "ee")] : name.includes("ू") ? [out.replace("u", "oo")] : [];
  return [out, ...long];
}
