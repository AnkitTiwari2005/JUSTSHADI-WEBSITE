import { RASHIS, NAKSHATRAS } from "./tables.ts";
import {
  computeBaladiAvastha,
  computeSunriseSunsetHours,
  formatDms,
  getAyanamsaDeg,
  moonTropicalLon,
  RASHI_LORDS,
  sunHeliocentricEarthPos,
  toJulianDayExact,
  wrapDeg,
  type AyanamsaSystem,
  type PlanetKey,
} from "./ephemeris.ts";
import type { FullPersonKundliReport } from "./advanced.ts";

const DEG2RAD = Math.PI / 180;
const RAD2DEG = 180 / Math.PI;

export interface OuterPlanetRow {
  key: "Uranus" | "Neptune" | "Pluto";
  nameEn: string;
  nameHi: string;
  shortEn: string;
  shortHi: string;
  signIndex: number;
  signNameEn: string;
  signNameHi: string;
  signLord: PlanetKey;
  dms: string;
  nakshatraNameEn: string;
  nakshatraNameHi: string;
  pada: number;
  nakshatraLord: string;
  house: number;
  retrograde: boolean;
  avasthaEn: "Bal" | "Kumar" | "Yuva" | "Vriddha" | "Mrit";
  avasthaHi: string;
}

export interface JaiminiKarakaRow {
  code: string;
  labelEn: string;
  labelHi: string;
  roleEn: string;
  roleHi: string;
  planetKey: PlanetKey;
  signIndex: number;
  signEn: string;
  signHi: string;
  dms: string;
  degreeInSign: number;
}

export interface JaiminiKarakaReport {
  karakas: JaiminiKarakaRow[];
  atmakaraka: JaiminiKarakaRow;
  karakamshaSignIndex: number;
  karakamshaSignEn: string;
  karakamshaSignHi: string;
}

export interface AvakahadaExtras {
  vargaEn: string;
  vargaHi: string;
  yunjaEn: string;
  yunjaHi: string;
  hansakEn: string;
  hansakHi: string;
  rashiPayaEn: string;
  rashiPayaHi: string;
  nakshatraPayaEn: string;
  nakshatraPayaHi: string;
}

export interface DeepPanchangSnapshot {
  countryEn: string;
  countryHi: string;
  genderEn: string;
  genderHi: string;
  stdMeridian: string;
  lmtCorrection: string;
  dstCorrection: string;
  localBirthTime: string;
  standardBirthTime: string;
  equationOfTime: string;
  localSiderealTime: string;
  dayLengthLocal: string;
  dayLengthStandard: string;
  sunriseLocal: string;
  sunriseStandard: string;
  sunsetLocal: string;
  sunsetStandard: string;
  sunAtSunrise: string;
  moonAtSunrise: string;
  sunAtBirth: string;
  moonAtBirth: string;
  tithiAtSunrise: string;
  tithiEnd: string;
  tithiAtBirth: string;
  nakshatraAtSunrise: string;
  nakshatraEnd: string;
  nakshatraAtBirth: string;
  yogaAtSunrise: string;
  yogaEnd: string;
  yogaAtBirth: string;
  karanaAtSunrise: string;
  karanaEnd: string;
  karanaAtBirth: string;
  ayanaEn: string;
  ayanaHi: string;
  golaEn: string;
  golaHi: string;
  rituEn: string;
  rituHi: string;
}

export interface ShubhVicharReport {
  luckyDaysGeneral: { en: string; hi: string };
  luckyDaysCareer: { en: string; hi: string };
  luckyDaysTravel: { en: string; hi: string };
  luckyDaysHealth: { en: string; hi: string };
  avoidDays: { en: string; hi: string };
  luckyColors: { en: string; hi: string };
  avoidColors: { en: string; hi: string };
  luckyNumbers: string;
  avoidNumbers: string;
  gemstone: { en: string; hi: string };
  metal: { en: string; hi: string };
  altStone: { en: string; hi: string };
}

export interface ExtraFaladeshBlock {
  title: { en: string; hi: string };
  text: { en: string; hi: string };
  planet?: PlanetKey;
}

// ==========================================
// 1. OUTER PLANETS (Uranus, Neptune, Pluto)
// Standish/Meeus J2000 Keplerian elements
// ==========================================
interface OuterElements {
  key: "Uranus" | "Neptune" | "Pluto";
  nameEn: string;
  nameHi: string;
  shortEn: string;
  shortHi: string;
  a0: number; a1: number;
  e0: number; e1: number;
  i0: number; i1: number;
  L0: number; L1: number;
  w0: number; w1: number;
  O0: number; O1: number;
}

const OUTER_ELEMENTS: readonly OuterElements[] = [
  {
    key: "Uranus", nameEn: "Uranus", nameHi: "अरुण", shortEn: "Ur", shortHi: "अरु",
    a0: 19.18916464, a1: -0.00196176, e0: 0.04725744, e1: -0.00004397,
    i0: 0.77263783, i1: -0.00242939, L0: 313.23810451, L1: 428.48202785,
    w0: 170.95427630, w1: 0.40805281, O0: 74.01692503, O1: 0.04240589,
  },
  {
    key: "Neptune", nameEn: "Neptune", nameHi: "वरुण", shortEn: "Ne", shortHi: "वरु",
    a0: 30.06992276, a1: 0.00026291, e0: 0.00859048, e1: 0.00005105,
    i0: 1.77004347, i1: 0.00035372, L0: 304.87997031, L1: 218.45945325,
    w0: 44.96476227, w1: -0.32241464, O0: 131.78422574, O1: -0.00508664,
  },
  {
    key: "Pluto", nameEn: "Pluto", nameHi: "यम", shortEn: "Pl", shortHi: "यम",
    a0: 39.48211675, a1: -0.00031596, e0: 0.24882730, e1: 0.00005170,
    i0: 17.14001206, i1: 0.00004818, L0: 238.92903833, L1: 145.20780515,
    w0: 224.06891629, w1: -0.04062942, O0: 110.30393684, O1: -0.01183482,
  },
];

