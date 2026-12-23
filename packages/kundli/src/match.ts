import {
  inferNakshatraFromName,
  normDeg,
  resolveMoonChartPosition,
  toJulianDay,
} from "./astronomy.ts";
import { computePlanetaryStateAtJd } from "./ephemeris.ts";
import { NAKSHATRAS, PLANET_FRIENDS, RASHIS } from "./tables.ts";

export interface KundliPersonInput {
  name: string;
  mode: "birth" | "nakshatra" | "name";
  dob?: string; // YYYY-MM-DD
  time?: string; // HH:MM
  timeUnknown?: boolean;
  lat?: number;
  lng?: number;
  tzOffsetHours?: number;
  nakshatraIndex?: number;
  rashiIndex?: number;
  charan?: number;
}

export interface KootaItem {
  key: string;
  labelEn: string;
  labelHi: string;
  score: number;
  max: number;
  note: string;
  noteHi?: string;
}

function isValidCalendarDate(year: number, month: number, day: number): boolean {
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) return false;
  if (year < 1900 || year > 2100 || month < 1 || month > 12 || day < 1) return false;
  const dt = new Date(Date.UTC(year, month - 1, day));
  return dt.getUTCFullYear() === year && dt.getUTCMonth() === month - 1 && dt.getUTCDate() === day;
}

export interface KundliMatchResult {
  lang: "en" | "hi";
  totalScore: number;
  maxScore: 36;
  verdict: { titleEn: string; titleHi: string; summaryEn: string; summaryHi: string };
  kootas: KootaItem[];
  strengths: {
    loveRomancePct: number;
    mindCommunicationPct: number;
    temperamentPct: number;
    healthFamilyPct: number;
  };
  manglikCompatible: boolean;
  /**
   * False when either person was entered by name / nakshatra only: Manglik status needs a real birth chart,
   * so `manglikCompatible` is not a finding in that case (it used to silently report "non-Manglik").
   */
  manglikAssessed: boolean;
  doshaSummary: {
    nadiDosha: boolean;
    nadiCancelled: boolean;
    bhakootDosha: boolean;
    bhakootCancelled: boolean;
  };
  groomSummary: ReturnType<typeof computePersonChart>;
  brideSummary: ReturnType<typeof computePersonChart>;
}

