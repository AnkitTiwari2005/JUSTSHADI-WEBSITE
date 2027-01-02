import {
  inferNakshatraFromName,
  normDeg,
  resolveMoonChartPosition,
  toJulianDay,
} from "./astronomy.ts";
import {
  computePlanetaryStateAtJd,
  type AyanamsaSystem,
  type RahuNodeMode,
} from "./ephemeris.ts";
import { resolveHistoricalTzOffsetHours } from "./timezone.ts";
import {
  GANA_MATRIX,
  NAKSHATRAS,
  PLANET_FRIENDS,
  RASHIS,
  VASHYA_MATRIX,
  YONI_MATRIX,
  resolveVashyaCategory,
} from "./tables.ts";

export interface KundliPersonInput {
  name: string;
  /** Printed in place of `name` when the full first name must not be revealed; the syllable maths still uses `name`. */
  displayName?: string;
  mode: "birth" | "nakshatra" | "name";
  dob?: string; // YYYY-MM-DD
  time?: string; // HH:MM
  timeUnknown?: boolean;
  lat?: number;
  lng?: number;
  tzOffsetHours?: number;
  tzName?: string;
  place?: string;
  nakshatraIndex?: number;
  rashiIndex?: number;
  charan?: number;
  ayanamsa?: AyanamsaSystem;
  rahuMode?: RahuNodeMode;
}

export interface ManglikEvaluation {
  level: "none" | "low" | "moderate" | "high";
  labelEn: string;
  labelHi: string;
  isManglik: boolean;
  cancelled: boolean;
  marsSignIndex: number;
  marsHouseLagna: number;
  marsHouseMoon: number;
  marsHouseVenus: number;
  exceptionsEn: string[];
  exceptionsHi: string[];
}

/**
 * Shared Parashari Kuja (Manglik) evaluation used by both basic Ashtakoot and full Patrika reports,
 * ensuring the Guna Milan card, Dosha card, and PDF report agree cleanly.
 */