function solveKeplerRad(M: number, e: number): number {
  let E = M + e * Math.sin(M) * (1 + e * Math.cos(M));
  for (let i = 0; i < 6; i++) {
    const f = E - e * Math.sin(E) - M;
    const fp = 1 - e * Math.cos(E);
    E -= f / fp;
  }
  return E;
}

function outerGeocentricTropicalLon(el: OuterElements, d: number): number {
  const T = d / 36525.0;
  const a = el.a0 + el.a1 * T;
  const e = Math.max(0.0001, el.e0 + el.e1 * T);
  const inc = (el.i0 + el.i1 * T) * DEG2RAD;
  const L = el.L0 + el.L1 * T;
  const wbar = el.w0 + el.w1 * T;
  const O = (el.O0 + el.O1 * T) * DEG2RAD;
  const w = (wbar - (el.O0 + el.O1 * T)) * DEG2RAD;
  const M = wrapDeg(L - wbar) * DEG2RAD;

  const E = solveKeplerRad(M, e);
  const xp = a * (Math.cos(E) - e);
  const yp = a * Math.sqrt(1 - e * e) * Math.sin(E);

  const cosO = Math.cos(O), sinO = Math.sin(O);
  const cosw = Math.cos(w), sinw = Math.sin(w);
  const cosi = Math.cos(inc);

  const xh = (cosw * cosO - sinw * sinO * cosi) * xp + (-sinw * cosO - cosw * sinO * cosi) * yp;
  const yh = (cosw * sinO + sinw * cosO * cosi) * xp + (-sinw * sinO + cosw * cosO * cosi) * yp;

  // Rotate ecliptic-of-date Earth into J2000 so it matches Standish J2000 outer planet elements, then precess back.
  const precession = 1.3969713 * T + 0.0003086 * T * T;
  const precRad = precession * DEG2RAD;
  const earth = sunHeliocentricEarthPos(d);
  const cosP = Math.cos(precRad), sinP = Math.sin(precRad);
  const xeJ = earth.xe * cosP + earth.ye * sinP;
  const yeJ = -earth.xe * sinP + earth.ye * cosP;
  return wrapDeg(Math.atan2(yh - yeJ, xh - xeJ) * RAD2DEG + precession);
}

export function computeOuterPlanets(report: FullPersonKundliReport): OuterPlanetRow[] {
  const effTime = report.timeUnknown || !report.time ? "12:00" : report.time;
  const jd = toJulianDayExact(report.dob, effTime, report.tzOffsetHours);
  const d = jd - 2451545.0;
  const ay = getAyanamsaDeg(jd, report.ayanamsa);
  const ayPrev = getAyanamsaDeg(jd - 1, report.ayanamsa);
  const ayNext = getAyanamsaDeg(jd + 1, report.ayanamsa);

  return OUTER_ELEMENTS.map((el) => {
    const sid = wrapDeg(outerGeocentricTropicalLon(el, d) - ay);
    const prev = wrapDeg(outerGeocentricTropicalLon(el, d - 1) - ayPrev);
    const next = wrapDeg(outerGeocentricTropicalLon(el, d + 1) - ayNext);
    let delta = next - prev;
    if (delta > 180) delta -= 360;
    if (delta < -180) delta += 360;
    const signIndex = Math.floor(sid / 30) % 12;
    const nakIdx = Math.floor(sid / (360 / 27)) % 27;
    const nak = NAKSHATRAS[nakIdx]!;
    const pada = (Math.floor((sid % (360 / 27)) / (360 / 108)) % 4) + 1;
    const asc = report.timeUnknown ? report.avakahada.rashiIndex : report.lagnaSignIndex;

    return {
      key: el.key,
      nameEn: el.nameEn,
      nameHi: el.nameHi,
      shortEn: el.shortEn,
      shortHi: el.shortHi,
      signIndex,
      signNameEn: RASHIS[signIndex]!.en.split(" ")[0]!,
      signNameHi: RASHIS[signIndex]!.hi,
      signLord: RASHI_LORDS[signIndex]!,
      dms: formatDms(sid % 30),
      nakshatraNameEn: nak.en,
      nakshatraNameHi: nak.hi,
      pada,
      nakshatraLord: nak.lord,
      house: ((signIndex - asc + 12) % 12) + 1,
      retrograde: delta < 0,
      avasthaEn: computeBaladiAvastha(signIndex, sid % 30).en,
      avasthaHi: computeBaladiAvastha(signIndex, sid % 30).hi,
    };
  });
}

// ==========================================
// 2. JAIMINI CHARA KARAKAS + KARAKAMSHA
// ==========================================
const KARAKA_META: readonly [string, string, string, string, string][] = [
  ["AK", "Atmakaraka", "आत्मकारक", "Self, soul purpose & core path", "स्वयं, आत्मा का उद्देश्य व जीवन दिशा"],
  ["AmK", "Amatyakaraka", "अमात्यकारक", "Career, intellect & guidance", "करियर, बुद्धि व मार्गदर्शन"],
  ["BK", "Bhratrukaraka", "भ्रातृकारक", "Siblings, courage & mentors", "भाई-बहन, साहस व गुरुजन"],
  ["MK", "Matrukaraka", "मातृकारक", "Mother, comfort & property", "माता, सुख-सुविधा व संपत्ति"],
  ["PK", "Putrakaraka", "पुत्रकारक", "Children, creativity & learning", "संतान, रचनात्मकता व शिक्षा"],
  ["GK", "Gnatikaraka", "ज्ञातिकारक", "Rivals, health care & tests", "प्रतिस्पर्धी, स्वास्थ्य व परीक्षा"],
  ["DK", "Darakaraka", "दाराकारक", "Spouse & close partnerships", "जीवनसाथी व मुख्य साझेदारी"],
];

