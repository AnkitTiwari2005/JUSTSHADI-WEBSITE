import {
  calculateAshtakootMatch,
  computePersonChart,
  evaluateParashariManglik,
  type KundliMatchResult,
  type KundliPersonInput,
  type MoonDoubt,
} from "./match.ts";
import { RASHIS, NAKSHATRAS, PLANET_FRIENDS, resolveVashyaCategory } from "./tables.ts";
import {
  computeAllVargas,
  computeGocharSky,
  computePanchang,
  nowIstDateTime,
  computePlanetaryState,
  type AyanamsaSystem,
  type BhavChalitInfo,
  type GocharSkySnapshot,
  type PanchangInfo,
  type PlanetKey,
  type PlanetPosition,
  type RahuNodeMode,
  type VargaChartSnapshot,
  muhuratDay,
} from "./ephemeris.ts";
import { saturnStretchOn, saturnStretches } from "./saturn-ingress.ts";
import {
  computeSudarshanChakra,
  computeWesternAspects,
  type SudarshanChakraReport,
  type WesternAspectRow,
} from "./tier2.ts";
import { resolveHistoricalTzOffsetHours, resolveKundliTzName } from "./timezone.ts";

export interface ExtendedKundliInput extends KundliPersonInput {
  ayanamsa?: AyanamsaSystem;
  rahuMode?: RahuNodeMode;
  place?: string;
  gender?: "male" | "female";
}

export interface AvakahadaDetails {
  rashiEn: string;
  rashiHi: string;
  rashiIndex: number;
  rashiLordEn: PlanetKey;
  rashiLordHi: string;
  nakshatraEn: string;
  nakshatraHi: string;
  nakshatraIndex: number;
  pada: number;
  nakshatraLord: string;
  varnaEn: string;
  varnaHi: string;
  vashyaEn: string;
  vashyaHi: string;
  yoniEn: string;
  ganaEn: string;
  nadiEn: string;
  tatvaEn: string;
  tatvaHi: string;
  payaEn: string;
  payaHi: string;
  rajjuEn: string;
  rajjuHi: string;
  syllables: string[];
  luckyGemEn: string;
  luckyGemHi: string;
  ishtaDevataEn: string;
  ishtaDevataHi: string;
}

export interface AntardashaPeriod {
  lord: string;
  startDate: string;
  endDate: string;
  isCurrent: boolean;
}

export interface MahadashaPeriod {
  lord: string;
  years: number;
  startDate: string;
  endDate: string;
  isCurrent: boolean;
  progressPct: number;
  antardashas: AntardashaPeriod[];
}

export interface YoginiPeriod {
  yogini: string;
  lord: string;
  years: number;
  startDate: string;
  endDate: string;
  isCurrent: boolean;
  sub: { yogini: string; startDate: string; endDate: string; isCurrent: boolean }[];
}

export interface CharaSubPeriod {
  signEn: string;
  signHi: string;
  lord: PlanetKey;
  startDate: string;
  endDate: string;
  isCurrent: boolean;
}

export interface CharaDashaPeriod {
  signEn: string;
  signHi: string;
  lord: PlanetKey;
  years: number;
  startDate: string;
  endDate: string;
  isCurrent: boolean;
  sub: CharaSubPeriod[];
}

export interface AshtakavargaSummary {
  planets: PlanetKey[];
  bav: { planet: PlanetKey; points: number[]; total: number }[];
  savTotals: number[];
  grandTotal: number;
}

export interface SadeSatiCycle {
  cycleNumber: number;
  startDate: string;
  endDate: string;
  isCurrent: boolean;
  phases: {
    phaseEn: string;
    phaseHi: string;
    signIndex: number;
    signEn: string;
    signHi: string;
    startDate: string;
    endDate: string;
    isCurrent: boolean;
  }[];
}

export interface SadeSatiAnalysis {
  currentStatusEn: string;
  currentStatusHi: string;
  inSadeSati: boolean;
  phaseNameEn: string;
  phaseNameHi: string;
  cycles: SadeSatiCycle[];
  dhaiya: {
    phaseEn: string;
    phaseHi: string;
    signEn: string;
    signHi: string;
    startDate: string;
    endDate: string;
    isCurrent: boolean;
  }[];
}

export interface YogaDetection {
  nameEn: string;
  nameHi: string;
  present: boolean;
  category: "benefic" | "dosha";
  summaryEn: string;
  summaryHi: string;
}

export interface ManglikDetailed {
  level: "none" | "low" | "moderate" | "high";
  labelEn: string;
  labelHi: string;
  isManglik: boolean;
  cancelled: boolean;
  marsSignIndex: number;
  marsHouseLagna: number;
  marsHouseMoon: number;
  marsHouseVenus: number;
  summaryEn: string;
  summaryHi: string;
  exceptionsEn: string[];
  exceptionsHi: string[];
  remediesEn: string[];
  remediesHi: string[];
}

export interface PoruthamItem {
  key: string;
  nameEn: string;
  nameHi: string;
  ok: boolean;
  critical: boolean;
  summaryEn: string;
  summaryHi: string;
}

export interface PoruthamReport {
  score: number;
  maxScore: 10;
  criticalOk: boolean;
  verdictEn: string;
  verdictHi: string;
  items: PoruthamItem[];
}

export interface GocharRow {
  planetIndex: number;
  planetKey: PlanetKey;
  planetNameEn: string;
  planetNameHi: string;
  retrograde: boolean;
  signIndex: number;
  signNameEn: string;
  signNameHi: string;
  dms: string;
  nakshatraNameEn: string;
  nakshatraNameHi: string;
  pada: number;
  fromMoonHouse: number;
  fromLagnaHouse: number | null;
  verdict: "good" | "blocked" | "eased" | "hard";
  vedhaPlanetEn?: string;
  vedhaPlanetHi?: string;
  bavBindus: number | null;
  summaryEn: string;
  summaryHi: string;
  nextIngressDate?: string;
  nextIngressSignEn?: string;
  nextIngressSignHi?: string;
}

export interface PersonalGocharReport {
  skyDate: string;
  skyTime: string;
  taraBal: { count: number; nameEn: string; nameHi: string; verdict: "good" | "mixed" | "bad" };
  chandraBal: { house: number; verdict: "good" | "mixed" | "bad" };
  shaniTransit: { statusEn: string; statusHi: string; verdict: "good" | "mixed" | "bad" };
  rows: GocharRow[];
}

export interface VivahWindowRow {
  startDate: string;
  endDate: string;
  sunSignIndex: number;
  sunSignEn: string;
  sunSignHi: string;
  jupSignIndex: number;
  jupSignEn: string;
  jupSignHi: string;
  suryaBal?: "good" | "puja" | "bad";
  guruBal?: "good" | "puja" | "bad";
  restrictionsEn: string[];
  restrictionsHi: string[];
  verdict: "shubh" | "madhyam" | "weak" | "stop";
  isCurrent: boolean;
}

export interface PredictionCard {
  titleEn: string;
  titleHi: string;
  tone: "favorable" | "balanced" | "mindful";
  textEn: string;
  textHi: string;
}

export interface FullPersonKundliReport {
  baseSummary: ReturnType<typeof computePersonChart>;
  name: string;
  mode: "birth" | "nakshatra" | "name";
  dob: string;
  time: string;
  timeUnknown: boolean;
  /** Set when the Moon changed Nakshatra or Rashi on a birth date whose time is not known. */
  moonDoubt: MoonDoubt | null;
  place: string;
  lat: number;
  lng: number;
  tzOffsetHours: number;
  ayanamsa: AyanamsaSystem;
  ayanamsaDms: string;
  rahuMode: RahuNodeMode;
  lagnaSignIndex: number;
  lagnaSignEn: string;
  lagnaSignHi: string;
  lagnaDms: string;
  avakahada: AvakahadaDetails;
  panchang: PanchangInfo;
  planets: PlanetPosition[];
  vargas: VargaChartSnapshot[];
  chalit: BhavChalitInfo;
  vimshottari: {
    balanceLord: string;
    balanceYears: number;
    balanceMonths: number;
    balanceDays: number;
    periods: MahadashaPeriod[];
    /** The first lord again after all nine, ending on the 120th birthday: the rest of the 120-year life. */
    returning: MahadashaPeriod;
  };
  yogini: {
    balanceYogini: string;
    periods: YoginiPeriod[];
  };
  charaDasha: {
    directionEn: string;
    directionHi: string;
    periods: CharaDashaPeriod[];
  };
  ashtakavarga: AshtakavargaSummary;
  grahaMaitri: {
    planets: PlanetKey[];
    naturalMatrix: { planet: PlanetKey; relations: string[] }[];
    temporaryMatrix: { planet: PlanetKey; relations: string[] }[];
    compoundMatrix: { planet: PlanetKey; relations: string[] }[];
  };
  sadeSati: SadeSatiAnalysis;
  manglik: ManglikDetailed;
  yogas: YogaDetection[];
  predictions: PredictionCard[];
  gocharSky: GocharSkySnapshot;
  personalGochar: PersonalGocharReport;
  vivahWindows: VivahWindowRow[];
  sudarshan: SudarshanChakraReport;
  westernAspects: WesternAspectRow[];
}

export interface ExtendedDoshaAnalysisCard {
  key: string;
  nameEn: string;
  nameHi: string;
  /** False when the birth details needed for this check were not given; `present` is then not a finding. */
  assessed: boolean;
  present: boolean;
  cancelled: boolean;
  severity: "high" | "moderate" | "clear";
  summaryEn: string;
  summaryHi: string;
  pariharaEn: string[];
  pariharaHi: string[];
  remediesEn: string[];
  remediesHi: string[];
}

export interface FullKundliMatchReport {
  baseMatch: KundliMatchResult;
  lang: "en" | "hi";
  ayanamsa: AyanamsaSystem;
  rahuMode: RahuNodeMode;
  groom: FullPersonKundliReport;
  bride: FullPersonKundliReport;
  porutham: PoruthamReport;
  doshaCards: ExtendedDoshaAnalysisCard[];
  strengthsNarrativeEn: { title: string; body: string }[];
  strengthsNarrativeHi: { title: string; body: string }[];
  watchoutsNarrativeEn: { title: string; body: string }[];
  watchoutsNarrativeHi: { title: string; body: string }[];
  gocharSky: GocharSkySnapshot;
  groomGochar: PersonalGocharReport;
  brideGochar: PersonalGocharReport;
  vivahWindows: VivahWindowRow[];
}

// ==========================================
// SAFE HELPERS & LOOKUPS
// ==========================================
function rashiShortEn(idx: number): string {
  return RASHIS[idx]!.en.split(" ")[0] ?? RASHIS[idx]!.en;
}

function ganaLabel(g: 0 | 1 | 2): string {
  return g === 0 ? "Deva" : g === 1 ? "Manushya" : "Rakshasa";
}

function nadiLabel(n: 0 | 1 | 2): string {
  return n === 0 ? "Adi" : n === 1 ? "Madhya" : "Antya";
}

const YONI_ANIMALS = [
  "Horse", "Elephant", "Sheep", "Serpent", "Dog", "Cat", "Rat",
  "Cow", "Buffalo", "Tiger", "Deer", "Monkey", "Mongoose", "Lion",
];

function yoniLabel(y: number): string {
  return YONI_ANIMALS[y] ?? "Horse";
}

const PF_MAP = PLANET_FRIENDS as Record<string, { friends: readonly string[]; neutral: readonly string[] } | undefined>;

function naturalRel(p1: PlanetKey, p2: PlanetKey): "friend" | "neutral" | "enemy" {
  const entry = PF_MAP[p1];
  if (!entry) return "neutral";
  if (entry.friends.includes(p2)) return "friend";
  if (entry.neutral.includes(p2)) return "neutral";
  return "enemy";
}

const PLANET_HINDI_MAP: Record<PlanetKey, string> = {
  Sun: "सूर्य", Moon: "चंद्र", Mars: "मंगल", Mercury: "बुध",
  Jupiter: "गुरु", Venus: "शुक्र", Saturn: "शनि", Rahu: "राहु", Ketu: "केतु",
};

