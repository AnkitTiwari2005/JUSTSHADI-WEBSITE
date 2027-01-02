import { findCityByName } from "./cities.ts";
import { resolveHistoricalTzOffsetHours } from "./timezone.ts";
import { RASHIS, NAKSHATRAS, PLANET_FRIENDS } from "./tables.ts";
import { saturnStretchOn } from "./saturn-ingress.ts";

export type AyanamsaSystem = "lahiri" | "raman";
export type RahuNodeMode = "true" | "mean";

export type PlanetKey =
  | "Sun"
  | "Moon"
  | "Mars"
  | "Mercury"
  | "Jupiter"
  | "Venus"
  | "Saturn"
  | "Rahu"
  | "Ketu";

export interface PlanetPosition {
  id: number; // 0..8
  key: PlanetKey;
  nameEn: string;
  nameHi: string;
  shortEn: string;
  shortHi: string;
  siderealLon: number;
  tropicalLon: number;
  signIndex: number; // 0..11
  signNameEn: string;
  signNameHi: string;
  degreeInSign: number;
  dms: string;
  tropicalDms: string;
  tropicalSignEn: string;
  tropicalSignHi: string;
  nakshatraIndex: number;
  nakshatraNameEn: string;
  nakshatraNameHi: string;
  pada: number;
  nakshatraLord: string;
  house: number; // 1..12 in Rashi D1
  chalitHouse: number; // 1..12 in Bhav Chalit
  retrograde: boolean;
  combust: boolean;
  dignityEn: "Exalted" | "Moolatrikona" | "Own sign" | "Friendly" | "Neutral" | "Enemy sign" | "Debilitated";
  dignityHi: string;
  avasthaEn: "Bal" | "Kumar" | "Yuva" | "Vriddha" | "Mrit";
  avasthaHi: string;
}

export interface PanchangInfo {
  weekdayEn: string;
  weekdayHi: string;
  tithiNumber: number; // 1..30
  tithiNameEn: string;
  tithiNameHi: string;
  pakshaEn: "Shukla" | "Krishna";
  pakshaHi: "शुक्ल" | "कृष्ण";
  yogaNameEn: string;
  yogaNameHi: string;
  karanaNameEn: string;
  karanaNameHi: string;
  masaAmantaEn: string;
  masaAmantaHi: string;
  masaPurnimantaEn: string;
  masaPurnimantaHi: string;
  vikramSamvat: number;
  shakaSamvat: number;
  sunrise: string;
  sunset: string;
  ishtakaal: { ghati: number; pal: number; vipal: number };
}

export interface VargaChartSnapshot {
  code: string; // D1, D2, D3, D4, D7, D9, D10, D12, D16, D24, D30, D60
  divisor: number;
  nameEn: string;
  nameHi: string;
  lagnaSignIndex: number;
  planetSignIndices: number[]; // length 9 matching PLANETS_ORDER
}

export interface BhavChalitInfo {
  system: "Equal" | "Sripati";
  mcSiderealLon: number;
  mcDms: string;
  cusps: { house: number; midLon: number; midDms: string; signIndex: number }[];
  shiftedPlanets: { key: PlanetKey; nameEn: string; nameHi: string; rashiHouse: number; chalitHouse: number }[];
}

export interface GocharSkySnapshot {
  date: string;
  time: string;
  ayanamsa: AyanamsaSystem;
  rahuMode: RahuNodeMode;
  planets: PlanetPosition[];
  lagnaSignIndex: number;
  chaturmas: boolean;
  kharmas: boolean;
  guruAsta: boolean;
  shukraAsta: boolean;
  nextIngress: Record<number, { date: string; nextSignIndex: number }>;
}

const DEG2RAD = Math.PI / 180;
const RAD2DEG = 180 / Math.PI;

export function wrapDeg(deg: number): number {
  const m = deg % 360;
  return m < 0 ? m + 360 : m;
}

function rashiShort(idx: number): string {
  return RASHIS[idx]!.en.split(" ")[0] ?? RASHIS[idx]!.en;
}

export function formatDms(degWithinSign: number): string {
  const d = Math.floor(degWithinSign);
  const mFloat = (degWithinSign - d) * 60;
  const m = Math.floor(mFloat);
  const s = Math.round((mFloat - m) * 60);
  const sSafe = s === 60 ? 59 : s;
  return `${String(d).padStart(2, "0")}°${String(m).padStart(2, "0")}'${String(sSafe).padStart(2, "0")}"`;
}

export const PLANET_META: {
  key: PlanetKey;
  en: string;
  hi: string;
  shortEn: string;
  shortHi: string;
}[] = [
  { key: "Sun", en: "Sun", hi: "सूर्य", shortEn: "Su", shortHi: "सू" },
  { key: "Moon", en: "Moon", hi: "चंद्र", shortEn: "Mo", shortHi: "चं" },
  { key: "Mars", en: "Mars", hi: "मंगल", shortEn: "Ma", shortHi: "मं" },
  { key: "Mercury", en: "Mercury", hi: "बुध", shortEn: "Me", shortHi: "बु" },
  { key: "Jupiter", en: "Jupiter", hi: "गुरु", shortEn: "Ju", shortHi: "गु" },
  { key: "Venus", en: "Venus", hi: "शुक्र", shortEn: "Ve", shortHi: "शु" },
  { key: "Saturn", en: "Saturn", hi: "शनि", shortEn: "Sa", shortHi: "श" },
  { key: "Rahu", en: "Rahu", hi: "राहु", shortEn: "Ra", shortHi: "रा" },
  { key: "Ketu", en: "Ketu", hi: "केतु", shortEn: "Ke", shortHi: "के" },
];

export const RASHI_LORDS: PlanetKey[] = [
  "Mars", "Venus", "Mercury", "Moon", "Sun", "Mercury",
  "Venus", "Mars", "Jupiter", "Saturn", "Saturn", "Jupiter",
];

const EXALT_SIGN: Partial<Record<PlanetKey, number>> = {
  Sun: 0, Moon: 1, Mars: 9, Mercury: 5, Jupiter: 3, Venus: 11, Saturn: 6, Rahu: 1, Ketu: 7,
};
const DEBIL_SIGN: Partial<Record<PlanetKey, number>> = {
  Sun: 6, Moon: 7, Mars: 3, Mercury: 11, Jupiter: 9, Venus: 5, Saturn: 0, Rahu: 7, Ketu: 1,
};
const OWN_SIGNS: Partial<Record<PlanetKey, number[]>> = {
  Sun: [4],
  Moon: [3],
  Mars: [0, 7],
  Mercury: [2, 5],
  Jupiter: [8, 11],
  Venus: [1, 6],
  Saturn: [9, 10],
  Rahu: [10],
  Ketu: [7],
};

export function toJulianDayExact(dob: string, time = "12:00", tzOffsetHours = 5.5): number {
  const [yStr, mStr, dStr] = dob.split("-");
  const y = Number(yStr);
  const m = Number(mStr);
  const day = Number(dStr);
  const parts = time.split(":").map(Number);
  const hh = parts[0] ?? 12;
  const mm = parts[1] ?? 0;
  const ss = parts[2] ?? 0;
  const utcHours = hh + mm / 60 + ss / 3600 - tzOffsetHours;

  let Y = y;
  let M = m;
  if (M <= 2) {
    Y -= 1;
    M += 12;
  }
  const A = Math.floor(Y / 100);
  const B = 2 - A + Math.floor(A / 4);
  const jdDay = Math.floor(365.25 * (Y + 4716)) + Math.floor(30.6001 * (M + 1)) + day + B - 1524.5;
  return jdDay + utcHours / 24;
}

export function getAyanamsaDeg(jd: number, system: AyanamsaSystem = "lahiri"): number {
  const T = (jd - 2451545.0) / 36525.0;
  const baseJ2000 = system === "raman" ? 22.410791 : 23.857092; // mean values at J2000, Lahiri (Chitrapaksha) 23°51'26"
  return baseJ2000 + (50.28796 * T * 100 + 1.11 * T * T) / 3600; // precession in longitude, linear and quadratic terms
}

function solveKepler(Mdeg: number, e: number): number {
  const M = wrapDeg(Mdeg) * DEG2RAD;
  let E = M + e * Math.sin(M) * (1 + e * Math.cos(M));
  for (let i = 0; i < 6; i++) {
    const dE = (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E));
    E -= dE;
  }
  return E;
}

