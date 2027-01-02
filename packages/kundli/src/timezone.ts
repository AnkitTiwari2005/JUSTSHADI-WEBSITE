import { findCityByName } from "./cities.ts";

export interface TzResolveInput {
  dob?: string; // YYYY-MM-DD
  time?: string; // HH:MM
  timeUnknown?: boolean;
  tzName?: string;
  place?: string;
  lat?: number;
  lng?: number;
  tzOffsetHours?: number;
}

const MONTH_OFFSET_US_POST_2007 = { startMonth: 3, startNth: 2, endMonth: 11, endNth: 1, stdStartHourUtc: 7 };

function nthSundayOfMonth(year: number, month1: number, nth: number): number {
  const firstDow = new Date(Date.UTC(year, month1 - 1, 1)).getUTCDay(); // 0=Sun..6=Sat
  const firstSun = 1 + ((7 - firstDow) % 7);
  return firstSun + (nth - 1) * 7;
}

function lastSundayOfMonth(year: number, month1: number): number {
  const daysInMonth = new Date(Date.UTC(year, month1, 0)).getUTCDate();
  const lastDow = new Date(Date.UTC(year, month1 - 1, daysInMonth)).getUTCDay();
  return daysInMonth - lastDow;
}

/** Resolves an IANA timezone name from explicit input, place/city catalog, or unambiguous NRI coordinates. */
export function resolveKundliTzName(input: {
  tzName?: string;
  place?: string;
  lat?: number;
  lng?: number;
  tzOffsetHours?: number;
}): string | undefined {
  const explicit = input.tzName?.trim();
  if (explicit) return explicit;

  const place = (input.place ?? "").trim();
  if (place) {
    const direct = findCityByName(place) ?? findCityByName(place.split(",")[0]?.trim());
    if (direct?.tzName) return direct.tzName;
    const pLower = place.toLowerCase();
    if (/\b(london|england|scotland|wales|uk|united kingdom|manchester|birmingham|leeds|glasgow)\b/.test(pLower)) {
      return "Europe/London";
    }
    if (/\b(canada|toronto|brampton|mississauga|ottawa|montreal|vancouver|surrey|calgary)\b/.test(pLower)) {
      const tz = input.tzOffsetHours;
      if (tz === -8 || /\b(vancouver|surrey|victoria|british columbia)\b/.test(pLower)) return "America/Vancouver";
      if (tz === -7 || /\b(calgary|edmonton|alberta)\b/.test(pLower)) return "America/Edmonton";
      if (tz === -6 || /\b(winnipeg|manitoba)\b/.test(pLower)) return "America/Winnipeg";
      if (tz === -4 && /\b(halifax|nova scotia)\b/.test(pLower)) return "America/Halifax";
      return "America/Toronto";
    }
    if (/\b(united states|usa|new york|nyc|new jersey|edison|chicago|dallas|houston|austin|san jose|san francisco|bay area|seattle|boston|los angeles|atlanta)\b/.test(pLower)) {
      const tz = input.tzOffsetHours;
      if (tz === -8 || /\b(san jose|san francisco|bay area|seattle|los angeles|california|washington)\b/.test(pLower)) {
        return "America/Los_Angeles";
      }
      if (tz === -7 && !/\b(phoenix|arizona)\b/.test(pLower)) return "America/Denver";
      if (tz === -6 || /\b(chicago|dallas|houston|austin|texas|illinois)\b/.test(pLower)) return "America/Chicago";
      if (!/\b(hawaii|honolulu)\b/.test(pLower)) return "America/New_York";
    }
    if (/\b(australia|sydney|melbourne|canberra|hobart|adelaide)\b/.test(pLower)) {
      if (/\b(brisbane|queensland|perth|darwin)\b/.test(pLower)) return undefined;
      if (/\b(adelaide)\b/.test(pLower)) return "Australia/Adelaide";
      if (/\b(melbourne|victoria|vic)\b/.test(pLower)) return "Australia/Melbourne";
      return "Australia/Sydney";
    }
    if (/\b(new zealand|auckland|wellington|christchurch)\b/.test(pLower)) return "Pacific/Auckland";
    if (/\b(germany|france|paris|berlin|munich|frankfurt|netherlands|amsterdam|switzerland|zurich|italy|rome|spain|madrid)\b/.test(pLower)) {
      return "Europe/Berlin";
    }
    if (/\b(india|bharat|delhi|mumbai|bengaluru|bangalore|chennai|kolkata|hyderabad|pune|jaipur|ahmedabad)\b/.test(pLower)) {
      return "Asia/Kolkata";
    }
  }

  const lat = input.lat;
  const lng = input.lng;
  const tz = input.tzOffsetHours;
  if (typeof lat === "number" && typeof lng === "number" && typeof tz === "number") {
    if (tz >= 0 && tz <= 1 && lat >= 49.5 && lat <= 61 && lng >= -11 && lng <= 2.5) return "Europe/London";
    if ((tz === 1 || tz === 2) && lat >= 36 && lat <= 71 && lng >= -9.5 && lng <= 24) return "Europe/Berlin";
    if ((tz === -5 || tz === -4) && lat >= 24 && lat <= 70 && lng >= -86 && lng <= -52) return "America/New_York";
    if ((tz === -6 || tz === -5) && lat >= 25 && lat <= 49 && lng >= -106 && lng < -86) return "America/Chicago";
    if ((tz === -8 || tz === -7) && lat >= 32 && lat <= 60 && lng >= -130 && lng <= -114) return "America/Los_Angeles";
    if ((tz === 10 || tz === 11) && lat <= -29 && lat >= -44 && lng >= 140 && lng <= 155) return "Australia/Sydney";
    if ((tz === 12 || tz === 13) && lat <= -34 && lat >= -48 && lng >= 165 && lng <= 179) return "Pacific/Auckland";
  }
  return undefined;
}