const RASHI_LORDS: PlanetKey[] = [
  "Mars", "Venus", "Mercury", "Moon", "Sun", "Mercury",
  "Venus", "Mars", "Jupiter", "Saturn", "Saturn", "Jupiter",
];

const NAK_RAJJU = [
  { en: "Pada Rajju", hi: "पाद रज्जु", group: 0 },
  { en: "Kati Rajju", hi: "कटि रज्जु", group: 1 },
  { en: "Udhara Rajju", hi: "उदर रज्जु", group: 2 },
  { en: "Kantha Rajju", hi: "कंठ रज्जु", group: 3 },
  { en: "Siro Rajju", hi: "शिरो रज्जु", group: 4 },
];

function getRajjuForNak(nakIdx: number): { en: string; hi: string; group: number } {
  const seq = [0, 1, 2, 3, 4, 3, 2, 1, 0];
  const group = seq[nakIdx % 9]!;
  return NAK_RAJJU[group]!;
}

const GEMS_BY_LORD: Record<PlanetKey, [string, string]> = {
  Sun: ["Ruby (Manik)", "माणिक्य"],
  Moon: ["Natural Pearl (Moti)", "मोती"],
  Mars: ["Red Coral (Moonga)", "मूंगा"],
  Mercury: ["Emerald (Panna)", "पन्ना"],
  Jupiter: ["Yellow Sapphire (Pukhraj)", "पुखराज"],
  Venus: ["Diamond / White Sapphire", "हीरा / सफेद पुखराज"],
  Saturn: ["Blue Sapphire (Neelam)", "नीलम"],
  Rahu: ["Hessonite (Gomed)", "गोमेद"],
  Ketu: ["Cat's Eye (Lehsunia)", "लहसुनिया"],
};

const ISHTA_BY_LORD: Record<PlanetKey, [string, string]> = {
  Sun: ["Surya / Lord Rama", "सूर्य देव / श्री राम"],
  Moon: ["Lord Shiva / Maa Parvati", "भगवान शिव / माँ पार्वती"],
  Mars: ["Lord Hanuman", "श्री हनुमान जी"],
  Mercury: ["Lord Vishnu / Ganesha", "श्री विष्णु / गणेश जी"],
  Jupiter: ["Lord Vishnu / Dakshinamurthy", "श्री हरि विष्णु / बृहस्पति"],
  Venus: ["Maa Lakshmi / Durga", "माँ लक्ष्मी / दुर्गा जी"],
  Saturn: ["Lord Shiva / Lord Hanuman", "भगवान शिव / हनुमान जी"],
  Rahu: ["Maa Saraswati / Durga", "माँ दुर्गा / सरस्वती"],
  Ketu: ["Lord Ganesha", "श्री गणेश जी"],
};

const VASHYA_BY_SIGN = [
  ["Chatushpada", "चतुष्पद"], ["Chatushpada", "चतुष्पद"], ["Manava", "मानव"],
  ["Jalachara", "जलचर"], ["Vanachara", "वनचर"], ["Manava", "मानव"],
  ["Manava", "मानव"], ["Keeta", "कीट"], ["Chatushpada (2nd half)", "चतुष्पद / मानव"],
  ["Jalachara (2nd half)", "जलचर / चतुष्पद"], ["Manava", "मानव"], ["Jalachara", "जलचर"],
];

const TATVA_BY_SIGN: [string, string][] = [
  ["Agni (Fire)", "अग्नि"], ["Prithvi (Earth)", "पृथ्वी"], ["Vayu (Air)", "वायु"], ["Jala (Water)", "जल"],
];

const VARNA_BY_SIGN: [string, string][] = [
  ["Kshatriya", "क्षत्रिय"], ["Vaishya", "वैश्य"], ["Shudra", "शूद्र"], ["Brahmin", "ब्राह्मण"],
];

const VIMSHOTTARI_ORDER = ["Ketu", "Venus", "Sun", "Moon", "Mars", "Rahu", "Jupiter", "Saturn", "Mercury"] as const;
const VIMSHOTTARI_YEARS: Record<string, number> = {
  Ketu: 7, Venus: 20, Sun: 6, Moon: 10, Mars: 7, Rahu: 18, Jupiter: 16, Saturn: 19, Mercury: 17,
};

function addYearsExact(startMs: number, yearsFloat: number): number {
  return startMs + yearsFloat * 365.2425 * 86400000;
}

function fmtIso(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

// ==========================================
// VIMSHOTTARI, YOGINI, CHARA DASHAS
// ==========================================
function buildVimshottariDashas(dob: string, moonSiderealLon: number): FullPersonKundliReport["vimshottari"] {
  const birthMs = Date.parse(`${dob}T12:00:00Z`);
  const nowMs = Date.now();
  const nakSpan = 360 / 27;
  const nakIdx = Math.floor(moonSiderealLon / nakSpan) % 27;
  const posInNak = moonSiderealLon - nakIdx * nakSpan;
  const remainingFrac = Math.max(1e-9, Math.min(1, 1 - posInNak / nakSpan));

  const nakLord = NAKSHATRAS[nakIdx]!.lord;
  const startOrdIdx = VIMSHOTTARI_ORDER.indexOf(nakLord as (typeof VIMSHOTTARI_ORDER)[number]);
  const fullYears = VIMSHOTTARI_YEARS[nakLord]!;
  const remYears = fullYears * remainingFrac;

  // Rounded once, on the 360-day count the balance is quoted in, so it can never read "11 months 30 days".
  const balanceTotalDays = Math.round(remYears * 360);
  const bYears = Math.floor(balanceTotalDays / 360);
  const bMonths = Math.floor((balanceTotalDays % 360) / 30);
  const bDays = balanceTotalDays % 30;

  const periods: MahadashaPeriod[] = [];
  let cursorMs = birthMs - (fullYears - remYears) * 365.2425 * 86400000;

  /** One Mahadasha with its nine Antardashas, keeping only what falls between birth and `untilMs`. */
  const period = (mdIdx: number, mdStartMs: number, untilMs: number): MahadashaPeriod => {
    const mdLord = VIMSHOTTARI_ORDER[mdIdx]!;
    const mdYears = VIMSHOTTARI_YEARS[mdLord]!;
    const mdEndMs = Math.min(untilMs, addYearsExact(mdStartMs, mdYears));
    const displayStartMs = Math.max(birthMs, mdStartMs);

    const antardashas: AntardashaPeriod[] = [];
    let adCursor = mdStartMs;
    for (let j = 0; j < 9; j++) {
      const adIdx = (mdIdx + j) % 9;
      const adLord = VIMSHOTTARI_ORDER[adIdx]!;
      const adYears = (mdYears * VIMSHOTTARI_YEARS[adLord]!) / 120;
      const adEnd = addYearsExact(adCursor, adYears);
      if (adEnd >= birthMs && adCursor < untilMs) {
        const clampedStart = Math.max(birthMs, adCursor);
        const clampedEnd = Math.min(untilMs, adEnd);
        antardashas.push({
          lord: adLord,
          startDate: fmtIso(clampedStart),
          endDate: fmtIso(clampedEnd),
          isCurrent: nowMs >= clampedStart && nowMs < clampedEnd,
        });
      }
      adCursor = adEnd;
    }

    const isCurrent = nowMs >= displayStartMs && nowMs < mdEndMs;
    const progressPct = isCurrent
      ? Math.max(0, Math.min(100, Math.round(((nowMs - displayStartMs) / (mdEndMs - displayStartMs)) * 100)))
      : nowMs >= mdEndMs
      ? 100
      : 0;

    return {
      lord: mdLord,
      years: mdYears,
      startDate: fmtIso(displayStartMs),
      endDate: fmtIso(mdEndMs),
      isCurrent,
      progressPct,
      antardashas,
    };
  };

  for (let i = 0; i < 9; i++) {
    const mdIdx = (startOrdIdx + i) % 9;
    periods.push(period(mdIdx, cursorMs, Number.POSITIVE_INFINITY));
    cursorMs = addYearsExact(cursorMs, VIMSHOTTARI_YEARS[VIMSHOTTARI_ORDER[mdIdx]!]!);
  }
  const returning = period(startOrdIdx, cursorMs, addYearsExact(birthMs, 120));

  return {
    balanceLord: nakLord,
    balanceYears: bYears,
    balanceMonths: bMonths,
    balanceDays: bDays,
    periods,
    returning,
  };
}

const YOGINI_SEQ: { yogini: string; lord: PlanetKey; years: number }[] = [
  { yogini: "Mangala", lord: "Moon", years: 1 },
  { yogini: "Pingala", lord: "Sun", years: 2 },
  { yogini: "Dhanya", lord: "Jupiter", years: 3 },
  { yogini: "Bhramari", lord: "Mars", years: 4 },
  { yogini: "Bhadrika", lord: "Mercury", years: 5 },
  { yogini: "Ulka", lord: "Saturn", years: 6 },
  { yogini: "Siddha", lord: "Venus", years: 7 },
  { yogini: "Sankata", lord: "Rahu", years: 8 },
];

function buildYoginiDashas(dob: string, moonSiderealLon: number): FullPersonKundliReport["yogini"] {
  const birthMs = Date.parse(`${dob}T12:00:00Z`);
  const nowMs = Date.now();
  const nakSpan = 360 / 27;
  const nakIdx = Math.floor(moonSiderealLon / nakSpan) % 27;
  const posInNak = moonSiderealLon - nakIdx * nakSpan;
  const remainingFrac = Math.max(1e-9, Math.min(1, 1 - posInNak / nakSpan));

  const startYoginiIdx = (nakIdx + 3) % 8;
  const first = YOGINI_SEQ[startYoginiIdx]!;
  let cursorMs = birthMs - first.years * (1 - remainingFrac) * 365.2425 * 86400000;

  const periods: YoginiPeriod[] = [];
  for (let i = 0; i < 16; i++) {
    const yIdx = (startYoginiIdx + i) % 8;
    const item = YOGINI_SEQ[yIdx]!;
    const st = cursorMs;
    const en = addYearsExact(st, item.years);
    const dispStart = i === 0 ? birthMs : st;

    const sub: YoginiPeriod["sub"] = [];
    let subCursor = st;
    for (let j = 0; j < 8; j++) {
      const sy = YOGINI_SEQ[(yIdx + j) % 8]!;
      const syYears = (item.years * sy.years) / 36;
      const sEnd = addYearsExact(subCursor, syYears);
      if (sEnd >= birthMs) {
        const cs = Math.max(birthMs, subCursor);
        sub.push({
          yogini: sy.yogini,
          startDate: fmtIso(cs),
          endDate: fmtIso(sEnd),
          isCurrent: nowMs >= cs && nowMs < sEnd,
        });
      }
      subCursor = sEnd;
    }

    periods.push({
      yogini: item.yogini,
      lord: item.lord,
      years: item.years,
      startDate: fmtIso(dispStart),
      endDate: fmtIso(en),
      isCurrent: nowMs >= dispStart && nowMs < en,
      sub,
    });
    cursorMs = en;
  }

  return { balanceYogini: first.yogini, periods: periods.slice(0, 15) };
}

/**
 * Scorpio (Mars, Ketu) and Aquarius (Saturn, Rahu) have two lords (K.N. Rao). If one of them sits in the sign, the
 * count runs to the other; if both do, the dasha is 12 years. Otherwise the stronger lord is taken: the one with more
 * planets beside it, then the exalted one, then the one further along in its sign.
 */
export function jaiminiLord(signIdx: number, planets: PlanetPosition[]): PlanetKey {
  const pair: [PlanetKey, PlanetKey] | null = signIdx === 7 ? ["Mars", "Ketu"] : signIdx === 10 ? ["Saturn", "Rahu"] : null;
  if (!pair) return RASHI_LORDS[signIdx]!;
  const [first, second] = pair.map((key) => planets.find((p) => p.key === key));
  if (!first || !second) return RASHI_LORDS[signIdx]!;
  if (first.signIndex === signIdx) return second.signIndex === signIdx ? first.key : second.key;
  if (second.signIndex === signIdx) return first.key;
  const exaltedIn: Partial<Record<PlanetKey, number>> = { Mars: 9, Saturn: 6, Rahu: 1, Ketu: 7 };
  const strength = (p: PlanetPosition) => [
    planets.filter((q) => q.key !== p.key && q.signIndex === p.signIndex).length,
    exaltedIn[p.key] === p.signIndex ? 1 : 0,
    p.degreeInSign,
  ];
  const a = strength(first);
  const b = strength(second);
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) return a[i]! > b[i]! ? first.key : second.key;
  }
  return first.key;
}