export function computeJaiminiKarakas(report: FullPersonKundliReport): JaiminiKarakaReport {
  const seven = report.planets.slice(0, 7);
  const sorted = [...seven].sort((a, b) => b.degreeInSign - a.degreeInSign);
  const karakas: JaiminiKarakaRow[] = sorted.map((p, idx) => {
    const m = KARAKA_META[idx]!;
    return {
      code: m[0],
      labelEn: m[1],
      labelHi: m[2],
      roleEn: m[3],
      roleHi: m[4],
      planetKey: p.key,
      signIndex: p.signIndex,
      signEn: p.signNameEn,
      signHi: p.signNameHi,
      dms: p.dms,
      degreeInSign: p.degreeInSign,
    };
  });
  const atmakaraka = karakas[0]!;
  const akPlanetIdx = report.planets.findIndex((p) => p.key === atmakaraka.planetKey);
  const d9 = report.vargas.find((v) => v.code === "D9");
  const karakamshaSignIndex = d9 && akPlanetIdx >= 0 ? d9.planetSignIndices[akPlanetIdx] ?? atmakaraka.signIndex : atmakaraka.signIndex;

  return {
    karakas,
    atmakaraka,
    karakamshaSignIndex,
    karakamshaSignEn: RASHIS[karakamshaSignIndex]!.en.split(" ")[0]!,
    karakamshaSignHi: RASHIS[karakamshaSignIndex]!.hi,
  };
}

// ==========================================
// 3. AVAKAHADA EXTRAS (Varga, Yunja, Hansak, Dual Paya)
// ==========================================
const VARGA_BY_NAKSHATRA: readonly [string, string][] = [
  ["Garuda (Eagle)", "गरुड़"], ["Marjar (Cat)", "मार्जार"], ["Mesh (Ram)", "मेष"], ["Sarp (Serpent)", "सर्प"],
  ["Mrig (Deer)", "मृग"], ["Shwan (Dog)", "श्वान"], ["Marjar (Cat)", "मार्जार"], ["Mesh (Ram)", "मेष"],
  ["Marjar (Cat)", "मार्जार"], ["Mushak (Mouse)", "मूषक"], ["Mushak (Mouse)", "मूषक"], ["Gaj (Elephant)", "गज"],
  ["Garuda (Eagle)", "गरुड़"], ["Singh (Lion)", "सिंह"], ["Mesh (Ram)", "मेष"], ["Singh (Lion)", "सिंह"],
  ["Mrig (Deer)", "मृग"], ["Mrig (Deer)", "मृग"], ["Shwan (Dog)", "श्वान"], ["Vaanar (Monkey)", "वानर"],
  ["Gaj (Elephant)", "गज"], ["Vaanar (Monkey)", "वानर"], ["Singh (Lion)", "सिंह"], ["Garuda (Eagle)", "गरुड़"],
  ["Singh (Lion)", "सिंह"], ["Gaj (Elephant)", "गज"], ["Gaj (Elephant)", "गज"],
];

const HANSAK_BY_ELEMENT: readonly [string, string][] = [
  ["Agni (Fire)", "अग्नि"],
  ["Bhumi (Earth)", "भूमि"],
  ["Vayu (Air)", "वायु"],
  ["Vari (Water)", "वारि (जल)"],
];

const PAYA_LABELS: Record<"swarna" | "rajat" | "tamra" | "lauha", [string, string]> = {
  swarna: ["Gold (Swarna)", "स्वर्ण (सोना)"],
  rajat: ["Silver (Rajat)", "रजत (चाँदी)"],
  tamra: ["Copper (Tamra)", "ताम्र (ताँबा)"],
  lauha: ["Iron (Lauha)", "लौह (लोहा)"],
};

export function computeAvakahadaExtras(report: FullPersonKundliReport): AvakahadaExtras {
  const nakIdx = ((report.avakahada.nakshatraIndex % 27) + 27) % 27;
  const rashiIdx = ((report.avakahada.rashiIndex % 12) + 12) % 12;
  const asc = report.timeUnknown ? rashiIdx : report.lagnaSignIndex;
  const moonHouse = ((rashiIdx - asc + 12) % 12) + 1;

  const [vargaEn, vargaHi] = VARGA_BY_NAKSHATRA[nakIdx]!;
  // Yunja: classical Purva / Madhya / Antya grouping by nakshatra remainder
  const yMod = nakIdx % 3;
  const [yunjaEn, yunjaHi] =
    yMod === 0 ? ["Adi (Purva)", "आदि"] : yMod === 1 ? ["Madhya", "मध्य"] : ["Antya", "अंत्य"];
  const [hansakEn, hansakHi] = HANSAK_BY_ELEMENT[rashiIdx % 4]!;

  // Classical Rashi Paya from Moon's house counted from Lagna
  const rPayaKey: "swarna" | "rajat" | "tamra" | "lauha" =
    [1, 6, 11].includes(moonHouse) ? "swarna"
    : [2, 5, 9].includes(moonHouse) ? "rajat"
    : [3, 7, 10].includes(moonHouse) ? "tamra"
    : "lauha";

  // Classical Nakshatra Paya (traditional 27-nakshatra grouping: Gold 1/6/11.. Silver 2/5/9.. Copper 3/7/10.. Iron 4/8/12)
  const nMod = (nakIdx + 1) % 9;
  const nPayaKey: "swarna" | "rajat" | "tamra" | "lauha" =
    [1, 2, 3].includes(nMod) ? "swarna"
    : [4, 5].includes(nMod) ? "rajat"
    : [6, 7].includes(nMod) ? "tamra"
    : "lauha";

  return {
    vargaEn, vargaHi,
    yunjaEn, yunjaHi,
    hansakEn, hansakHi,
    rashiPayaEn: PAYA_LABELS[rPayaKey][0],
    rashiPayaHi: PAYA_LABELS[rPayaKey][1],
    nakshatraPayaEn: PAYA_LABELS[nPayaKey][0],
    nakshatraPayaHi: PAYA_LABELS[nPayaKey][1],
  };
}