export function sunHeliocentricEarthPos(d: number): { sunTropicalLon: number; xe: number; ye: number; rSun: number; M_sun: number } {
  const T = d / 36525.0;
  const L0 = wrapDeg(280.46646 + 36000.76983 * T + 0.0003032 * T * T);
  const M = wrapDeg(357.52911 + 35999.05029 * T - 0.0001537 * T * T);
  const e = 0.016708634 - 0.000042037 * T;
  const Mrad = M * DEG2RAD;
  const C =
    (1.914602 - 0.004817 * T) * Math.sin(Mrad) +
    (0.019993 - 0.000101 * T) * Math.sin(2 * Mrad) +
    0.000289 * Math.sin(3 * Mrad);
  const trueLon = wrapDeg(L0 + C);
  const trueAnomaly = (M + C) * DEG2RAD;
  const R = (1.000001018 * (1 - e * e)) / (1 + e * Math.cos(trueAnomaly));
  const earthLon = wrapDeg(trueLon + 180) * DEG2RAD;
  return {
    sunTropicalLon: trueLon,
    xe: R * Math.cos(earthLon),
    ye: R * Math.sin(earthLon),
    rSun: R,
    M_sun: M,
  };
}

/** Annual aberration in longitude: the Earth's own motion shifts every body by up to 20.5 arc-seconds. */
export function aberrationDeg(bodyLon: number, sunLon: number): number {
  return (-20.4955 / 3600) * Math.cos((sunLon - bodyLon) * DEG2RAD);
}

/** Longitude terms of the lunar theory in Meeus, "Astronomical Algorithms", table 47.A: [D, M, M', F, 1e-6 degrees]. */
const MOON_LONGITUDE_TERMS: ReadonlyArray<readonly [number, number, number, number, number]> = [
  [0, 0, 1, 0, 6288774], [2, 0, -1, 0, 1274027], [2, 0, 0, 0, 658314], [0, 0, 2, 0, 213618], [0, 1, 0, 0, -185116],
  [0, 0, 0, 2, -114332], [2, 0, -2, 0, 58793], [2, -1, -1, 0, 57066], [2, 0, 1, 0, 53322], [2, -1, 0, 0, 45758],
  [0, 1, -1, 0, -40923], [1, 0, 0, 0, -34720], [0, 1, 1, 0, -30383], [2, 0, 0, -2, 15327], [0, 0, 1, 2, -12528],
  [0, 0, 1, -2, 10980], [4, 0, -1, 0, 10675], [0, 0, 3, 0, 10034], [4, 0, -2, 0, 8548], [2, 1, -1, 0, -7888],
  [2, 1, 0, 0, -6766], [1, 0, -1, 0, -5163], [1, 1, 0, 0, 4987], [2, -1, 1, 0, 4036], [2, 0, 2, 0, 3994],
  [4, 0, 0, 0, 3861], [2, 0, -3, 0, 3665], [0, 1, -2, 0, -2689], [2, 0, -1, 2, -2602], [2, -1, -2, 0, 2390],
  [1, 0, 1, 0, -2348], [2, -2, 0, 0, 2236], [0, 1, 2, 0, -2120], [0, 2, 0, 0, -2069], [2, -2, -1, 0, 2048],
  [2, 0, 1, -2, -1773], [2, 0, 0, 2, -1595], [4, -1, -1, 0, 1215], [0, 0, 2, 2, -1110], [3, 0, -1, 0, -892],
  [2, 1, 1, 0, -810], [4, -1, -2, 0, 759], [0, 2, -1, 0, -713], [2, 2, -1, 0, -700], [2, 1, -2, 0, 691],
  [2, -1, 0, -2, 596], [4, 0, 1, 0, 549], [0, 0, 4, 0, 537], [4, -1, 0, 0, 520], [1, 0, -2, 0, -487],
  [2, 1, 0, -2, -399], [0, 0, 2, -2, -381], [1, 1, 1, 0, 351], [3, 0, -2, 0, -340], [4, 0, -3, 0, 330],
  [2, -1, 2, 0, 327], [0, 2, 1, 0, -323], [1, 1, -1, 0, 299], [2, 0, 3, 0, 294],
];

/** Distance terms of the lunar theory in Meeus, "Astronomical Algorithms", table 47.A: [D, M, M', F, 1e-3 km]. */
const MOON_DISTANCE_TERMS: ReadonlyArray<readonly [number, number, number, number, number]> = [
  [0, 0, 1, 0, -20905355], [2, 0, -1, 0, -3699111], [2, 0, 0, 0, -2955968], [0, 0, 2, 0, -569925],
  [0, 1, 0, 0, 48888], [0, 0, 0, 2, -3149], [2, 0, -2, 0, 246158], [2, -1, -1, 0, -152138],
  [2, 0, 1, 0, -170733], [2, -1, 0, 0, -204586], [0, 1, -1, 0, -129620], [1, 0, 0, 0, 108743],
  [0, 1, 1, 0, 104755], [2, 0, 0, -2, 10321], [0, 0, 1, -2, 79661], [4, 0, -1, 0, -34782],
  [0, 0, 3, 0, -23210], [4, 0, -2, 0, -21636], [2, 1, -1, 0, 24208], [2, 1, 0, 0, 30824],
  [1, 0, -1, 0, -8379], [1, 1, 0, 0, -16675], [2, -1, 1, 0, -12831], [2, 0, 2, 0, -10445],
  [4, 0, 0, 0, -11650], [2, 0, -3, 0, 14403], [0, 1, -2, 0, -7003], [2, -1, -2, 0, 10056],
];

/** Latitude terms of the lunar theory in Meeus, "Astronomical Algorithms", table 47.B: [D, M, M', F, 1e-6 degrees]. */
const MOON_LATITUDE_TERMS: ReadonlyArray<readonly [number, number, number, number, number]> = [
  [0, 0, 0, 1, 5128122], [0, 0, 1, 1, 280602], [0, 0, 1, -1, 277693], [2, 0, 0, -1, 173237],
  [2, 0, -1, 1, 55413], [2, 0, -1, -1, 46271], [2, 0, 0, 1, 32573], [0, 0, 2, 1, 17198],
  [2, 0, 1, -1, 9266], [0, 0, 2, -1, 8822], [2, -1, 0, -1, 8216], [2, 0, -2, -1, 4324],
  [2, 0, 1, 1, 4200], [2, 1, 0, -1, -3359], [2, -1, -1, 1, 2463], [2, -1, 0, 1, 2211],
  [2, -1, -1, -1, 2065], [0, 1, -1, -1, -1870], [4, 0, -1, -1, 1828], [0, 1, 0, 1, -1794],
  [0, 0, 0, 3, -1749], [0, 1, -1, 1, -1565], [1, 0, 0, 1, -1491], [0, 1, 1, 1, -1475],
  [0, 1, 1, -1, -1410], [0, 1, 0, -1, -1344], [1, 0, 0, -1, -1335], [0, 0, 3, 1, 1107],
  [4, 0, 0, -1, 1021], [4, 0, -1, 1, 833],
];

/** Seconds by which uniform (ephemeris) time runs ahead of clock (universal) time, linearly interpolated by year. */
function deltaTSeconds(year: number): number {
  const table: ReadonlyArray<readonly [number, number]> = [[1850, 7], [1900, -3], [1920, 21], [1940, 24], [1960, 33], [1980, 51], [2000, 64], [2020, 69], [2100, 93], [2200, 120]];
  const hi = table.findIndex(([y]) => year < y);
  if (hi === 0) return table[0]![1];
  if (hi < 0) return table[table.length - 1]![1];
  const [y0, v0] = table[hi - 1]!;
  const [y1, v1] = table[hi]!;
  return v0 + ((v1 - v0) * (year - y0)) / (y1 - y0);
}