function buildCharaDashas(
  dob: string,
  lagnaSign: number,
  planets: PlanetPosition[]
): FullPersonKundliReport["charaDasha"] {
  const birthMs = Date.parse(`${dob}T12:00:00Z`);
  const nowMs = Date.now();
  const ninthSign = (lagnaSign + 8) % 12;
  const savyaNinth = [0, 1, 2, 6, 7, 8].includes(ninthSign);
  const step = savyaNinth ? 1 : -1;

  const planetSignMap: Partial<Record<PlanetKey, number>> = {};
  for (const p of planets) planetSignMap[p.key] = p.signIndex;

  const periods: CharaDashaPeriod[] = [];
  let cursorMs = birthMs;

  for (let i = 0; i < 12; i++) {
    const signIdx = (lagnaSign + i * step + 24) % 12;
    const lord = jaiminiLord(signIdx, planets);
    const lordSign = planetSignMap[lord] ?? signIdx;
    const isDirect = [0, 1, 2, 6, 7, 8].includes(signIdx);
    let dist = isDirect ? (lordSign - signIdx + 12) % 12 : (signIdx - lordSign + 12) % 12;
    if (dist === 0) dist = 12;
    const years = Math.max(1, Math.min(12, dist));
    const endMs = addYearsExact(cursorMs, years);

    // 12 proportional Rashi Antardashas inside each Chara Mahadasha (K.N. Rao rule)
    const sub: CharaSubPeriod[] = [];
    let subCursor = cursorMs;
    const subStep = isDirect ? 1 : -1;
    for (let j = 0; j < 12; j++) {
      const subSignIdx = (signIdx + (j + 1) * subStep + 24) % 12;
      const subEnd = j === 11 ? endMs : addYearsExact(subCursor, years / 12);
      sub.push({
        signEn: rashiShortEn(subSignIdx),
        signHi: RASHIS[subSignIdx]!.hi,
        lord: RASHI_LORDS[subSignIdx]!,
        startDate: fmtIso(subCursor),
        endDate: fmtIso(subEnd),
        isCurrent: nowMs >= subCursor && nowMs < subEnd,
      });
      subCursor = subEnd;
    }

    periods.push({
      signEn: rashiShortEn(signIdx),
      signHi: RASHIS[signIdx]!.hi,
      lord,
      years,
      startDate: fmtIso(cursorMs),
      endDate: fmtIso(endMs),
      isCurrent: nowMs >= cursorMs && nowMs < endMs,
      sub,
    });
    cursorMs = endMs;
  }

  return {
    directionEn: savyaNinth ? "Direct (Savya from Lagna)" : "Reverse (Apasavya from Lagna)",
    directionHi: savyaNinth ? "सीधा क्रम (सव्य)" : "विपरीत क्रम (अपसव्य)",
    periods,
  };
}

// ==========================================
// ASHTAKAVARGA (PARASHARA = 337 BINDUS)
// ==========================================
const BAV_RULES: Record<"Sun" | "Moon" | "Mars" | "Mercury" | "Jupiter" | "Venus" | "Saturn", Record<string, number[]>> = {
  Sun: {
    Sun: [1, 2, 4, 7, 8, 9, 10, 11],
    Moon: [3, 6, 10, 11],
    Mars: [1, 2, 4, 7, 8, 9, 10, 11],
    Mercury: [3, 5, 6, 9, 10, 11, 12],
    Jupiter: [5, 6, 9, 11],
    Venus: [6, 7, 12],
    Saturn: [1, 2, 4, 7, 8, 9, 10, 11],
    Lagna: [3, 4, 6, 10, 11, 12],
  },
  Moon: {
    Sun: [3, 6, 7, 8, 10, 11],
    Moon: [1, 3, 6, 7, 10, 11],
    Mars: [2, 3, 5, 6, 9, 10, 11],
    Mercury: [1, 3, 4, 5, 7, 8, 10, 11],
    Jupiter: [1, 4, 7, 8, 10, 11, 12],
    Venus: [3, 4, 5, 7, 9, 10, 11],
    Saturn: [3, 5, 6, 11],
    Lagna: [3, 6, 10, 11],
  },
  Mars: {
    Sun: [3, 5, 6, 10, 11],
    Moon: [3, 6, 11],
    Mars: [1, 2, 4, 7, 8, 10, 11],
    Mercury: [3, 5, 6, 11],
    Jupiter: [6, 10, 11, 12],
    Venus: [6, 8, 11, 12],
    Saturn: [1, 4, 7, 8, 9, 10, 11],
    Lagna: [1, 3, 6, 10, 11],
  },
  Mercury: {
    Sun: [5, 6, 9, 11, 12],
    Moon: [2, 4, 6, 8, 10, 11],
    Mars: [1, 2, 4, 7, 8, 9, 10, 11],
    Mercury: [1, 3, 5, 6, 9, 10, 11, 12],
    Jupiter: [6, 8, 11, 12],
    Venus: [1, 2, 3, 4, 5, 8, 9, 11],
    Saturn: [1, 2, 4, 7, 8, 9, 10, 11],
    Lagna: [1, 2, 4, 6, 8, 10, 11],
  },
  Jupiter: {
    Sun: [1, 2, 3, 4, 7, 8, 9, 10, 11],
    Moon: [2, 5, 7, 9, 11],
    Mars: [1, 2, 4, 7, 8, 10, 11],
    Mercury: [1, 2, 4, 5, 6, 9, 10, 11],
    Jupiter: [1, 2, 3, 4, 7, 8, 10, 11],
    Venus: [2, 5, 6, 9, 10, 11],
    Saturn: [3, 5, 6, 12],
    Lagna: [1, 2, 4, 5, 6, 7, 9, 10, 11],
  },
  Venus: {
    Sun: [8, 11, 12],
    Moon: [1, 2, 3, 4, 5, 8, 9, 11, 12],
    Mars: [3, 5, 6, 9, 11, 12],
    Mercury: [3, 5, 6, 9, 11],
    Jupiter: [5, 8, 9, 10, 11],
    Venus: [1, 2, 3, 4, 5, 8, 9, 10, 11],
    Saturn: [3, 4, 5, 8, 9, 10, 11],
    Lagna: [1, 2, 3, 4, 5, 8, 9, 11],
  },
  Saturn: {
    Sun: [1, 2, 4, 7, 8, 10, 11],
    Moon: [3, 6, 11],
    Mars: [3, 5, 6, 10, 11, 12],
    Mercury: [6, 8, 9, 10, 11, 12],
    Jupiter: [5, 6, 11, 12],
    Venus: [6, 11, 12],
    Saturn: [3, 5, 6, 11],
    Lagna: [1, 3, 4, 6, 10, 11],
  },
};

function computeAshtakavarga(lagnaSign: number, planets: PlanetPosition[]): AshtakavargaSummary {
  const keys: ("Sun" | "Moon" | "Mars" | "Mercury" | "Jupiter" | "Venus" | "Saturn")[] = [
    "Sun", "Moon", "Mars", "Mercury", "Jupiter", "Venus", "Saturn",
  ];
  const refSign: Record<string, number> = { Lagna: lagnaSign };
  for (const k of keys) refSign[k] = planets.find((p) => p.key === k)!.signIndex;

  const bav = keys.map((target) => {
    const points = new Array<number>(12).fill(0);
    const rules = BAV_RULES[target];
    for (const contributor of Object.keys(rules)) {
      const base = refSign[contributor]!;
      for (const relHouse of rules[contributor]!) {
        const sIdx = (base + relHouse - 1) % 12;
        points[sIdx] = (points[sIdx] ?? 0) + 1;
      }
    }
    return { planet: target, points, total: points.reduce((a, b) => a + b, 0) };
  });

  const savTotals = Array.from({ length: 12 }, (_, sIdx) =>
    bav.reduce((sum, row) => sum + (row.points[sIdx] ?? 0), 0)
  );
  const grandTotal = savTotals.reduce((a, b) => a + b, 0);

  return { planets: keys, bav, savTotals, grandTotal };
}

// ==========================================
// PANCHADHA GRAHA MAITRI
// ==========================================
function computeGrahaMaitri(planets: PlanetPosition[]) {
  const keys: PlanetKey[] = ["Sun", "Moon", "Mars", "Mercury", "Jupiter", "Venus", "Saturn"];
  const signMap: Record<string, number> = {};
  for (const p of planets) signMap[p.key] = p.signIndex;

  const naturalMatrix = keys.map((p1) => ({
    planet: p1,
    relations: keys.map((p2) => {
      if (p1 === p2) return "—";
      const rel = naturalRel(p1, p2);
      return rel === "friend" ? "Mitra" : rel === "enemy" ? "Shatru" : "Sama";
    }),
  }));

  const temporaryMatrix = keys.map((p1) => {
    const s1 = signMap[p1]!;
    return {
      planet: p1,
      relations: keys.map((p2) => {
        if (p1 === p2) return "—";
        const s2 = signMap[p2]!;
        const houseDiff = ((s2 - s1 + 12) % 12) + 1;
        return [2, 3, 4, 10, 11, 12].includes(houseDiff) ? "Mitra" : "Shatru";
      }),
    };
  });

  const compoundMatrix = keys.map((p1) => {
    const s1 = signMap[p1]!;
    const relations = keys.map((p2) => {
      if (p1 === p2) return "—";
      const s2 = signMap[p2]!;
      const houseDiff = ((s2 - s1 + 12) % 12) + 1;
      const tempFriend = [2, 3, 4, 10, 11, 12].includes(houseDiff) ? 1 : -1;
      const natRel = naturalRel(p1, p2);
      const natScore = natRel === "friend" ? 1 : natRel === "enemy" ? -1 : 0;
      const sum = natScore + tempFriend;
      if (sum === 2) return "Adhi Mitra";
      if (sum === 1) return "Mitra";
      if (sum === 0) return "Sama";
      if (sum === -1) return "Shatru";
      return "Adhi Shatru";
    });
    return { planet: p1, relations };
  });

  return { planets: keys, naturalMatrix, temporaryMatrix, compoundMatrix };
}

