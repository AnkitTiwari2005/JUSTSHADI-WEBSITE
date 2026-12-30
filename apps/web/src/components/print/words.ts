/** Words shared by the printed reports. */

export const SIGN_SHORT = {
  en: ["Ari", "Tau", "Gem", "Can", "Leo", "Vir", "Lib", "Sco", "Sag", "Cap", "Aqu", "Pis"],
  hi: ["मेष", "वृष", "मिथु", "कर्क", "सिंह", "कन्या", "तुला", "वृश्चि", "धनु", "मकर", "कुंभ", "मीन"],
};

export const VARGA_SHORT_HI: Record<string, string> = {
  D1: "डी-1",
  D2: "डी-2",
  D3: "डी-3",
  D4: "डी-4",
  D7: "डी-7",
  D9: "डी-9",
  D10: "डी-10",
  D12: "डी-12",
  D16: "डी-16",
  D20: "डी-20",
  D24: "डी-24",
  D27: "डी-27",
  D30: "डी-30",
  D40: "डी-40",
  D45: "डी-45",
  D60: "डी-60",
};

export const HINDI: Record<string, string> = {
  Deva: "देव", Manushya: "मनुष्य", Rakshasa: "राक्षस", Adi: "आदि", Madhya: "मध्य", Antya: "अन्त्य",
  Chatushpada: "चतुष्पद", Manava: "मानव", Jalachara: "जलचर", Vanachara: "वनचर", Keeta: "कीट",
  Horse: "अश्व", Elephant: "गज", Sheep: "मेष", Serpent: "सर्प", Dog: "श्वान", Cat: "मार्जार", Rat: "मूषक",
  Cow: "गौ", Buffalo: "महिष", Tiger: "व्याघ्र", Deer: "मृग", Monkey: "वानर", Mongoose: "नकुल", Lion: "सिंह",
  Mangala: "मंगला", Pingala: "पिंगला", Dhanya: "धान्या", Bhramari: "भ्रामरी", Bhadrika: "भद्रिका",
  Ulka: "उल्का", Siddha: "सिद्धा", Sankata: "संकटा",
  "Adhi Mitra": "अधिमित्र", Mitra: "मित्र", Sama: "सम", Shatru: "शत्रु", "Adhi Shatru": "अधिशत्रु",
  Sun: "सूर्य", Moon: "चंद्र", Mars: "मंगल", Mercury: "बुध", Jupiter: "गुरु", Venus: "शुक्र", Saturn: "शनि", Rahu: "राहु", Ketu: "केतु",
  Uranus: "अरुण", Neptune: "वरुण", Pluto: "यम",
  Aries: "मेष", Taurus: "वृषभ", Gemini: "मिथुन", Cancer: "कर्क", Leo: "सिंह", Virgo: "कन्या",
  Libra: "तुला", Scorpio: "वृश्चिक", Sagittarius: "धनु", Capricorn: "मकर", Aquarius: "कुंभ", Pisces: "मीन",
};

/** 2026-12-26 → 26-12-2026 */
export const date = (iso: string) => iso.split("-").reverse().join("-");

/** Converts English AM/PM or clock labels to clean Hindi labels when rendering Hindi Patrikas. */
export function localizeTimeForPatrika(raw: string, lang: "en" | "hi"): string {
  if (lang !== "hi" || !raw) return raw;
  return raw
    .replace(/\bAM\b/gi, "प्रातः")
    .replace(/\bPM\b/gi, "सायं")
    .replace(/\bIST\b/gi, "भारतीय समय");
}

/** Removes parenthetical English names like `पुखराज (Yellow Sapphire)` when rendering pure Hindi Patrikas. */
export function stripLatinParens(raw: string, lang: "en" | "hi"): string {
  if (lang !== "hi" || !raw) return raw;
  return raw.replace(/\s*\([A-Za-z0-9\s/.,'-]+\)/g, "").trim();
}

const NAKSHATRA_SYLLABLES_HI: Record<string, string[]> = {
  Ashwini: ["चू", "चे", "चो", "ला"],
  Bharani: ["ली", "लू", "ले", "लो"],
  Krittika: ["अ", "ई", "उ", "ए"],
  Rohini: ["ओ", "वा", "वी", "वू"],
  Mrigashira: ["वे", "वो", "का", "की"],
  Ardra: ["कु", "घ", "ङ", "छ"],
  Punarvasu: ["के", "को", "हा", "ही"],
  Pushya: ["हू", "हे", "हो", "डा"],
  Ashlesha: ["डी", "डू", "डे", "डो"],
  Magha: ["मा", "मी", "मू", "मे"],
  "Purva Phalguni": ["मो", "टा", "टी", "टू"],
  "Uttara Phalguni": ["टे", "टो", "पा", "पी"],
  Hasta: ["पू", "ष", "ण", "ठ"],
  Chitra: ["पे", "पो", "रा", "री"],
  Swati: ["रू", "रे", "रो", "ता"],
  Vishakha: ["ती", "तू", "ते", "तो"],
  Anuradha: ["ना", "नी", "नू", "ने"],
  Jyeshtha: ["नो", "या", "यी", "यू"],
  Mula: ["ये", "यो", "भा", "भी"],
  "Purva Ashadha": ["भू", "ध", "फा", "ढा"],
  "Uttara Ashadha": ["भे", "भो", "जा", "जी"],
  Shravana: ["खी", "खू", "खे", "खो"],
  Dhanishta: ["गा", "गी", "गू", "गे"],
  Shatabhisha: ["गो", "सा", "सी", "सू"],
  "Purva Bhadrapada": ["से", "सो", "दा", "दी"],
  "Uttara Bhadrapada": ["दू", "थ", "झ", "ञ"],
  Revati: ["दे", "दो", "चा", "ची"],
};

/** Returns traditional Devanagari Nakshatra name syllables when rendering Hindi Patrikas. */
export function localizeSyllables(nakshatraEn: string, fallback: string[], lang: "en" | "hi"): string[] {
  if (lang !== "hi") return fallback;
  return NAKSHATRA_SYLLABLES_HI[nakshatraEn] ?? fallback;
}

/** Returns the single auspicious Naamakshar (name letter) matching the computed Nakshatra pada (1–4). */
export function primarySyllable(
  nakshatraEn: string,
  fallback: string[],
  pada: number,
  lang: "en" | "hi"
): string {
  const list = localizeSyllables(nakshatraEn, fallback, lang);
  if (list.length === 0) return "";
  const idx = Math.max(0, Math.min(list.length - 1, (pada || 1) - 1));
  return list[idx] ?? list[0] ?? "";
}

/** Replaces embedded Roman Nakshatra syllables in Hindi prose passages with Devanagari equivalents. */
export function localizeSyllablesInText(text: string, nakshatraEn: string, rawSyllables: string[], lang: "en" | "hi"): string {
  if (lang !== "hi" || !text) return text;
  const hiList = NAKSHATRA_SYLLABLES_HI[nakshatraEn];
  if (!hiList) return text;
  let out = text.replace(rawSyllables.join(", "), hiList.join(", "));
  for (let i = 0; i < rawSyllables.length && i < hiList.length; i++) {
    out = out.replace(`"${rawSyllables[i]}"`, `"${hiList[i]}"`);
  }
  return out;
}