/** Lunar mean-equinox geocentric ecliptic state (lon, lat in deg; r in km). */
function moonEclipticState(d: number): { lon: number; lat: number; r: number } {
  const T = (d + deltaTSeconds(2000 + d / 365.25) / 86400) / 36525.0;
  const Lp = wrapDeg(218.3164477 + 481267.88123421 * T - 0.0015786 * T * T + (T * T * T) / 538841);
  const D = wrapDeg(297.8501921 + 445267.1114034 * T - 0.0018819 * T * T + (T * T * T) / 545868) * DEG2RAD;
  const M = wrapDeg(357.5291092 + 35999.0502909 * T - 0.0001536 * T * T) * DEG2RAD;
  const Mp = wrapDeg(134.9633964 + 477198.8675055 * T + 0.0087414 * T * T + (T * T * T) / 69699) * DEG2RAD;
  const F = wrapDeg(93.272095 + 483202.0175233 * T - 0.0036539 * T * T - (T * T * T) / 3526000) * DEG2RAD;

  // Terms involving the Sun's anomaly shrink as the Earth's orbit becomes more circular.
  const E = 1 - 0.002516 * T - 0.0000074 * T * T;
  let sumL = 0;
  for (const [cd, cm, cmp, cf, coeff] of MOON_LONGITUDE_TERMS) {
    const ecc = cm === 0 ? 1 : Math.abs(cm) === 1 ? E : E * E;
    sumL += coeff * ecc * Math.sin(cd * D + cm * M + cmp * Mp + cf * F);
  }
  let sumR = 0;
  for (const [cd, cm, cmp, cf, coeff] of MOON_DISTANCE_TERMS) {
    const ecc = cm === 0 ? 1 : Math.abs(cm) === 1 ? E : E * E;
    sumR += coeff * ecc * Math.cos(cd * D + cm * M + cmp * Mp + cf * F);
  }
  let sumB = 0;
  for (const [cd, cm, cmp, cf, coeff] of MOON_LATITUDE_TERMS) {
    const ecc = cm === 0 ? 1 : Math.abs(cm) === 1 ? E : E * E;
    sumB += coeff * ecc * Math.sin(cd * D + cm * M + cmp * Mp + cf * F);
  }
  // Perturbations by Venus and Jupiter and the flattening of the Earth.
  const A1 = wrapDeg(119.75 + 131.849 * T) * DEG2RAD;
  const A2 = wrapDeg(53.09 + 479264.29 * T) * DEG2RAD;
  const A3 = wrapDeg(313.45 + 481266.484 * T) * DEG2RAD;
  sumL += 3958 * Math.sin(A1) + 1962 * Math.sin(Lp * DEG2RAD - F) + 318 * Math.sin(A2);
  sumB +=
    -2235 * Math.sin(Lp * DEG2RAD) +
    382 * Math.sin(A3) +
    175 * Math.sin(A1 - F) +
    175 * Math.sin(A1 + F) +
    127 * Math.sin(Lp * DEG2RAD - Mp) -
    115 * Math.sin(Lp * DEG2RAD + Mp);

  return {
    lon: wrapDeg(Lp + sumL / 1e6),
    lat: sumB / 1e6,
    r: 385000.56 + sumR / 1e3,
  };
}

/** Moon's mean-equinox ecliptic longitude. `d` is days of universal time from J2000. */
export function moonTropicalLon(d: number): number {
  return moonEclipticState(d).lon;
}

interface OrbitalElements {
  N0: number; Nd: number;
  i0: number; id: number;
  w0: number; wd: number;
  a: number;
  e0: number; ed: number;
  M0: number; Md: number;
}

const PLANET_ELEMENTS: Record<"Mercury" | "Venus" | "Mars" | "Jupiter" | "Saturn", OrbitalElements> = {
  Mercury: { N0: 48.3313, Nd: 3.24587e-5, i0: 7.0047, id: 5e-8, w0: 29.1241, wd: 1.01444e-5, a: 0.387098, e0: 0.205635, ed: 5.59e-10, M0: 168.6562, Md: 4.0923344368 },
  Venus: { N0: 76.6799, Nd: 2.4659e-5, i0: 3.3946, id: 2.75e-8, w0: 54.891, wd: 1.38374e-5, a: 0.72333, e0: 0.006773, ed: -1.302e-9, M0: 48.0052, Md: 1.6021302244 },
  Mars: { N0: 49.5574, Nd: 2.11081e-5, i0: 1.8497, id: -1.78e-8, w0: 286.5016, wd: 2.92961e-5, a: 1.523688, e0: 0.093405, ed: 2.516e-9, M0: 18.6021, Md: 0.5240207766 },
  Jupiter: { N0: 100.4542, Nd: 2.76854e-5, i0: 1.303, id: -1.557e-7, w0: 273.8777, wd: 1.64505e-5, a: 5.20256, e0: 0.048498, ed: 4.469e-9, M0: 19.895, Md: 0.0830853001 },
  Saturn: { N0: 113.6634, Nd: 2.3898e-5, i0: 2.4886, id: -1.081e-7, w0: 339.3939, wd: 2.97661e-5, a: 9.55475, e0: 0.055546, ed: -9.499e-9, M0: 316.967, Md: 0.0334442282 },
};

function planetGeocentricTropicalLon(
  planet: "Mercury" | "Venus" | "Mars" | "Jupiter" | "Saturn",
  d: number,
  earth: { xe: number; ye: number }
): number {
  const el = PLANET_ELEMENTS[planet];
  // Orbital elements at J2000 + d (note: Schlyter epoch is 2000-01-01 0h UT -> jd 2451543.5, so d_sch = d + 1.5)
  const ds = d + 1.5;
  const N = wrapDeg(el.N0 + el.Nd * ds) * DEG2RAD;
  const inc = (el.i0 + el.id * ds) * DEG2RAD;
  const w = wrapDeg(el.w0 + el.wd * ds) * DEG2RAD;
  const e = el.e0 + el.ed * ds;
  const Mdeg = wrapDeg(el.M0 + el.Md * ds);
  const E = solveKepler(Mdeg, e);

  const xv = el.a * (Math.cos(E) - e);
  const yv = el.a * Math.sqrt(1 - e * e) * Math.sin(E);
  const v = Math.atan2(yv, xv);
  const r = Math.hypot(xv, yv);

  const xh = r * (Math.cos(N) * Math.cos(v + w) - Math.sin(N) * Math.sin(v + w) * Math.cos(inc));
  const yh = r * (Math.sin(N) * Math.cos(v + w) + Math.cos(N) * Math.sin(v + w) * Math.cos(inc));

  let lonH = wrapDeg(Math.atan2(yh, xh) * RAD2DEG);
  const rH = Math.hypot(xh, yh);

  if (planet === "Jupiter" || planet === "Saturn") {
    const Mj = wrapDeg(19.895 + 0.0830853001 * ds) * DEG2RAD;
    const Ms = wrapDeg(316.967 + 0.0334442282 * ds) * DEG2RAD;
    if (planet === "Jupiter") {
      lonH +=
        -0.332 * Math.sin(2 * Mj - 5 * Ms - 67.6 * DEG2RAD) -
        0.056 * Math.sin(2 * Mj - 2 * Ms + 21 * DEG2RAD) +
        0.042 * Math.sin(3 * Mj - 5 * Ms + 21 * DEG2RAD) -
        0.036 * Math.sin(Mj - 2 * Ms) +
        0.022 * Math.cos(Mj - Ms) +
        0.023 * Math.sin(2 * Mj - 3 * Ms + 52 * DEG2RAD) -
        0.016 * Math.sin(Mj - 5 * Ms - 69 * DEG2RAD);
    } else {
      lonH +=
        0.812 * Math.sin(2 * Mj - 5 * Ms - 67.6 * DEG2RAD) -
        0.229 * Math.cos(2 * Mj - 4 * Ms - 2 * DEG2RAD) +
        0.119 * Math.sin(Mj - 2 * Ms - 3 * DEG2RAD) +
        0.046 * Math.sin(2 * Mj - 6 * Ms - 69 * DEG2RAD) +
        0.014 * Math.sin(Mj - 3 * Ms + 32 * DEG2RAD);
    }
  }

  const xhc = rH * Math.cos(lonH * DEG2RAD);
  const yhc = rH * Math.sin(lonH * DEG2RAD);
  const xg = xhc - earth.xe;
  const yg = yhc - earth.ye;
  return wrapDeg(Math.atan2(yg, xg) * RAD2DEG);
}

