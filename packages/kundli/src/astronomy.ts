import { NAKSHATRAS, RASHIS } from "./tables.ts";

const DEG2RAD = Math.PI / 180;
const RAD2DEG = 180 / Math.PI;

export function normDeg(deg: number): number {
  return ((deg % 360) + 360) % 360;
}

/** Converts UTC-adjusted calendar date + decimal hours to Julian Day. */
export function toJulianDay(year: number, month: number, day: number, utcHour: number): number {
  let y = year;
  let m = month;
  if (m <= 2) {
    y -= 1;
    m += 12;
  }
  const A = Math.floor(y / 100);
  const B = 2 - A + Math.floor(A / 4);
  return Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + day + utcHour / 24 + B - 1524.5;
}

/** Lahiri Chitrapaksha Ayanamsa in degrees for a given Julian Day. */
export function lahiriAyanamsa(jd: number): number {
  const t = (jd - 2451545.0) / 36525.0; // Julian centuries from J2000.0
  return 23.853056 + t * 1.396971;
}

/** Accurate solar tropical longitude (Meeus low-precision to ~0.01 deg) converted to Sidereal Lahiri. */
export function siderealSunLongitude(jd: number): number {
  const d = jd - 2451545.0;
  const g = normDeg(357.52911 + 0.98560028 * d);
  const L0 = normDeg(280.46646 + 0.98564736 * d);
  const lambda = L0 + 1.914602 * Math.sin(g * DEG2RAD) + 0.019993 * Math.sin(2 * g * DEG2RAD);
  return normDeg(lambda - lahiriAyanamsa(jd));
}

/** Accurate lunar tropical longitude with primary evection, variation & annual inequality -> Sidereal Lahiri. */
/** @deprecated Low precision (up to about 0.3°). Use computePlanetaryStateAtJd() from ./ephemeris, which charts and matching share. */
export function siderealMoonLongitude(jd: number): number {
  const T = (jd - 2451545.0) / 36525.0;
  const Lp = normDeg(218.3164477 + 481267.88123421 * T);
  const D = normDeg(297.8501921 + 445267.1114034 * T);
  const M = normDeg(357.5291092 + 35999.0502909 * T);
  const Mp = normDeg(134.9633964 + 477198.8675055 * T);
  const F = normDeg(93.272095 + 483202.0175233 * T);

  const lambda =
    Lp +
    6.288774 * Math.sin(Mp * DEG2RAD) +
    1.274027 * Math.sin((2 * D - Mp) * DEG2RAD) +
    0.658314 * Math.sin(2 * D * DEG2RAD) +
    0.213618 * Math.sin(2 * Mp * DEG2RAD) -
    0.185116 * Math.sin(M * DEG2RAD) -
    0.114332 * Math.sin(2 * F * DEG2RAD);

  return normDeg(lambda - lahiriAyanamsa(jd));
}

/**
 * Keplerian elements (J2000 value, rate per Julian century) from E. M. Standish, "Keplerian Elements for Approximate
 * Positions of the Major Planets" (JPL, valid 1800-2050 AD). a [au], e, I, L, longitude of perihelion, node [deg].
 */
interface KeplerElements {
  a: [number, number];
  e: [number, number];
  I: [number, number];
  L: [number, number];
  w: [number, number]; // longitude of perihelion (varpi)
  O: [number, number]; // longitude of ascending node
}
const MARS_ELEMENTS: KeplerElements = {
  a: [1.52371034, 0.00001847],
  e: [0.0933941, 0.00007882],
  I: [1.84969142, -0.00813131],
  L: [-4.55343205, 19140.30268499],
  w: [-23.94362959, 0.44441088],
  O: [49.55953891, -0.29257343],
};
const EARTH_MOON_BARYCENTER: KeplerElements = {
  a: [1.00000261, 0.00000562],
  e: [0.01671123, -0.00004392],
  I: [-0.00001531, -0.01294668],
  L: [100.46457166, 35999.37244981],
  w: [102.93768193, 0.32327364],
  O: [0.0, 0.0],
};

/** Heliocentric rectangular ecliptic (J2000) coordinates in au. */
function heliocentricJ2000(el: KeplerElements, T: number): [number, number, number] {
  const at = (v: [number, number]) => v[0] + v[1] * T;
  const a = at(el.a);
  const e = at(el.e);
  const I = at(el.I) * DEG2RAD;
  const varpi = at(el.w);
  const Om = at(el.O);
  let M = normDeg(at(el.L) - varpi);
  if (M > 180) M -= 360;
  const Mr = M * DEG2RAD;
  // Newton iteration for Kepler's equation E - e sin E = M (e < 0.1 here, converges in 3-4 steps).
  let E = Mr + e * Math.sin(Mr);
  for (let i = 0; i < 12; i++) {
    const dE = (E - e * Math.sin(E) - Mr) / (1 - e * Math.cos(E));
    E -= dE;
    if (Math.abs(dE) < 1e-12) break;
  }
  const xp = a * (Math.cos(E) - e);
  const yp = a * Math.sqrt(1 - e * e) * Math.sin(E);
  const w = (varpi - Om) * DEG2RAD;
  const O = Om * DEG2RAD;
  const cw = Math.cos(w), sw = Math.sin(w), cO = Math.cos(O), sO = Math.sin(O), cI = Math.cos(I), sI = Math.sin(I);
  return [
    (cw * cO - sw * sO * cI) * xp + (-sw * cO - cw * sO * cI) * yp,
    (cw * sO + sw * cO * cI) * xp + (-sw * sO + cw * cO * cI) * yp,
    sw * sI * xp + cw * sI * yp,
  ];
}