export function computePersonChart(person: KundliPersonInput) {
  if (person.mode === "name") {
    const inferred = inferNakshatraFromName(person.name || "A");
    return {
      name: person.name,
      rashi: inferred.rashi,
      nakshatra: inferred.nakshatra,
      charan: inferred.charan,
      lagna: inferred.rashi,
      marsHouse: 0, // unknown: no birth chart in this mode
      manglikKnown: false,
      isManglik: false,
      manglikCancelled: false,
      sunDeg: 0,
      moonDeg: Number((inferred.nakshatra.index * 13.333 + 6.6).toFixed(2)),
      ayanamsa: 24.0,
      tithiIndex: 1,
    };
  }

  if (person.mode === "nakshatra" && person.nakshatraIndex !== undefined) {
    const safeNakIdx = ((Math.trunc(person.nakshatraIndex) % 27) + 27) % 27;
    const nak = NAKSHATRAS[safeNakIdx] ?? NAKSHATRAS[0]!;
    const rawRashiIdx = person.rashiIndex ?? Math.floor((nak.index * 13.333) / 30);
    const safeRashiIdx = ((Math.trunc(rawRashiIdx) % 12) + 12) % 12;
    const rashi = RASHIS[safeRashiIdx] ?? RASHIS[0]!;
    const safeCharan = Math.max(1, Math.min(4, Math.trunc(person.charan ?? 1)));
    return {
      name: person.name,
      rashi,
      nakshatra: nak,
      charan: safeCharan,
      lagna: rashi,
      marsHouse: 0, // unknown: no birth chart in this mode
      manglikKnown: false,
      isManglik: false,
      manglikCancelled: false,
      sunDeg: 0,
      moonDeg: Number((nak.index * 13.333 + 3).toFixed(2)),
      ayanamsa: 24.0,
      tithiIndex: 1,
    };
  }

  if (!person.dob) {
    throw new Error(`Date of birth is required for ${person.name} in Birth Details mode.`);
  }
  const dobMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(person.dob.trim());
  if (!dobMatch) {
    throw new Error(`Invalid date format for ${person.name}. Use YYYY-MM-DD.`);
  }
  const year = Number(dobMatch[1]);
  const month = Number(dobMatch[2]);
  const day = Number(dobMatch[3]);
  if (year < 1900 || year > 2100) {
    throw new Error(`Birth year for ${person.name} must be between 1900 and 2100.`);
  }
  if (!isValidCalendarDate(year, month, day)) {
    throw new Error(`Calendar date "${person.dob}" for ${person.name} does not exist.`);
  }

  if (!person.timeUnknown && !person.time) {
    throw new Error(`Please provide birth time for ${person.name} or check "Don't know exact time".`);
  }
  let localHour = 12;
  if (!person.timeUnknown && person.time) {
    const tMatch = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(person.time.trim());
    if (!tMatch) {
      throw new Error(`Invalid birth time "${person.time}" for ${person.name}. Use 24-hour HH:MM.`);
    }
    localHour = Number(tMatch[1]) + Number(tMatch[2]) / 60;
  }
  const inRange = (v: unknown, min: number, max: number): v is number =>
    typeof v === "number" && Number.isFinite(v) && v >= min && v <= max;
  // Out-of-range values are rejected rather than silently producing a meaningless chart.
  if (person.tzOffsetHours !== undefined && !inRange(person.tzOffsetHours, -14, 14)) {
    throw new Error(`Invalid timezone offset for ${person.name}.`);
  }
  if (person.lat !== undefined && !inRange(person.lat, -90, 90)) {
    throw new Error(`Invalid birth-place latitude for ${person.name}.`);
  }
  if (person.lng !== undefined && !inRange(person.lng, -180, 180)) {
    throw new Error(`Invalid birth-place longitude for ${person.name}.`);
  }
  const tz = typeof person.tzOffsetHours === "number" ? person.tzOffsetHours : 5.5;
  const lat = typeof person.lat === "number" ? person.lat : 28.6139;
  const lng = typeof person.lng === "number" ? person.lng : 77.209;
  const jd = toJulianDay(year, month, day, localHour - tz);

  // Same engine as the chart pages, so a member's match report and birth chart can never disagree. (The older low-precision
  // Moon formula was up to 0.28 degrees out: enough to put some births in the neighbouring nakshatra.)
  const state = computePlanetaryStateAtJd({ jd, lat, lng });
  const siderealOf = (key: "Sun" | "Moon" | "Mars") => state.planets.find((p) => p.key === key)!.siderealLon;
  const moonDeg = siderealOf("Moon");
  const sunDeg = siderealOf("Sun");
  const marsDeg = siderealOf("Mars");
  const lagnaIdx = state.lagnaSignIndex;
  const moonPos = resolveMoonChartPosition(moonDeg);

  const marsRashi = Math.floor(marsDeg / 30) % 12;
  const marsHouse = ((marsRashi - lagnaIdx + 12) % 12) + 1;
  const manglikHouses = new Set([1, 2, 4, 7, 8, 12]);
  const isManglik = manglikHouses.has(marsHouse);
  const manglikCancelled = marsRashi === 0 || marsRashi === 7 || marsRashi === 9; // Own/exalted Mars cancellation
  const tithiIndex = Math.floor(normDeg(moonDeg - sunDeg) / 12) + 1;

  return {
    name: person.name,
    rashi: moonPos.rashi,
    nakshatra: moonPos.nakshatra,
    charan: moonPos.charan,
    lagna: RASHIS[lagnaIdx]!,
    marsHouse,
    manglikKnown: true,
    isManglik,
    manglikCancelled,
    sunDeg: Number(sunDeg.toFixed(2)),
    moonDeg: Number(moonDeg.toFixed(2)),
    ayanamsa: Number(state.ayanamsaDeg.toFixed(4)),
    tithiIndex,
  };
}

function planetRelationScore(lordA: string, lordB: string): number {
  if (lordA === lordB) return 5;
  const aF = PLANET_FRIENDS[lordA];
  const bF = PLANET_FRIENDS[lordB];
  const aRel = aF?.friends.includes(lordB) ? 2 : aF?.neutral.includes(lordB) ? 1 : 0;
  const bRel = bF?.friends.includes(lordA) ? 2 : bF?.neutral.includes(lordA) ? 1 : 0;
  if (aRel === 2 && bRel === 2) return 5;
  if ((aRel === 2 && bRel === 1) || (aRel === 1 && bRel === 2)) return 4;
  if (aRel === 1 && bRel === 1) return 3;
  if ((aRel === 2 && bRel === 0) || (aRel === 0 && bRel === 2)) return 1;
  if ((aRel === 1 && bRel === 0) || (aRel === 0 && bRel === 1)) return 0.5;
  return 0;
}

