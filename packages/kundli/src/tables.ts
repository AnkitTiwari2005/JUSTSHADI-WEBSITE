export interface NakshatraMeta {
  index: number; // 0..26
  en: string;
  hi: string;
  lord: string;
  dashaYears: number;
  syllables: readonly string[];
}

export const RASHIS = [
  { index: 0, en: "Mesha (Aries)", hi: "मेष", lord: "Mars", varna: 2, vashya: "Quadruped" },
  { index: 1, en: "Vrishabha (Taurus)", hi: "वृषभ", lord: "Venus", varna: 1, vashya: "Quadruped" },
  { index: 2, en: "Mithuna (Gemini)", hi: "मिथुन", lord: "Mercury", varna: 0, vashya: "Human" },
  { index: 3, en: "Karka (Cancer)", hi: "कर्क", lord: "Moon", varna: 3, vashya: "Water" },
  { index: 4, en: "Simha (Leo)", hi: "सिंह", lord: "Sun", varna: 2, vashya: "Wild" },
  { index: 5, en: "Kanya (Virgo)", hi: "कन्या", lord: "Mercury", varna: 1, vashya: "Human" },
  { index: 6, en: "Tula (Libra)", hi: "तुला", lord: "Venus", varna: 0, vashya: "Human" },
  { index: 7, en: "Vrishchika (Scorpio)", hi: "वृश्चिक", lord: "Mars", varna: 3, vashya: "Insect" },
  { index: 8, en: "Dhanu (Sagittarius)", hi: "धनु", lord: "Jupiter", varna: 2, vashya: "Human" },
  { index: 9, en: "Makara (Capricorn)", hi: "मकर", lord: "Saturn", varna: 1, vashya: "Water" },
  { index: 10, en: "Kumbha (Aquarius)", hi: "कुम्भ", lord: "Saturn", varna: 0, vashya: "Human" },
  { index: 11, en: "Meena (Pisces)", hi: "मीन", lord: "Jupiter", varna: 3, vashya: "Water" },
] as const;