// ==========================================
// 4. DEEP PANCHANG TIME-CORRECTION TABLE
// ==========================================
const TITHI_NAMES_PAIR: readonly [string, string][] = [
  ["Pratipada", "प्रतिपदा"], ["Dwitiya", "द्वितीया"], ["Tritiya", "तृतीया"],
  ["Chaturthi", "चतुर्थी"], ["Panchami", "पंचमी"], ["Shashthi", "षष्ठी"],
  ["Saptami", "सप्तमी"], ["Ashtami", "अष्टमी"], ["Navami", "नवमी"],
  ["Dashami", "दशमी"], ["Ekadashi", "एकादशी"], ["Dwadashi", "द्वादशी"],
  ["Trayodashi", "त्रयोदशी"], ["Chaturdashi", "चतुर्दशी"],
];

const YOGA_NAMES_PAIR: readonly [string, string][] = [
  ["Vishkumbha", "विष्कुंभ"], ["Priti", "प्रीति"], ["Ayushman", "आयुष्मान"], ["Saubhagya", "सौभाग्य"],
  ["Shobhana", "शोभन"], ["Atiganda", "अतिगंड"], ["Sukarma", "सुकर्मा"], ["Dhriti", "धृति"],
  ["Shoola", "शूल"], ["Ganda", "गंड"], ["Vriddhi", "वृद्धि"], ["Dhruva", "ध्रुव"],
  ["Vyaghata", "व्याघात"], ["Harshana", "हर्षण"], ["Vajra", "वज्र"], ["Siddhi", "सिद्धि"],
  ["Vyatipata", "व्यतीपात"], ["Variyana", "वरीयान"], ["Parigha", "परिघ"], ["Shiva", "शिव"],
  ["Siddha", "सिद्ध"], ["Sadhya", "साध्य"], ["Shubha", "शुभ"], ["Shukla", "शुक्ल"],
  ["Brahma", "ब्रह्म"], ["Indra", "इंद्र"], ["Vaidhriti", "वैधृति"],
];

function fmtHms(hours: number, allowOver24 = false): string {
  let totalSec = Math.round(hours * 3600);
  if (!allowOver24) {
    totalSec = ((totalSec % 86400) + 86400) % 86400;
  } else if (totalSec < 0) {
    totalSec += 86400;
  }
  const hh = Math.floor(totalSec / 3600);
  const mm = Math.floor((totalSec % 3600) / 60);
  const ss = totalSec % 60;
  return `${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}:${String(ss).padStart(2, "0")}`;
}

function fmtSignedMinSec(totalMinutes: number): string {
  const sign = totalMinutes >= 0 ? "+" : "-";
  const absSec = Math.round(Math.abs(totalMinutes) * 60);
  const mm = Math.floor(absSec / 60);
  const ss = absSec % 60;
  return `${sign}${String(mm).padStart(2, "0")}:${String(ss).padStart(2, "0")}`;
}

function fmtMeridian(deg: number, lang: "en" | "hi" = "en"): string {
  const dir = deg >= 0 ? (lang === "hi" ? " पूर्व" : "E") : (lang === "hi" ? " पश्चिम" : "W");
  const abs = Math.abs(deg);
  const d = Math.floor(abs);
  const m = Math.round((abs - d) * 60);
  return `${d}°${String(m).padStart(2, "0")}'${dir}`;
}

function hiOrd(n: number): string {
  if (n === 1) return "1ले";
  if (n === 2) return "2रे";
  if (n === 3) return "3रे";
  if (n === 4) return "4थे";
  if (n === 6) return "6ठे";
  return `${n}वें`;
}

function fmtSignDeg(sidLon: number, lang: "en" | "hi"): string {
  const signIdx = Math.floor(wrapDeg(sidLon) / 30) % 12;
  const name = lang === "hi" ? RASHIS[signIdx]!.hi : RASHIS[signIdx]!.en.split(" ")[0]!;
  return `${formatDms(wrapDeg(sidLon) % 30)} ${name}`;
}

function tithiLabel(diff: number, lang: "en" | "hi"): string {
  const t = Math.floor(wrapDeg(diff) / 12) + 1;
  const paksha = t <= 15 ? (lang === "hi" ? "शुक्ल" : "Shukla") : (lang === "hi" ? "कृष्ण" : "Krishna");
  if (t === 15) return lang === "hi" ? "पूर्णिमा" : "Purnima";
  if (t === 30) return lang === "hi" ? "अमावस्या" : "Amavasya";
  const p = TITHI_NAMES_PAIR[(t - 1) % 15]!;
  return `${paksha} ${lang === "hi" ? p[1] : p[0]}`;
}

function karanaLabel(diff: number, lang: "en" | "hi"): string {
  const h = Math.floor(wrapDeg(diff) / 6) % 60;
  if (h === 0) return lang === "hi" ? "किंस्तुघ्न" : "Kimstughna";
  if (h === 57) return lang === "hi" ? "शकुनि" : "Shakuni";
  if (h === 58) return lang === "hi" ? "चतुष्पाद" : "Chatushpada";
  if (h === 59) return lang === "hi" ? "नाग" : "Naga";
  const mov: [string, string][] = [
    ["Bava", "बव"], ["Balava", "बालव"], ["Kaulava", "कौलव"], ["Taitila", "तैतिल"],
    ["Garaja", "गरज"], ["Vanija", "वणिज"], ["Vishti", "विष्टि (भद्रा)"],
  ];
  const p = mov[(h - 1) % 7]!;
  return lang === "hi" ? p[1] : p[0];
}