export function calculateAshtakootMatch(
  groom: KundliPersonInput,
  bride: KundliPersonInput,
  lang: "en" | "hi" = "en"
): KundliMatchResult {
  const gChart = computePersonChart(groom);
  const bChart = computePersonChart(bride);

  // 1. Varna (1)
  const varna = gChart.rashi.varna >= bChart.rashi.varna ? 1 : 0;

  // 2. Vashya (2)
  const vashya = gChart.rashi.vashya === bChart.rashi.vashya ? 2 : 1;

  // 3. Tara (3)
  const diffG = ((bChart.nakshatra.index - gChart.nakshatra.index + 27) % 27) + 1;
  const diffB = ((gChart.nakshatra.index - bChart.nakshatra.index + 27) % 27) + 1;
  const badTaras = new Set([3, 5, 7]);
  const taraG = !badTaras.has(diffG % 9 || 9);
  const taraB = !badTaras.has(diffB % 9 || 9);
  const tara = taraG && taraB ? 3 : taraG || taraB ? 1.5 : 0;

  // 4. Yoni (4)
  const yoni =
    gChart.nakshatra.yoni === bChart.nakshatra.yoni
      ? 4
      : Math.abs(gChart.nakshatra.yoni - bChart.nakshatra.yoni) <= 3
        ? 3
        : 2;

  // 5. Graha Maitri (5)
  const maitri = planetRelationScore(gChart.rashi.lord, bChart.rashi.lord);

  // 6. Gana (6)
  const gg = gChart.nakshatra.gana;
  const bg = bChart.nakshatra.gana;
  let gana = 0;
  if (gg === bg) gana = 6;
  else if (gg === 0 && bg === 1) gana = 6;
  else if (gg === 1 && bg === 0) gana = 5;
  else if ((gg === 0 && bg === 2) || (gg === 2 && bg === 0)) gana = 1;
  else gana = 0;

  // 7. Bhakoot (7) + Rashi/Graha Maitri cancellation check
  const bhakootDist = ((bChart.rashi.index - gChart.rashi.index + 12) % 12) + 1;
  const badBhakoot = bhakootDist === 2 || bhakootDist === 12 || bhakootDist === 5 || bhakootDist === 9 || bhakootDist === 6 || bhakootDist === 8;
  const bhakootCancelled = badBhakoot && maitri >= 4;
  const bhakoot = !badBhakoot || bhakootCancelled ? 7 : 0;

  // 8. Nadi (8) + Rashi/Nak cancellation
  const sameNadi = gChart.nakshatra.nadi === bChart.nakshatra.nadi;
  const nadiCancelled =
    sameNadi &&
    ((gChart.rashi.index === bChart.rashi.index && gChart.nakshatra.index !== bChart.nakshatra.index) ||
      (gChart.nakshatra.index === bChart.nakshatra.index && gChart.rashi.index !== bChart.rashi.index));
  const nadi = !sameNadi || nadiCancelled ? 8 : 0;

  const kootas: KootaItem[] = [
    {
      key: "varna",
      labelEn: "Varna",
      labelHi: "वर्ण",
      score: varna,
      max: 1,
      note: lang === "hi" ? "कार्यक्षमता एवं आध्यात्मिक तालमेल" : "Work & spiritual ethos",
      noteHi: "कार्यक्षमता एवं आध्यात्मिक तालमेल",
    },
    {
      key: "vashya",
      labelEn: "Vashya",
      labelHi: "वश्य",
      score: vashya,
      max: 2,
      note: lang === "hi" ? "परस्पर आकर्षण एवं सहयोग" : "Mutual attraction & harmony",
      noteHi: "परस्पर आकर्षण एवं सहयोग",
    },
    {
      key: "tara",
      labelEn: "Tara",
      labelHi: "तारा",
      score: tara,
      max: 3,
      note: lang === "hi" ? "भाग्य, दीर्घायु एवं सुख" : "Fortune & life longevity",
      noteHi: "भाग्य, दीर्घायु एवं सुख",
    },
    {
      key: "yoni",
      labelEn: "Yoni",
      labelHi: "योनि",
      score: yoni,
      max: 4,
      note: lang === "hi" ? "स्वाभाविक एवं मानसिक निकटता" : "Intimacy & temperament",
      noteHi: "स्वाभाविक एवं मानसिक निकटता",
    },
    {
      key: "maitri",
      labelEn: "Graha Maitri",
      labelHi: "ग्रह मैत्री",
      score: maitri,
      max: 5,
      note: lang === "hi" ? "राशि स्वामियों में बौद्धिक मित्रता" : "Intellectual & planetary friendship",
      noteHi: "राशि स्वामियों में बौद्धिक मित्रता",
    },
    {
      key: "gana",
      labelEn: "Gana",
      labelHi: "गण",
      score: gana,
      max: 6,
      note: lang === "hi" ? "दैनिक स्वभाव एवं व्यवहार" : "Daily nature alignment",
      noteHi: "दैनिक स्वभाव एवं व्यवहार",
    },
    {
      key: "bhakoot",
      labelEn: "Bhakoot",
      labelHi: "भकूट",
      score: bhakoot,
      max: 7,
      note: lang === "hi" ? "पारिवारिक समृद्धि एवं कल्याण" : "Family growth & prosperity",
      noteHi: "पारिवारिक समृद्धि एवं कल्याण",
    },
    {
      key: "nadi",
      labelEn: "Nadi",
      labelHi: "नाड़ी",
      score: nadi,
      max: 8,
      note: lang === "hi" ? "स्वास्थ्य एवं संतान सुख" : "Health & progeny",
      noteHi: "स्वास्थ्य एवं संतान सुख",
    },
  ];

  const totalScore = Number(kootas.reduce((acc, k) => acc + k.score, 0).toFixed(1));
  const groomActiveManglik = gChart.isManglik && !gChart.manglikCancelled;
  const brideActiveManglik = bChart.isManglik && !bChart.manglikCancelled;
  const manglikAssessed = gChart.manglikKnown && bChart.manglikKnown;
  const manglikCompatible = groomActiveManglik === brideActiveManglik || (!groomActiveManglik && !brideActiveManglik);

  let verdict: KundliMatchResult["verdict"];
  if (totalScore >= 28) {
    verdict = {
      titleEn: "Excellent match",
      titleHi: "उत्तम मिलान",
      summaryEn: "Exceptionally harmonious across spiritual, intellectual and family kootas.",
      summaryHi: "आध्यात्मिक, बौद्धिक और पारिवारिक दृष्टि से अत्यंत शुभ मिलान।",
    };
  } else if (totalScore >= 24) {
    verdict = {
      titleEn: "Very good match",
      titleHi: "बहुत अच्छा मिलान",
      summaryEn: "Strongly compatible across most kootas.",
      summaryHi: "अधिकांश कूटों में उत्तम सामंजस्य।",
    };
  } else if (totalScore >= 18) {
    verdict = {
      titleEn: "Favourable match",
      titleHi: "शुभ मिलान",
      summaryEn: "Meets the traditional 18-Guna benchmark; consult Pandit ji on minor kootas if needed.",
      summaryHi: "पारंपरिक 18 गुणों से ऊपर; आवश्यकतानुसार पंडित जी से परामर्श लें।",
    };
  } else {
    verdict = {
      titleEn: "Below the traditional threshold",
      titleHi: "पारंपरिक सीमा से कम",
      summaryEn: "Below 18 Gunas — detailed chart & cancellation review by Pandit ji is advised.",
      summaryHi: "18 गुणों से कम — विस्तृत कुण्डली एवं दोष परिहार हेतु पंडित जी से परामर्श लें।",
    };
  }

  return {
    lang,
    totalScore,
    maxScore: 36,
    verdict,
    kootas,
    strengths: {
      loveRomancePct: Math.round(((yoni + bhakoot) / 11) * 100),
      mindCommunicationPct: Math.round((maitri / 5) * 100),
      temperamentPct: Math.round(((gana + vashya) / 8) * 100),
      healthFamilyPct: Math.round(((nadi + tara + varna) / 12) * 100),
    },
    manglikCompatible,
    manglikAssessed,
    doshaSummary: {
      nadiDosha: sameNadi && !nadiCancelled,
      nadiCancelled,
      bhakootDosha: badBhakoot && !bhakootCancelled,
      bhakootCancelled,
    },
    groomSummary: gChart,
    brideSummary: bChart,
  };
}
