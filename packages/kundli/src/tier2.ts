import {
  computePlanetaryState,
  computePlanetaryStateAtJd,
  PLANET_META,
  RASHI_LORDS,
  sunSiderealLonAtJd,
  toJulianDayExact,
  type AyanamsaSystem,
  type PlanetKey,
  type PlanetPosition,
  type RahuNodeMode,
} from "./ephemeris.ts";
import { NAKSHATRAS, RASHIS } from "./tables.ts";
import { resolveHistoricalTzOffsetHours } from "./timezone.ts";

// ==========================================
// 1. SUDARSHAN CHAKRA (LAGNA + CHANDRA + SURYA)
// ==========================================

export interface SudarshanHouseSlot {
  houseNumber: number; // 1..12
  signIndex: number; // 0..11
  signShortEn: string;
  signHi: string;
  planets: PlanetPosition[];
}

export interface SudarshanSectorSummary {
  houseNumber: number;
  houseThemeEn: string;
  houseThemeHi: string;
  lagna: SudarshanHouseSlot;
  moon: SudarshanHouseSlot;
  sun: SudarshanHouseSlot;
  beneficOverlapCount: number;
}

export interface SudarshanChakraReport {
  lagnaSignIndex: number;
  moonSignIndex: number;
  sunSignIndex: number;
  sectors: SudarshanSectorSummary[];
  marriageAxisHighlightsEn: string[];
  marriageAxisHighlightsHi: string[];
}

const HOUSE_THEMES: { en: string; hi: string }[] = [
  { en: "Self, Vitality & Path", hi: "लग्न · व्यक्तित्व व स्वास्थ्य" },
  { en: "Family Wealth & Speech", hi: "धन व कुटुंब भाव" },
  { en: "Courage & Siblings", hi: "पराक्रम व सहोदर" },
  { en: "Home, Mother & Peace", hi: "सुख, माता व गृहस्थ" },
  { en: "Romance, Vidya & Children", hi: "संतान, विद्या व प्रेम" },
  { en: "Work Ethic & Obstacles", hi: "सेवा, ऋण व शत्रु" },
  { en: "Marriage & Partnership", hi: "विवाह व जीवनसाथी" },
  { en: "Longevity & Shared Assets", hi: "आयु व ससुराल भाव" },
  { en: "Dharma, Luck & Gurus", hi: "भाग्य, धर्म व आशीर्वाद" },
  { en: "Career & Social Standing", hi: "कर्म व प्रतिष्ठा" },
  { en: "Gains, Aspirations & Circle", hi: "लाभ व इच्छापूर्ति" },
  { en: "NRI Travel & Liberation", hi: "विदेश, व्यय व मोक्ष" },
];

const PLANET_HI_SHORT: Record<PlanetKey, string> = {
  Sun: "सूर्य",
  Moon: "चंद्र",
  Mars: "मंगल",
  Mercury: "बुध",
  Jupiter: "गुरु",
  Venus: "शुक्र",
  Saturn: "शनि",
  Rahu: "राहु",
  Ketu: "केतु",
};

function normSign(idx: number): number {
  const n = Math.trunc(Number.isFinite(idx) ? idx : 0);
  return ((n % 12) + 12) % 12;
}