const dtfCache = new Map<string, Intl.DateTimeFormat>();

function getTzFormatter(tzName: string): Intl.DateTimeFormat | null {
  if (typeof Intl === "undefined" || typeof Intl.DateTimeFormat !== "function") return null;
  let fmt = dtfCache.get(tzName);
  if (fmt) return fmt;
  try {
    fmt = new Intl.DateTimeFormat("en-US", {
      timeZone: tzName,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23",
    });
    dtfCache.set(tzName, fmt);
    return fmt;
  } catch {
    return null;
  }
}

function intlOffsetMinutesAtUtc(utcMs: number, fmt: Intl.DateTimeFormat): number | null {
  const parts = fmt.formatToParts(new Date(utcMs));
  const map: Record<string, number> = {};
  for (const p of parts) {
    if (p.type !== "literal") map[p.type] = Number(p.value);
  }
  const y = map.year;
  const m = map.month;
  const d = map.day;
  const h = map.hour === 24 ? 0 : map.hour;
  const min = map.minute;
  const s = map.second ?? 0;
  if ([y, m, d, h, min, s].some((n) => !Number.isFinite(n))) return null;
  const wallAsUtcMs = Date.UTC(y!, m! - 1, d!, h!, min!, s!);
  return Math.round((wallAsUtcMs - utcMs) / 60000);
}

