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

/** Mean/Equation Sidereal Mars Longitude (used for classical Manglik Dosha evaluation). */
export function siderealMarsLongitude(jd: number): number {
  const d = jd - 2451545.0;
  const M = normDeg(19.373 + 0.52402068 * d);
  const lHelio = normDeg(355.433 + 0.5240207 * d + 10.691 * Math.sin(M * DEG2RAD));
  const sunLon = normDeg(280.46 + 0.985647 * d + 1.915 * Math.sin((357.529 + 0.9856 * d) * DEG2RAD));
  const rMars = 1.52366;
  const x = rMars * Math.cos(lHelio * DEG2RAD) - Math.cos((sunLon + 180) * DEG2RAD);
  const y = rMars * Math.sin(lHelio * DEG2RAD) - Math.sin((sunLon + 180) * DEG2RAD);
  const geoTrop = normDeg(Math.atan2(y, x) * RAD2DEG);
  return normDeg(geoTrop - lahiriAyanamsa(jd));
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