// ==========================================
// SHANI SADE SATI & DHAIYA
// ==========================================
function computeSadeSatiAndDhaiya(
  dob: string,
  moonSign: number,
  ayanamsa: AyanamsaSystem
): SadeSatiAnalysis {
  const birthYear = Number(dob.slice(0, 4));
  const today = nowIstDateTime().date;
  const cycles: SadeSatiCycle[] = [];
  const dhaiya: SadeSatiAnalysis["dhaiya"] = [];

  // Scan far enough (~185y) to yield 6+ lifetime Sade Sati cycles. Saturn's sign changes are exact to the day.
  const endYear = Math.min(2399, birthYear + 185);
  const segs = saturnStretches(ayanamsa)
    .filter((s) => s.endDate > dob && s.startDate <= `${endYear}-12-31`)
    .map((s) => ({
      ...s,
      startMs: Date.parse(`${s.startDate}T12:00:00Z`),
      endMs: Date.parse(`${s.endDate}T12:00:00Z`),
      houseFromMoon: ((s.sign - moonSign + 12) % 12) + 1,
    }));

  let curCycle: SadeSatiCycle | null = null;
  let cycleEndMs = 0;
  // Saturn steps back and forward across sign edges, so one 7½-year Sade Sati arrives in several stretches.
  // They belong to the same cycle unless years pass between them (the next one is about 22 years later).
  const SAME_CYCLE_GAP_MS = 4 * 365.25 * 86400000;

  for (const sg of segs) {
    const h = sg.houseFromMoon;
    const isNow = today >= sg.startDate && today < sg.endDate;
    if (h === 12 || h === 1 || h === 2) {
      if (!curCycle || sg.startMs - cycleEndMs > SAME_CYCLE_GAP_MS) {
        curCycle = {
          cycleNumber: cycles.length + 1,
          startDate: sg.startDate,
          endDate: sg.endDate,
          isCurrent: false,
          phases: [],
        };
        cycles.push(curCycle);
      }
      curCycle.endDate = sg.endDate;
      cycleEndMs = sg.endMs;
      if (isNow) curCycle.isCurrent = true;
      const earlier = curCycle.phases.find((p) => p.signIndex === sg.sign);
      if (earlier) {
        earlier.endDate = sg.endDate;
        if (isNow) earlier.isCurrent = true;
        continue;
      }
      const pName =
        h === 12
          ? ["Rising Phase (12th)", "प्रथम चरण (उदय — 12वाँ)"]
          : h === 1
          ? ["Peak Phase (1st)", "द्वितीय चरण (शिखर — 1ला)"]
          : ["Setting Phase (2nd)", "तृतीय चरण (अस्त — 2रा)"];
      curCycle.phases.push({
        phaseEn: pName[0]!,
        phaseHi: pName[1]!,
        signIndex: sg.sign,
        signEn: rashiShortEn(sg.sign),
        signHi: RASHIS[sg.sign]!.hi,
        startDate: sg.startDate,
        endDate: sg.endDate,
        isCurrent: isNow,
      });
    } else if (h === 4 || h === 8) {
      dhaiya.push({
        phaseEn: h === 4 ? "Kantak Dhaiya (4th from Moon)" : "Ashtama Dhaiya (8th from Moon)",
        phaseHi: h === 4 ? "कंटक ढैय्या (चंद्र से 4था)" : "अष्टम ढैय्या (चंद्र से 8वाँ)",
        signEn: rashiShortEn(sg.sign),
        signHi: RASHIS[sg.sign]!.hi,
        startDate: sg.startDate,
        endDate: sg.endDate,
        isCurrent: isNow,
      });
    }
  }

  // A cycle still running when the scan stops is only half worked out, so it is not listed.
  if (cycles.length && cycles.at(-1)!.endDate >= `${endYear}-12-31`) cycles.pop();

  const satNowHouse = ((saturnStretchOn(today, ayanamsa).sign - moonSign + 12) % 12) + 1;
  let currentStatusEn = "No Sade Sati or Dhaiya active";
  let currentStatusHi = "वर्तमान में साढ़ेसाती या ढैय्या नहीं है";
  let inSadeSati = false;
  let phaseNameEn = "Clear";
  let phaseNameHi = "निश्चिंत";

  if ([12, 1, 2].includes(satNowHouse)) {
    inSadeSati = true;
    phaseNameEn = satNowHouse === 12 ? "Rising Phase" : satNowHouse === 1 ? "Peak Phase" : "Setting Phase";
    phaseNameHi = satNowHouse === 12 ? "उदय चरण" : satNowHouse === 1 ? "शिखर चरण" : "अस्त चरण";
    currentStatusEn = `Sade Sati Active (${phaseNameEn})`;
    currentStatusHi = `साढ़ेसाती सक्रिय (${phaseNameHi})`;
  } else if (satNowHouse === 4) {
    phaseNameEn = "Kantak Dhaiya (4th)";
    phaseNameHi = "कंटक ढैय्या";
    currentStatusEn = "Kantak Shani Dhaiya Active";
    currentStatusHi = "कंटक शनि ढैय्या सक्रिय";
  } else if (satNowHouse === 8) {
    phaseNameEn = "Ashtama Dhaiya (8th)";
    phaseNameHi = "अष्टम ढैय्या";
    currentStatusEn = "Ashtama Shani Dhaiya Active";
    currentStatusHi = "अष्टम शनि ढैय्या सक्रिय";
  }

  return {
    currentStatusEn,
    currentStatusHi,
    inSadeSati,
    phaseNameEn,
    phaseNameHi,
    cycles: cycles.slice(0, 7),
    dhaiya,
  };
}

/** The Dhaiya running today and the ones still to come, for showing to a reader. */
export function currentAndComingDhaiya(analysis: SadeSatiAnalysis, count = 4, today = nowIstDateTime().date) {
  return analysis.dhaiya.filter((d) => d.isCurrent || d.startDate > today).slice(0, count);
}

// ==========================================
// MANGLIK DOSHA + CLASSICAL PARASHARI CANCELLATIONS
// ==========================================
function evaluateDetailedManglik(params: {
  dob: string;
  timeUnknown: boolean;
  lagnaSign: number;
  moonSign: number;
  venusSign: number;
  marsSign: number;
  jupiterSign: number;
  marsHouseLagna: number;
}): ManglikDetailed {
  const { moonSign, venusSign, timeUnknown, marsSign, marsHouseLagna } = params;
  const ev = evaluateParashariManglik(params);

  // Without a birth time the Lagna is unknown, so the summary counts from the Moon and Venus only.
  const whereEn = timeUnknown
    ? `House ${ev.marsHouseMoon} from Moon and House ${ev.marsHouseVenus} from Venus`
    : `House ${ev.marsHouseLagna} from Lagna and House ${ev.marsHouseMoon} from Moon`;
  const whereHi = timeUnknown
    ? `चंद्र से भाव ${ev.marsHouseMoon} और शुक्र से भाव ${ev.marsHouseVenus}`
    : `लग्न से भाव ${ev.marsHouseLagna} और चंद्र से भाव ${ev.marsHouseMoon}`;

  const summaryEn =
    ev.level === "none"
      ? `Mars (${rashiShortEn(marsSign)}) sits in ${whereEn} — clear of the standard Kuja count.`
      : ev.cancelled
      ? `${ev.labelEn}: Mars is in ${whereEn}, neutralised by Parashari exceptions.`
      : `Mars occupies ${whereEn}, indicating ${ev.labelEn.toLowerCase()} alignment. Prefer matching with a fellow Manglik partner or performing Manglik Parihara.`;

  const summaryHi =
    ev.level === "none"
      ? `${whereHi} में मंगल स्थित है — मांगलिक दोष नहीं है।`
      : ev.cancelled
      ? `${whereHi} में मंगल है, परंतु शास्त्रीय अपवादों के कारण दोष निरस्त माना जाता है।`
      : `${whereHi} में मंगल के कारण ${ev.labelHi} स्थिति है।`;

  return {
    level: ev.level,
    labelEn: ev.labelEn,
    labelHi: ev.labelHi,
    isManglik: ev.isManglik,
    cancelled: ev.cancelled,
    marsSignIndex: marsSign,
    marsHouseLagna: marsHouseLagna,
    marsHouseMoon: ev.marsHouseMoon,
    marsHouseVenus: ev.marsHouseVenus,
    summaryEn,
    summaryHi,
    exceptionsEn: ev.exceptionsEn,
    exceptionsHi: ev.exceptionsHi,
    remediesEn: [
      "Marry a compatible Manglik or exception-balanced chart — mutual Manglik cancels dosha completely.",
      "Perform Mangal Shanti Puja or recite Hanuman Chalisa on Tuesdays.",
      "Traditional pre-wedding Kumbh / Ashwattha (Peepal) Vivah if elder families desire ceremonial peace.",
    ],
    remediesHi: [
      "मांगलिक या दोष-निरस्त वर/वधू से विवाह — दोनों ओर मांगलिक होने पर दोष स्वतः समाप्त।",
      "मंगलवार को मंगल शांति पूजा और हनुमान चालीसा का पाठ।",
      "पारिवारिक संतुष्टि हेतु विवाह पूर्व कुंभ विवाह या अश्वत्थ विवाह विधि।",
    ],
  };
}

// ==========================================
// 10 PORUTHAM (SOUTH INDIAN COMPATIBILITY)
// ==========================================
const YONI_HI: Record<string, string> = {
  Horse: "अश्व", Elephant: "गज", Sheep: "मेष", Serpent: "सर्प", Dog: "श्वान", Cat: "मार्जार", Rat: "मूषक",
  Cow: "गौ", Buffalo: "महिष", Tiger: "व्याघ्र", Deer: "मृग", Monkey: "वानर", Mongoose: "नकुल", Lion: "सिंह",
};