// Classical Nakshatra traits aligned with Ashtakoot standard: Gana (0=Dev, 1=Manushya, 2=Rakshasa),
// Nadi (0=Adi, 1=Madhya, 2=Antya), Yoni (0..13 animal pair index)
export const NAKSHATRAS: readonly (NakshatraMeta & { gana: 0 | 1 | 2; nadi: 0 | 1 | 2; yoni: number })[] = [
  { index: 0, en: "Ashwini", hi: "अश्विनी", lord: "Ketu", dashaYears: 7, gana: 0, nadi: 0, yoni: 0, syllables: ["chu", "che", "cho", "la"] },
  { index: 1, en: "Bharani", hi: "भरणी", lord: "Venus", dashaYears: 20, gana: 1, nadi: 1, yoni: 1, syllables: ["li", "lu", "le", "lo"] },
  { index: 2, en: "Krittika", hi: "कृत्तिका", lord: "Sun", dashaYears: 6, gana: 2, nadi: 2, yoni: 2, syllables: ["a", "e", "u", "ea"] },
  { index: 3, en: "Rohini", hi: "रोहिणी", lord: "Moon", dashaYears: 10, gana: 1, nadi: 2, yoni: 3, syllables: ["o", "va", "vi", "vu"] },
  { index: 4, en: "Mrigashira", hi: "मृगशिरा", lord: "Mars", dashaYears: 7, gana: 0, nadi: 1, yoni: 3, syllables: ["ve", "vo", "ka", "ki"] },
  { index: 5, en: "Ardra", hi: "आर्द्रा", lord: "Rahu", dashaYears: 18, gana: 1, nadi: 0, yoni: 4, syllables: ["ku", "gha", "na", "chha"] },
  { index: 6, en: "Punarvasu", hi: "पुनर्वसु", lord: "Jupiter", dashaYears: 16, gana: 0, nadi: 0, yoni: 5, syllables: ["ke", "ko", "ha", "hi"] },
  { index: 7, en: "Pushya", hi: "पुष्य", lord: "Saturn", dashaYears: 19, gana: 0, nadi: 1, yoni: 2, syllables: ["hu", "he", "ho", "da"] },
  { index: 8, en: "Ashlesha", hi: "आश्लेषा", lord: "Mercury", dashaYears: 17, gana: 2, nadi: 2, yoni: 5, syllables: ["di", "du", "de", "do"] },
  { index: 9, en: "Magha", hi: "मघा", lord: "Ketu", dashaYears: 7, gana: 2, nadi: 2, yoni: 6, syllables: ["ma", "mi", "mu", "me"] },
  { index: 10, en: "Purva Phalguni", hi: "पूर्व फाल्गुनी", lord: "Venus", dashaYears: 20, gana: 1, nadi: 1, yoni: 6, syllables: ["mo", "ta", "ti", "tu"] },
  { index: 11, en: "Uttara Phalguni", hi: "उत्तर फाल्गुनी", lord: "Sun", dashaYears: 6, gana: 1, nadi: 0, yoni: 7, syllables: ["te", "to", "pa", "pi"] },
  { index: 12, en: "Hasta", hi: "हस्त", lord: "Moon", dashaYears: 10, gana: 0, nadi: 0, yoni: 8, syllables: ["pu", "sha", "na", "tha"] },
  { index: 13, en: "Chitra", hi: "चित्रा", lord: "Mars", dashaYears: 7, gana: 2, nadi: 1, yoni: 9, syllables: ["pe", "po", "ra", "ri"] },
  { index: 14, en: "Swati", hi: "स्वाति", lord: "Rahu", dashaYears: 18, gana: 0, nadi: 2, yoni: 8, syllables: ["ru", "re", "ro", "taa"] },
  { index: 15, en: "Vishakha", hi: "विशाखा", lord: "Jupiter", dashaYears: 16, gana: 2, nadi: 2, yoni: 9, syllables: ["ti", "tu", "te", "to"] },
  { index: 16, en: "Anuradha", hi: "अनुराधा", lord: "Saturn", dashaYears: 19, gana: 0, nadi: 1, yoni: 10, syllables: ["na", "ni", "nu", "ne"] },
  { index: 17, en: "Jyeshtha", hi: "ज्येष्ठा", lord: "Mercury", dashaYears: 17, gana: 2, nadi: 0, yoni: 10, syllables: ["no", "ya", "yi", "yu"] },
  { index: 18, en: "Mula", hi: "मूल", lord: "Ketu", dashaYears: 7, gana: 2, nadi: 0, yoni: 4, syllables: ["ye", "yo", "bha", "bhi"] },
  { index: 19, en: "Purva Ashadha", hi: "पूर्वाषाढ़ा", lord: "Venus", dashaYears: 20, gana: 1, nadi: 1, yoni: 11, syllables: ["bhu", "dha", "pha", "dha"] },
  { index: 20, en: "Uttara Ashadha", hi: "उत्तराषाढ़ा", lord: "Sun", dashaYears: 6, gana: 1, nadi: 2, yoni: 12, syllables: ["bhe", "bho", "ja", "ji"] },
  { index: 21, en: "Shravana", hi: "श्रवण", lord: "Moon", dashaYears: 10, gana: 0, nadi: 2, yoni: 11, syllables: ["khi", "khu", "khe", "kho"] },
  { index: 22, en: "Dhanishta", hi: "धनिष्ठा", lord: "Mars", dashaYears: 7, gana: 2, nadi: 1, yoni: 13, syllables: ["ga", "gi", "gu", "ge"] },
  { index: 23, en: "Shatabhisha", hi: "शतभिषा", lord: "Rahu", dashaYears: 18, gana: 2, nadi: 0, yoni: 0, syllables: ["go", "sa", "si", "su"] },
  { index: 24, en: "Purva Bhadrapada", hi: "पूर्व भाद्रपदा", lord: "Jupiter", dashaYears: 16, gana: 1, nadi: 0, yoni: 13, syllables: ["se", "so", "da", "di"] },
  { index: 25, en: "Uttara Bhadrapada", hi: "उत्तर भाद्रपदा", lord: "Saturn", dashaYears: 19, gana: 1, nadi: 1, yoni: 7, syllables: ["du", "tha", "jha", "na"] },
  { index: 26, en: "Revati", hi: "रेवती", lord: "Mercury", dashaYears: 17, gana: 0, nadi: 2, yoni: 1, syllables: ["de", "do", "cha", "chi"] },
] as const;

export const PLANET_FRIENDS: Record<string, { friends: string[]; neutral: string[] }> = {
  Sun: { friends: ["Moon", "Mars", "Jupiter"], neutral: ["Mercury"] },
  Moon: { friends: ["Sun", "Mercury"], neutral: ["Mars", "Jupiter", "Venus", "Saturn"] },
  Mars: { friends: ["Sun", "Moon", "Jupiter"], neutral: ["Venus", "Saturn"] },
  Mercury: { friends: ["Sun", "Venus"], neutral: ["Mars", "Jupiter", "Saturn"] },
  Jupiter: { friends: ["Sun", "Moon", "Mars"], neutral: ["Saturn"] },
  Venus: { friends: ["Mercury", "Saturn"], neutral: ["Mars", "Jupiter"] },
  Saturn: { friends: ["Mercury", "Venus"], neutral: ["Jupiter"] },
};