export function computeSudarshanChakra(params: {
  planets: PlanetPosition[];
  lagnaSignIndex: number;
  moonSignIndex: number;
  sunSignIndex: number;
}): SudarshanChakraReport {
  const lagna = normSign(params.lagnaSignIndex);
  const moon = normSign(params.moonSignIndex);
  const sun = normSign(params.sunSignIndex);

  const bySign = new Map<number, PlanetPosition[]>();
  for (let i = 0; i < 12; i++) bySign.set(i, []);
  for (const p of params.planets) {
    const s = normSign(p.signIndex);
    bySign.get(s)!.push(p);
  }

  const makeSlot = (refSign: number, hIdx: number): SudarshanHouseSlot => {
    const signIndex = (refSign + hIdx) % 12;
    const r = RASHIS[signIndex]!;
    return {
      houseNumber: hIdx + 1,
      signIndex,
      signShortEn: r.en.split(" ")[0] ?? r.en,
      signHi: r.hi,
      planets: bySign.get(signIndex) ?? [],
    };
  };

  const BENEFICS = new Set<PlanetKey>(["Jupiter", "Venus", "Moon", "Mercury"]);
  const sectors: SudarshanSectorSummary[] = Array.from({ length: 12 }, (_, hIdx) => {
    const lSlot = makeSlot(lagna, hIdx);
    const mSlot = makeSlot(moon, hIdx);
    const sSlot = makeSlot(sun, hIdx);
    const allInSector = [...lSlot.planets, ...mSlot.planets, ...sSlot.planets];
    const beneficOverlapCount = allInSector.filter((p) => BENEFICS.has(p.key)).length;
    const theme = HOUSE_THEMES[hIdx]!;
    return {
      houseNumber: hIdx + 1,
      houseThemeEn: theme.en,
      houseThemeHi: theme.hi,
      lagna: lSlot,
      moon: mSlot,
      sun: sSlot,
      beneficOverlapCount,
    };
  });

  const h7 = sectors[6]!;
  const h9 = sectors[8]!;
  const h5 = sectors[4]!;
  const highlightsEn: string[] = [];
  const highlightsHi: string[] = [];

  if (h7.beneficOverlapCount > 0) {
    highlightsEn.push(
      `House 7 (Marriage) receives ${h7.beneficOverlapCount} benefic placement(s) across Lagna/Moon/Sun rings — harmonious sign for partnership stability.`
    );
    highlightsHi.push(
      `सप्तम विवाह भाव में लग्न/चंद्र/सूर्य चक्र से ${h7.beneficOverlapCount} शुभ ग्रह स्थित हैं — दांपत्य सामंजस्य का श्रेष्ठ योग।`
    );
  } else {
    highlightsEn.push(
      `House 7 rings span ${h7.lagna.signShortEn} (Lagna), ${h7.moon.signShortEn} (Moon), and ${h7.sun.signShortEn} (Sun); inspect their sign lords in 9-Planets.`
    );
    highlightsHi.push(
      `सप्तम भाव में लग्न से ${h7.lagna.signHi}, चंद्र से ${h7.moon.signHi} एवं सूर्य से ${h7.sun.signHi} राशि सक्रिय हैं।`
    );
  }

  if (h9.beneficOverlapCount > 0 || h5.beneficOverlapCount > 0) {
    highlightsEn.push(
      `Trikona (Houses 5 & 9) carry ${h5.beneficOverlapCount + h9.beneficOverlapCount} benefic indicator(s) supporting mutual family blessings.`
    );
    highlightsHi.push(
      `पंचम व नवम त्रिकोण में ${h5.beneficOverlapCount + h9.beneficOverlapCount} शुभ ग्रह पारिवारिक आशीर्वाद व भाग्य वृद्धि दर्शाते हैं।`
    );
  }

  return {
    lagnaSignIndex: lagna,
    moonSignIndex: moon,
    sunSignIndex: sun,
    sectors,
    marriageAxisHighlightsEn: highlightsEn,
    marriageAxisHighlightsHi: highlightsHi,
  };
}

// ==========================================
// 2. WESTERN PLANETARY ASPECTS (0° / 60° / 90° / 120° / 180°)
// ==========================================

export type WesternAspectKind = "conjunction" | "sextile" | "square" | "trine" | "opposition";

export interface WesternAspectRow {
  planet1: PlanetKey;
  planet1Hi: string;
  planet2: PlanetKey;
  planet2Hi: string;
  aspect: WesternAspectKind;
  symbol: string;
  nameEn: string;
  nameHi: string;
  harmony: "harmonious" | "fusion" | "dynamic" | "challenging";
  exactAngle: number;
  actualSeparationDeg: number;
  orbDeg: number;
  orbText: string;
  strengthPct: number;
  noteEn: string;
  noteHi: string;
}