export function compute10Porutham(
  groomNak: number,
  groomSign: number,
  brideNak: number,
  brideSign: number
): PoruthamReport {
  const distNak = ((groomNak - brideNak + 27) % 27) + 1;
  const distSign = ((groomSign - brideSign + 12) % 12) + 1;

  const dinaMod = (distNak - 1) % 9;
  const dinaOk = [1, 3, 5, 7, 8].includes(dinaMod) || distNak === 27;

  const gG = NAKSHATRAS[groomNak]!.gana;
  const bG = NAKSHATRAS[brideNak]!.gana;
  const ganaOk = gG === bG || (bG === 0 && gG === 1) || (bG === 1 && gG === 0);

  const mahendraOk = [4, 7, 10, 13, 16, 19, 22, 25].includes(distNak);
  const streeDeerghaOk = distNak >= 13;

  const bYoni = yoniLabel(NAKSHATRAS[brideNak]!.yoni);
  const gYoni = yoniLabel(NAKSHATRAS[groomNak]!.yoni);
  const enemies: [string, string][] = [
    ["Horse", "Buffalo"], ["Elephant", "Lion"], ["Sheep", "Monkey"], ["Serpent", "Mongoose"],
    ["Dog", "Deer"], ["Cat", "Rat"], ["Cow", "Tiger"],
  ];
  const isYoniEnemy = enemies.some(([a, b]) => (bYoni === a && gYoni === b) || (bYoni === b && gYoni === a));
  const yoniOk = !isYoniEnemy;

  // South Indian Rashi Porutham: counting inclusively from Bride's sign to Groom's sign,
  // 7, 9, 10, 11 agree (and same sign if Nakshatras differ), while 2, 3, 4, 5, 6, 8 (6/8) & 12 fail.
  const rashiOk =
    distSign === 1
      ? groomNak !== brideNak
      : [7, 9, 10, 11].includes(distSign);

  const bLord = RASHI_LORDS[brideSign]!;
  const gLord = RASHI_LORDS[groomSign]!;
  const rasyadhipatiOk =
    bLord === gLord ||
    naturalRel(bLord, gLord) === "friend" ||
    naturalRel(gLord, bLord) === "friend";

  const SOUTH_VASYA_RASHIS: Record<number, readonly number[]> = {
    0: [4, 7],    // Mesha -> Simha, Vrishchika
    1: [3, 6],    // Vrishabha -> Karka, Tula
    2: [5],       // Mithuna -> Kanya
    3: [7, 8],    // Karka -> Vrishchika, Dhanu
    4: [6],       // Simha -> Tula
    5: [2, 11],   // Kanya -> Mithuna, Meena
    6: [5, 9],    // Tula -> Kanya, Makara
    7: [3, 5],    // Vrishchika -> Karka, Kanya
    8: [11],      // Dhanu -> Meena
    9: [0, 10],   // Makara -> Mesha, Kumbha
    10: [0],      // Kumbha -> Mesha
    11: [9],      // Meena -> Makara
  };
  const vashyaOk =
    brideSign === groomSign ||
    Boolean(SOUTH_VASYA_RASHIS[brideSign]?.includes(groomSign)) ||
    Boolean(SOUTH_VASYA_RASHIS[groomSign]?.includes(brideSign));

  const bRajju = getRajjuForNak(brideNak);
  const gRajju = getRajjuForNak(groomNak);
  const rajjuOk = bRajju.group !== gRajju.group;

  const vedhaiPairs: [number, number][] = [
    [0, 17], [1, 16], [2, 15], [3, 14], [5, 21], [6, 20], [7, 19], [8, 18], [9, 26],
    [10, 25], [11, 24], [12, 23], [4, 13], [4, 22], [13, 22],
  ];
  const hasVedhai = vedhaiPairs.some(
    ([a, b]) => (brideNak === a && groomNak === b) || (brideNak === b && groomNak === a)
  );
  const vedhaiOk = !hasVedhai;

  const items: PoruthamItem[] = [
    {
      key: "dina",
      nameEn: "Dina Porutham",
      nameHi: "दिन पोरुथम",
      ok: dinaOk,
      critical: false,
      summaryEn: dinaOk ? "Daily harmony & longevity aligned." : "Nakshatra distance suggests mindful daily adjustment.",
      summaryHi: dinaOk ? "दैनिक सामंजस्य और आयु सुख अनुकूल।" : "दैनिक तालमेल में संयम लाभकारी।",
    },
    {
      key: "gana",
      nameEn: "Gana Porutham",
      nameHi: "गण पोरुथम",
      ok: ganaOk,
      critical: false,
      summaryEn: ganaOk ? "Temperament & values blend cleanly." : "Distinct temperament pace — balance expectations openly.",
      summaryHi: ganaOk ? "स्वभाव और जीवन दृष्टि में सुंदर तालमेल।" : "स्वभाव में भिन्नता — संवाद से संतुलन।",
    },
    {
      key: "mahendra",
      nameEn: "Mahendra",
      nameHi: "महेंद्र पोरुथम",
      ok: mahendraOk,
      critical: false,
      summaryEn: mahendraOk ? "Supports family growth, children & abundance." : "Neutral Mahendra indicator.",
      summaryHi: mahendraOk ? "संतान वृद्धि और पारिवारिक समृद्धि का योग।" : "सामान्य महेंद्र स्थिति।",
    },
    {
      key: "stree_deergha",
      nameEn: "Stree Deergha",
      nameHi: "स्त्री दीर्घ",
      ok: streeDeerghaOk,
      critical: false,
      summaryEn: streeDeerghaOk ? `Distance ${distNak} stars favours auspicious longevity.` : `Distance ${distNak} stars (< 13), secondary factor.`,
      summaryHi: streeDeerghaOk ? `${distNak} नक्षत्र अंतर शुभ व दीर्घायु कारक।` : `अंतर ${distNak} नक्षत्र — गौण पक्ष।`,
    },
    {
      key: "yoni",
      nameEn: "Yoni",
      nameHi: "योनि पोरुथम",
      ok: yoniOk,
      critical: false,
      summaryEn: `${bYoni} × ${gYoni} (${yoniOk ? "Compatible" : "Contrasting"}).`,
      summaryHi: `${YONI_HI[bYoni] ?? bYoni} × ${YONI_HI[gYoni] ?? gYoni} (${yoniOk ? "अनुकूल" : "सामान्य"})।`,
    },
    {
      key: "rashi",
      nameEn: "Rashi",
      nameHi: "राशि पोरुथम",
      ok: rashiOk,
      critical: false,
      summaryEn: rashiOk ? "Moon signs complement long-term prosperity." : "Challenging Rashi step — rely on Rasyadhipati.",
      summaryHi: rashiOk ? "चंद्र राशियाँ दीर्घकालिक सुख में सहायक।" : "राशि दूरी — स्वामी मैत्री से संतुलन।",
    },
    {
      key: "rasyadhipati",
      nameEn: "Rasyadhipati",
      nameHi: "राश्याधिपति",
      ok: rasyadhipatiOk,
      critical: false,
      summaryEn: `${bLord} & ${gLord} lordship harmony (${rasyadhipatiOk ? "Strong" : "Neutral"}).`,
      summaryHi: `${PLANET_HINDI_MAP[bLord]} व ${PLANET_HINDI_MAP[gLord]} की स्वामी मैत्री।`,
    },
    {
      key: "vashya",
      nameEn: "Vashya",
      nameHi: "वश्य पोरुथम",
      ok: vashyaOk,
      critical: false,
      summaryEn: vashyaOk ? "Natural mutual warmth & attraction." : "Gentle conscious affection fosters bonding.",
      summaryHi: vashyaOk ? "पारस्परिक स्नेह और आकर्षण उत्तम।" : "प्रयास से स्नेह सुदृढ़ होता है।",
    },
    {
      key: "rajju",
      nameEn: "Rajju (Essential)",
      nameHi: "रज्जु (अत्यंत आवश्यक)",
      ok: rajjuOk,
      critical: true,
      summaryEn: rajjuOk ? `Non-matching Rajju (${bRajju.en} × ${gRajju.en}) — very auspicious.` : `Same ${bRajju.en} — consult an astrologer for Parihara.`,
      summaryHi: rajjuOk ? `भिन्न रज्जु (${bRajju.hi} × ${gRajju.hi}) — अति शुभ।` : `समान रज्जु (${bRajju.hi}) — परिहार परामर्श उचित।`,
    },
    {
      key: "vedhai",
      nameEn: "Vedhai (Essential)",
      nameHi: "वेधै (अत्यंत आवश्यक)",
      ok: vedhaiOk,
      critical: true,
      summaryEn: vedhaiOk ? "Zero star affliction between Nakshatras." : "Vedhai star pair present — check cancellation with priest.",
      summaryHi: vedhaiOk ? "नक्षत्र वेध दोष नहीं है — शुभ।" : "वेध नक्षत्र युग्म — परिहार जांचें।",
    },
  ];

  const score = items.filter((x) => x.ok).length;
  const criticalOk = rajjuOk && vedhaiOk;
  return {
    score,
    maxScore: 10,
    criticalOk,
    verdictEn: criticalOk && score >= 6 ? "South-Indian Match Approved" : criticalOk ? "Fair — Review Non-Critical Items" : "Rajju / Vedhai Review Needed",
    verdictHi: criticalOk && score >= 6 ? "दक्षिण भारतीय पोरुथम श्रेष्ठ" : criticalOk ? "मध्यम पोरुथम" : "रज्जु / वेधै समीक्षा आवश्यक",
    items,
  };
}

// ==========================================
// GOCHAR & 24-MONTH VIVAH MUHURAT
// ==========================================
const G_GOOD = [
  [3, 6, 10, 11],
  [1, 3, 6, 7, 10, 11],
  [3, 6, 11],
  [2, 4, 6, 8, 10, 11],
  [2, 5, 7, 9, 11],
  [1, 2, 3, 4, 5, 8, 9, 11, 12],
  [3, 6, 11],
  [3, 6, 11],
  [3, 6, 11],
];

const G_VEDHA: Record<number, number>[] = [
  { 3: 9, 6: 12, 10: 4, 11: 5 },
  { 1: 5, 3: 9, 6: 12, 7: 2, 10: 4, 11: 8 },
  { 3: 12, 6: 9, 11: 5 },
  { 2: 5, 4: 3, 6: 9, 8: 1, 10: 8, 11: 12 },
  { 2: 12, 5: 4, 7: 3, 9: 10, 11: 8 },
  { 1: 8, 2: 7, 3: 1, 4: 10, 5: 9, 8: 5, 9: 11, 11: 3, 12: 6 },
  { 3: 12, 6: 9, 11: 5 },
  { 3: 12, 6: 9, 11: 5 },
  { 3: 12, 6: 9, 11: 5 },
];

const NO_VEDHA_PAIRS = new Set(["0-6", "6-0", "1-3", "3-1", "7-8", "8-7"]);
const TARA_NAMES_EN = ["Janma", "Sampat", "Vipat", "Kshema", "Pratyari", "Sadhaka", "Vadha", "Mitra", "Param Mitra"];
const TARA_NAMES_HI = ["जन्म", "संपत", "विपत", "क्षेम", "प्रत्यरि", "साधक", "वध", "मित्र", "परम मित्र"];
const TARA_VERDICT: ("mixed" | "good" | "bad")[] = ["mixed", "good", "bad", "good", "bad", "good", "bad", "good", "good"];

export function computePersonalGocharAnalysis(params: {
  moonSignIndex: number;
  moonNakshatraIndex: number;
  lagnaSignIndex: number | null;
  ashtakavarga?: AshtakavargaSummary;
  sky: GocharSkySnapshot;
}): PersonalGocharReport {
  const { moonSignIndex, moonNakshatraIndex, lagnaSignIndex, ashtakavarga, sky } = params;
  const houseFromMoon = sky.planets.map((p) => ((p.signIndex - moonSignIndex + 12) % 12) + 1);

  const rows: GocharRow[] = sky.planets.map((p, i) => {
    const h = houseFromMoon[i]!;
    const good = G_GOOD[i]!.includes(h);
    const vedhaMap = G_VEDHA[i]!;
    let blockerIdx: number | null = null;

    if (good && vedhaMap[h]) {
      houseFromMoon.forEach((otherH, j) => {
        if (j !== i && !NO_VEDHA_PAIRS.has(`${i}-${j}`) && otherH === vedhaMap[h]) blockerIdx = j;
      });
    } else if (!good) {
      for (const [ghStr, vh] of Object.entries(vedhaMap)) {
        if (vh === h) {
          houseFromMoon.forEach((otherH, j) => {
            if (j !== i && !NO_VEDHA_PAIRS.has(`${i}-${j}`) && otherH === Number(ghStr)) blockerIdx = j;
          });
        }
      }
    }

    const verdict: GocharRow["verdict"] = good
      ? blockerIdx != null
        ? "blocked"
        : "good"
      : blockerIdx != null
      ? "eased"
      : "hard";

    const bavRow = ashtakavarga?.bav.find((b) => b.planet === p.key);
    const bavBindus = bavRow ? (bavRow.points[p.signIndex] ?? null) : null;
    const ing = sky.nextIngress[i];

    const summaryEn = `${verdict === "good" || verdict === "eased" ? "Supportive" : verdict === "blocked" ? "Mixed" : "Mindful"} (${h}th from Moon)${bavBindus != null ? ` · ${bavBindus} bindus` : ""}`;
    const summaryHi = `${verdict === "good" || verdict === "eased" ? "शुभ गोचर" : verdict === "blocked" ? "वेध प्रभावित" : "सावधानी"} (चंद्र से ${h}वाँ)${bavBindus != null ? ` · ${bavBindus} बिंदु` : ""}`;

    return {
      planetIndex: i,
      planetKey: p.key,
      planetNameEn: p.nameEn,
      planetNameHi: p.nameHi,
      retrograde: p.retrograde,
      signIndex: p.signIndex,
      signNameEn: p.signNameEn,
      signNameHi: p.signNameHi,
      dms: p.dms,
      nakshatraNameEn: p.nakshatraNameEn,
      nakshatraNameHi: p.nakshatraNameHi,
      pada: p.pada,
      fromMoonHouse: h,
      fromLagnaHouse: lagnaSignIndex != null ? ((p.signIndex - lagnaSignIndex + 12) % 12) + 1 : null,
      verdict,
      vedhaPlanetEn: blockerIdx != null ? sky.planets[blockerIdx]!.nameEn : undefined,
      vedhaPlanetHi: blockerIdx != null ? sky.planets[blockerIdx]!.nameHi : undefined,
      bavBindus,
      summaryEn,
      summaryHi,
      nextIngressDate: ing?.date,
      nextIngressSignEn: ing ? rashiShortEn(ing.nextSignIndex) : undefined,
      nextIngressSignHi: ing ? RASHIS[ing.nextSignIndex]!.hi : undefined,
    };
  });

  const transitMoonNak = sky.planets[1]!.nakshatraIndex;
  const dist = (transitMoonNak - moonNakshatraIndex + 27) % 27;
  const taraIdx = dist % 9;

  const chandraHouse = houseFromMoon[1]!;
  const chandraVerdict: "good" | "mixed" | "bad" = [1, 3, 6, 7, 10, 11].includes(chandraHouse)
    ? "good"
    : [4, 8, 12].includes(chandraHouse)
    ? "bad"
    : "mixed";

  const shaniHouse = houseFromMoon[6]!;
  let shaniEn = "No Sade Sati or Dhaiya";
  let shaniHi = "साढ़ेसाती या ढैय्या नहीं";
  let shaniV: "good" | "mixed" | "bad" = G_GOOD[6]!.includes(shaniHouse) ? "good" : "mixed";
  if ([12, 1, 2].includes(shaniHouse)) {
    shaniEn = `Sade Sati Active (${shaniHouse === 12 ? "Rising" : shaniHouse === 1 ? "Peak" : "Setting"})`;
    shaniHi = `साढ़ेसाती (${shaniHouse === 12 ? "उदय" : shaniHouse === 1 ? "शिखर" : "अस्त"} चरण)`;
    shaniV = "bad";
  } else if (shaniHouse === 4) {
    shaniEn = "Kantak Shani Dhaiya (4th)";
    shaniHi = "कंटक ढैय्या (4था भाव)";
    shaniV = "bad";
  } else if (shaniHouse === 8) {
    shaniEn = "Ashtama Dhaiya (8th)";
    shaniHi = "अष्टम ढैय्या (8वाँ भाव)";
    shaniV = "bad";
  }

  return {
    skyDate: sky.date,
    skyTime: sky.time,
    taraBal: {
      count: dist + 1,
      nameEn: TARA_NAMES_EN[taraIdx]!,
      nameHi: TARA_NAMES_HI[taraIdx]!,
      verdict: TARA_VERDICT[taraIdx]!,
    },
    chandraBal: { house: chandraHouse, verdict: chandraVerdict },
    shaniTransit: { statusEn: shaniEn, statusHi: shaniHi, verdict: shaniV },
    rows,
  };
}