export function evaluateParashariManglik(params: {
  timeUnknown: boolean;
  lagnaSign: number;
  moonSign: number;
  venusSign: number;
  marsSign: number;
  jupiterSign: number;
  marsHouseLagna?: number;
}): ManglikEvaluation {
  const { timeUnknown, lagnaSign, marsSign, moonSign, venusSign, jupiterSign } = params;
  const marsHouseLagna = params.marsHouseLagna ?? ((marsSign - lagnaSign + 12) % 12) + 1;
  const marsHouseMoon = ((marsSign - moonSign + 12) % 12) + 1;
  const marsHouseVenus = ((marsSign - venusSign + 12) % 12) + 1;
  const doshaHouses = [1, 2, 4, 7, 8, 12];

  const lagnaHit = !timeUnknown && doshaHouses.includes(marsHouseLagna);
  const moonHit = doshaHouses.includes(marsHouseMoon);
  const venusHit = doshaHouses.includes(marsHouseVenus);

  const exceptionsEn: string[] = [];
  const exceptionsHi: string[] = [];

  if (marsSign === 0 || marsSign === 7) {
    exceptionsEn.push("Mars occupies its own sign (Mesha/Vrishchika), softening Kuja severity.");
    exceptionsHi.push("मंगल अपनी स्वराशि (मेष/वृश्चिक) में है — दोष अत्यंत न्यून।");
  }
  if (marsSign === 9) {
    exceptionsEn.push("Mars is exalted in Makara (Capricorn), nullifying harshness.");
    exceptionsHi.push("मंगल मकर राशि में उच्च का है — दोष स्वतः शांत।");
  }
  const jupAspectDist = ((marsSign - jupiterSign + 12) % 12) + 1;
  if ([1, 5, 7, 9].includes(jupAspectDist)) {
    exceptionsEn.push("Benefic Jupiter aspects/conjoins Mars (Guru Drishti cancellation).");
    exceptionsHi.push("शुभ गुरु की युति या दृष्टि मंगल पर है — गुरु दृष्टि परिहार।");
  }
  if (marsSign === 4 || marsSign === 10) {
    exceptionsEn.push("Mars in Simha (Leo) or Kumbha (Aquarius) diminishes Kuja aggravation.");
    exceptionsHi.push("सिंह या कुंभ राशि के मंगल से मांगलिक प्रभाव शांत होता है।");
  }
  // Classical house + Rashi exemptions (Muhurta Chintamani / BPHS)
  const lagnaBhanga =
    lagnaHit &&
    ((marsHouseLagna === 2 && (marsSign === 2 || marsSign === 5)) ||
      (marsHouseLagna === 12 && (marsSign === 1 || marsSign === 6)) ||
      (marsHouseLagna === 7 && (marsSign === 3 || marsSign === 9)) ||
      (marsHouseLagna === 8 && (marsSign === 8 || marsSign === 11)));
  if (lagnaBhanga) {
    exceptionsEn.push(`Mars in House ${marsHouseLagna} sits in an exempted Rashi per Parashari rules.`);
    exceptionsHi.push(`भाव ${marsHouseLagna} में स्थित मंगल की राशि को शास्त्रानुसार दोष-परिहार प्राप्त है।`);
  }

  let level: ManglikEvaluation["level"] = "none";
  if (lagnaHit) {
    if (marsHouseLagna === 1 || marsHouseLagna === 7 || marsHouseLagna === 8) level = "high";
    else if (marsHouseLagna === 4 || marsHouseLagna === 12) level = "moderate";
    else level = moonHit || venusHit ? "moderate" : "low";
  } else if (moonHit && venusHit) {
    level = "moderate";
  } else if (moonHit || venusHit) {
    level = "low";
  }

  const cancelled = level === "none" ? false : exceptionsEn.length > 0;
  const labelEn =
    level === "none"
      ? "Non-Manglik"
      : level === "high"
      ? "High Manglik (Lagna/7th/8th)"
      : level === "moderate"
      ? "Anshik / Moderate Manglik"
      : "Mild Chandra/Shukra Manglik";
  const labelHi =
    level === "none"
      ? "मांगलिक नहीं"
      : level === "high"
      ? "उच्च मांगलिक"
      : level === "moderate"
      ? "आंशिक / मध्यम मांगलिक"
      : "हल्का चंद्र/शुक्र मांगलिक";

  return {
    level,
    labelEn,
    labelHi,
    isManglik: level !== "none" && !cancelled,
    cancelled,
    marsSignIndex: marsSign,
    marsHouseLagna,
    marsHouseMoon,
    marsHouseVenus,
    exceptionsEn,
    exceptionsHi,
  };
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
  if (year < 1850 || year > 2200 || month < 1 || month > 12 || day < 1) return false;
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

export interface MoonDoubt {
  en: string;
  hi: string;
}

/**
 * Without a birth time the Moon is read at noon. On days when it changes Nakshatra or Rashi, say so: the other reading
 * would change the Gunas and the Dasha, and printing one of them as certain would mislead.
 */
function moonDoubtForDay(person: KundliPersonInput, year: number, month: number, day: number, tz: number): MoonDoubt | null {
  const at = (hour: number) => {
    const state = computePlanetaryStateAtJd({
      jd: toJulianDay(year, month, day, hour - tz),
      ayanamsa: person.ayanamsa,
      rahuMode: person.rahuMode,
    });
    return resolveMoonChartPosition(state.planets.find((p) => p.key === "Moon")!.siderealLon);
  };
  const early = at(0);
  const late = at(23 + 59 / 60);
  if (early.nakshatra.index !== late.nakshatra.index) {
    return {
      en: `The Moon moved from ${early.nakshatra.en} to ${late.nakshatra.en} on this date, so without the birth time the Nakshatra, Gunas and Dasha may differ.`,
      hi: `इस तारीख को चंद्रमा ${early.nakshatra.hi} से ${late.nakshatra.hi} नक्षत्र में गया, इसलिए जन्म समय के बिना नक्षत्र, गुण व दशा बदल सकते हैं।`,
    };
  }
  if (early.rashi.index !== late.rashi.index) {
    return {
      en: `The Moon moved from ${early.rashi.en} to ${late.rashi.en} on this date, so without the birth time the Rashi and Gunas may differ.`,
      hi: `इस तारीख को चंद्रमा ${early.rashi.hi} से ${late.rashi.hi} राशि में गया, इसलिए जन्म समय के बिना राशि व गुण बदल सकते हैं।`,
    };
  }
  return null;
}

export function computePersonChart(person: KundliPersonInput) {
  const shownName = person.displayName || person.name;
  if (person.mode === "name") {
    const inferred = inferNakshatraFromName(person.name || "A");
    return {
      name: shownName,
      rashi: inferred.rashi,
      nakshatra: inferred.nakshatra,
      charan: inferred.charan,
      lagna: inferred.rashi,
      marsHouse: 0, // unknown: no birth chart in this mode
      manglikKnown: false,
      isManglik: false,
      manglikCancelled: false,
      sunDeg: 0,
      moonDeg: Number((inferred.nakshatra.index * (360 / 27) + (inferred.charan - 0.5) * (360 / 108)).toFixed(2)),
      ayanamsa: 24.0,
      tithiIndex: 1,
      moonDoubt: null,
    };
  }

  if (person.mode === "nakshatra" && person.nakshatraIndex !== undefined) {
    const safeNakIdx = ((Math.trunc(person.nakshatraIndex) % 27) + 27) % 27;
    const nak = NAKSHATRAS[safeNakIdx] ?? NAKSHATRAS[0]!;
    const nakSpan = 360 / 27;
    const safeCharan = Math.max(1, Math.min(4, Math.trunc(person.charan ?? 1)));
    const charanMidLon = nak.index * nakSpan + (safeCharan - 0.5) * (nakSpan / 4);
    const rawRashiIdx = person.rashiIndex ?? Math.floor(charanMidLon / 30);
    const safeRashiIdx = ((Math.trunc(rawRashiIdx) % 12) + 12) % 12;
    const rashi = RASHIS[safeRashiIdx] ?? RASHIS[0]!;
    const moonLon = Math.floor(charanMidLon / 30) % 12 === safeRashiIdx
      ? charanMidLon
      : safeRashiIdx * 30 + 15;
    return {
      name: shownName,
      rashi,
      nakshatra: nak,
      charan: safeCharan,
      lagna: rashi,
      marsHouse: 0, // unknown: no birth chart in this mode
      manglikKnown: false,
      isManglik: false,
      manglikCancelled: false,
      sunDeg: 0,
      moonDeg: Number(moonLon.toFixed(2)),
      ayanamsa: 24.0,
      tithiIndex: 1,
      moonDoubt: null,
    };
  }

  if (!person.dob) {
    throw new Error(`Date of birth is required for ${shownName} in Birth Details mode.`);
  }
  const dobMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(person.dob.trim());
  if (!dobMatch) {
    throw new Error(`Invalid date format for ${shownName}. Use YYYY-MM-DD.`);
  }
  const year = Number(dobMatch[1]);
  const month = Number(dobMatch[2]);
  const day = Number(dobMatch[3]);
  if (year < 1850 || year > 2200) {
    throw new Error(`Birth year for ${shownName} must be between 1850 and 2200.`);
  }
  if (!isValidCalendarDate(year, month, day)) {
    throw new Error(`Calendar date "${person.dob}" for ${shownName} does not exist.`);
  }

  if (!person.timeUnknown && !person.time) {
    throw new Error(`Please provide birth time for ${shownName} or check "Don't know exact time".`);
  }
  let localHour = 12;
  if (!person.timeUnknown && person.time) {
    const tMatch = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(person.time.trim());
    if (!tMatch) {
      throw new Error(`Invalid birth time "${person.time}" for ${shownName}. Use 24-hour HH:MM.`);
    }
    localHour = Number(tMatch[1]) + Number(tMatch[2]) / 60;
  }
  const inRange = (v: unknown, min: number, max: number): v is number =>
    typeof v === "number" && Number.isFinite(v) && v >= min && v <= max;
  // Out-of-range values are rejected rather than silently producing a meaningless chart.
  if (person.tzOffsetHours !== undefined && !inRange(person.tzOffsetHours, -14, 14)) {
    throw new Error(`Invalid timezone offset for ${shownName}.`);
  }
  if (person.lat !== undefined && !inRange(person.lat, -90, 90)) {
    throw new Error(`Invalid birth-place latitude for ${shownName}.`);
  }
  if (person.lng !== undefined && !inRange(person.lng, -180, 180)) {
    throw new Error(`Invalid birth-place longitude for ${shownName}.`);
  }
  const lat = typeof person.lat === "number" ? person.lat : 28.6139;
  const lng = typeof person.lng === "number" ? person.lng : 77.209;
  const tz = resolveHistoricalTzOffsetHours({
    dob: person.dob,
    time: person.time,
    timeUnknown: person.timeUnknown,
    tzName: person.tzName,
    place: person.place,
    lat,
    lng,
    tzOffsetHours: person.tzOffsetHours,
  });
  const jd = toJulianDay(year, month, day, localHour - tz);

  // Same engine as the chart pages, so a member's match report and birth chart can never disagree. (The older low-precision
  // Moon formula was up to 0.28 degrees out: enough to put some births in the neighbouring nakshatra.)
  const state = computePlanetaryStateAtJd({
    jd,
    lat,
    lng,
    ayanamsa: person.ayanamsa,
    rahuMode: person.rahuMode,
  });
  const siderealOf = (key: "Sun" | "Moon" | "Mars" | "Jupiter" | "Venus") =>
    state.planets.find((p) => p.key === key)!.siderealLon;
  const moonDeg = siderealOf("Moon");
  const sunDeg = siderealOf("Sun");
  const marsDeg = siderealOf("Mars");
  const jupDeg = siderealOf("Jupiter");
  const venDeg = siderealOf("Venus");
  const lagnaIdx = state.lagnaSignIndex;
  const moonPos = resolveMoonChartPosition(moonDeg);

  const marsRashi = Math.floor(marsDeg / 30) % 12;
  const jupRashi = Math.floor(jupDeg / 30) % 12;
  const venRashi = Math.floor(venDeg / 30) % 12;
  const manglikEval = evaluateParashariManglik({
    timeUnknown: Boolean(person.timeUnknown),
    lagnaSign: lagnaIdx,
    moonSign: moonPos.rashi.index,
    venusSign: venRashi,
    marsSign: marsRashi,
    jupiterSign: jupRashi,
  });
  const marsHouse = person.timeUnknown ? 0 : manglikEval.marsHouseLagna;
  const tithiIndex = Math.floor(normDeg(moonDeg - sunDeg) / 12) + 1;

  return {
    name: shownName,
    rashi: moonPos.rashi,
    nakshatra: moonPos.nakshatra,
    charan: moonPos.charan,
    lagna: RASHIS[lagnaIdx]!,
    marsHouse,
    manglikKnown: !person.timeUnknown,
    isManglik: manglikEval.level !== "none",
    manglikCancelled: manglikEval.cancelled,
    sunDeg: Number(sunDeg.toFixed(2)),
    moonDeg: Number(moonDeg.toFixed(2)),
    ayanamsa: Number(state.ayanamsaDeg.toFixed(4)),
    tithiIndex,
    moonDoubt: person.timeUnknown ? moonDoubtForDay(person, year, month, day, tz) : null,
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

  // 2. Vashya (2) — classical 5x5 matrix with 15° half-sign split for Dhanu & Makara
  const gVashya = resolveVashyaCategory(gChart.rashi.index, {
    degInSign: groom.mode === "birth" ? gChart.moonDeg % 30 : undefined,
    nakshatraIndex: gChart.nakshatra.index,
    pada: gChart.charan,
  });
  const bVashya = resolveVashyaCategory(bChart.rashi.index, {
    degInSign: bride.mode === "birth" ? bChart.moonDeg % 30 : undefined,
    nakshatraIndex: bChart.nakshatra.index,
    pada: bChart.charan,
  });
  const vashya = VASHYA_MATRIX[gVashya.index]?.[bVashya.index] ?? 1;

  // 3. Tara (3)
  const diffG = ((bChart.nakshatra.index - gChart.nakshatra.index + 27) % 27) + 1;
  const diffB = ((gChart.nakshatra.index - bChart.nakshatra.index + 27) % 27) + 1;
  const badTaras = new Set([3, 5, 7]);
  const taraG = !badTaras.has(diffG % 9 || 9);
  const taraB = !badTaras.has(diffB % 9 || 9);
  const tara = taraG && taraB ? 3 : taraG || taraB ? 1.5 : 0;

  // 4. Yoni (4) — canonical 14x14 animal compatibility matrix (0..4)
  const yoni = YONI_MATRIX[gChart.nakshatra.yoni]?.[bChart.nakshatra.yoni] ?? 2;

  // 5. Graha Maitri (5)
  const maitri = planetRelationScore(gChart.rashi.lord, bChart.rashi.lord);

  // 6. Gana (6) — canonical asymmetric Groom x Bride Gana matrix (0..6)
  const gana = GANA_MATRIX[gChart.nakshatra.gana]?.[bChart.nakshatra.gana] ?? 0;

  // 7. Bhakoot (7) — standard Ashtakoot scores 0 when 2/12, 5/9, or 6/8; lord-friendship Parihara is noted separately
  const bhakootDist = ((bChart.rashi.index - gChart.rashi.index + 12) % 12) + 1;
  const badBhakoot =
    bhakootDist === 2 ||
    bhakootDist === 12 ||
    bhakootDist === 5 ||
    bhakootDist === 9 ||
    bhakootDist === 6 ||
    bhakootDist === 8;
  const bhakootCancelled = badBhakoot && (gChart.rashi.lord === bChart.rashi.lord || maitri >= 4);
  const bhakoot = badBhakoot ? 0 : 7;

  // 8. Nadi (8) — standard Ashtakoot scores 0 on same Nadi; Rashi/Nakshatra/Pada Bheda Parihara is noted separately
  const sameNadi = gChart.nakshatra.nadi === bChart.nakshatra.nadi;
  const diffPadaBothBirth =
    groom.mode === "birth" &&
    bride.mode === "birth" &&
    !groom.timeUnknown &&
    !bride.timeUnknown &&
    gChart.nakshatra.index === bChart.nakshatra.index &&
    gChart.charan !== bChart.charan;
  const nadiCancelled =
    sameNadi &&
    ((gChart.rashi.index === bChart.rashi.index && gChart.nakshatra.index !== bChart.nakshatra.index) ||
      (gChart.nakshatra.index === bChart.nakshatra.index && gChart.rashi.index !== bChart.rashi.index) ||
      diffPadaBothBirth);
  const nadi = sameNadi ? 0 : 8;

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
      note:
        lang === "hi"
          ? badBhakoot && bhakootCancelled
            ? "राशि स्वामियों की मैत्री से भकूट दोष परिहार प्राप्त"
            : "पारिवारिक समृद्धि एवं कल्याण"
          : badBhakoot && bhakootCancelled
            ? "Family growth · Bhakoot Dosha cancelled by lord friendship"
            : "Family growth & prosperity",
      noteHi:
        badBhakoot && bhakootCancelled
          ? "राशि स्वामियों की मैत्री से भकूट दोष परिहार प्राप्त"
          : "पारिवारिक समृद्धि एवं कल्याण",
    },
    {
      key: "nadi",
      labelEn: "Nadi",
      labelHi: "नाड़ी",
      score: nadi,
      max: 8,
      note:
        lang === "hi"
          ? sameNadi && nadiCancelled
            ? "राशि/नक्षत्र/चरण भेद से नाड़ी दोष परिहार प्राप्त"
            : "स्वास्थ्य एवं संतान सुख"
          : sameNadi && nadiCancelled
            ? "Health & lineage · Nadi Dosha cancelled by classical exception"
            : "Health & progeny",
      noteHi:
        sameNadi && nadiCancelled
          ? "राशि/नक्षत्र/चरण भेद से नाड़ी दोष परिहार प्राप्त"
          : "स्वास्थ्य एवं संतान सुख",
    },
  ];

  const totalScore = Number(kootas.reduce((acc, k) => acc + k.score, 0).toFixed(1));
  const groomActiveManglik = gChart.isManglik && !gChart.manglikCancelled;
  const brideActiveManglik = bChart.isManglik && !bChart.manglikCancelled;
  const manglikAssessed = gChart.manglikKnown && bChart.manglikKnown;
  const manglikCompatible = groomActiveManglik === brideActiveManglik;

  const openDoshas = [
    ...(sameNadi && !nadiCancelled ? [{ en: "Nadi", hi: "नाड़ी" }] : []),
    ...(badBhakoot && !bhakootCancelled ? [{ en: "Bhakoot", hi: "भकूट" }] : []),
  ];

  let verdict: KundliMatchResult["verdict"];
  if (totalScore >= 18 && openDoshas.length > 0) {
    const en = openDoshas.map((d) => d.en).join(" and ");
    const hi = openDoshas.map((d) => d.hi).join(" व ");
    verdict = {
      titleEn: `${en} Dosha needs review`,
      titleHi: `${hi} दोष — परामर्श आवश्यक`,
      summaryEn: `The score is above 18 Gunas, but ${en} Dosha is present without a cancellation. Please consult Pandit ji before deciding.`,
      summaryHi: `गुण 18 से अधिक हैं, परंतु ${hi} दोष का परिहार नहीं मिल रहा। निर्णय से पहले पंडित जी से परामर्श लें।`,
    };
  } else if (totalScore >= 28) {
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
      nadiDosha: sameNadi,
      nadiCancelled,
      bhakootDosha: badBhakoot,
      bhakootCancelled,
    },
    groomSummary: gChart,
    brideSummary: bChart,
  };
}