function findNextBoundaryClock(
  jdStart: number,
  birthClockHours: number,
  evalFn: (jd: number) => number,
  stepDeg: number,
  maxHours = 36
): string {
  const v0 = wrapDeg(evalFn(jdStart));
  const curBucket = Math.floor(v0 / stepDeg);
  const loInit = jdStart;
  let lo = loInit;
  let hi = loInit;
  // Advance in 1-hour steps until bucket crosses
  let found = false;
  for (let h = 1; h <= maxHours; h++) {
    const tJd = loInit + h / 24;
    if (Math.floor(wrapDeg(evalFn(tJd)) / stepDeg) !== curBucket) {
      lo = loInit + (h - 1) / 24;
      hi = tJd;
      found = true;
      break;
    }
  }
  if (!found) return "—";
  // Binary search to < 15 seconds precision
  for (let i = 0; i < 10; i++) {
    const mid = (lo + hi) / 2;
    if (Math.floor(wrapDeg(evalFn(mid)) / stepDeg) === curBucket) lo = mid;
    else hi = mid;
  }
  const endHoursFromStart = (hi - loInit) * 24;
  return fmtHms(birthClockHours + endHoursFromStart, true);
}

function equationOfTimeMinutes(dob: string): number {
  const [y, m, d] = dob.split("-").map(Number);
  const dayOfYear = Math.floor(
    (Date.UTC(y!, m! - 1, d!) - Date.UTC(y!, 0, 0)) / 86400000
  );
  const gamma = ((2 * Math.PI) / 365) * (dayOfYear - 1);
  return (
    229.18 *
    (0.000075 +
      0.001868 * Math.cos(gamma) -
      0.032077 * Math.sin(gamma) -
      0.014615 * Math.cos(2 * gamma) -
      0.040849 * Math.sin(2 * gamma))
  );
}

function computeLstHours(jd: number, lngDeg: number): number {
  const d = jd - 2451545.0;
  const T = d / 36525.0;
  const gmstDeg = wrapDeg(
    280.46061837 + 360.98564736629 * d + 0.000387933 * T * T - (T * T * T) / 38710000
  );
  return wrapDeg(gmstDeg + lngDeg) / 15;
}

const RITUS: readonly [string, string][] = [
  ["Vasant (Spring)", "वसंत"],
  ["Grishma (Summer)", "ग्रीष्म"],
  ["Varsha (Monsoon)", "वर्षा"],
  ["Sharad (Autumn)", "शरद"],
  ["Hemant (Pre-Winter)", "हेमंत"],
  ["Shishir (Winter)", "शिशिर"],
];

export function computeDeepPanchang(
  report: FullPersonKundliReport,
  lang: "en" | "hi",
  gender: "male" | "female" = "male"
): DeepPanchangSnapshot {
  const ay: AyanamsaSystem = report.ayanamsa;
  const effTime = report.timeUnknown || !report.time ? "12:00" : report.time;
  const [hh, mm] = effTime.split(":").map(Number);
  const clockHours = (hh ?? 12) + (mm ?? 0) / 60;
  const stdMeridianDeg = report.tzOffsetHours * 15;
  const lmtCorrMin = (report.lng - stdMeridianDeg) * 4;
  const localHours = clockHours + lmtCorrMin / 60;

  const { sunriseHours, sunsetHours } = computeSunriseSunsetHours(
    report.dob, report.lat, report.lng, report.tzOffsetHours
  );
  const dayLenHours = ((sunsetHours - sunriseHours) % 24 + 24) % 24;
  const srLocal = sunriseHours + lmtCorrMin / 60;
  const ssLocal = sunsetHours + lmtCorrMin / 60;

  const jdBirth = toJulianDayExact(report.dob, effTime, report.tzOffsetHours);
  const srH = Math.floor(((sunriseHours % 24) + 24) % 24);
  const srM = Math.floor((((sunriseHours % 24) + 24) % 24 - srH) * 60);
  const jdSunrise = toJulianDayExact(
    report.dob,
    `${String(srH).padStart(2, "0")}:${String(srM).padStart(2, "0")}`,
    report.tzOffsetHours
  );

  const sunAt = (jd: number) => sunHeliocentricEarthPos(jd - 2451545.0).sunTropicalLon;
  const moonAt = (jd: number) => moonTropicalLon(jd - 2451545.0);
  const sidSun = (jd: number) => wrapDeg(sunAt(jd) - getAyanamsaDeg(jd, ay));
  const sidMoon = (jd: number) => wrapDeg(moonAt(jd) - getAyanamsaDeg(jd, ay));

  const sunSr = sidSun(jdSunrise);
  const moonSr = sidMoon(jdSunrise);
  const sunBt = sidSun(jdBirth);
  const moonBt = sidMoon(jdBirth);

  const sunTropBirth = wrapDeg(sunAt(jdBirth));
  const uttarayana = sunTropBirth >= 270 || sunTropBirth < 90;
  const uttarGola = sunTropBirth < 180;
  // Tropical Sun every 60° starting from 330° (Meena ≈ Vasant start in classical solar Ritu)
  const rituIdx = Math.floor(wrapDeg(sunTropBirth + 30) / 60) % 6;

  const parts = report.place.split(",").map((s) => s.trim()).filter(Boolean);
  const countryGuess =
    report.tzOffsetHours === 5.5 ? "India" : parts.length >= 2 ? parts[parts.length - 1]! : "India";
  const countryHi = countryGuess === "India" ? "भारत" : countryGuess;

  const nakSrIdx = Math.floor(moonSr / (360 / 27)) % 27;
  const nakBtIdx = Math.floor(moonBt / (360 / 27)) % 27;
  const yogaSrIdx = Math.floor(wrapDeg(sunSr + moonSr) / (360 / 27)) % 27;
  const yogaBtIdx = Math.floor(wrapDeg(sunBt + moonBt) / (360 / 27)) % 27;

  return {
    countryEn: countryGuess,
    countryHi,
    genderEn: gender === "female" ? "Female" : "Male",
    genderHi: gender === "female" ? "स्त्री" : "पुरुष",
    stdMeridian: fmtMeridian(stdMeridianDeg, lang),
    lmtCorrection: fmtSignedMinSec(lmtCorrMin),
    dstCorrection: "00:00:00",
    localBirthTime: fmtHms(localHours),
    standardBirthTime: fmtHms(clockHours),
    equationOfTime: fmtSignedMinSec(equationOfTimeMinutes(report.dob)),
    localSiderealTime: fmtHms(computeLstHours(jdBirth, report.lng)),
    dayLengthLocal: fmtHms(dayLenHours),
    dayLengthStandard: fmtHms(dayLenHours),
    sunriseLocal: fmtHms(srLocal),
    sunriseStandard: fmtHms(sunriseHours),
    sunsetLocal: fmtHms(ssLocal),
    sunsetStandard: fmtHms(sunsetHours),
    sunAtSunrise: fmtSignDeg(sunSr, lang),
    moonAtSunrise: fmtSignDeg(moonSr, lang),
    sunAtBirth: fmtSignDeg(sunBt, lang),
    moonAtBirth: fmtSignDeg(moonBt, lang),
    tithiAtSunrise: tithiLabel(moonSr - sunSr, lang),
    tithiEnd: findNextBoundaryClock(jdSunrise, sunriseHours, (j) => moonAt(j) - sunAt(j), 12),
    tithiAtBirth: tithiLabel(moonBt - sunBt, lang),
    nakshatraAtSunrise: lang === "hi" ? NAKSHATRAS[nakSrIdx]!.hi : NAKSHATRAS[nakSrIdx]!.en,
    nakshatraEnd: findNextBoundaryClock(jdSunrise, sunriseHours, sidMoon, 360 / 27),
    nakshatraAtBirth: lang === "hi" ? NAKSHATRAS[nakBtIdx]!.hi : NAKSHATRAS[nakBtIdx]!.en,
    yogaAtSunrise: lang === "hi" ? YOGA_NAMES_PAIR[yogaSrIdx]![1] : YOGA_NAMES_PAIR[yogaSrIdx]![0],
    yogaEnd: findNextBoundaryClock(jdSunrise, sunriseHours, (j) => sidSun(j) + sidMoon(j), 360 / 27),
    yogaAtBirth: lang === "hi" ? YOGA_NAMES_PAIR[yogaBtIdx]![1] : YOGA_NAMES_PAIR[yogaBtIdx]![0],
    karanaAtSunrise: karanaLabel(moonSr - sunSr, lang),
    karanaEnd: findNextBoundaryClock(jdSunrise, sunriseHours, (j) => moonAt(j) - sunAt(j), 6),
    karanaAtBirth: karanaLabel(moonBt - sunBt, lang),
    ayanaEn: uttarayana ? "Uttarayana (North)" : "Dakshinayana (South)",
    ayanaHi: uttarayana ? "उत्तरायण" : "दक्षिणायन",
    golaEn: uttarGola ? "Uttar (North)" : "Dakshin (South)",
    golaHi: uttarGola ? "उत्तर" : "दक्षिण",
    rituEn: RITUS[rituIdx]![0],
    rituHi: RITUS[rituIdx]![1],
  };
}