/** Pure-TS fallback DST evaluator when an embedded JS runtime lacks ICU timezone data for `tzName`. */
function fallbackDstOffsetHours(year: number, month: number, day: number, hour: number, tzName: string): number | null {
  if (tzName === "Asia/Kolkata") return 5.5;
  if (tzName === "Asia/Dubai") return 4;
  if (tzName === "Asia/Singapore") return 8;

  const localTs = Date.UTC(year, month - 1, day, Math.floor(hour), Math.round((hour % 1) * 60));

  if (tzName === "Europe/London" || tzName.startsWith("Europe/")) {
    const base = tzName === "Europe/London" ? 0 : 1;
    // UK 1968-1971 British Standard Time (+1 year-round from 1968-02-18 to 1971-10-31)
    if (tzName === "Europe/London" && localTs >= Date.UTC(1968, 1, 18) && localTs <= Date.UTC(1971, 9, 31, 3)) {
      return 1;
    }
    const startDay = lastSundayOfMonth(year, 3);
    const endDay = tzName === "Europe/London" && year < 1996 ? nthSundayOfMonth(year, 10, 4) : lastSundayOfMonth(year, 10);
    const startMs = Date.UTC(year, 2, startDay, 1);
    const endMs = Date.UTC(year, 9, endDay, 1);
    return localTs >= startMs && localTs < endMs ? base + 1 : base;
  }

  const naBases: Record<string, number> = {
    "America/New_York": -5,
    "America/Toronto": -5,
    "America/Chicago": -6,
    "America/Winnipeg": -6,
    "America/Denver": -7,
    "America/Edmonton": -7,
    "America/Los_Angeles": -8,
    "America/Vancouver": -8,
    "America/Halifax": -4,
  };
  if (tzName in naBases) {
    const base = naBases[tzName]!;
    let startDay: number;
    let startMonth: number;
    let endDay: number;
    let endMonth: number;
    if (year >= 2007) {
      startMonth = MONTH_OFFSET_US_POST_2007.startMonth;
      startDay = nthSundayOfMonth(year, startMonth, MONTH_OFFSET_US_POST_2007.startNth);
      endMonth = MONTH_OFFSET_US_POST_2007.endMonth;
      endDay = nthSundayOfMonth(year, endMonth, MONTH_OFFSET_US_POST_2007.endNth);
    } else if (year >= 1987) {
      startMonth = 4;
      startDay = nthSundayOfMonth(year, 4, 1);
      endMonth = 10;
      endDay = lastSundayOfMonth(year, 10);
    } else {
      startMonth = 4;
      startDay = lastSundayOfMonth(year, 4);
      endMonth = 10;
      endDay = lastSundayOfMonth(year, 10);
    }
    const startMs = Date.UTC(year, startMonth - 1, startDay, 2);
    const endMs = Date.UTC(year, endMonth - 1, endDay, 2);
    return localTs >= startMs && localTs < endMs ? base + 1 : base;
  }

  if (tzName.startsWith("Australia/")) {
    const base = tzName === "Australia/Adelaide" ? 9.5 : 10;
    const startDay = year >= 2008 ? nthSundayOfMonth(year, 10, 1) : lastSundayOfMonth(year, 10);
    const endDay = year >= 2008 ? nthSundayOfMonth(year, 4, 1) : lastSundayOfMonth(year, 3);
    const startMs = Date.UTC(year, 9, startDay, 2);
    const endMs = Date.UTC(year, 3, endDay, 3);
    return localTs >= startMs || localTs < endMs ? base + 1 : base;
  }

  if (tzName === "Pacific/Auckland") {
    const startDay = lastSundayOfMonth(year, 9);
    const endDay = year >= 2008 ? nthSundayOfMonth(year, 4, 1) : nthSundayOfMonth(year, 3, 3);
    const startMs = Date.UTC(year, 8, startDay, 2);
    const endMs = Date.UTC(year, year >= 2008 ? 3 : 2, endDay, 3);
    return localTs >= startMs || localTs < endMs ? 13 : 12;
  }

  return null;
}

/**
 * Resolves the historical local UTC offset in hours for a birth date, time, and city/IANA zone.
 * Handles DST (BST/EDT/PDT/AEDT/CEST/NZDT) automatically while leaving standard-time Indian and
 * explicit synthetic coordinates untouched (#22).
 */
export function resolveHistoricalTzOffsetHours(input: TzResolveInput): number {
  const fallbackTz = typeof input.tzOffsetHours === "number" && Number.isFinite(input.tzOffsetHours) ? input.tzOffsetHours : 5.5;
  const tzName = resolveKundliTzName(input);
  if (!tzName || !input.dob) return fallbackTz;

  const dobMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(input.dob.trim());
  if (!dobMatch) return fallbackTz;
  const year = Number(dobMatch[1]);
  const month = Number(dobMatch[2]);
  const day = Number(dobMatch[3]);

  let hour = 12;
  let minute = 0;
  if (!input.timeUnknown && input.time) {
    const tMatch = /^([01]?\d|2[0-3]):([0-5]\d)/.exec(input.time.trim());
    if (tMatch) {
      hour = Number(tMatch[1]);
      minute = Number(tMatch[2]);
    }
  }

  const fmt = getTzFormatter(tzName);
  if (fmt && year >= 1900 && year <= 2100) {
    const wallUtc = Date.UTC(year, month - 1, day, hour, minute, 0);
    // Iteratively solve utcMs = wallUtc - offset(utcMs)
    let offMin = intlOffsetMinutesAtUtc(wallUtc - Math.round(fallbackTz * 60) * 60000, fmt);
    if (offMin !== null) {
      const refined = intlOffsetMinutesAtUtc(wallUtc - offMin * 60000, fmt);
      if (refined !== null) offMin = refined;
      return Number((offMin / 60).toFixed(4));
    }
  }

  const ruleHours = fallbackDstOffsetHours(year, month, day, hour + minute / 60, tzName);
  return ruleHours !== null ? ruleHours : fallbackTz;
}