const ASPECT_RULES: {
  kind: WesternAspectKind;
  angle: number;
  maxOrb: number;
  symbol: string;
  nameEn: string;
  nameHi: string;
  harmony: WesternAspectRow["harmony"];
}[] = [
  { kind: "conjunction", angle: 0, maxOrb: 8, symbol: "☌", nameEn: "Conjunction (0°)", nameHi: "युति (0°)", harmony: "fusion" },
  { kind: "sextile", angle: 60, maxOrb: 5, symbol: "⚹", nameEn: "Sextile (60°)", nameHi: "षट्कोण (60°)", harmony: "harmonious" },
  { kind: "square", angle: 90, maxOrb: 7, symbol: "□", nameEn: "Square (90°)", nameHi: "चतुष्कोण (90°)", harmony: "dynamic" },
  { kind: "trine", angle: 120, maxOrb: 7, symbol: "△", nameEn: "Trine (120°)", nameHi: "त्रिकोण (120°)", harmony: "harmonious" },
  { kind: "opposition", angle: 180, maxOrb: 8, symbol: "☍", nameEn: "Opposition (180°)", nameHi: "सप्तम दृष्टि (180°)", harmony: "challenging" },
];

function aspectInterpretation(
  p1: PlanetKey,
  p2: PlanetKey,
  harmony: WesternAspectRow["harmony"]
): { en: string; hi: string } {
  const pair = new Set<PlanetKey>([p1, p2]);
  if (pair.has("Venus") && pair.has("Jupiter")) {
    return {
      en: "Warmth, generosity, and family contentment in partnership values.",
      hi: "वैवाहिक सुख, पारिवारिक समृद्धि व मधुर संबंधों का शुभ संकेत।",
    };
  }
  if (pair.has("Sun") && pair.has("Moon")) {
    return {
      en: "Aligns inner emotional temperament with outer life direction.",
      hi: "मन और आत्मविश्वास के बीच स्पष्ट भावनात्मक संतुलन।",
    };
  }
  if (pair.has("Mars") && pair.has("Venus")) {
    return {
      en: harmony === "harmonious" || harmony === "fusion"
        ? "Strong romantic chemistry with constructive domestic passion."
        : "Vibrant attraction requiring patience around temper & expectations.",
      hi: harmony === "harmonious" || harmony === "fusion"
        ? "आकर्षण व वैवाहिक ऊर्जा में सहज तालमेल।"
        : "तीव्र आकर्षण के साथ संवाद में धैर्य लाभकारी रहता है।",
    };
  }
  if (harmony === "harmonious") {
    return {
      en: `${p1} and ${p2} cooperate smoothly, reducing everyday friction.`,
      hi: `${PLANET_HI_SHORT[p1]} और ${PLANET_HI_SHORT[p2]} सहज सहयोग व सकारात्मक प्रगति देते हैं।`,
    };
  }
  if (harmony === "fusion") {
    return {
      en: `${p1} and ${p2} blend energies directly into a focused trait.`,
      hi: `${PLANET_HI_SHORT[p1]} व ${PLANET_HI_SHORT[p2]} की युति संयुक्त प्रभाव उत्पन्न करती है।`,
    };
  }
  if (harmony === "dynamic") {
    return {
      en: `${p1}–${p2} creative tension drives ambition when balanced thoughtfully.`,
      hi: `${PLANET_HI_SHORT[p1]}–${PLANET_HI_SHORT[p2]} कर्मठता व लक्ष्य-प्राप्ति हेतु सक्रिय प्रेरणा देते हैं।`,
    };
  }
  return {
    en: `${p1}–${p2} polarity calls for conscious compromise and maturity.`,
    hi: `${PLANET_HI_SHORT[p1]}–${PLANET_HI_SHORT[p2]} की पूर्ण दृष्टि संतुलन व परिपक्व निर्णय सिखाती है।`,
  };
}