function suryaBalForHouse(h: number): "good" | "puja" | "bad" {
  if ([3, 6, 10, 11].includes(h)) return "good";
  if ([4, 8, 12].includes(h)) return "bad";
  return "puja";
}

function guruBalForHouse(h: number): "good" | "puja" | "bad" {
  if ([2, 5, 7, 9, 11].includes(h)) return "good";
  if ([4, 8, 12].includes(h)) return "bad";
  return "puja";
}

const VIVAH_BARS = [
  { key: "kharmas", en: "Kharmas", hi: "खरमास" },
  { key: "chaturmas", en: "Chaturmas", hi: "चातुर्मास" },
  { key: "adhikMaas", en: "Adhik Maas", hi: "अधिक मास" },
  { key: "guruAsta", en: "Guru Asta", hi: "गुरु अस्त" },
  { key: "shukraAsta", en: "Shukra Asta", hi: "शुक्र अस्त" },
] as const;

/**
 * Fortnight by fortnight, with every day checked: a bar that starts or ends inside a fortnight is shown with its dates.
 * A fortnight is "stop" only when no day in it is free.
 */
export function computeVivahMuhuratWindows(
  groomMoonSign: number | null,
  brideMoonSign: number | null,
  monthsAhead = 24,
  from: string = nowIstDateTime().date
): VivahWindowRow[] {
  const startMs = Date.parse(`${from}T00:00:00Z`);
  const iso = (ms: number) => new Date(ms).toISOString().slice(0, 10);
  const dm = (date: string) => `${date.slice(8)}-${date.slice(5, 7)}`;
  const rows: VivahWindowRow[] = [];
  const totalWindows = Math.round((monthsAhead * 30.4) / 15);

  for (let i = 0; i < totalWindows; i++) {
    const winStartMs = startMs + i * 15 * 86400000;
    const dates = Array.from({ length: 15 }, (_, d) => iso(winStartMs + d * 86400000));
    const days = dates.map((date) => muhuratDay(date, "lahiri"));
    const mid = days[7]!;

    const restrictionsEn: string[] = [];
    const restrictionsHi: string[] = [];
    for (const bar of VIVAH_BARS) {
      const hit = dates.filter((_, d) => days[d]![bar.key]);
      if (!hit.length) continue;
      const fromStart = hit[0] === dates[0];
      const toEnd = hit[hit.length - 1] === dates[14];
      const span =
        hit.length === 15
          ? null
          : fromStart
            ? { en: `till ${dm(hit[hit.length - 1]!)}`, hi: `${dm(hit[hit.length - 1]!)} तक` }
            : toEnd
              ? { en: `from ${dm(hit[0]!)}`, hi: `${dm(hit[0]!)} से` }
              : { en: `${dm(hit[0]!)} to ${dm(hit[hit.length - 1]!)}`, hi: `${dm(hit[0]!)} से ${dm(hit[hit.length - 1]!)}` };
      restrictionsEn.push(span ? `${bar.en} (${span.en})` : bar.en);
      restrictionsHi.push(span ? `${bar.hi} (${span.hi})` : bar.hi);
    }
    const freeDays = days.filter((day) => VIVAH_BARS.every((bar) => !day[bar.key])).length;

    const suryaBal =
      groomMoonSign != null ? suryaBalForHouse(((mid.sunSignIndex - groomMoonSign + 12) % 12) + 1) : undefined;
    const guruBal =
      brideMoonSign != null ? guruBalForHouse(((mid.jupSignIndex - brideMoonSign + 12) % 12) + 1) : undefined;

    const bals = [suryaBal, guruBal].filter(Boolean);
    let verdict: VivahWindowRow["verdict"] = "madhyam";
    if (freeDays === 0) verdict = "stop";
    else if (bals.includes("bad")) verdict = "weak";
    else if (freeDays === 15 && bals.every((b) => b === "good")) verdict = "shubh";

    rows.push({
      startDate: dates[0]!,
      endDate: dates[14]!,
      sunSignIndex: mid.sunSignIndex,
      sunSignEn: rashiShortEn(mid.sunSignIndex),
      sunSignHi: RASHIS[mid.sunSignIndex]!.hi,
      jupSignIndex: mid.jupSignIndex,
      jupSignEn: rashiShortEn(mid.jupSignIndex),
      jupSignHi: RASHIS[mid.jupSignIndex]!.hi,
      suryaBal,
      guruBal,
      restrictionsEn,
      restrictionsHi,
      verdict,
      isCurrent: i === 0,
    });
  }

  return rows;
}

/**
 * Janma Paya from the Nakshatra: Revati, Ashwini and Bharani are gold; Krittika to Mrigashira iron; Ardra to Anuradha
 * silver; Jyeshtha to Uttara Bhadrapada copper.
 */
export function nakshatraPayaKey(nakshatraIndex: number): "swarna" | "rajat" | "tamra" | "lauha" {
  if (nakshatraIndex === 26 || nakshatraIndex <= 1) return "swarna";
  if (nakshatraIndex <= 4) return "lauha";
  return nakshatraIndex <= 16 ? "rajat" : "tamra";
}