// ==========================================
// 5. SHUBH VICHAR (Lucky & Avoid Block)
// ==========================================
const SHUBH_BY_LORD: Record<PlanetKey, {
  gen: [string, string];
  career: [string, string];
  travel: [string, string];
  health: [string, string];
  avoidDay: [string, string];
  colors: [string, string];
  avoidColors: [string, string];
  nums: string;
  avoidNums: string;
  gem: [string, string];
  metal: [string, string];
  alt: [string, string];
}> = {
  Sun: {
    gen: ["Sunday, Thursday", "रविवार, गुरुवार"], career: ["Sunday, Tuesday", "रविवार, मंगलवार"],
    travel: ["Tuesday, Thursday", "मंगलवार, गुरुवार"], health: ["Sunday", "रविवार"],
    avoidDay: ["Saturday", "शनिवार"], colors: ["Gold, Saffron, Cream", "सुनहरा, केसरिया, क्रीम"],
    avoidColors: ["Black, Dark Blue", "काला, गहरा नीला"], nums: "1, 4, 5, 9", avoidNums: "8",
    gem: ["Ruby (Manikya)", "माणिक्य"], metal: ["Gold / Copper", "सोना / ताँबा"], alt: ["Red Garnet", "तामड़ा"],
  },
  Moon: {
    gen: ["Monday, Thursday", "सोमवार, गुरुवार"], career: ["Monday, Sunday", "सोमवार, रविवार"],
    travel: ["Wednesday, Friday", "बुधवार, शुक्रवार"], health: ["Monday", "सोमवार"],
    avoidDay: ["Saturday", "शनिवार"], colors: ["White, Pearl, Silver", "सफ़ेद, मोतिया, हल्का नीला"],
    avoidColors: ["Jet Black, Charcoal", "गहरा काला"], nums: "2, 1, 7", avoidNums: "8, 4",
    gem: ["Pearl (Moti)", "मोती"], metal: ["Silver", "चाँदी"], alt: ["Moonstone", "चंद्रकांत मणि"],
  },
  Mars: {
    gen: ["Tuesday, Sunday", "मंगलवार, रविवार"], career: ["Thursday, Tuesday", "गुरुवार, मंगलवार"],
    travel: ["Sunday, Thursday", "रविवार, गुरुवार"], health: ["Tuesday", "मंगलवार"],
    avoidDay: ["Wednesday", "बुधवार"], colors: ["Coral Red, Orange, Cream", "मूंगा लाल, नारंगी, क्रीम"],
    avoidColors: ["Dark Green, Grey", "गहरा हरा, धूसर"], nums: "9, 1, 3", avoidNums: "5, 6",
    gem: ["Red Coral (Moonga)", "मूंगा"], metal: ["Gold / Copper", "सोना / ताँबा"], alt: ["Carnelian", "हकीक"],
  },
  Mercury: {
    gen: ["Wednesday, Friday", "बुधवार, शुक्रवार"], career: ["Wednesday, Saturday", "बुधवार, शनिवार"],
    travel: ["Friday, Wednesday", "शुक्रवार, बुधवार"], health: ["Wednesday", "बुधवार"],
    avoidDay: ["Tuesday", "मंगलवार"], colors: ["Green, Emerald, Ivory", "हरा, पन्ना रंग, हल्का क्रीम"],
    avoidColors: ["Bright Red, Maroon", "चटख लाल"], nums: "5, 6, 1", avoidNums: "9, 2",
    gem: ["Emerald (Panna)", "पन्ना"], metal: ["Gold / Silver", "सोना / चाँदी"], alt: ["Peridot", "पेरिडॉट"],
  },
  Jupiter: {
    gen: ["Thursday, Sunday", "गुरुवार, रविवार"], career: ["Thursday, Tuesday", "गुरुवार, मंगलवार"],
    travel: ["Sunday, Monday", "रविवार, सोमवार"], health: ["Thursday", "गुरुवार"],
    avoidDay: ["Wednesday, Friday", "बुधवार, शुक्रवार"], colors: ["Yellow, Turmeric, Cream", "पीला, हल्दी, केसरिया"],
    avoidColors: ["Black, Neon Pink", "काला, चटख गुलाबी"], nums: "3, 1, 9", avoidNums: "5, 6",
    gem: ["Yellow Sapphire (Pukhraj)", "पुखराज"], metal: ["Gold", "सोना"], alt: ["Citrine", "सुनहला"],
  },
  Venus: {
    gen: ["Friday, Wednesday", "शुक्रवार, बुधवार"], career: ["Friday, Saturday", "शुक्रवार, शनिवार"],
    travel: ["Wednesday, Monday", "बुधवार, सोमवार"], health: ["Friday", "शुक्रवार"],
    avoidDay: ["Thursday", "गुरुवार"], colors: ["White, Pastel Pink, Cream", "सफ़ेद, गुलाबी, क्रीम"],
    avoidColors: ["Dark Orange, Brown", "गहरा नारंगी, भूरा"], nums: "6, 5, 8", avoidNums: "1, 3",
    gem: ["Diamond / Opal", "हीरा / ओपल"], metal: ["Silver / Platinum", "चाँदी / प्लेटिनम"], alt: ["White Zircon", "सफ़ेद ज़रकन"],
  },
  Saturn: {
    gen: ["Saturday, Friday", "शनिवार, शुक्रवार"], career: ["Saturday, Wednesday", "शनिवार, बुधवार"],
    travel: ["Friday, Wednesday", "शुक्रवार, बुधवार"], health: ["Saturday", "शनिवार"],
    avoidDay: ["Sunday, Tuesday", "रविवार, मंगलवार"], colors: ["Navy, Teal, Soft White", "नीला, फिरोज़ी, हल्का सफ़ेद"],
    avoidColors: ["Bright Red, Crimson", "गहरा लाल"], nums: "8, 5, 6", avoidNums: "1, 9",
    gem: ["Blue Sapphire (Neelam)", "नीलम"], metal: ["Silver / Panchdhatu", "चाँदी / पंचधातु"], alt: ["Amethyst", "जमुनिया"],
  },
  Rahu: {
    gen: ["Saturday, Wednesday", "शनिवार, बुधवार"], career: ["Wednesday, Saturday", "बुधवार, शनिवार"],
    travel: ["Friday", "शुक्रवार"], health: ["Saturday", "शनिवार"],
    avoidDay: ["Sunday", "रविवार"], colors: ["Smoky Blue, Grey", "नीला, धूसर"],
    avoidColors: ["Bright Red", "चटख लाल"], nums: "4, 5, 6", avoidNums: "1, 2",
    gem: ["Hessonite (Gomed)", "गोमेद"], metal: ["Silver / Ashtadhatu", "चाँदी / अष्टधातु"], alt: ["Agate", "अकीक"],
  },
  Ketu: {
    gen: ["Thursday, Tuesday", "गुरुवार, मंगलवार"], career: ["Thursday", "गुरुवार"],
    travel: ["Tuesday", "मंगलवार"], health: ["Thursday", "गुरुवार"],
    avoidDay: ["Wednesday", "बुधवार"], colors: ["Saffron, Beige", "केसरिया, मटमैला"],
    avoidColors: ["Dark Black", "गहरा काला"], nums: "7, 3, 9", avoidNums: "8",
    gem: ["Cat's Eye (Lehsunia)", "लहसुनिया"], metal: ["Silver / Panchdhatu", "चाँदी / पंचधातु"], alt: ["Tiger Eye", "टाइगर आई"],
  },
};