export function computeWesternAspects(planets: PlanetPosition[]): WesternAspectRow[] {
  const rows: WesternAspectRow[] = [];
  for (let i = 0; i < planets.length; i++) {
    for (let j = i + 1; j < planets.length; j++) {
      const a = planets[i]!;
      const b = planets[j]!;
      if ((a.key === "Rahu" && b.key === "Ketu") || (a.key === "Ketu" && b.key === "Rahu")) {
        continue; // Permanent 180° nodal axis is redundant noise
      }
      const lon1 = Number.isFinite(a.tropicalLon) ? a.tropicalLon : a.siderealLon;
      const lon2 = Number.isFinite(b.tropicalLon) ? b.tropicalLon : b.siderealLon;
      const raw = Math.abs((((lon1 - lon2) % 360) + 360) % 360);
      const sep = raw > 180 ? 360 - raw : raw;

      let bestRule: (typeof ASPECT_RULES)[number] | null = null;
      let bestOrb = Infinity;
      for (const rule of ASPECT_RULES) {
        const orb = Math.abs(sep - rule.angle);
        if (orb <= rule.maxOrb && orb < bestOrb) {
          bestOrb = orb;
          bestRule = rule;
        }
      }
      if (!bestRule) continue;

      const d = Math.floor(bestOrb);
      const m = Math.round((bestOrb - d) * 60);
      const safeD = m === 60 ? d + 1 : d;
      const safeM = m === 60 ? 0 : m;
      const orbText = `${safeD}°${String(safeM).padStart(2, "0")}'`;
      const strengthPct = Math.max(15, Math.min(100, Math.round((1 - bestOrb / bestRule.maxOrb) * 100)));
      const note = aspectInterpretation(a.key, b.key, bestRule.harmony);

      rows.push({
        planet1: a.key,
        planet1Hi: a.nameHi,
        planet2: b.key,
        planet2Hi: b.nameHi,
        aspect: bestRule.kind,
        symbol: bestRule.symbol,
        nameEn: bestRule.nameEn,
        nameHi: bestRule.nameHi,
        harmony: bestRule.harmony,
        exactAngle: bestRule.angle,
        actualSeparationDeg: Number(sep.toFixed(2)),
        orbDeg: Number(bestOrb.toFixed(2)),
        orbText,
        strengthPct,
        noteEn: note.en,
        noteHi: note.hi,
      });
    }
  }
  return rows.sort((x, y) => x.orbDeg - y.orbDeg);
}

// ==========================================
// 3. ANNUAL VARSHPHAL (TAJIKA SOLAR RETURN, MUNTHA & MUDDA DASHA)
// ==========================================

export interface MuddaDashaPeriod {
  lord: PlanetKey;
  lordHi: string;
  days: number;
  startDate: string;
  endDate: string;
  isCurrent: boolean;
}

export interface TajikaYogaItem {
  nameEn: string;
  nameHi: string;
  tone: "auspicious" | "balanced" | "mindful";
  summaryEn: string;
  summaryHi: string;
}

export interface VarshphalReport {
  targetYear: number;
  completedAgeYears: number;
  varshaPraveshDate: string;
  varshaPraveshTime: string;
  varshaPraveshWeekdayEn: string;
  varshaPraveshWeekdayHi: string;
  solarMatchErrorDeg: number;
  ayanamsa: AyanamsaSystem;
  varshaLagnaSignIndex: number;
  varshaLagnaEn: string;
  varshaLagnaHi: string;
  varshaLagnaDms: string;
  munthaSignIndex: number;
  munthaSignEn: string;
  munthaSignHi: string;
  munthaHouse: number;
  munthaLord: PlanetKey;
  munthaLordHi: string;
  munthaVerdictTone: "auspicious" | "balanced" | "mindful";
  munthaReadingEn: string;
  munthaReadingHi: string;
  varsheshvara: PlanetKey;
  varsheshvaraHi: string;
  planets: PlanetPosition[];
  muddaDashas: MuddaDashaPeriod[];
  tajikaYogas: TajikaYogaItem[];
  timeUnknownWarning: boolean;
}

const VIMSHOTTARI_ORDER: { lord: PlanetKey; years: number }[] = [
  { lord: "Ketu", years: 7 },
  { lord: "Venus", years: 20 },
  { lord: "Sun", years: 6 },
  { lord: "Moon", years: 10 },
  { lord: "Mars", years: 7 },
  { lord: "Rahu", years: 18 },
  { lord: "Jupiter", years: 16 },
  { lord: "Saturn", years: 19 },
  { lord: "Mercury", years: 17 },
];

const WEEKDAYS_EN = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const WEEKDAYS_HI = ["रविवार", "सोमवार", "मंगलवार", "बुधवार", "गुरुवार", "शुक्रवार", "शनिवार"];

function isLeapYear(y: number): boolean {
  return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
}