function rahuTropicalLon(d: number, mode: RahuNodeMode): number {
  const T = d / 36525.0;
  const meanNode = wrapDeg(125.04455501 - 1934.1361849 * T + 0.0020762 * T * T + (T * T * T) / 467410);
  if (mode === "mean") return meanNode;

  // Instantaneous osculating lunar ascending node (h = r × v, Ω = atan2(hx, -hy)) — matches Swiss Ephemeris TRUE_NODE.
  const dt = 0.001; // 86.4s central difference
  const toVec = (dj: number): [number, number, number] => {
    const m = moonEclipticState(dj);
    const lon = m.lon * DEG2RAD;
    const lat = m.lat * DEG2RAD;
    return [m.r * Math.cos(lat) * Math.cos(lon), m.r * Math.cos(lat) * Math.sin(lon), m.r * Math.sin(lat)];
  };
  const r0 = toVec(d - dt);
  const r1 = toVec(d);
  const r2 = toVec(d + dt);
  const vx = (r2[0] - r0[0]) / (2 * dt);
  const vy = (r2[1] - r0[1]) / (2 * dt);
  const vz = (r2[2] - r0[2]) / (2 * dt);
  const hx = r1[1] * vz - r1[2] * vy;
  const hy = r1[2] * vx - r1[0] * vz;
  return wrapDeg(Math.atan2(hx, -hy) * RAD2DEG);
}

export function computeTropicalLagnaAndMc(
  jd: number,
  lat: number,
  lng: number
): { lagnaTropical: number; mcTropical: number } {
  const d = jd - 2451545.0;
  const T = d / 36525.0;
  const gmst = wrapDeg(280.46061837 + 360.98564736629 * d + 0.000387933 * T * T);
  const lstRad = wrapDeg(gmst + lng) * DEG2RAD;
  const epsRad = (23.439291 - 0.0130042 * T) * DEG2RAD;
  const latRad = lat * DEG2RAD;

  const mcTropical = wrapDeg(
    Math.atan2(Math.sin(lstRad), Math.cos(lstRad) * Math.cos(epsRad)) * RAD2DEG
  );
  const lagnaTropical = wrapDeg(
    Math.atan2(
      Math.cos(lstRad),
      -(Math.sin(lstRad) * Math.cos(epsRad) + Math.tan(latRad) * Math.sin(epsRad))
    ) * RAD2DEG
  );
  return { lagnaTropical, mcTropical };
}

function getDignity(
  planet: PlanetKey,
  signIndex: number
): { en: PlanetPosition["dignityEn"]; hi: string } {
  if (EXALT_SIGN[planet] === signIndex) return { en: "Exalted", hi: "उच्च" };
  if (DEBIL_SIGN[planet] === signIndex) return { en: "Debilitated", hi: "नीच" };
  if (OWN_SIGNS[planet]?.includes(signIndex)) return { en: "Own sign", hi: "स्वराशि" };
  const signLord = RASHI_LORDS[signIndex] ?? "Sun";
  const pf = (PLANET_FRIENDS as Record<string, { friends: readonly string[]; neutral: readonly string[] } | undefined>)[planet];
  if (pf?.friends.includes(signLord)) return { en: "Friendly", hi: "मित्र" };
  if (pf?.neutral.includes(signLord)) return { en: "Neutral", hi: "सम" };
  if (pf) return { en: "Enemy sign", hi: "शत्रु" };
  return { en: "Neutral", hi: "सम" };
}

/** Classical Parashari Baladi Avastha (BPHS Ch. 45): 6° bands, ascending in odd signs & reversed in even signs. */
export function computeBaladiAvastha(
  signIndex: number,
  degInSign: number
): { en: PlanetPosition["avasthaEn"]; hi: string } {
  const safeDeg = Math.max(0, Math.min(29.9999, degInSign));
  const band = Math.min(4, Math.floor(safeDeg / 6));
  const idx = ((signIndex % 2) + 2) % 2 === 0 ? band : 4 - band;
  const states: readonly [PlanetPosition["avasthaEn"], string][] = [
    ["Bal", "बाल"],
    ["Kumar", "कुमार"],
    ["Yuva", "युवा"],
    ["Vriddha", "वृद्ध"],
    ["Mrit", "मृत"],
  ];
  const [en, hi] = states[idx]!;
  return { en, hi };
}

function computeChalitHouse(lon: number, cusps: { midLon: number }[]): number {
  for (let i = 0; i < 12; i++) {
    const curMid = cusps[i]!.midLon;
    const prevMid = cusps[(i + 11) % 12]!.midLon;
    const nextMid = cusps[(i + 1) % 12]!.midLon;
    const spanPrev = wrapDeg(curMid - prevMid);
    const spanNext = wrapDeg(nextMid - curMid);
    const sandhiStart = wrapDeg(curMid - spanPrev / 2);
    const sandhiEnd = wrapDeg(curMid + spanNext / 2);
    const width = wrapDeg(sandhiEnd - sandhiStart);
    const rel = wrapDeg(lon - sandhiStart);
    if (rel <= width) return i + 1;
  }
  return 1;
}

export function sunSiderealLonAtJd(jd: number, system: AyanamsaSystem = "lahiri"): number {
  const earth = sunHeliocentricEarthPos(jd - 2451545.0);
  return wrapDeg(earth.sunTropicalLon + aberrationDeg(earth.sunTropicalLon, earth.sunTropicalLon) - getAyanamsaDeg(jd, system));
}

