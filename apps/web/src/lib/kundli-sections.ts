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
  { id: "birth", labelEn: "Birth, Avakahada & Panchang", labelHi: "जन्म विवरण, अवकहड़ा व पंचांग", descriptionEn: "Birth details, family lines & panchang", descriptionHi: "जन्म समय, पारिवारिक विवरण व पंचांग", pages: [1] },
  { id: "charts", labelEn: "Lagna, Gochar, Chandra & Navamsa", labelHi: "लग्न, गोचर, चंद्र व नवांश कुंडली", descriptionEn: "D1, Gochar transit chart, Moon & D9", descriptionHi: "लग्न, गोचर कुंडली, चंद्र व नवांश", pages: [2, 3, 4] },
  { id: "planets", labelEn: "Planetary Positions & Chalit", labelHi: "ग्रह स्पष्ट व भाव चलित", descriptionEn: "Degrees, nakshatra, cusps & aspects", descriptionHi: "अंश, नक्षत्र, भाव मध्य व दृष्टि", pages: [5] },
  { id: "vargas", labelEn: "Divisional Charts (D2–D60)", labelHi: "षोडशवर्ग कुंडली (डी-2–डी-60)", descriptionEn: "10 varga charts + sign summary table", descriptionHi: "10 वर्ग कुंडली व राशि तालिका", pages: [6, 7] },
  { id: "ashtakavarga", labelEn: "Ashtakavarga & Maitri", labelHi: "अष्टकवर्ग व ग्रह मैत्री", descriptionEn: "SAV 337 bindus, friendship & houses", descriptionHi: "337 बिंदु, पंचधा मैत्री व भाव विषय", pages: [8] },
  { id: "dashas", labelEn: "Dashas (MD, AD, PD, SD, PrD)", labelHi: "दशा (महादशा–प्राण दशा)", descriptionEn: "120y MD/AD + Pratyantar, Sookshma & Praana", descriptionHi: "120 वर्ष महादशा, अंतर्दशा, प्रत्यंतर, सूक्ष्म व प्राण", pages: [9, 10, 11, 12, 13, 14, 15, 16] },
  { id: "yogas_gochar", labelEn: "Manglik, Yogas & Gochar", labelHi: "मांगलिक, योग, साढ़ेसाती व गोचर", descriptionEn: "Dosha status, yogas & transits", descriptionHi: "दोष, योग, शनि साढ़ेसाती व गोचर", pages: [17] },
  { id: "sudarshan", labelEn: "Sudarshan Chakra", labelHi: "सुदर्शन चक्र", descriptionEn: "Lagna, Moon & Sun rings + legend", descriptionHi: "लग्न, चंद्र व सूर्य चक्र", pages: [18] },
  { id: "faladesh", labelEn: "Falādesh Reading", labelHi: "फलादेश (4 पृष्ठ)", descriptionEn: "Nature, planets, wealth, marriage & health", descriptionHi: "स्वभाव, ग्रह फल, धन, विवाह व स्वास्थ्य", pages: [19, 20, 21, 22] },
  { id: "remedies", labelEn: "Remedies & Navagraha Upay", labelHi: "उपाय व नवग्रह शांति", descriptionEn: "Mantras, charity & daily guidance", descriptionHi: "मंत्र, दान व दैनिक मार्गदर्शन", pages: [23, 24] },
];

export const KUNDLI_FULL_PRESETS: PatrikaPresetDef[] = [
  { id: "full", labelEn: "Full (25p)", labelHi: "पूर्ण (25 पृष्ठ)", sectionIds: KUNDLI_FULL_SECTIONS.map((s) => s.id) },
  { id: "essentials", labelEn: "Essentials (6p)", labelHi: "मुख्य (6 पृष्ठ)", sectionIds: ["cover", "birth", "charts", "planets"] },
  { id: "charts_dashas", labelEn: "Charts & Dashas (14p)", labelHi: "कुंडली व दशा (14 पृष्ठ)", sectionIds: ["cover", "birth", "charts", "planets", "dashas"] },
  { id: "remedies_pack", labelEn: "Falādesh & Upay (7p)", labelHi: "फलादेश व उपाय (7 पृष्ठ)", sectionIds: ["cover", "faladesh", "remedies"] },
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

/** Estimates PDF download size (MB) and seconds proportionally from the benchmarked 22p Kundli (~5.7 MB / ~9.5s). */
export function estimatePatrikaExport(pageCount: number): { sizeLabel: string; secondsLabel: string } {
  const safe = Math.max(0, pageCount);
  if (safe === 0) return { sizeLabel: "0 MB", secondsLabel: "0s" };
  const mb = Math.max(0.2, safe * 0.25);
  const secs = Math.max(1, Math.round(safe * 0.45));
  return {
    sizeLabel: `~${mb.toFixed(1)} MB`,
    secondsLabel: `~${secs}s`,
  };
}