function jdToLocalCalendar(jd: number, tzOffsetHours: number): {
  dateStr: string;
  time12Str: string;
  time24Str: string;
  weekdayIdx: number;
  utcMs: number;
} {
  const jdLocal = jd + tzOffsetHours / 24 + 0.5;
  const Z = Math.floor(jdLocal);
  const F = jdLocal - Z;
  let A = Z;
  if (Z >= 2299161) {
    const alpha = Math.floor((Z - 1867216.25) / 36524.25);
    A = Z + 1 + alpha - Math.floor(alpha / 4);
  }
  const B = A + 1524;
  const C = Math.floor((B - 122.1) / 365.25);
  const D = Math.floor(365.25 * C);
  const E = Math.floor((B - D) / 30.6001);

  const day = B - D - Math.floor(30.6001 * E);
  const month = E < 14 ? E - 1 : E - 13;
  const year = month > 2 ? C - 4716 : C - 4715;

  const totalMinutes = Math.round(F * 1440);
  const clampedMins = Math.min(1439, Math.max(0, totalMinutes));
  const hh24 = Math.floor(clampedMins / 60);
  const mm = clampedMins % 60;
  const ampm = hh24 >= 12 ? "PM" : "AM";
  const hh12 = ((hh24 + 11) % 12) + 1;

  const weekdayIdx = ((Z % 7) + 1) % 7;
  const dateStr = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  const time12Str = `${String(hh12).padStart(2, "0")}:${String(mm).padStart(2, "0")} ${ampm}`;
  const time24Str = `${String(hh24).padStart(2, "0")}:${String(mm).padStart(2, "0")}`;
  const utcMs = (jd - 2440587.5) * 86400000;
  return { dateStr, time12Str, time24Str, weekdayIdx, utcMs };
}

function addDaysIso(utcMs: number): string {
  const d = new Date(utcMs);
  return d.toISOString().slice(0, 10);
}

const DEEPTAMSHA: Record<PlanetKey, number> = {
  Sun: 15,
  Moon: 12,
  Mars: 8,
  Mercury: 7,
  Jupiter: 9,
  Venus: 7,
  Saturn: 9,
  Rahu: 6,
  Ketu: 6,
};

function shortDiffDeg(a: number, b: number): number {
  const diff = Math.abs((((a - b) % 360) + 360) % 360);
  return diff > 180 ? 360 - diff : diff;
}