export function computePlanetaryStateAtJd(params: {
  jd: number;
  lat?: number;
  lng?: number;
  ayanamsa?: AyanamsaSystem;
  rahuMode?: RahuNodeMode;
}): {
  jd: number;
  ayanamsa: AyanamsaSystem;
  ayanamsaDeg: number;
  ayanamsaDms: string;
  rahuMode: RahuNodeMode;
  lagnaSiderealLon: number;
  lagnaSignIndex: number;
  lagnaDms: string;
  lagnaTropicalLon: number;
  mcSiderealLon: number;
  planets: PlanetPosition[];
  chalit: BhavChalitInfo;
} {
  const lat = params.lat ?? 28.6139;
  const lng = params.lng ?? 77.2090;
  const aySystem = params.ayanamsa ?? "lahiri";
  const rahuMode = params.rahuMode ?? "true";
  const jd = params.jd;
  const d = jd - 2451545.0;
  const ayDeg = getAyanamsaDeg(jd, aySystem);

  const { lagnaTropical, mcTropical } = computeTropicalLagnaAndMc(jd, lat, lng);
  const lagnaSiderealLon = wrapDeg(lagnaTropical - ayDeg);
  const mcSiderealLon = wrapDeg(mcTropical - ayDeg);
  const lagnaSignIndex = Math.floor(lagnaSiderealLon / 30) % 12;

  // Compute Sripati-lite / Equal Bhava cusps centered on Lagna
  const cusps = Array.from({ length: 12 }, (_, idx) => {
    const midLon = wrapDeg(lagnaSiderealLon + idx * 30);
    const signIdx = Math.floor(midLon / 30) % 12;
    return {
      house: idx + 1,
      midLon,
      midDms: `${rashiShort(signIdx)} ${formatDms(midLon % 30)}`,
      signIndex: signIdx,
    };
  });

  const computeAtOffset = (offsetDays: number): Record<PlanetKey, { sid: number; trop: number }> => {
    const dj = d + offsetDays;
    const ay = getAyanamsaDeg(jd + offsetDays, aySystem);
    const earth = sunHeliocentricEarthPos(dj);
    const moonTrop = moonTropicalLon(dj);
    const marsTrop = planetGeocentricTropicalLon("Mars", dj, earth);
    const mercTrop = planetGeocentricTropicalLon("Mercury", dj, earth);
    const jupTrop = planetGeocentricTropicalLon("Jupiter", dj, earth);
    const venTrop = planetGeocentricTropicalLon("Venus", dj, earth);
    const satTrop = planetGeocentricTropicalLon("Saturn", dj, earth);
    const rahuTrop = rahuTropicalLon(dj, rahuMode);
    const ketuTrop = wrapDeg(rahuTrop + 180);
    const sunApparent = wrapDeg(earth.sunTropicalLon + aberrationDeg(earth.sunTropicalLon, earth.sunTropicalLon));
    const seen = (lon: number) => wrapDeg(lon + aberrationDeg(lon, earth.sunTropicalLon));

    const at = (trop: number) => ({ trop, sid: wrapDeg(trop - ay) });
    return {
      Sun: at(sunApparent),
      Moon: at(moonTrop),
      Mars: at(seen(marsTrop)),
      Mercury: at(seen(mercTrop)),
      Jupiter: at(seen(jupTrop)),
      Venus: at(seen(venTrop)),
      Saturn: at(seen(satTrop)),
      Rahu: { trop: rahuTrop, sid: wrapDeg(rahuTrop - ay) },
      Ketu: { trop: ketuTrop, sid: wrapDeg(ketuTrop - ay) },
    };
  };

  const nowPos = computeAtOffset(0);
  const prevPos = computeAtOffset(-0.5);
  const nextPos = computeAtOffset(0.5);
  const sunLon = nowPos.Sun.sid;

  const planets: PlanetPosition[] = PLANET_META.map((meta, idx) => {
    const cur = nowPos[meta.key];
    const pSid = prevPos[meta.key].sid;
    const nSid = nextPos[meta.key].sid;
    let delta = nSid - pSid;
    if (delta > 180) delta -= 360;
    if (delta < -180) delta += 360;
    const retrograde = idx >= 2 && idx <= 6 ? delta < 0 : idx >= 7; // Rahu/Ketu are retrograde; Sun/Moon never

    const signIndex = Math.floor(cur.sid / 30) % 12;
    const degInSign = cur.sid % 30;
    const tropSignIdx = Math.floor(cur.trop / 30) % 12;
    const nakIdx = Math.floor(cur.sid / (360 / 27)) % 27;
    const nakInfo = NAKSHATRAS[nakIdx]!;
    const pada = (Math.floor((cur.sid % (360 / 27)) / (360 / 108)) % 4) + 1;
    const house = ((signIndex - lagnaSignIndex + 12) % 12) + 1;
    const chalitHouse = computeChalitHouse(cur.sid, cusps);

    const sunDiff = Math.abs(wrapDeg(cur.sid - sunLon));
    const angularDist = sunDiff > 180 ? 360 - sunDiff : sunDiff;
    const combustLimit =
      meta.key === "Mars"
        ? 17
        : meta.key === "Mercury"
        ? retrograde
          ? 12
          : 14
        : meta.key === "Jupiter"
        ? 11
        : meta.key === "Venus"
        ? retrograde
          ? 8
          : 10
        : meta.key === "Saturn"
        ? 15
        : -1;
    const combust = combustLimit > 0 && angularDist <= combustLimit;
    const dignity = getDignity(meta.key, signIndex);
    const avastha = computeBaladiAvastha(signIndex, degInSign);

    return {
      id: idx,
      key: meta.key,
      nameEn: meta.en,
      nameHi: meta.hi,
      shortEn: meta.shortEn,
      shortHi: meta.shortHi,
      siderealLon: Number(cur.sid.toFixed(4)),
      tropicalLon: Number(cur.trop.toFixed(4)),
      signIndex,
      signNameEn: rashiShort(signIndex),
      signNameHi: RASHIS[signIndex]!.hi,
      degreeInSign: Number(degInSign.toFixed(4)),
      dms: formatDms(degInSign),
      tropicalDms: formatDms(cur.trop % 30),
      tropicalSignEn: RASHIS[tropSignIdx]!.en,
      tropicalSignHi: RASHIS[tropSignIdx]!.hi,
      nakshatraIndex: nakIdx,
      nakshatraNameEn: nakInfo.en,
      nakshatraNameHi: nakInfo.hi,
      pada,
      nakshatraLord: nakInfo.lord,
      house,
      chalitHouse,
      retrograde,
      combust,
      dignityEn: dignity.en,
      dignityHi: dignity.hi,
      avasthaEn: avastha.en,
      avasthaHi: avastha.hi,
    };
  });

  const shiftedPlanets = planets
    .filter((p) => p.house !== p.chalitHouse)
    .map((p) => ({
      key: p.key,
      nameEn: p.nameEn,
      nameHi: p.nameHi,
      rashiHouse: p.house,
      chalitHouse: p.chalitHouse,
    }));

  const ayD = Math.floor(ayDeg);
  const ayM = Math.floor((ayDeg - ayD) * 60);
  const ayS = Math.round(((ayDeg - ayD) * 60 - ayM) * 60);

  return {
    jd,
    ayanamsa: aySystem,
    ayanamsaDeg: Number(ayDeg.toFixed(5)),
    ayanamsaDms: `${ayD}°${String(ayM).padStart(2, "0")}'${String(ayS).padStart(2, "0")}"`,
    rahuMode,
    lagnaSiderealLon: Number(lagnaSiderealLon.toFixed(4)),
    lagnaSignIndex,
    lagnaDms: formatDms(lagnaSiderealLon % 30),
    lagnaTropicalLon: Number(lagnaTropical.toFixed(4)),
    mcSiderealLon: Number(mcSiderealLon.toFixed(4)),
    planets,
    chalit: {
      system: "Equal",
      mcSiderealLon: Number(mcSiderealLon.toFixed(4)),
      mcDms: `${rashiShort(Math.floor(mcSiderealLon / 30) % 12)} ${formatDms(mcSiderealLon % 30)}`,
      cusps,
      shiftedPlanets,
    },
  };
}

export function computePlanetaryState(params: {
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
}) {
  const tz = resolveHistoricalTzOffsetHours({
    dob: params.dob,
    time: params.time,
    timeUnknown: params.timeUnknown,
    tzName: params.tzName,
    place: params.place,
    lat: params.lat,
    lng: params.lng,
    tzOffsetHours: params.tzOffsetHours,
  });
  const effectiveTime = params.timeUnknown || !params.time ? "12:00" : params.time;
  const jd = toJulianDayExact(params.dob, effectiveTime, tz);
  return computePlanetaryStateAtJd({
    jd,
    lat: params.lat,
    lng: params.lng,
    ayanamsa: params.ayanamsa,
    rahuMode: params.rahuMode,
  });
}

// ==========================================
// SUNRISE / SUNSET & GHATI-PAL CONVERTER
// ==========================================
export function computeSunriseSunsetHours(
  dob: string,
  lat = 28.6139,
  lng = 77.209,
  tzOffsetHours = 5.5
): { sunriseHours: number; sunsetHours: number; sunriseStr: string; sunsetStr: string } {
  const midnight = toJulianDayExact(dob, "00:00", tzOffsetHours);
  const latRad = lat * DEG2RAD;

  // Local clock hours at which the Sun's upper limb crosses the horizon (refraction included: -0.833 degrees).
  const crossing = (side: -1 | 1): number => {
    let hours = 12 + side * 6;
    for (let i = 0; i < 4; i++) {
      const jd = midnight + hours / 24;
      const d = jd - 2451545.0;
      const T = d / 36525.0;
      const lon = sunHeliocentricEarthPos(d).sunTropicalLon;
      const lam = (lon + aberrationDeg(lon, lon)) * DEG2RAD;
      const eps = (23.439291 - 0.0130042 * T) * DEG2RAD;
      const ra = Math.atan2(Math.cos(eps) * Math.sin(lam), Math.cos(lam)) * RAD2DEG;
      const decl = Math.asin(Math.sin(eps) * Math.sin(lam));
      const gmst = 280.46061837 + 360.98564736629 * d + 0.000387933 * T * T;
      const hourAngle = ((wrapDeg(gmst + lng - ra) + 180) % 360) - 180;
      const cosH = (Math.sin(-0.833 * DEG2RAD) - Math.sin(latRad) * Math.sin(decl)) / (Math.cos(latRad) * Math.cos(decl));
      const target = side * Math.acos(Math.max(-1, Math.min(1, cosH))) * RAD2DEG;
      const miss = ((wrapDeg(target - hourAngle) + 180) % 360) - 180;
      hours += (miss / 360.98564736629) * 24;
    }
    return hours;
  };

  const sunriseHours = crossing(-1);
  const sunsetHours = crossing(1);

  const fmt = (hours: number): string => {
    const mins = ((Math.round(hours * 60) % 1440) + 1440) % 1440;
    const hh24 = Math.floor(mins / 60);
    const mm = mins % 60;
    const ampm = hh24 >= 12 ? "PM" : "AM";
    const hh12 = ((hh24 + 11) % 12) + 1;
    return `${String(hh12).padStart(2, "0")}:${String(mm).padStart(2, "0")} ${ampm}`;
  };

  return { sunriseHours, sunsetHours, sunriseStr: fmt(sunriseHours), sunsetStr: fmt(sunsetHours) };
}

