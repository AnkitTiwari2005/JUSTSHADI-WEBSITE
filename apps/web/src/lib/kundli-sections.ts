/**
 * Section maps and page-selection helpers for partial Patrika PDF downloads & preview modals.
 * Page indices are 0-based internally and displayed 1-based to users.
 */

export interface PatrikaSectionDef {
  id: string;
  labelEn: string;
  labelHi: string;
  descriptionEn: string;
  descriptionHi: string;
  /** 0-based page indices inside `.js-patrika-host .js-page`. */
  pages: number[];
}

export interface PatrikaPresetDef {
  id: string;
  labelEn: string;
  labelHi: string;
  sectionIds: string[];
}

export const KUNDLI_FULL_SECTIONS: PatrikaSectionDef[] = [
  { id: "cover", labelEn: "Cover Page", labelHi: "मुख्य पृष्ठ", descriptionEn: "Ganesha cover & Pandit Ji box", descriptionHi: "श्री गणेश मुखपृष्ठ व पंडित जी विवरण", pages: [0] },
  { id: "birth", labelEn: "Birth, Avakahada & Ghat Chakra", labelHi: "जन्म विवरण, अवकहड़ा व घात चक्र", descriptionEn: "Birth, family, Avakahada & Ghat Chakra", descriptionHi: "जन्म, परिवार, अवकहड़ा व घात चक्र", pages: [1] },
  { id: "deep_panchang", labelEn: "Deep Panchang & Corrections", labelHi: "सूक्ष्म पंचांग व समय संस्कार", descriptionEn: "LMT, Eq. of Time, LST, sunrise & endings", descriptionHi: "देशांतर, वेलांतर, साम्पातिक काल व समाप्ति", pages: [2] },
  { id: "charts", labelEn: "Lagna, Gochar, Chandra & Navamsa", labelHi: "लग्न, गोचर, चंद्र व नवांश कुंडली", descriptionEn: "D1, Gochar transit, Moon & D9", descriptionHi: "लग्न, गोचर, चंद्र व नवांश", pages: [3, 4, 5] },
  { id: "planets", labelEn: "Planetary Positions & Bhav Chalit", labelHi: "ग्रह स्पष्ट व भाव चलित", descriptionEn: "Lords, outer planets, Avastha & Chalit", descriptionHi: "स्वामी, बाह्य ग्रह, अवस्था व चलित कुंडली", pages: [6, 7] },
  { id: "vargas", labelEn: "Divisional Charts (D2–D60)", labelHi: "षोडशवर्ग कुंडली (डी-2–डी-60)", descriptionEn: "10 varga charts + sign summary table", descriptionHi: "10 वर्ग कुंडली व राशि तालिका", pages: [8, 9] },
  { id: "ashtakavarga", labelEn: "Ashtakavarga & 12 Houses", labelHi: "अष्टकवर्ग व भाव विषय", descriptionEn: "SAV 337 bindus & house significations", descriptionHi: "337 बिंदु व बारह भावों के विषय", pages: [10] },
  { id: "graha_maitri", labelEn: "Graha Maitri (All 3 Chakras)", labelHi: "ग्रह मैत्री चक्र (तीनों मैत्री)", descriptionEn: "Natural, temporary & five-fold matrices", descriptionHi: "नैसर्गिक, तात्कालिक व पंचधा मैत्री", pages: [11] },
  { id: "jaimini", labelEn: "Jaimini Paddhati (1-Page)", labelHi: "जैमिनी पद्धति (संपूर्ण पृष्ठ)", descriptionEn: "Karakas, Pad, KL, Swansh, UL & Drishti", descriptionHi: "कारक, पद, कारकांश, स्वांश, उपपद व दृष्टि", pages: [12] },
  { id: "kp_paddhati", labelEn: "KP Paddhati (Placidus Cusps)", labelHi: "कृष्णमूर्ति पद्धति (के.पी.)", descriptionEn: "KP planets, cusp chart & Sub-Sub lords", descriptionHi: "कस्प कुंडली, उप व उप-उप स्वामी तालिका", pages: [13] },
  { id: "graha_drishti", labelEn: "Planetary Aspects (Virupas)", labelHi: "ग्रह दृष्टि चक्र (विरूप)", descriptionEn: "9×9 Sphuta Drishti matrix & Sun aspect charts", descriptionHi: "9×9 स्फुट दृष्टि व सूर्य दृष्टि आरेख", pages: [14] },
  { id: "lucky_guide", labelEn: "Lucky Guide & Trikona Ratnas", labelHi: "शुभ विचार व त्रिकोण रत्न", descriptionEn: "Days, colours, Jeevan/Punya/Bhagya gems & rituals", descriptionHi: "शुभ दिन, रंग, जीवन/पुण्य/भाग्य रत्न व निर्देश", pages: [15] },
  { id: "dashas", labelEn: "Vimshottari Dashas (incl. 3×3)", labelHi: "विंशोत्तरी दशा (3×3 सहित)", descriptionEn: "Overview, 3×3 MD/AD, 4p PD & SD/PrD", descriptionHi: "सारांश, 3×3 महादशा/अंतर्दशा व प्रत्यंतर", pages: [16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27] },
  { id: "yogini_chara", labelEn: "Yogini & Chara Antardashas", labelHi: "योगिनी व चर अंतर्दशा", descriptionEn: "15 Yogini cycles + 12 Chara MDs full", descriptionHi: "15 योगिनी चक्र व 12 चर महादशा विस्तार", pages: [28, 29, 30, 31] },
  { id: "manglik", labelEn: "Manglik Dosha & Yogas", labelHi: "मांगलिक दोष व योग", descriptionEn: "Kuja Samya, Mangalwar Vrat, Stotra & Yogas", descriptionHi: "कुज साम्य, मंगलवार व्रत, चंडिका स्तोत्र व योग", pages: [32] },
  { id: "sade_sati", labelEn: "Shani Sade Sati & Dhaiya", labelHi: "शनि साढ़ेसाती व ढैय्या", descriptionEn: "Ashtakavarga bindus, cycles, Dhaiya & Gochar", descriptionHi: "अष्टकवर्ग बल, साढ़ेसाती चक्र, ढैय्या व गोचर", pages: [33] },
  { id: "sudarshan", labelEn: "Sudarshan Chakra", labelHi: "सुदर्शन चक्र", descriptionEn: "Lagna, Moon & Sun rings + legend", descriptionHi: "लग्न, चंद्र व सूर्य चक्र", pages: [34] },
  { id: "faladesh", labelEn: "Falādesh Reading (5p)", labelHi: "फलादेश (5 पृष्ठ)", descriptionEn: "Nature, planets, wealth, lifestyle & love", descriptionHi: "स्वभाव, ग्रह, धन, रहन-सहन व प्रेम प्रसंग", pages: [35, 36, 37, 38, 39] },
  { id: "bhava_faladesh", labelEn: "12 Houses Falādesh (2p)", labelHi: "12 भाव फलादेश (2 पृष्ठ)", descriptionEn: "Personalized readings for Houses 1 to 12", descriptionHi: "प्रथम से द्वादश भाव का विस्तृत फल", pages: [40, 41] },
  { id: "nakshatra_faladesh", labelEn: "27 Nakshatras & Gandamool (2p)", labelHi: "27 नक्षत्र व गण्डमूल फल (2 पृष्ठ)", descriptionEn: "Ashwini–Revati, birth star & Gandamool 4-pada table", descriptionHi: "अश्विनी से रेवती, जन्म नक्षत्र व गण्डमूल चरण फल", pages: [42, 43] },
  { id: "remedies", labelEn: "Remedies & Navagraha Upay", labelHi: "उपाय व नवग्रह शांति", descriptionEn: "Mantras, charity & daily guidance", descriptionHi: "मंत्र, दान व दैनिक मार्गदर्शन", pages: [44, 45] },
];