export function computeVarshphalReport(params: {
  dob: string;
  time?: string;
  timeUnknown?: boolean;
  lat?: number;
  lng?: number;
  tzOffsetHours?: number;
  tzName?: string;
  place?: string;
  ayanamsa?: AyanamsaSystem;
  rahuMode?: RahuNodeMode;
  targetYear: number;
  referenceDateMs?: number;
}): VarshphalReport {
  const ayanamsa = params.ayanamsa ?? "lahiri";
  const rahuMode = params.rahuMode ?? "true";
  const lat = params.lat ?? 28.6139;
  const lng = params.lng ?? 77.2090;
  const timeUnknown = Boolean(params.timeUnknown);
  const tz = resolveHistoricalTzOffsetHours({
    dob: params.dob,
    time: params.time,
    timeUnknown,
    tzName: params.tzName,
    place: params.place,
    lat,
    lng,
    tzOffsetHours: params.tzOffsetHours,
  });

  // Validates DOB & parses parts strictly via natal computation
  const natalState = computePlanetaryState({
    dob: params.dob,
    time: params.time,
    timeUnknown,
    lat,
    lng,
    tzOffsetHours: tz,
    ayanamsa,
    rahuMode,
  });

  const [birthYRaw, birthMRaw, birthDRaw] = params.dob.split("-").map(Number);
  const birthY = birthYRaw!;
  const birthM = birthMRaw!;
  const birthD = birthDRaw!;

  const rawTarget = Number.isFinite(params.targetYear) ? Math.trunc(params.targetYear) : new Date().getUTCFullYear();
  const targetYear = Math.max(birthY, Math.min(birthY + 110, rawTarget));
  const completedYears = targetYear - birthY;

  const natalSunSid = natalState.planets[0]!.siderealLon;

  // Initial JD guess around birth month/day in targetYear (handles Feb 29 leap year cleanly)
  const clampedD = birthM === 2 && birthD === 29 && !isLeapYear(targetYear) ? 28 : birthD;
  const guessDob = `${String(targetYear).padStart(4, "0")}-${String(birthM).padStart(2, "0")}-${String(clampedD).padStart(2, "0")}`;
  let returnJd =
    completedYears === 0
      ? natalState.jd
      : toJulianDayExact(guessDob, timeUnknown || !params.time ? "12:00" : params.time, tz);

  let finalErr = 0;
  if (completedYears > 0) {
    for (let iter = 0; iter < 8; iter++) {
      const sunAtGuess = sunSiderealLonAtJd(returnJd, ayanamsa);
      let err = sunAtGuess - natalSunSid;
      if (err > 180) err -= 360;
      if (err < -180) err += 360;
      finalErr = err;
      if (Math.abs(err) < 0.0002) break;
      const stepDays = Math.max(-4, Math.min(4, err / 0.985647));
      returnJd -= stepDays;
    }
    const postErr = sunSiderealLonAtJd(returnJd, ayanamsa) - natalSunSid;
    finalErr = postErr > 180 ? postErr - 360 : postErr < -180 ? postErr + 360 : postErr;
  }

  const varshaState = computePlanetaryStateAtJd({
    jd: returnJd,
    lat,
    lng,
    ayanamsa,
    rahuMode,
  });

  const cal = jdToLocalCalendar(returnJd, tz);
  // Without a birth time the natal Ascendant is unknown, so the Moon sign stands in for it here as everywhere else.
  const natalAscendant = timeUnknown ? natalState.planets[1]!.signIndex : natalState.lagnaSignIndex;
  const munthaSignIndex = (natalAscendant + completedYears) % 12;
  const munthaHouse = ((munthaSignIndex - varshaState.lagnaSignIndex + 12) % 12) + 1;
  const munthaLord = RASHI_LORDS[munthaSignIndex]!;
  const munthaLordMeta = PLANET_META.find((m) => m.key === munthaLord)!;

  let munthaTone: VarshphalReport["munthaVerdictTone"] = "balanced";
  let munthaEn = "";
  let munthaHi = "";

  if ([9, 10, 11].includes(munthaHouse)) {
    munthaTone = "auspicious";
    munthaEn = `Muntha in auspicious House ${munthaHouse} (${RASHIS[munthaSignIndex]!.en}) strongly favours career upliftment, recognition, family celebrations & auspicious Vivah proposals.`;
    munthaHi = `मुंथा का ${munthaHouse}वें शुभ भाव (${RASHIS[munthaSignIndex]!.hi}) में होना उन्नति, सम्मान, मांगलिक कार्य एवं विवाह प्रस्तावों हेतु अत्यंत शुभ है।`;
  } else if ([1, 2, 4, 5].includes(munthaHouse)) {
    munthaTone = "auspicious";
    munthaEn = `Muntha in House ${munthaHouse} brings domestic comfort, steady savings, and supportive family dialogue throughout ${targetYear}–${targetYear + 1}.`;
    munthaHi = `मुंथा भाव ${munthaHouse} में होने से वर्ष ${targetYear}–${targetYear + 1} के दौरान गृहस्थ सुख, संतोष व पारिवारिक सहमति सुदृढ़ रहेगी।`;
  } else if ([6, 8, 12].includes(munthaHouse)) {
    munthaTone = "mindful";
    munthaEn = `Muntha in challenging House ${munthaHouse} recommends steady pacing on major commitments, careful health hygiene & thorough Kundli/family due diligence.`;
    munthaHi = `मुंथा ${munthaHouse}वें भाव में होने से बड़े निर्णयों, स्वास्थ्य व कुंडली-पारिवारिक जांच में शांत व सावधान गति श्रेष्ठ रहेगी।`;
  } else {
    munthaTone = "balanced";
    munthaEn = `Muntha in House ${munthaHouse} places focus on partnerships, self-effort & balanced negotiation across the solar year.`;
    munthaHi = `मुंथा भाव ${munthaHouse} में रहने से इस वर्ष साझेदारी, परिश्रम और संतुलित संवाद मुख्य केंद्र में रहेंगे।`;
  }

  // Determine Varsheshvara (Year Lord) cleanly among classic candidates
  const varshaLagnaLord = RASHI_LORDS[varshaState.lagnaSignIndex]!;
  const natalLagnaLord = RASHI_LORDS[natalAscendant]!;
  const candidates: PlanetKey[] = Array.from(new Set([munthaLord, varshaLagnaLord, natalLagnaLord, "Jupiter", "Sun"]));
  const rankDignity: Record<PlanetPosition["dignityEn"], number> = {
    Exalted: 6,
    Moolatrikona: 5,
    "Own sign": 4,
    Friendly: 3,
    Neutral: 2,
    "Enemy sign": 1,
    Debilitated: 0,
  };
  let bestLord: PlanetKey = munthaLord;
  let bestScore = -1;
  for (const cand of candidates) {
    const pos = varshaState.planets.find((p) => p.key === cand)!;
    const isKendraTrikona = [1, 4, 5, 7, 9, 10].includes(pos.house) ? 2 : 0;
    const score = rankDignity[pos.dignityEn] + isKendraTrikona + (cand === munthaLord ? 1.5 : cand === varshaLagnaLord ? 1 : 0);
    if (score > bestScore) {
      bestScore = score;
      bestLord = cand;
    }
  }
  const varsheshvaraMeta = PLANET_META.find((m) => m.key === bestLord)!;

  // Compute Tajika Mudda Dasha (365.2422-day annual Vimshottari sub-periods)
  const varshaMoon = varshaState.planets[1]!;
  const nakSpan = 360 / 27;
  const nakIdx = Math.floor(varshaMoon.siderealLon / nakSpan) % 27;
  const nakLord = NAKSHATRAS[nakIdx]!.lord as PlanetKey;
  const fracInNak = (varshaMoon.siderealLon % nakSpan) / nakSpan;
  const startOrderIdx = Math.max(0, VIMSHOTTARI_ORDER.findIndex((o) => o.lord === nakLord));
  const YEAR_DAYS = 365.2422;

  const orderedEntries: { lord: PlanetKey; days: number }[] = [];
  const firstEntry = VIMSHOTTARI_ORDER[startOrderIdx]!;
  const firstFullDays = (firstEntry.years / 120) * YEAR_DAYS;
  const remFirstDays = Math.max(1, firstFullDays * (1 - fracInNak));
  const elapsedFirstDays = firstFullDays - remFirstDays;

  orderedEntries.push({ lord: firstEntry.lord, days: remFirstDays });
  for (let step = 1; step < 9; step++) {
    const item = VIMSHOTTARI_ORDER[(startOrderIdx + step) % 9]!;
    orderedEntries.push({ lord: item.lord, days: (item.years / 120) * YEAR_DAYS });
  }
  if (elapsedFirstDays > 0.5) {
    orderedEntries.push({ lord: firstEntry.lord, days: elapsedFirstDays });
  }

  const nowMs = params.referenceDateMs ?? Date.now();
  let cursorMs = cal.utcMs;
  const muddaDashas: MuddaDashaPeriod[] = orderedEntries.map((ent) => {
    const durMs = ent.days * 86400000;
    const startIso = addDaysIso(cursorMs);
    const endIso = addDaysIso(cursorMs + durMs);
    const isCurrent = nowMs >= cursorMs && nowMs < cursorMs + durMs;
    cursorMs += durMs;
    return {
      lord: ent.lord,
      lordHi: PLANET_HI_SHORT[ent.lord],
      days: Number(ent.days.toFixed(1)),
      startDate: startIso,
      endDate: endIso,
      isCurrent,
    };
  });

  // Compute key Tajika Yogas (Itthasala / Kambula checks)
  const lagnaP = varshaState.planets.find((p) => p.key === varshaLagnaLord)!;
  const munthaP = varshaState.planets.find((p) => p.key === munthaLord)!;
  const jupP = varshaState.planets.find((p) => p.key === "Jupiter")!;
  const venP = varshaState.planets.find((p) => p.key === "Venus")!;
  const tajikaYogas: TajikaYogaItem[] = [];

  if (varshaLagnaLord !== munthaLord) {
    const avgOrb = (DEEPTAMSHA[varshaLagnaLord] + DEEPTAMSHA[munthaLord]) / 2;
    const sep = shortDiffDeg(lagnaP.siderealLon, munthaP.siderealLon);
    const aspectAngle = [0, 60, 90, 120, 180].find((ang) => Math.abs(sep - ang) <= avgOrb);
    if (aspectAngle !== undefined) {
      tajikaYogas.push({
        nameEn: "Lagna–Muntha Tajika Itthasala",
        nameHi: "लग्नेश–मुंथेश ताजिक इत्थसाल योग",
        tone: "auspicious",
        summaryEn: `${varshaLagnaLord} and ${munthaLord} connect within ${Math.round(avgOrb)}° Tajika orb — accelerates key goals effortlessly.`,
        summaryHi: `${PLANET_HI_SHORT[varshaLagnaLord]} व ${PLANET_HI_SHORT[munthaLord]} का ताजिक संयोग वर्ष के प्रमुख लक्ष्यों को शीघ्र सिद्धि देता है।`,
      });
    }
  }

  if ([1, 5, 7, 9, 10, 11].includes(venP.house) || [1, 5, 7, 9, 11].includes(jupP.house)) {
    tajikaYogas.push({
      nameEn: "Shubha Vivah & Kendra Grace",
      nameHi: "शुभ विवाह एवं केंद्राधिपति अनुग्रह",
      tone: "auspicious",
      summaryEn: `Venus (House ${venP.house}) & Jupiter (House ${jupP.house}) energize family warmth, relationship milestones, and dharmic harmony.`,
      summaryHi: `वर्षफल में शुक्र (भाव ${venP.house}) व गुरु (भाव ${jupP.house}) पारिवारिक मांगल्य व रिश्तों में सौहार्द प्रदान करते हैं।`,
    });
  }

  if (varshaMoon.house === 4 || varshaMoon.house === 7 || varshaMoon.house === 11) {
    tajikaYogas.push({
      nameEn: "Chandra Sukha–Labha Alignment",
      nameHi: "चंद्र सुख–लाभ अनुकूलता",
      tone: "balanced",
      summaryEn: `Solar Return Moon in House ${varshaMoon.house} strengthens emotional clarity and social receptivity this year.`,
      summaryHi: `वर्ष कुंडली के ${varshaMoon.house}वें भाव में चंद्रमा मानसिक शांति व शुभ समाचार का संकेत देता है।`,
    });
  }

  if (tajikaYogas.length === 0) {
    tajikaYogas.push({
      nameEn: "Madhya-Gati Year (Steady Effort)",
      nameHi: "मध्य-गति वर्ष (निरंतर प्रयास)",
      tone: "balanced",
      summaryEn: `Progress unfolds steadily through Mudda Dasha periods ruled by ${varsheshvaraMeta.en}.`,
      summaryHi: `वर्षेश ${varsheshvaraMeta.hi} व मुंथा के प्रभाव से क्रमिक एवं स्थिर प्रगति प्राप्त होगी।`,
    });
  }

  const vLagnaRashi = RASHIS[varshaState.lagnaSignIndex]!;
  return {
    targetYear,
    completedAgeYears: completedYears,
    varshaPraveshDate: cal.dateStr,
    varshaPraveshTime: cal.time12Str,
    varshaPraveshWeekdayEn: WEEKDAYS_EN[cal.weekdayIdx]!,
    varshaPraveshWeekdayHi: WEEKDAYS_HI[cal.weekdayIdx]!,
    solarMatchErrorDeg: Number(Math.abs(finalErr).toFixed(4)),
    ayanamsa,
    varshaLagnaSignIndex: varshaState.lagnaSignIndex,
    varshaLagnaEn: vLagnaRashi.en.split(" ")[0] ?? vLagnaRashi.en,
    varshaLagnaHi: vLagnaRashi.hi,
    varshaLagnaDms: varshaState.lagnaDms,
    munthaSignIndex,
    munthaSignEn: RASHIS[munthaSignIndex]!.en.split(" ")[0] ?? RASHIS[munthaSignIndex]!.en,
    munthaSignHi: RASHIS[munthaSignIndex]!.hi,
    munthaHouse,
    munthaLord,
    munthaLordHi: munthaLordMeta.hi,
    munthaVerdictTone: munthaTone,
    munthaReadingEn: munthaEn,
    munthaReadingHi: munthaHi,
    varsheshvara: bestLord,
    varsheshvaraHi: varsheshvaraMeta.hi,
    planets: varshaState.planets,
    muddaDashas,
    tajikaYogas,
    timeUnknownWarning: timeUnknown,
  };
}