export function convertGhatiPalToTime(params: {
  dob: string;
  ghati: number;
  pal: number;
  vipal?: number;
  lat?: number;
  lng?: number;
  tzOffsetHours?: number;
}): { time24: string; time12: string; nextDay: boolean; sunriseStr: string } {
  const { sunriseHours, sunriseStr } = computeSunriseSunsetHours(
    params.dob,
    params.lat ?? 28.6139,
    params.lng ?? 77.209,
    params.tzOffsetHours ?? 5.5
  );
  // 1 ghati = 24 min = 0.4 hr; 1 pal = 24 sec = 0.4 min; 1 vipal = 0.4 sec
  const elapsedHours =
    params.ghati * 0.4 + params.pal / 150 + (params.vipal ?? 0) / 9000;
  const totalHours = sunriseHours + elapsedHours;
  const nextDay = totalHours >= 24;
  const normHours = ((totalHours % 24) + 24) % 24;
  const h = Math.floor(normHours);
  const mFloat = (normHours - h) * 60;
  const m = Math.floor(mFloat);
  const s = Math.round((mFloat - m) * 60) % 60;
  const hh12 = ((h + 11) % 12) + 1;
  const ampm = h >= 12 ? "PM" : "AM";
  return {
    time24: `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`,
    time12: `${String(hh12).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")} ${ampm}`,
    nextDay,
    sunriseStr,
  };
}

// ==========================================
// PANCHANG & VIKRAM SAMVAT
// ==========================================
const VARA_EN = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const VARA_HI = ["रविवार", "सोमवार", "मंगलवार", "बुधवार", "गुरुवार", "शुक्रवार", "शनिवार"];

const TITHI_NAMES = [
  ["Pratipada", "प्रतिपदा"], ["Dwitiya", "द्वितीया"], ["Tritiya", "तृतीया"],
  ["Chaturthi", "चतुर्थी"], ["Panchami", "पंचमी"], ["Shashthi", "षष्ठी"],
  ["Saptami", "सप्तमी"], ["Ashtami", "अष्टमी"], ["Navami", "नवमी"],
  ["Dashami", "दशमी"], ["Ekadashi", "एकादशी"], ["Dwadashi", "द्वादशी"],
  ["Trayodashi", "त्रयोदशी"], ["Chaturdashi", "चतुर्दशी"],
];

const NITYA_YOGAS: [string, string][] = [
  ["Vishkumbha", "विष्कुंभ"], ["Priti", "प्रीति"], ["Ayushman", "आयुष्मान"], ["Saubhagya", "सौभाग्य"],
  ["Shobhana", "शोभन"], ["Atiganda", "अतिगंड"], ["Sukarma", "सुकर्मा"], ["Dhriti", "धृति"],
  ["Shoola", "शूल"], ["Ganda", "गंड"], ["Vriddhi", "वृद्धि"], ["Dhruva", "ध्रुव"],
  ["Vyaghata", "व्याघात"], ["Harshana", "हर्षण"], ["Vajra", "वज्र"], ["Siddhi", "सिद्धि"],
  ["Vyatipata", "व्यतीपात"], ["Variyana", "वरीयान"], ["Parigha", "परिघ"], ["Shiva", "शिव"],
  ["Siddha", "सिद्ध"], ["Sadhya", "साध्य"], ["Shubha", "शुभ"], ["Shukla", "शुक्ल"],
  ["Brahma", "ब्रह्म"], ["Indra", "इंद्र"], ["Vaidhriti", "वैधृति"],
];

const LUNAR_MASAS: [string, string][] = [
  ["Chaitra", "चैत्र"], ["Vaishakha", "वैशाख"], ["Jyeshtha", "ज्येष्ठ"],
  ["Ashadha", "आषाढ़"], ["Shravana", "श्रावण"], ["Bhadrapada", "भाद्रपद"],
  ["Ashwin", "आश्विन"], ["Kartika", "कार्तिक"], ["Margashirsha", "मार्गशीर्ष"],
  ["Pausha", "पौष"], ["Magha", "माघ"], ["Phalguna", "फाल्गुन"],
];

const elongationAtJd = (jd: number) => {
  const d = jd - 2451545.0;
  return wrapDeg(moonTropicalLon(d) - sunHeliocentricEarthPos(d).sunTropicalLon);
};

/** The new moon nearest to `guess` (within a day and a half of it). */
function newMoonNear(guess: number): number {
  let lo = guess - 1.5;
  let hi = guess + 1.5;
  for (let i = 0; i < 20; i++) {
    const mid = (lo + hi) / 2;
    if (elongationAtJd(mid) > 180) lo = mid;
    else hi = mid;
  }
  return hi;
}

/**
 * The lunar month containing `jd`. A month is named after the Sun's sign at the new moon that opens it; when the Sun has not
 * changed sign by the next new moon the month is Adhik (intercalary). In the Purnimanta reckoning the dark fortnight
 * belongs to the following month, except inside an Adhik month, which keeps its own name throughout.
 */
export function lunarMonthAt(jd: number): { amantaIdx: number; purnimantaIdx: number; adhik: boolean } {
  const elong = elongationAtJd(jd);
  const start = newMoonNear(jd - elong / 12.1907);
  const next = newMoonNear(start + 29.53059);
  const sunSignAt = (t: number) => Math.floor(sunSiderealLonAtJd(t, "lahiri") / 30) % 12;
  const startSign = sunSignAt(start);
  const adhik = sunSignAt(next) === startSign;
  const amantaIdx = (startSign + 1) % 12;
  const purnimantaIdx = elong >= 180 && !adhik ? (amantaIdx + 1) % 12 : amantaIdx;
  return { amantaIdx, purnimantaIdx, adhik };
}

/** Vikram Samvat turns over on Chaitra Shukla Pratipada, in March or April. */
function vikramYearFor(gregorianYear: number, month: number, amantaIdx: number): number {
  const inNewSamvat = month > 4 || ((month === 3 || month === 4) && amantaIdx <= 1);
  return gregorianYear + (inNewSamvat ? 57 : 56);
}