export const KUNDLI_FULL_PRESETS: PatrikaPresetDef[] = [
  { id: "full", labelEn: "Full (46p)", labelHi: "पूर्ण (46 पृष्ठ)", sectionIds: KUNDLI_FULL_SECTIONS.map((s) => s.id) },
  { id: "essentials", labelEn: "Essentials (12p)", labelHi: "मुख्य (12 पृष्ठ)", sectionIds: ["cover", "birth", "deep_panchang", "charts", "planets", "jaimini", "kp_paddhati", "graha_drishti", "lucky_guide"] },
  { id: "charts_dashas", labelEn: "Charts & Dashas (30p)", labelHi: "कुंडली व दशा (30 पृष्ठ)", sectionIds: ["cover", "birth", "deep_panchang", "charts", "planets", "jaimini", "kp_paddhati", "graha_drishti", "dashas", "yogini_chara", "manglik", "sade_sati"] },
  { id: "remedies_pack", labelEn: "Falādesh & Upay (14p)", labelHi: "फलादेश व उपाय (14 पृष्ठ)", sectionIds: ["cover", "lucky_guide", "manglik", "sade_sati", "faladesh", "bhava_faladesh", "nakshatra_faladesh", "remedies"] },
];

export const KUNDLI_SHORT_SECTIONS: PatrikaSectionDef[] = [
  { id: "cover", labelEn: "Cover Page", labelHi: "मुख्य पृष्ठ", descriptionEn: "Rashi & Nakshatra cover", descriptionHi: "राशि एवं नक्षत्र मुखपृष्ठ", pages: [0] },
  { id: "rashi", labelEn: "Rashi & Nakshatra", labelHi: "राशि व नक्षत्र विवरण", descriptionEn: "Avakahada traits & reading", descriptionHi: "अवकहड़ा चक्र व पठन", pages: [1] },
];

