export interface GhatChakraEntry {
  rashiEn: string;
  rashiHi: string;
  monthEn: string;
  monthHi: string;
  tithiEn: string;
  tithiHi: string;
  dayEn: string;
  dayHi: string;
  nakshatraEn: string;
  nakshatraHi: string;
  yogaEn: string;
  yogaHi: string;
  karanaEn: string;
  karanaHi: string;
  prahar: string;
  vargaEn: string;
  vargaHi: string;
  lagnaEn: string;
  lagnaHi: string;
  moonEn: string;
  moonHi: string;
  /** Classical Ghat Rashi per planet (Sun, Moon, Mars, Mercury, Jupiter, Venus, Saturn, Rahu) */
  planetsEn: string;
  planetsHi: string;
}

/**
 * Classical North Indian Ghat Chakra (घात चक्र) keyed by natal Moon sign index (0 = Aries … 11 = Pisces).
 * Cancer (index 3) matches standard Kundli 5.5 / Muhurta Chintamani tables exactly.
 */
export const GHAT_CHAKRA_TABLE: readonly GhatChakraEntry[] = [
  {
    rashiEn: "Aries", rashiHi: "मेष",
    monthEn: "Kartika", monthHi: "कार्तिक",
    tithiEn: "1, 6, 11 (Nanda)", tithiHi: "1, 6, 11 (नंदा)",
    dayEn: "Sunday", dayHi: "रविवार",
    nakshatraEn: "Magha", nakshatraHi: "मघा",
    yogaEn: "Vishkambha", yogaHi: "विष्कुम्भ",
    karanaEn: "Bava", karanaHi: "बव",
    prahar: "1",
    vargaEn: "Aries", vargaHi: "मेष",
    lagnaEn: "Aries", lagnaHi: "मेष",
    moonEn: "1st (Aries)", moonHi: "प्रथम (मेष)",
    planetsEn: "Su:Cap · Mo:Aries · Ma:Cap · Me:Gem · Ju:Cap · Ve:Vir · Sa:Sco · Ra:Sag",
    planetsHi: "सू:मकर · चं:मेष · मं:मकर · बु:मिथु · गु:मकर · शु:कन्या · श:वृश्चि · रा:धनु",
  },
  {
    rashiEn: "Taurus", rashiHi: "वृषभ",
    monthEn: "Margashirsha", monthHi: "मार्गशीर्ष",
    tithiEn: "5, 10, 15 (Purna)", tithiHi: "5, 10, 15 (पूर्णा)",
    dayEn: "Saturday", dayHi: "शनिवार",
    nakshatraEn: "Hasta", nakshatraHi: "हस्त",
    yogaEn: "Sukarma", yogaHi: "सुकर्मा",
    karanaEn: "Shakuni", karanaHi: "शकुनि",
    prahar: "4",
    vargaEn: "Taurus", vargaHi: "वृषभ",
    lagnaEn: "Taurus", lagnaHi: "वृषभ",
    moonEn: "5th / 8th", moonHi: "पंचम / अष्टम",
    planetsEn: "Su:Aqu · Mo:Vir · Ma:Cap · Me:Can · Ju:Aqu · Ve:Lib · Sa:Sag · Ra:Cap",
    planetsHi: "सू:कुंभ · चं:कन्या · मं:मकर · बु:कर्क · गु:कुंभ · शु:तुला · श:धनु · रा:मकर",
  },
  {
    rashiEn: "Gemini", rashiHi: "मिथुन",
    monthEn: "Ashadha", monthHi: "आषाढ़",
    tithiEn: "2, 7, 12 (Bhadra)", tithiHi: "2, 7, 12 (भद्रा)",
    dayEn: "Monday", dayHi: "सोमवार",
    nakshatraEn: "Swati", nakshatraHi: "स्वाति",
    yogaEn: "Paridhi", yogaHi: "परिधि",
    karanaEn: "Chatushpada", karanaHi: "चतुष्पद",
    prahar: "3",
    vargaEn: "Gemini", vargaHi: "मिथुन",
    lagnaEn: "Gemini", lagnaHi: "मिथुन",
    moonEn: "9th / 7th", moonHi: "नवम / सप्तम",
    planetsEn: "Su:Pis · Mo:Aqu · Ma:Aqu · Me:Leo · Ju:Pis · Ve:Sco · Sa:Cap · Ra:Aqu",
    planetsHi: "सू:मीन · चं:कुंभ · मं:कुंभ · बु:सिंह · गु:मीन · शु:वृश्चि · श:मकर · रा:कुंभ",
  },
  {
    rashiEn: "Cancer", rashiHi: "कर्क",
    monthEn: "Pausha", monthHi: "पौष",
    tithiEn: "2, 7, 12 (Bhadra)", tithiHi: "2, 7, 12 (भद्रा)",
    dayEn: "Wednesday", dayHi: "बुधवार",
    nakshatraEn: "Anuradha", nakshatraHi: "अनुराधा",
    yogaEn: "Vyaghata", yogaHi: "व्याघात",
    karanaEn: "Naga", karanaHi: "नाग",
    prahar: "1",
    vargaEn: "Aries", vargaHi: "मेष",
    lagnaEn: "Libra", lagnaHi: "तुला",
    moonEn: "2nd / 8th", moonHi: "द्वितीय / अष्टम",
    planetsEn: "Su:Leo · Mo:Leo · Ma:Vir · Me:Gem · Ju:Lib · Ve:Sco · Sa:Can · Ra:Sag",
    planetsHi: "सू:सिंह · चं:सिंह · मं:कन्या · बु:मिथु · गु:तुला · शु:वृश्चि · श:कर्क · रा:धनु",
  },
  {
    rashiEn: "Leo", rashiHi: "सिंह",
    monthEn: "Jyeshtha", monthHi: "ज्येष्ठ",
    tithiEn: "3, 8, 13 (Jaya)", tithiHi: "3, 8, 13 (जया)",
    dayEn: "Saturday", dayHi: "शनिवार",
    nakshatraEn: "Mula", nakshatraHi: "मूल",
    yogaEn: "Vajra", yogaHi: "वज्र",
    karanaEn: "Kimstughna", karanaHi: "किंस्तुघ्न",
    prahar: "2",
    vargaEn: "Leo", vargaHi: "सिंह",
    lagnaEn: "Leo", lagnaHi: "सिंह",
    moonEn: "6th / 9th", moonHi: "षष्ठम / नवम",
    planetsEn: "Su:Tau · Mo:Cap · Ma:Pis · Me:Lib · Ju:Tau · Ve:Cap · Sa:Pis · Ra:Ari",
    planetsHi: "सू:वृष · चं:मकर · मं:मीन · बु:तुला · गु:वृष · शु:मकर · श:मीन · रा:मेष",
  },
  {
    rashiEn: "Virgo", rashiHi: "कन्या",
    monthEn: "Shravana", monthHi: "श्रावण",
    tithiEn: "1, 6, 11 (Nanda)", tithiHi: "1, 6, 11 (नंदा)",
    dayEn: "Tuesday", dayHi: "मंगलवार",
    nakshatraEn: "Shravana", nakshatraHi: "श्रवण",
    yogaEn: "Siddhi", yogaHi: "सिद्धि",
    karanaEn: "Bava", karanaHi: "बव",
    prahar: "4",
    vargaEn: "Virgo", vargaHi: "कन्या",
    lagnaEn: "Virgo", lagnaHi: "कन्या",
    moonEn: "10th / 3rd", moonHi: "दशम / तृतीय",
    planetsEn: "Su:Gem · Mo:Gem · Ma:Ari · Me:Sco · Ju:Gem · Ve:Aqu · Sa:Ari · Ra:Tau",
    planetsHi: "सू:मिथु · चं:मिथु · मं:मेष · बु:वृश्चि · गु:मिथु · शु:कुंभ · श:मेष · रा:वृष",
  },
  {
    rashiEn: "Libra", rashiHi: "तुला",
    monthEn: "Bhadrapada", monthHi: "भाद्रपद",
    tithiEn: "2, 7, 12 (Bhadra)", tithiHi: "2, 7, 12 (भद्रा)",
    dayEn: "Thursday", dayHi: "गुरुवार",
    nakshatraEn: "Shatabhisha", nakshatraHi: "शतभिषा",
    yogaEn: "Vyatipata", yogaHi: "व्यतीपात",
    karanaEn: "Balava", karanaHi: "बालव",
    prahar: "3",
    vargaEn: "Libra", vargaHi: "तुला",
    lagnaEn: "Libra", lagnaHi: "तुला",
    moonEn: "3rd / 11th", moonHi: "तृतीय / एकादश",
    planetsEn: "Su:Can · Mo:Sag · Ma:Tau · Me:Sag · Ju:Can · Ve:Pis · Sa:Tau · Ra:Gem",
    planetsHi: "सू:कर्क · चं:धनु · मं:वृष · बु:धनु · गु:कर्क · शु:मीन · श:वृष · रा:मिथु",
  },
  {
    rashiEn: "Scorpio", rashiHi: "वृश्चिक",
    monthEn: "Ashvina", monthHi: "आश्विन",
    tithiEn: "3, 8, 13 (Jaya)", tithiHi: "3, 8, 13 (जया)",
    dayEn: "Monday", dayHi: "सोमवार",
    nakshatraEn: "Revati", nakshatraHi: "रेवती",
    yogaEn: "Variyan", yogaHi: "वरीयान",
    karanaEn: "Kaulava", karanaHi: "कौलव",
    prahar: "2",
    vargaEn: "Scorpio", vargaHi: "वृश्चिक",
    lagnaEn: "Scorpio", lagnaHi: "वृश्चिक",
    moonEn: "7th / 5th", moonHi: "सप्तम / पंचम",
    planetsEn: "Su:Leo · Mo:Tau · Ma:Gem · Me:Cap · Ju:Leo · Ve:Ari · Sa:Gem · Ra:Can",
    planetsHi: "सू:सिंह · चं:वृष · मं:मिथु · बु:मकर · गु:सिंह · शु:मेष · श:मिथु · रा:कर्क",
  },
  {
    rashiEn: "Sagittarius", rashiHi: "धनु",
    monthEn: "Shravana", monthHi: "श्रावण",
    tithiEn: "4, 9, 14 (Rikta)", tithiHi: "4, 9, 14 (रिक्ता)",
    dayEn: "Friday", dayHi: "शुक्रवार",
    nakshatraEn: "Bharani", nakshatraHi: "भरणी",
    yogaEn: "Parigha", yogaHi: "परिघ",
    karanaEn: "Taitila", karanaHi: "तैतिल",
    prahar: "1",
    vargaEn: "Sagittarius", vargaHi: "धनु",
    lagnaEn: "Sagittarius", lagnaHi: "धनु",
    moonEn: "4th / 6th", moonHi: "चतुर्थ / षष्ठम",
    planetsEn: "Su:Vir · Mo:Pis · Ma:Can · Me:Aqu · Ju:Vir · Ve:Tau · Sa:Can · Ra:Leo",
    planetsHi: "सू:कन्या · चं:मीन · मं:कर्क · बु:कुंभ · गु:कन्या · शु:वृष · श:कर्क · रा:सिंह",
  },
  {
    rashiEn: "Capricorn", rashiHi: "मकर",
    monthEn: "Margashirsha", monthHi: "मार्गशीर्ष",
    tithiEn: "1, 6, 11 (Nanda)", tithiHi: "1, 6, 11 (नंदा)",
    dayEn: "Sunday", dayHi: "रविवार",
    nakshatraEn: "Rohini", nakshatraHi: "रोहिणी",
    yogaEn: "Shiva", yogaHi: "शिव",
    karanaEn: "Garaja", karanaHi: "गरज",
    prahar: "3",
    vargaEn: "Capricorn", vargaHi: "मकर",
    lagnaEn: "Capricorn", lagnaHi: "मकर",
    moonEn: "8th / 12th", moonHi: "अष्टम / द्वादश",
    planetsEn: "Su:Lib · Mo:Leo · Ma:Leo · Me:Pis · Ju:Lib · Ve:Gem · Sa:Leo · Ra:Vir",
    planetsHi: "सू:तुला · चं:सिंह · मं:सिंह · बु:मीन · गु:तुला · शु:मिथु · श:सिंह · रा:कन्या",
  },
  {
    rashiEn: "Aquarius", rashiHi: "कुंभ",
    monthEn: "Kartika", monthHi: "कार्तिक",
    tithiEn: "2, 7, 12 (Bhadra)", tithiHi: "2, 7, 12 (भद्रा)",
    dayEn: "Tuesday", dayHi: "मंगलवार",
    nakshatraEn: "Dhanishta", nakshatraHi: "धनिष्ठा",
    yogaEn: "Sadhya", yogaHi: "साध्य",
    karanaEn: "Vanija", karanaHi: "वणिज",
    prahar: "4",
    vargaEn: "Aquarius", vargaHi: "कुंभ",
    lagnaEn: "Aquarius", lagnaHi: "कुंभ",
    moonEn: "11th / 1st", moonHi: "एकादश / प्रथम",
    planetsEn: "Su:Sco · Mo:Sag · Ma:Vir · Me:Ari · Ju:Sco · Ve:Can · Sa:Vir · Ra:Lib",
    planetsHi: "सू:वृश्चि · चं:धनु · मं:कन्या · बु:मेष · गु:वृश्चि · शु:कर्क · श:कन्या · रा:तुला",
  },
  {
    rashiEn: "Pisces", rashiHi: "मीन",
    monthEn: "Pausha", monthHi: "पौष",
    tithiEn: "4, 9, 14 (Rikta)", tithiHi: "4, 9, 14 (रिक्ता)",
    dayEn: "Thursday", dayHi: "गुरुवार",
    nakshatraEn: "Ashlesha", nakshatraHi: "आश्लेषा",
    yogaEn: "Shubha", yogaHi: "शुभ",
    karanaEn: "Vishti", karanaHi: "विष्टि (भद्रा)",
    prahar: "2",
    vargaEn: "Pisces", vargaHi: "मीन",
    lagnaEn: "Pisces", lagnaHi: "मीन",
    moonEn: "12th / 3rd", moonHi: "द्वादश / तृतीय",
    planetsEn: "Su:Sag · Mo:Aqu · Ma:Lib · Me:Tau · Ju:Sag · Ve:Leo · Sa:Lib · Ra:Sco",
    planetsHi: "सू:धनु · चं:कुंभ · मं:तुला · बु:वृष · गु:धनु · शु:सिंह · श:तुला · रा:वृश्चि",
  },
];

export function getGhatChakraForRashi(rashiIndex: number): GhatChakraEntry {
  const safe = ((Math.floor(rashiIndex) % 12) + 12) % 12;
  return GHAT_CHAKRA_TABLE[safe]!;
}