// ==========================================
// MAIN ORCHESTRATORS
// ==========================================
export function computeCompletePersonReport(
  input: ExtendedKundliInput,
  sharedGocharSky?: GocharSkySnapshot
): FullPersonKundliReport {
  const ayanamsa = input.ayanamsa ?? "lahiri";
  const rahuMode = input.rahuMode ?? "true";
  const dob = input.dob && /^\d{4}-\d{2}-\d{2}$/.test(input.dob) ? input.dob : "1995-05-15";
  const time = input.time && /^\d{2}:\d{2}(:\d{2})?$/.test(input.time) ? input.time : "10:30";
  const timeUnknown = Boolean(input.timeUnknown || input.mode !== "birth");
  const lat = input.lat ?? 28.6139;
  const lng = input.lng ?? 77.209;
  const tzName = resolveKundliTzName({ tzName: input.tzName, place: input.place, lat, lng, tzOffsetHours: input.tzOffsetHours });
  const tz = resolveHistoricalTzOffsetHours({
    dob,
    time,
    timeUnknown,
    tzName,
    place: input.place,
    lat,
    lng,
    tzOffsetHours: input.tzOffsetHours,
  });

  const baseSummary = computePersonChart({ ...input, tzName, tzOffsetHours: tz });

  const ephem = computePlanetaryState({
    dob,
    time,
    timeUnknown,
    lat,
    lng,
    tzOffsetHours: tz,
    tzName,
    place: input.place,
    ayanamsa,
    rahuMode,
  });

  if (input.mode !== "birth") {
    const nakSpan = 360 / 27;
    const pada = baseSummary.charan;
    const effectiveMoonLon = baseSummary.nakshatra.index * nakSpan + (pada - 0.5) * (nakSpan / 4);
    const mSign = baseSummary.rashi.index;
    const mInfo = NAKSHATRAS[baseSummary.nakshatra.index]!;
    ephem.planets[1] = {
      ...ephem.planets[1]!,
      siderealLon: effectiveMoonLon,
      signIndex: mSign,
      signNameEn: rashiShortEn(mSign),
      signNameHi: RASHIS[mSign]!.hi,
      degreeInSign: effectiveMoonLon % 30,
      nakshatraIndex: baseSummary.nakshatra.index,
      nakshatraNameEn: mInfo.en,
      nakshatraNameHi: mInfo.hi,
      pada,
      nakshatraLord: mInfo.lord,
    };
  }

  // No birth time means no Ascendant. A noon Lagna would be invented, so every house is counted from the Moon instead
  // (Chandra Lagna), in the charts, the Dashas, Ashtakavarga and the readings alike.
  if (input.mode === "birth" && timeUnknown) {
    const moon = ephem.planets[1]!;
    ephem.lagnaSignIndex = moon.signIndex;
    ephem.lagnaSiderealLon = moon.siderealLon;
    ephem.lagnaDms = moon.dms;
    ephem.planets = ephem.planets.map((p) => {
      const house = ((p.signIndex - moon.signIndex + 12) % 12) + 1;
      return { ...p, house, chalitHouse: house };
    });
    ephem.chalit = { ...ephem.chalit, shiftedPlanets: [] };
  }

  const moonP = ephem.planets[1]!;
  const moonSignIndex = input.mode === "birth" && ayanamsa === "raman" ? moonP.signIndex : baseSummary.rashi.index;
  const moonNakIndex = input.mode === "birth" && ayanamsa === "raman" ? moonP.nakshatraIndex : baseSummary.nakshatra.index;
  const moonPada = input.mode === "birth" && ayanamsa === "raman" ? moonP.pada : baseSummary.charan;
  const nakObj = NAKSHATRAS[moonNakIndex]!;
  const rashiObj = RASHIS[moonSignIndex]!;
  const rashiLord = RASHI_LORDS[moonSignIndex]!;

  const panchang = computePanchang({
    dob,
    time,
    timeUnknown,
    lat,
    lng,
    tzOffsetHours: tz,
    sunSiderealLon: ephem.planets[0]!.siderealLon,
    moonSiderealLon: moonP.siderealLon,
  });

  const moonHouse = ((moonSignIndex - ephem.lagnaSignIndex + 12) % 12) + 1;
  // Classical Janma Paya: Moon's house from Lagna when birth time is known; fallback Nakshatra Paya otherwise
  const payaIdx: [string, string] =
    input.mode === "birth" && !timeUnknown
      ? [1, 6, 11].includes(moonHouse)
        ? ["Gold (Swarna)", "स्वर्ण (सोना)"]
        : [2, 5, 9].includes(moonHouse)
          ? ["Silver (Rajat)", "रजत (चांदी)"]
          : [3, 7, 10].includes(moonHouse)
            ? ["Copper (Tamra)", "ताम्र (तांबा)"]
            : ["Iron (Loha)", "लोहा"]
      : (
          {
            swarna: ["Gold (Swarna)", "स्वर्ण (सोना)"],
            rajat: ["Silver (Rajat)", "रजत (चांदी)"],
            tamra: ["Copper (Tamra)", "ताम्र (तांबा)"],
            lauha: ["Iron (Loha)", "लोहा"],
          } as const satisfies Record<string, readonly [string, string]>
        )[nakshatraPayaKey(moonNakIndex)] as [string, string];

  const vashyaInfo = resolveVashyaCategory(moonSignIndex, {
    degInSign: moonP.degreeInSign,
    nakshatraIndex: moonNakIndex,
    pada: moonPada,
  });

  const rajju = getRajjuForNak(moonNakIndex);
  const lagnaLord = RASHI_LORDS[ephem.lagnaSignIndex]!;
  const lagnaRashi = RASHIS[ephem.lagnaSignIndex]!;

  const avakahada: AvakahadaDetails = {
    rashiEn: rashiShortEn(moonSignIndex),
    rashiHi: rashiObj.hi,
    rashiIndex: moonSignIndex,
    rashiLordEn: rashiLord,
    rashiLordHi: PLANET_HINDI_MAP[rashiLord],
    nakshatraEn: nakObj.en,
    nakshatraHi: nakObj.hi,
    nakshatraIndex: moonNakIndex,
    pada: moonPada,
    nakshatraLord: nakObj.lord,
    varnaEn: VARNA_BY_SIGN[moonSignIndex % 4]![0],
    varnaHi: VARNA_BY_SIGN[moonSignIndex % 4]![1],
    vashyaEn: vashyaInfo.en,
    vashyaHi: vashyaInfo.hi,
    yoniEn: yoniLabel(nakObj.yoni),
    ganaEn: ganaLabel(nakObj.gana),
    nadiEn: nadiLabel(nakObj.nadi),
    tatvaEn: TATVA_BY_SIGN[moonSignIndex % 4]![0],
    tatvaHi: TATVA_BY_SIGN[moonSignIndex % 4]![1],
    payaEn: payaIdx[0]!,
    payaHi: payaIdx[1]!,
    rajjuEn: rajju.en,
    rajjuHi: rajju.hi,
    syllables: [...nakObj.syllables],
    luckyGemEn: GEMS_BY_LORD[lagnaLord][0],
    luckyGemHi: GEMS_BY_LORD[lagnaLord][1],
    ishtaDevataEn: ISHTA_BY_LORD[lagnaLord][0],
    ishtaDevataHi: ISHTA_BY_LORD[lagnaLord][1],
  };

  const vargas = computeAllVargas(ephem.lagnaSiderealLon, ephem.planets);
  const vimshottari = buildVimshottariDashas(dob, moonP.siderealLon);
  const yogini = buildYoginiDashas(dob, moonP.siderealLon);
  const charaDasha = buildCharaDashas(dob, ephem.lagnaSignIndex, ephem.planets);
  if (timeUnknown) {
    charaDasha.directionEn = charaDasha.directionEn.replace("from Lagna", "from Moon sign");
  }
  const ashtakavarga = computeAshtakavarga(ephem.lagnaSignIndex, ephem.planets);
  const grahaMaitri = computeGrahaMaitri(ephem.planets);
  const sadeSati = computeSadeSatiAndDhaiya(dob, moonSignIndex, ayanamsa);

  const marsP = ephem.planets[2]!;
  const jupP = ephem.planets[4]!;
  const venP = ephem.planets[5]!;
  const sunP = ephem.planets[0]!;
  const mercP = ephem.planets[3]!;
  const satP = ephem.planets[6]!;
  const rahuP = ephem.planets[7]!;
  const ketuP = ephem.planets[8]!;

  const detailedManglik = evaluateDetailedManglik({
    dob,
    timeUnknown,
    lagnaSign: ephem.lagnaSignIndex,
    moonSign: moonSignIndex,
    venusSign: venP.signIndex,
    marsSign: marsP.signIndex,
    jupiterSign: jupP.signIndex,
    marsHouseLagna: marsP.house,
  });
  // With only a star or a name, Mars sits on a placeholder date: say the check was not made.
  const manglik: ManglikDetailed =
    input.mode === "birth"
      ? detailedManglik
      : {
          ...detailedManglik,
          level: "none",
          labelEn: "Needs birth date & time",
          labelHi: "जन्म तिथि व समय आवश्यक",
          isManglik: false,
          cancelled: false,
          summaryEn: "Manglik status is read from Mars in the birth chart, which needs the birth date, time and place.",
          summaryHi: "मांगलिक स्थिति जन्म कुंडली के मंगल से देखी जाती है, जिसके लिए जन्म तिथि, समय व स्थान चाहिए।",
          exceptionsEn: [],
          exceptionsHi: [],
          remediesEn: [],
          remediesHi: [],
        };

  const jupFromMoon = ((jupP.signIndex - moonSignIndex + 12) % 12) + 1;
  const gajakesari = [1, 4, 7, 10].includes(jupFromMoon);
  const budhaditya = sunP.signIndex === mercP.signIndex;
  const chandraMangala = moonP.signIndex === marsP.signIndex || ((marsP.signIndex - moonSignIndex + 12) % 12) + 1 === 7;
  const panchaMaha = [
    { key: "Jupiter", name: "Hamsa Yoga", nameHi: "हंस महापुरुष योग", p: jupP },
    { key: "Venus", name: "Malavya Yoga", nameHi: "मालव्य महापुरुष योग", p: venP },
    { key: "Mars", name: "Ruchaka Yoga", nameHi: "रुचक महापुरुष योग", p: marsP },
    { key: "Mercury", name: "Bhadra Yoga", nameHi: "भद्र महापुरुष योग", p: mercP },
    { key: "Saturn", name: "Shasha Yoga", nameHi: "शश महापुरुष योग", p: satP },
  ].filter((x) => !timeUnknown && [1, 4, 7, 10].includes(x.p.house) && ["Exalted", "Own sign"].includes(x.p.dignityEn));

  const arcSpan = (a: number, b: number) => (b - a + 360) % 360;
  const rToK = arcSpan(rahuP.siderealLon, ketuP.siderealLon);
  const allInsideRK = ephem.planets.slice(0, 7).every((pl) => arcSpan(rahuP.siderealLon, pl.siderealLon) < rToK);
  const allInsideKR = ephem.planets.slice(0, 7).every((pl) => arcSpan(ketuP.siderealLon, pl.siderealLon) < (360 - rToK));
  const kaalSarp = allInsideRK || allInsideKR;

  const yogas: YogaDetection[] = [
    {
      nameEn: "Gajakesari Yoga",
      nameHi: "गजकेसरी योग",
      present: gajakesari,
      category: "benefic",
      summaryEn: gajakesari
        ? "Jupiter occupies a Kendra (1/4/7/10) from the Moon, fostering wisdom, reputation & family stability."
        : "Jupiter sits outside Kendra from Moon — balanced independent growth.",
      summaryHi: gajakesari
        ? "चंद्र से केंद्र भाव में गुरु स्थित हैं — सम्मान, बुद्धि और पारिवारिक समृद्धि का शुभ योग।"
        : "सामान्य चंद्र-गुरु स्थिति।",
    },
    {
      nameEn: "Budhaditya Yoga",
      nameHi: "बुधादित्य योग",
      present: budhaditya,
      category: "benefic",
      summaryEn: budhaditya
        ? "Sun and Mercury share a sign, sharpening analytical eloquence and administrative skills."
        : "Sun and Mercury occupy separate signs — thoughtful, deliberate communication style.",
      summaryHi: budhaditya
        ? "सूर्य-बुध युति से बौद्धिक कौशल, वाक्पटुता व नेतृत्व गुण प्रबल।"
        : "सूर्य व बुध अलग राशियों में हैं।",
    },
    {
      nameEn: "Chandra-Mangala Yoga",
      nameHi: "चंद्र-मंगल योग",
      present: chandraMangala,
      category: "benefic",
      summaryEn: chandraMangala
        ? "Moon & Mars align on an axis supporting enterprise, decisiveness and financial drive."
        : "Calm emotional pacing independent of Mars ambition.",
      summaryHi: chandraMangala
        ? "चंद्र और मंगल के योग से आर्थिक उद्यम और दृढ़ निश्चय शक्ति प्रबल।"
        : "संतुलित भावनात्मक प्रकृति।",
    },
    ...panchaMaha.map((m) => ({
      nameEn: m.name,
      nameHi: m.nameHi,
      present: true,
      category: "benefic" as const,
      summaryEn: `${m.p.nameEn} occupies Kendra House ${m.p.house} in ${m.p.dignityEn} (${m.p.signNameEn}), forming a classical Mahapurusha Yoga.`,
      summaryHi: `${m.p.nameHi} केंद्र भाव ${m.p.house} में ${m.p.dignityHi} होकर पंचमहापुरुष योग निर्मित कर रहा है।`,
    })),
    {
      nameEn: "Kaal Sarp Alignment",
      nameHi: "कालसर्प योग",
      present: kaalSarp,
      category: "dosha",
      summaryEn: kaalSarp
        ? "All 7 planets fall cleanly between the Rahu–Ketu nodal axis, amplifying career drive when channelled consciously."
        : "Planets span both sides of Rahu–Ketu — zero Kaal Sarp present.",
      summaryHi: kaalSarp
        ? "सभी सात ग्रह राहु-केतु अक्ष के एक ओर हैं — निरंतर परिश्रम व आध्यात्मिक उन्नति से बड़ी सफलता।"
        : "कालसर्प दोष नहीं है।",
    },
  ];

  const activeMd = vimshottari.periods.find((p) => p.isCurrent);
  const d9LagnaIdx = vargas.find((v) => v.code === "D9")!.lagnaSignIndex;
  const predictions: PredictionCard[] = [
    {
      titleEn: timeUnknown ? "Personality & Moon Sign Foundation" : "Personality & Lagna Foundation",
      titleHi: timeUnknown ? "व्यक्तित्व एवं चंद्र राशि आधार" : "व्यक्तित्व एवं लग्न आधार",
      tone: "favorable",
      textEn: `${rashiShortEn(ephem.lagnaSignIndex)} ${timeUnknown ? "Moon sign" : "Ascendant"} guided by ${lagnaLord} blends dignified family values with steady pragmatism. Moon in ${nakObj.en} (${ganaLabel(nakObj.gana)} Gana) brings innate warmth in close relationships.`,
      textHi: `${lagnaRashi.hi} ${timeUnknown ? "राशि" : "लग्न"} और ${nakObj.hi} नक्षत्र के प्रभाव से व्यवहारिक समझ, पारिवारिक मर्यादा व संतुलित निर्णय क्षमता प्राप्त होती है।`,
    },
    {
      titleEn: "Career & Financial Growth",
      titleHi: "करियर एवं आर्थिक उन्नति",
      tone: panchaMaha.length > 0 || budhaditya ? "favorable" : "balanced",
      textEn: `${budhaditya ? "Budhaditya conjunction enriches intellect and leadership. " : ""}Currently in ${activeMd?.lord ?? nakObj.lord} Mahadasha; House 10 & D10 Dashamsha favour structured professional ascent and asset building.`,
      textHi: `वर्तमान ${activeMd ? PLANET_HINDI_MAP[activeMd.lord as PlanetKey] ?? activeMd.lord : PLANET_HINDI_MAP[nakObj.lord as PlanetKey] ?? nakObj.lord} महादशा और दशमांश कुंडली कर्मक्षेत्र में स्थिर प्रगति व धन संचय के शुभ संकेत देते हैं।`,
    },
    {
      titleEn: "Marriage & Partner Harmony",
      titleHi: "वैवाहिक सुख एवं जीवनसाथी",
      tone: manglik.isManglik ? "mindful" : "favorable",
      textEn: `Venus in ${venP.signNameEn} (${venP.dignityEn}) and ${timeUnknown ? "Chandra Navamsa" : "D9 Navamsa Lagna"} ${rashiShortEn(d9LagnaIdx)} support mutual respect in marriage. ${manglik.isManglik ? "Review Manglik parity & Parashari cancellations comfortably." : "Clear Kuja profile helps smooth partner matching."}`,
      textHi: `शुक्र (${venP.signNameHi}) और नवांश कुंडली वैवाहिक जीवन में आपसी सम्मान, विश्वास और पारिवारिक सामंजस्य का संकेत देती है।`,
    },
  ];

  const sky = sharedGocharSky ?? computeGocharSky(undefined, ayanamsa, rahuMode);
  const personalGochar = computePersonalGocharAnalysis({
    moonSignIndex,
    moonNakshatraIndex: moonNakIndex,
    lagnaSignIndex: timeUnknown ? null : ephem.lagnaSignIndex,
    // Bindus need a real birth chart; with only a Nakshatra or a name the planets here are placeholders.
    ashtakavarga: input.mode === "birth" ? ashtakavarga : undefined,
    sky,
  });

  const isMale = input.gender === "male";
  const vivahWindows = computeVivahMuhuratWindows(
    isMale ? moonSignIndex : null,
    isMale ? null : moonSignIndex,
    24
  );

  const sudarshan = computeSudarshanChakra({
    planets: ephem.planets,
    lagnaSignIndex: ephem.lagnaSignIndex,
    moonSignIndex,
    sunSignIndex: ephem.planets[0]!.signIndex,
  });
  const westernAspects = computeWesternAspects(ephem.planets);

  return {
    baseSummary,
    name: input.name || "Member",
    mode: input.mode,
    dob,
    time,
    timeUnknown,
    moonDoubt: baseSummary.moonDoubt,
    place: input.place || "New Delhi, India",
    lat,
    lng,
    tzOffsetHours: tz,
    ayanamsa,
    ayanamsaDms: ephem.ayanamsaDms,
    rahuMode,
    lagnaSignIndex: ephem.lagnaSignIndex,
    lagnaSignEn: rashiShortEn(ephem.lagnaSignIndex),
    lagnaSignHi: lagnaRashi.hi,
    lagnaDms: ephem.lagnaDms,
    avakahada,
    panchang,
    planets: ephem.planets,
    vargas,
    chalit: ephem.chalit,
    vimshottari,
    yogini,
    charaDasha,
    ashtakavarga,
    grahaMaitri,
    sadeSati,
    manglik,
    yogas,
    predictions,
    gocharSky: sky,
    personalGochar,
    vivahWindows,
    sudarshan,
    westernAspects,
  };
}