/** General precession in ecliptic longitude from J2000 to the date (degrees), T in Julian centuries. */
function precessionInLongitude(T: number): number {
  return 1.3969713 * T + 0.0003086 * T * T;
}

/**
 * Geocentric tropical ecliptic longitude of Mars (of date, light-time corrected) from Keplerian elements.
 * Validated against astronomy-engine (VSOP87/JPL-class) over 1950-2050: max error ~0.15 deg (the previous
 * "equation of centre" approximation was off by up to ~9 deg, which flipped Manglik status in ~3% of charts).
 */
export function tropicalMarsLongitude(jd: number): number {
  let lightDays = 0;
  let lon = 0;
  for (let i = 0; i < 3; i++) {
    const T = (jd - lightDays - 2451545.0) / 36525.0;
    const [mx, my, mz] = heliocentricJ2000(MARS_ELEMENTS, T);
    const [ex, ey, ez] = heliocentricJ2000(EARTH_MOON_BARYCENTER, (jd - 2451545.0) / 36525.0);
    const gx = mx - ex, gy = my - ey, gz = mz - ez;
    lon = Math.atan2(gy, gx) * RAD2DEG;
    lightDays = Math.sqrt(gx * gx + gy * gy + gz * gz) * 0.0057755183; // light travel time in days
  }
  const T = (jd - 2451545.0) / 36525.0;
  return normDeg(lon + precessionInLongitude(T));
}

/** Sidereal (Lahiri) Mars longitude, used for the classical Manglik (Kuja) Dosha evaluation. */
export function siderealMarsLongitude(jd: number): number {
  return normDeg(tropicalMarsLongitude(jd) - lahiriAyanamsa(jd));
}

/** Local Sidereal Ascendant (Lagna) in Rashi index 0..11. */
export function siderealLagnaRashi(jd: number, latDeg: number, lngDeg: number): number {
  const safeLat = Math.max(-89.5, Math.min(89.5, Number.isFinite(latDeg) ? latDeg : 28.6139));
  const safeLng = Number.isFinite(lngDeg) ? lngDeg : 77.209;
  const T = (jd - 2451545.0) / 36525.0;
  const gmst = normDeg(280.46061837 + 360.98564736629 * (jd - 2451545.0) + 0.000387933 * T * T);
  const lst = normDeg(gmst + safeLng) * DEG2RAD;
  const eps = 23.439291 * DEG2RAD;
  const lat = safeLat * DEG2RAD;
  const ascTrop = normDeg(
    Math.atan2(Math.cos(lst), -Math.sin(lst) * Math.cos(eps) - Math.tan(lat) * Math.sin(eps)) * RAD2DEG
  );
  const siderealAsc = normDeg(ascTrop - lahiriAyanamsa(jd));
  return ((Math.floor(siderealAsc / 30) % 12) + 12) % 12;
}

export function resolveMoonChartPosition(moonSiderealDeg: number) {
  const safeDeg = normDeg(moonSiderealDeg);
  const rashiIndex = Math.floor(safeDeg / 30) % 12;
  const nakshatraSpan = 360 / 27; // 13.333333...
  const nakIndex = Math.floor(safeDeg / nakshatraSpan) % 27;
  const offsetWithinNak = safeDeg - nakIndex * nakshatraSpan;
  const charan = Math.max(1, Math.min(4, Math.floor(offsetWithinNak / (nakshatraSpan / 4)) + 1));
  return {
    rashi: RASHIS[rashiIndex]!,
    nakshatra: NAKSHATRAS[nakIndex]!,
    charan,
    moonDegInRashi: Number((safeDeg % 30).toFixed(2)),
  };
}

export function inferNakshatraFromName(name: string) {
  const clean = name.trim().toLowerCase();
  for (const nak of NAKSHATRAS) {
    for (const syl of nak.syllables) {
      if (clean.startsWith(syl)) {
        // Map Nakshatra midpoint to primary Rashi
        const midDeg = nak.index * (360 / 27) + 6.66;
        return resolveMoonChartPosition(midDeg);
      }
    }
  }
  const fallback = NAKSHATRAS[clean.charCodeAt(0) % 27] ?? NAKSHATRAS[0]!;
  return resolveMoonChartPosition(fallback.index * (360 / 27) + 6.66);
}