export function computePanchang(params: {
  dob: string;
  time?: string;
  timeUnknown?: boolean;
  lat?: number;
  lng?: number;
  tzOffsetHours?: number;
  sunSiderealLon: number;
  moonSiderealLon: number;
}): PanchangInfo {
  const lat = params.lat ?? 28.6139;
  const lng = params.lng ?? 77.209;
  const tz = params.tzOffsetHours ?? 5.5;
  const effectiveTime = params.timeUnknown || !params.time ? "12:00" : params.time;
  const { sunriseHours, sunriseStr, sunsetStr } = computeSunriseSunsetHours(params.dob, lat, lng, tz);

  const [hh, mm] = effectiveTime.split(":").map(Number);
  const birthHours = (hh ?? 12) + (mm ?? 0) / 60;
  let hoursSinceSunrise = birthHours - sunriseHours;
  if (hoursSinceSunrise < 0) hoursSinceSunrise += 24;
  const totalVipal = Math.round(hoursSinceSunrise * 9000);
  const ghati = Math.floor(totalVipal / 3600) % 60;
  const pal = Math.floor((totalVipal % 3600) / 60);
  const vipal = totalVipal % 60;

  // Weekday (Vedic vara runs Sunrise-to-Sunrise if birth is before sunrise)
  const [y, m, d] = params.dob.split("-").map(Number);
  const utcDate = new Date(Date.UTC(y!, m! - 1, d!));
  let wdIdx = utcDate.getUTCDay();
  if (birthHours < sunriseHours) wdIdx = (wdIdx + 6) % 7;

  // Tithi
  const diff = wrapDeg(params.moonSiderealLon - params.sunSiderealLon);
  const tithiNumber = Math.floor(diff / 12) + 1; // 1..30
  const pakshaEn: "Shukla" | "Krishna" = tithiNumber <= 15 ? "Shukla" : "Krishna";
  const pakshaHi: "शुक्ल" | "कृष्ण" = tithiNumber <= 15 ? "शुक्ल" : "कृष्ण";
  let tithiNameEn = "";
  let tithiNameHi = "";
  if (tithiNumber === 15) {
    tithiNameEn = "Purnima";
    tithiNameHi = "पूर्णिमा";
  } else if (tithiNumber === 30) {
    tithiNameEn = "Amavasya";
    tithiNameHi = "अमावस्या";
  } else {
    const idx = ((tithiNumber - 1) % 15);
    tithiNameEn = TITHI_NAMES[idx]?.[0] ?? "Pratipada";
    tithiNameHi = TITHI_NAMES[idx]?.[1] ?? "प्रतिपदा";
  }

  // Yoga
  const yogaIdx = Math.floor(wrapDeg(params.sunSiderealLon + params.moonSiderealLon) / (360 / 27)) % 27;
  const [yogaNameEn, yogaNameHi] = NITYA_YOGAS[yogaIdx]!;

  // Karana (half-tithis 0..59)
  const halfTithi = Math.floor(diff / 6) % 60;
  let karanaEn = "Bava";
  let karanaHi = "बव";
  if (halfTithi === 0) { karanaEn = "Kimstughna"; karanaHi = "किंस्तुघ्न"; }
  else if (halfTithi === 57) { karanaEn = "Shakuni"; karanaHi = "शकुनि"; }
  else if (halfTithi === 58) { karanaEn = "Chatushpada"; karanaHi = "चतुष्पाद"; }
  else if (halfTithi === 59) { karanaEn = "Naga"; karanaHi = "नाग"; }
  else {
    const movables: [string, string][] = [
      ["Bava", "बव"], ["Balava", "बालव"], ["Kaulava", "कौलव"], ["Taitila", "तैतिल"],
      ["Garaja", "गरज"], ["Vanija", "वणिज"], ["Vishti (Bhadra)", "विष्टि (भद्रा)"],
    ];
    [karanaEn, karanaHi] = movables[(halfTithi - 1) % 7]!;
  }

  const jdBirth = toJulianDayExact(params.dob, effectiveTime, tz);
  const { amantaIdx, purnimantaIdx, adhik } = lunarMonthAt(jdBirth);
  const masa = (idx: number): [string, string] => {
    const [en, hi] = LUNAR_MASAS[idx]!;
    return adhik ? [`Adhik ${en}`, `अधिक ${hi}`] : [en, hi];
  };

  const vikramSamvat = vikramYearFor(y!, m!, amantaIdx);
  const shakaSamvat = vikramSamvat - 135;

  return {
    weekdayEn: VARA_EN[wdIdx]!,
    weekdayHi: VARA_HI[wdIdx]!,
    tithiNumber,
    tithiNameEn,
    tithiNameHi,
    pakshaEn,
    pakshaHi,
    yogaNameEn,
    yogaNameHi,
    karanaNameEn: karanaEn,
    karanaNameHi: karanaHi,
    masaAmantaEn: masa(amantaIdx)[0],
    masaAmantaHi: masa(amantaIdx)[1],
    masaPurnimantaEn: masa(purnimantaIdx)[0],
    masaPurnimantaHi: masa(purnimantaIdx)[1],
    vikramSamvat,
    shakaSamvat,
    sunrise: sunriseStr,
    sunset: sunsetStr,
    ishtakaal: { ghati, pal, vipal },
  };
}

/**
 * Gregorian date (IST, Delhi sunrise) for a Vikram Samvat date in the Purnimanta reckoning. The date is the day whose
 * sunrise tithi matches; a tithi that never touches a sunrise belongs to the day on which it begins.
 */
export function convertVikramSamvatToGregorian(params: {
  vikramYear: number;
  masaIndex: number; // 0 = Chaitra .. 11 = Phalguna
  paksha: "Shukla" | "Krishna";
  tithiDay: number; // 1..15
}): string {
  // A few years lose a month (Kshaya Masa); its days are then counted under the month before it.
  for (const masaIndex of [params.masaIndex, (params.masaIndex + 11) % 12]) {
    const hit = findSamvatDate({ ...params, masaIndex });
    if (hit) return hit;
  }
  return new Date(Date.UTC(params.vikramYear - 57, 2, 26)).toISOString().slice(0, 10);
}

function findSamvatDate(params: { vikramYear: number; masaIndex: number; paksha: "Shukla" | "Krishna"; tithiDay: number }): string | null {
  const wanted = (params.paksha === "Krishna" ? 15 : 0) + Math.max(1, Math.min(15, Math.trunc(params.tithiDay)));
  const from = Date.UTC(params.vikramYear - 57, 1, 15);
  let skipped: string | null = null;
  let previous: { iso: string; tithi: number } | null = null;

  for (let day = 0; day < 440; day++) {
    const iso = new Date(from + day * 86400000).toISOString().slice(0, 10);
    const rise = toJulianDayExact(iso, "00:00", 5.5) + computeSunriseSunsetHours(iso).sunriseHours / 24;
    const tithi = Math.floor(elongationAtJd(rise) / 12) + 1;
    const matches = (jd: number) => {
      const month = lunarMonthAt(jd);
      if (month.adhik || month.purnimantaIdx !== params.masaIndex) return false;
      const [y, m] = iso.split("-").map(Number);
      return vikramYearFor(y!, m!, month.amantaIdx) === params.vikramYear;
    };
    if (tithi === wanted && matches(rise)) return iso;
    // The wanted tithi began and ended between two sunrises.
    if (!skipped && previous && (wanted - previous.tithi + 30) % 30 === 1 && (tithi - wanted + 30) % 30 === 1) {
      const rise0 = toJulianDayExact(previous.iso, "00:00", 5.5) + 1;
      if (matches(rise0)) skipped = previous.iso;
    }
    previous = { iso, tithi };
  }
  return skipped;
}

// ==========================================
// SHODASHVARGA (DIVISIONAL CHARTS)
// ==========================================
export function computeVargaSign(siderealLon: number, divisor: number): number {
  const sign = Math.floor(siderealLon / 30) % 12;
  const deg = siderealLon % 30;
  const part = Math.min(divisor - 1, Math.floor((deg * divisor) / 30));

  switch (divisor) {
    case 1: // D1 Rashi
      return sign;
    case 2: { // D2 Hora (Parashara Sun/Moon)
      const isOdd = sign % 2 === 0;
      if (isOdd) return deg < 15 ? 4 : 3; // Leo (Sun) / Cancer (Moon)
      return deg < 15 ? 3 : 4;
    }
    case 3: // D3 Drekkana (1st, 5th, 9th)
      return (sign + part * 4) % 12;
    case 4: // D4 Chaturthamsha (1,4,7,10)
      return (sign + part * 3) % 12;
    case 7: // D7 Saptamsha (Odd starts own, Even starts 7th)
      return ((sign % 2 === 0 ? sign : sign + 6) + part) % 12;
    case 9: { // D9 Navamsa (Fire=0, Earth=9, Air=6, Water=3)
      const rem = sign % 4;
      const start = rem === 0 ? 0 : rem === 1 ? 9 : rem === 2 ? 6 : 3;
      return (start + part) % 12;
    }
    case 10: // D10 Dashamsha (Odd from own, Even from 9th)
      return ((sign % 2 === 0 ? sign : sign + 8) + part) % 12;
    case 12: // D12 Dwadashamsha
      return (sign + part) % 12;
    case 16: // D16 Shodashamsha (Movable=0, Fixed=4, Dual=8)
      return (((sign % 3) * 4) + part) % 12;
    case 24: // D24 Siddhamsha (Odd=Leo 4, Even=Cancer 3)
      return ((sign % 2 === 0 ? 4 : 3) + part) % 12;
    case 30: { // D30 Trimshamsha
      const odd = sign % 2 === 0;
      if (odd) {
        if (deg < 5) return 0;
        if (deg < 10) return 10;
        if (deg < 18) return 8;
        if (deg < 25) return 2;
        return 6;
      } else {
        if (deg < 5) return 1;
        if (deg < 12) return 5;
        if (deg < 20) return 11;
        if (deg < 25) return 9;
        return 7;
      }
    }
    default: // D60
      return (sign + part) % 12;
  }
}