export function calculateCompleteMatchReport(
  groomInput: ExtendedKundliInput,
  brideInput: ExtendedKundliInput,
  lang: "en" | "hi" = "en"
): FullKundliMatchReport {
  const ayanamsa = groomInput.ayanamsa ?? brideInput.ayanamsa ?? "lahiri";
  const rahuMode = groomInput.rahuMode ?? brideInput.rahuMode ?? "true";
  const sharedSky = computeGocharSky(undefined, ayanamsa, rahuMode);

  const groom = computeCompletePersonReport({ ...groomInput, ayanamsa, rahuMode, gender: "male" }, sharedSky);
  const bride = computeCompletePersonReport({ ...brideInput, ayanamsa, rahuMode, gender: "female" }, sharedSky);

  const effectiveGroom: KundliPersonInput = { ...groomInput, ayanamsa, rahuMode };
  const effectiveBride: KundliPersonInput = { ...brideInput, ayanamsa, rahuMode };

  const baseMatch = calculateAshtakootMatch(effectiveGroom, effectiveBride, lang);
  const porutham = compute10Porutham(
    groom.avakahada.nakshatraIndex,
    groom.avakahada.rashiIndex,
    bride.avakahada.nakshatraIndex,
    bride.avakahada.rashiIndex
  );

  const mutualManglik = groom.manglik.isManglik && bride.manglik.isManglik;
  const anyManglik = groom.manglik.level !== "none" || bride.manglik.level !== "none";
  const bothUnknownTime = groom.timeUnknown || bride.timeUnknown;
  const manglikMatchOk =
    bothUnknownTime
      ? true
      : mutualManglik || (!groom.manglik.isManglik && !bride.manglik.isManglik);

  const doshaCards: ExtendedDoshaAnalysisCard[] = [
    {
      key: "nadi",
      nameEn: "Nadi Dosha",
      nameHi: "नाड़ी दोष",
      assessed: true,
      present: baseMatch.doshaSummary.nadiDosha,
      cancelled: baseMatch.doshaSummary.nadiCancelled,
      severity: baseMatch.doshaSummary.nadiDosha && !baseMatch.doshaSummary.nadiCancelled ? "high" : "clear",
      summaryEn: !baseMatch.doshaSummary.nadiDosha
        ? "Distinct Adi/Madhya/Antya Nadi — traditionally very auspicious for the marriage."
        : baseMatch.doshaSummary.nadiCancelled
        ? "Same Nadi scores 0/8 base points, but Nadi Dosha is cancelled by classical Rashi/Nakshatra/Pada exception."
        : "Same Nadi (0/8 points). Traditionally consult elders for Nadi Nivaran puja & health alignment.",
      summaryHi: !baseMatch.doshaSummary.nadiDosha
        ? "भिन्न नाड़ी — परंपरा में विवाह के लिए अत्यंत शुभ।"
        : baseMatch.doshaSummary.nadiCancelled
        ? "समान नाड़ी से मूल अंक 0/8 हैं, परंतु राशि/नक्षत्र/चरण भेद से नाड़ी दोष परिहार प्राप्त है।"
        : "समान नाड़ी दोष उपस्थित — स्वास्थ्य जांच व महामृत्युंजय/नाड़ी निवारण पूजा लाभकारी।",
      pariharaEn: baseMatch.doshaSummary.nadiCancelled ? ["Cancelled by different Nakshatra, Rashi, or Pada."] : [],
      pariharaHi: baseMatch.doshaSummary.nadiCancelled ? ["नक्षत्र/राशि/चरण भेद से नाड़ी दोष परिहार।"] : [],
      remediesEn:
        baseMatch.doshaSummary.nadiDosha && !baseMatch.doshaSummary.nadiCancelled
          ? ["Maha Mrityunjaya Mantra Jaap before marriage", "Swarna Nadi Daan / Anna Daan as advised by Pandit Ji", "Medical compatibility & Thalassemia screening alongside Vedic peace rituals"]
          : [],
      remediesHi:
        baseMatch.doshaSummary.nadiDosha && !baseMatch.doshaSummary.nadiCancelled
          ? ["विवाह से पूर्व महामृत्युंजय मंत्र जाप", "पंडित जी के निर्देशानुसार स्वर्ण नाड़ी व अन्न दान", "वैदिक शांति के साथ आधुनिक स्वास्थ्य परीक्षण"]
          : [],
    },
    {
      key: "bhakoot",
      nameEn: "Bhakoot Dosha (Rashi Axis)",
      nameHi: "भकूट दोष",
      assessed: true,
      present: baseMatch.doshaSummary.bhakootDosha,
      cancelled: baseMatch.doshaSummary.bhakootCancelled,
      severity: baseMatch.doshaSummary.bhakootDosha && !baseMatch.doshaSummary.bhakootCancelled ? "moderate" : "clear",
      summaryEn: !baseMatch.doshaSummary.bhakootDosha
        ? "Clean Moon-sign distance (7/7 points) supporting financial cadence & emotional understanding."
        : baseMatch.doshaSummary.bhakootCancelled
        ? "Bhakoot axis (2-12, 5-9 or 6-8) gives 0/7 points, but Dosha is cancelled because Rashi lords are mutual friends (Mitra Graha) or shared lord."
        : "Bhakoot distance (2-12, 5-9 or 6-8) scores 0/7. Mutual financial expectations should be discussed calmly.",
      summaryHi: !baseMatch.doshaSummary.bhakootDosha
        ? "शुभ राशि अंतर (7/7 अंक) — आर्थिक व भावनात्मक स्थिरता।"
        : baseMatch.doshaSummary.bhakootCancelled
        ? "भकूट अंतर (2-12, 5-9 या 6-8) के कारण मूल अंक 0/7 हैं, परंतु राशि स्वामियों की मैत्री से भकूट दोष पूर्णतः निरस्त होता है।"
        : "भकूट दोष (0/7) — पारिवारिक संवाद व आर्थिक योजना में स्पष्टता रखें।",
      pariharaEn: baseMatch.doshaSummary.bhakootCancelled ? ["Cancelled by friendly Moon sign lords (Graha Maitri)."] : [],
      pariharaHi: baseMatch.doshaSummary.bhakootCancelled ? ["ग्रह मैत्री (राशि स्वामियों की मित्रता) से दोष निरस्त।"] : [],
      remediesEn:
        baseMatch.doshaSummary.bhakootDosha && !baseMatch.doshaSummary.bhakootCancelled
          ? ["Chandra & Navagraha Shanti prior to engagement", "Gauri Shankar Puja by both families"]
          : [],
      remediesHi:
        baseMatch.doshaSummary.bhakootDosha && !baseMatch.doshaSummary.bhakootCancelled
          ? ["नवग्रह एवं चंद्र शांति पूजा", "गौरी शंकर पूजन"]
          : [],
    },
    {
      key: "manglik",
      nameEn: "Manglik (Kuja) Parity",
      nameHi: "मांगलिक संतुलन",
      assessed: !bothUnknownTime,
      present: !bothUnknownTime && anyManglik,
      cancelled: !bothUnknownTime && anyManglik && manglikMatchOk,
      severity: manglikMatchOk ? "clear" : "high",
      summaryEn: bothUnknownTime
        ? "Manglik parity was not checked: it needs the birth date, exact time and place of both partners."
        : mutualManglik
        ? "Both Bride & Groom carry active Manglik energy — mutual cancellation applies cleanly!"
        : anyManglik && manglikMatchOk
        ? "Manglik placement(s) present, neutralised by Parashari exceptions for balanced parity."
        : manglikMatchOk
        ? "Both charts align on a clean Non-Manglik footing."
        : `One partner shows uncancelled ${groom.manglik.isManglik ? "Groom" : "Bride"} Manglik energy while the other does not.`,
      summaryHi: bothUnknownTime
        ? "मांगलिक संतुलन नहीं जांचा गया: इसके लिए दोनों की जन्म तिथि, सही समय व स्थान चाहिए।"
        : mutualManglik
        ? "दोनों कुंडलियां मांगलिक हैं — दोष स्वतः निरस्त!"
        : anyManglik && manglikMatchOk
        ? "मांगलिक स्थिति शास्त्रीय परिहार अपवादों द्वारा संतुलित व निरस्त है।"
        : manglikMatchOk
        ? "दोनों कुंडलियां पूर्णतः अमांगलिक एवं संतुलित हैं।"
        : "एक पक्ष मांगलिक और दूसरा अमांगलिक है — परिहार उपाय देखें।",
      pariharaEn: bothUnknownTime
        ? []
        : mutualManglik
        ? ["Mutual Manglik alignment nullifies Mars friction completely."]
        : [...groom.manglik.exceptionsEn, ...bride.manglik.exceptionsEn],
      pariharaHi: bothUnknownTime
        ? []
        : mutualManglik
        ? ["उभय मांगलिक होने से दोष स्वतः समाप्त।"]
        : [...groom.manglik.exceptionsHi, ...bride.manglik.exceptionsHi],
      remediesEn: !manglikMatchOk ? groom.manglik.remediesEn : [],
      remediesHi: !manglikMatchOk ? groom.manglik.remediesHi : [],
    },
  ];

  const strengthsNarrativeEn: { title: string; body: string }[] = [];
  const strengthsNarrativeHi: { title: string; body: string }[] = [];
  const watchoutsNarrativeEn: { title: string; body: string }[] = [];
  const watchoutsNarrativeHi: { title: string; body: string }[] = [];

  for (const k of baseMatch.kootas) {
    const pct = (k.score / k.max) * 100;
    if (pct >= 75) {
      strengthsNarrativeEn.push({ title: `${k.labelEn} (${k.score}/${k.max})`, body: k.note });
      strengthsNarrativeHi.push({ title: `${k.labelHi} (${k.score}/${k.max})`, body: k.noteHi ?? k.note });
    } else if (pct < 45) {
      watchoutsNarrativeEn.push({ title: `${k.labelEn} (${k.score}/${k.max})`, body: k.note });
      watchoutsNarrativeHi.push({ title: `${k.labelHi} (${k.score}/${k.max})`, body: k.noteHi ?? k.note });
    }
  }

  const groomGochar = groom.personalGochar;
  const brideGochar = bride.personalGochar;
  const vivahWindows = computeVivahMuhuratWindows(
    groom.avakahada.rashiIndex,
    bride.avakahada.rashiIndex,
    24
  );

  return {
    baseMatch,
    lang,
    ayanamsa,
    rahuMode,
    groom,
    bride,
    porutham,
    doshaCards,
    strengthsNarrativeEn,
    strengthsNarrativeHi,
    watchoutsNarrativeEn,
    watchoutsNarrativeHi,
    gocharSky: sharedSky,
    groomGochar,
    brideGochar,
    vivahWindows,
  };
}