export const MANGLIK_SECTIONS: PatrikaSectionDef[] = [
  { id: "overview", labelEn: "Manglik Verdict & Charts", labelHi: "मांगलिक निर्णय व कुंडली", descriptionEn: "Birth details, Mars status & charts", descriptionHi: "जन्म विवरण, मंगल स्थिति व कुंडली", pages: [0] },
  { id: "remedies", labelEn: "Exceptions & Remedies", labelHi: "परिहार व उपाय", descriptionEn: "Cancellations, transit & guidance", descriptionHi: "निरस्तीकरण, गोचर व उपाय", pages: [1] },
];

/** Builds generic single-page sections from DOM headings when a booklet has variable page count (e.g. Milan). */
export function buildSectionsFromTitles(titles: string[]): PatrikaSectionDef[] {
  return titles.map((raw, i) => {
    const clean = raw.trim() || `Page ${i + 1}`;
    return {
      id: `page-${i + 1}`,
      labelEn: clean,
      labelHi: clean,
      descriptionEn: `Sheet ${i + 1}`,
      descriptionHi: `पृष्ठ ${i + 1}`,
      pages: [i],
    };
  });
}

/** Validates, deduplicates, and sorts 0-based page indexes within `[0, totalPages - 1]`. */
export function resolvePageIndexes(totalPages: number, requested?: number[]): number[] {
  if (totalPages <= 0) return [];
  if (!requested) return Array.from({ length: totalPages }, (_, i) => i);
  const seen = new Set<number>();
  for (const raw of requested) {
    if (Number.isInteger(raw) && raw >= 0 && raw < totalPages) seen.add(raw);
  }
  return Array.from(seen).sort((a, b) => a - b);
}

/** Formats 0-based page indexes into a compact human label like `p.1–2, p.5` or `1`. */
export function formatPageRanges(zeroBased: number[]): string {
  const sorted = Array.from(new Set(zeroBased.filter((n) => Number.isInteger(n) && n >= 0))).sort((a, b) => a - b);
  if (sorted.length === 0) return "—";
  const parts: string[] = [];
  let start = sorted[0]!;
  let prev = start;
  for (let i = 1; i <= sorted.length; i++) {
    const cur = sorted[i];
    if (cur === prev + 1) {
      prev = cur;
      continue;
    }
    parts.push(start === prev ? `${start + 1}` : `${start + 1}–${prev + 1}`);
    if (cur !== undefined) {
      start = cur;
      prev = cur;
    }
  }
  return parts.join(", ");
}

/** Estimates PDF download size (MB) and seconds proportionally using the optimized 1.40x tiered Patrika export (~0.21 MB/page). */
export function estimatePatrikaExport(pageCount: number): { sizeLabel: string; secondsLabel: string } {
  const safe = Math.max(0, pageCount);
  if (safe === 0) return { sizeLabel: "0 MB", secondsLabel: "0s" };
  const mb = Math.max(0.2, safe * 0.21);
  const secs = Math.max(1, Math.round(safe * 0.38));
  return {
    sizeLabel: `~${mb.toFixed(1)} MB`,
    secondsLabel: `~${secs}s`,
  };
}