export function computeAllVargas(
  lagnaSiderealLon: number,
  planets: PlanetPosition[]
): VargaChartSnapshot[] {
  const specs: { code: string; divisor: number; en: string; hi: string }[] = [
    { code: "D1", divisor: 1, en: "Rashi (Birth)", hi: "लग्न कुंडली" },
    { code: "D2", divisor: 2, en: "Hora (Wealth)", hi: "होरा (धन)" },
    { code: "D3", divisor: 3, en: "Drekkana (Siblings)", hi: "द्रेक्काण" },
    { code: "D4", divisor: 4, en: "Chaturthamsha (Assets)", hi: "चतुर्थांश" },
    { code: "D7", divisor: 7, en: "Saptamsha (Children)", hi: "सप्तांश (संतान)" },
    { code: "D9", divisor: 9, en: "Navamsa (Spouse & Dharma)", hi: "नवांश (विवाह व भाग्य)" },
    { code: "D10", divisor: 10, en: "Dashamsha (Career)", hi: "दशमांश (करियर)" },
    { code: "D12", divisor: 12, en: "Dwadashamsha (Parents)", hi: "द्वादशांश" },
    { code: "D16", divisor: 16, en: "Shodashamsha (Comforts)", hi: "षोडशांश" },
    { code: "D24", divisor: 24, en: "Chaturvimshamsha (Learning)", hi: "चतुर्विंशांश" },
    { code: "D30", divisor: 30, en: "Trimshamsha (Resilience)", hi: "त्रिंशांश" },
    { code: "D60", divisor: 60, en: "Shashtiamsha (Karma)", hi: "षष्ट्यांश" },
  ];

  return specs.map((sp) => ({
    code: sp.code,
    divisor: sp.divisor,
    nameEn: sp.en,
    nameHi: sp.hi,
    lagnaSignIndex: computeVargaSign(lagnaSiderealLon, sp.divisor),
    planetSignIndices: planets.map((p) => computeVargaSign(p.siderealLon, sp.divisor)),
  }));
}

// ==========================================
// GOCHAR SKY & SIGN INGRESS
// ==========================================
/** Current wall-clock date (`YYYY-MM-DD`) and time (`HH:MM`) in India Standard Time (UTC+05:30). */
export function nowIstDateTime(nowMs: number = Date.now()): { date: string; time: string } {
  const istIso = new Date(nowMs + 5.5 * 3600000).toISOString();
  return { date: istIso.slice(0, 10), time: istIso.slice(11, 16) };
}

export interface MuhuratDay {
  sunSignIndex: number;
  jupSignIndex: number;
  kharmas: boolean;
  chaturmas: boolean;
  adhikMaas: boolean;
  guruAsta: boolean;
  shukraAsta: boolean;
}

/**
 * Chaturmas runs from Devshayani (Ashadha Shukla Ekadashi) to Devuthani (Kartika Shukla Ekadashi). `amantaIdx` is the
 * amanta lunar month (0 = Chaitra) and `tithi` runs 1 to 30 from the new moon. Marriages resume on Devuthani itself.
 */
function inChaturmas(amantaIdx: number, adhik: boolean, tithi: number): boolean {
  if (amantaIdx === 3) return !adhik && tithi >= 11;
  if (amantaIdx === 7) return adhik || tithi < 11;
  return amantaIdx > 3 && amantaIdx < 7;
}

const muhuratDays = new Map<string, MuhuratDay>();

/** The traditional bars on marriage for one Indian calendar day, with the sky read at 06:00 IST. */
export function muhuratDay(dob: string, ayanamsa: AyanamsaSystem = "lahiri"): MuhuratDay {
  const key = `${dob}|${ayanamsa}`;
  const known = muhuratDays.get(key);
  if (known) return known;
  const state = computePlanetaryState({ dob, time: "06:00", ayanamsa });
  const sun = state.planets[0]!;
  const moon = state.planets[1]!;
  const jup = state.planets[4]!;
  const tithi = Math.floor(wrapDeg(moon.siderealLon - sun.siderealLon) / 12) + 1;
  const month = lunarMonthAt(state.jd);
  const day: MuhuratDay = {
    sunSignIndex: sun.signIndex,
    jupSignIndex: jup.signIndex,
    kharmas: sun.signIndex === 8 || sun.signIndex === 11, // Dhanu or Meena
    chaturmas: inChaturmas(month.amantaIdx, month.adhik, tithi),
    adhikMaas: month.adhik,
    guruAsta: jup.combust,
    shukraAsta: state.planets[5]!.combust,
  };
  if (muhuratDays.size > 4000) muhuratDays.clear();
  muhuratDays.set(key, day);
  return day;
}

export function computeGocharSky(
  dateStr?: string,
  ayanamsa: AyanamsaSystem = "lahiri",
  rahuMode: RahuNodeMode = "true",
  timeStr?: string
): GocharSkySnapshot {
  const hasExplicitDate = Boolean(dateStr && /^\d{4}-\d{2}-\d{2}$/.test(dateStr));
  const istNow = hasExplicitDate ? null : nowIstDateTime();
  const dob = hasExplicitDate ? dateStr! : istNow!.date;
  const time = timeStr && /^\d{2}:\d{2}(:\d{2})?$/.test(timeStr) ? timeStr.slice(0, 5) : istNow ? istNow.time : "12:00";
  const state = computePlanetaryState({ dob, time, lat: 28.6139, lng: 77.209, tzOffsetHours: 5.5, ayanamsa, rahuMode });
  const { chaturmas, kharmas, guruAsta, shukraAsta } = muhuratDay(dob, ayanamsa);

  // Approximate next sign ingress scan for Mars (2), Jupiter (4), Saturn (6), Rahu (7), Ketu (8)
  const nextIngress: Record<number, { date: string; nextSignIndex: number }> = {};
  const baseMs = Date.parse(`${dob}T12:00:00Z`);
  // Saturn comes from the exact table, so this page and the Sade Sati page can never disagree by a day.
  const shani = saturnStretchOn(dob, ayanamsa);
  const saturn = state.planets[6]!;
  if (saturn.signIndex !== shani.sign) {
    const degree = (saturn.signIndex + 1) % 12 === shani.sign ? 0 : 29.99;
    state.planets[6] = {
      ...saturn,
      signIndex: shani.sign,
      signNameEn: rashiShort(shani.sign),
      signNameHi: RASHIS[shani.sign]!.hi,
      degreeInSign: degree,
      dms: formatDms(degree),
    };
  }
  const afterShani = saturnStretchOn(shani.endDate, ayanamsa);
  nextIngress[6] = { date: shani.endDate, nextSignIndex: afterShani.sign };

  for (const pIdx of [2, 4, 7, 8]) {
    const startSign = state.planets[pIdx]!.signIndex;
    const stepDays = pIdx === 2 ? 7 : pIdx === 4 ? 14 : 21;
    const maxDays = pIdx === 2 ? 220 : 950;
    for (let day = stepDays; day <= maxDays; day += stepDays) {
      const scanDob = new Date(baseMs + day * 86400000).toISOString().slice(0, 10);
      const scan = computePlanetaryState({ dob: scanDob, time: "12:00", ayanamsa, rahuMode });
      if (scan.planets[pIdx]!.signIndex !== startSign) {
        // refine day-by-day backward
        let exactDob = scanDob;
        let nextSign = scan.planets[pIdx]!.signIndex;
        for (let b = 1; b < stepDays; b++) {
          const checkDob = new Date(baseMs + (day - b) * 86400000).toISOString().slice(0, 10);
          const check = computePlanetaryState({ dob: checkDob, time: "12:00", ayanamsa, rahuMode });
          if (check.planets[pIdx]!.signIndex === startSign) break;
          exactDob = checkDob;
          nextSign = check.planets[pIdx]!.signIndex;
        }
        nextIngress[pIdx] = { date: exactDob, nextSignIndex: nextSign };
        break;
      }
    }
  }

  return {
    date: dob,
    time,
    ayanamsa,
    rahuMode,
    planets: state.planets,
    lagnaSignIndex: state.lagnaSignIndex,
    chaturmas,
    kharmas,
    guruAsta,
    shukraAsta,
    nextIngress,
  };
}

export function getPlanetSignIndexForCityPreset(placeName?: string): { lat: number; lng: number; tz: number; tzName?: string } {
  const city = findCityByName(placeName);
  if (city) return { lat: city.lat, lng: city.lng, tz: city.tzOffsetHours, tzName: city.tzName ?? (city.country === "India" ? "Asia/Kolkata" : undefined) };
  return { lat: 28.6139, lng: 77.209, tz: 5.5, tzName: "Asia/Kolkata" };
}