export function computeShubhVichar(report: FullPersonKundliReport): ShubhVicharReport {
  const asc = report.timeUnknown ? report.avakahada.rashiIndex : report.lagnaSignIndex;
  const lord = RASHI_LORDS[((asc % 12) + 12) % 12]!;
  const s = SHUBH_BY_LORD[lord];
  return {
    luckyDaysGeneral: { en: s.gen[0], hi: s.gen[1] },
    luckyDaysCareer: { en: s.career[0], hi: s.career[1] },
    luckyDaysTravel: { en: s.travel[0], hi: s.travel[1] },
    luckyDaysHealth: { en: s.health[0], hi: s.health[1] },
    avoidDays: { en: s.avoidDay[0], hi: s.avoidDay[1] },
    luckyColors: { en: s.colors[0], hi: s.colors[1] },
    avoidColors: { en: s.avoidColors[0], hi: s.avoidColors[1] },
    luckyNumbers: s.nums,
    avoidNumbers: s.avoidNums,
    gemstone: { en: s.gem[0], hi: s.gem[1] },
    metal: { en: s.metal[0], hi: s.metal[1] },
    altStone: { en: s.alt[0], hi: s.alt[1] },
  };
}

// ==========================================
// 6. EXTRA FALADESH HEADINGS (5 dedicated themes)
// ==========================================
export function computeExtraFaladesh(report: FullPersonKundliReport): ExtraFaladeshBlock[] {
  const asc = report.timeUnknown ? report.avakahada.rashiIndex : report.lagnaSignIndex;
  const moonSign = report.avakahada.rashiIndex;
  const houseOf = (key: PlanetKey) => {
    const p = report.planets.find((x) => x.key === key);
    return p ? ((p.signIndex - asc + 12) % 12) + 1 : 1;
  };
  const h4 = RASHI_LORDS[(asc + 3) % 12]!;
  const h5 = RASHI_LORDS[(asc + 4) % 12]!;
  const h7 = RASHI_LORDS[(asc + 6) % 12]!;
  const hVen = houseOf("Venus");
  const hSat = houseOf("Saturn");
  const hMerc = houseOf("Mercury");
  const moonEl = ["fire", "earth", "air", "water"][moonSign % 4]!;

  return [
    {
      title: { en: "Lifestyle & Living", hi: "रहन-सहन" },
      planet: h4,
      text: {
        en: `Your 4th lord ${h4} is placed in house ${houseOf(h4)}, shaping a preference for ${moonEl === "earth" || moonEl === "water" ? "warm, grounded and orderly living spaces" : "active, bright and forward-looking surroundings"}. Balance personal comfort with mindful spending as circumstances evolve.`,
        hi: `चतुर्थेश (${RASHIS[(asc + 3) % 12]!.hi} स्वामी) ${report.planets.find((x) => x.key === h4)?.nameHi ?? ""} ${hiOrd(houseOf(h4))} भाव में हैं, जिससे आपका झुकाव ${moonEl === "earth" || moonEl === "water" ? "शांत, व्यवस्थित और पारिवारिक वातावरण" : "सक्रिय, स्वच्छ और आधुनिक जीवनशैली"} की ओर रहता है। समय के साथ सुख-सुविधाओं और बचत में संतुलन लाभकारी रहेगा।`,
      },
    },
    {
      title: { en: "Comforts & Stress Balance", hi: "सुख-साधन व तनाव" },
      planet: "Saturn",
      text: {
        en: `With Saturn in house ${hSat}, material comforts build steadily through patience and structured effort. Avoid overthinking minor delays; regular rest, clear priorities, and calm family dialogue dissolve mental pressure.`,
        hi: `शनि ${hiOrd(hSat)} भाव में होने से भौतिक सुख-साधन धैर्य और निरंतर परिश्रम से धीरे-धीरे बढ़ते हैं। छोटी देरी पर अधिक चिंता न करें; नियमित विश्राम, स्पष्ट प्राथमिकताएँ और परिवार से शांत संवाद मानसिक तनाव कम करते हैं।`,
      },
    },
    {
      title: { en: "Daily Routine & Rhythm", hi: "जीवनचर्या" },
      planet: "Sun",
      text: {
        en: `Your Ascendant falls in ${report.lagnaSignEn}, favouring ${asc % 2 === 0 ? "an energetic morning start, crisp goals, and disciplined meal timings" : "a steady unhurried pace, reflective mornings, and consistent evening wind-down"}. Keeping sleep and walking habits regular sharpens focus.`,
        hi: `आपका लग्न ${report.lagnaSignHi} होने से ${asc % 2 === 0 ? "सवेरे की ऊर्जा, स्पष्ट लक्ष्य और समयबद्ध भोजन" : "संतुलित गति, शांत प्रातःकाल और नियमित सायंकालीन विश्राम"} आपके लिए सर्वाधिक अनुकूल रहता है। नियमित टहलना व समय से सोना कार्यक्षमता बढ़ाता है।`,
      },
    },
    {
      title: { en: "Hobbies & Interests", hi: "शौक व रुचियाँ" },
      planet: "Mercury",
      text: {
        en: `Mercury in house ${hMerc} and your 5th lord ${h5} colour your leisure time toward ${["learning, music and reading", "crafts, food, gardening and travel", "conversation, design and puzzles", "art, storytelling and quiet nature"][moonSign % 4]}. Creative breaks refresh your energy quickly.`,
        hi: `बुध ${hiOrd(hMerc)} भाव में और पंचमेश की स्थिति आपकी रुचियों को ${["पठन, संगीत और नए ज्ञान", "कला, यात्रा, बागवानी और सुरुचिपूर्ण भोजन", "संवाद, डिज़ाइन और बौद्धिक खेल", "सृजन, साहित्य और शांत प्रकृति"][moonSign % 4]} की ओर ले जाती है। रचनात्मक समय मन को शीघ्र तरोताज़ा करता है।`,
      },
    },
    {
      title: { en: "Love, Warmth & Companionship", hi: "प्रेम प्रसंग व आत्मीयता" },
      planet: "Venus",
      text: {
        en: `Venus in house ${hVen} and 7th lord ${h7} in house ${houseOf(h7)} highlight loyalty, thoughtful gestures, and steady affection. Clear communication and mutual respect turn emotional bonds into lasting partnerships.`,
        hi: `शुक्र ${hiOrd(hVen)} भाव में और सप्तमेश ${hiOrd(houseOf(h7))} भाव में होने से संबंधों में निष्ठा, सम्मान और सौम्य व्यवहार का विशेष महत्व है। स्पष्ट संवाद और परस्पर विश्वास से भावनात्मक जुड़ाव दीर्घकालिक व सुखद बनता है।`,
      },
    },
  ];
}
