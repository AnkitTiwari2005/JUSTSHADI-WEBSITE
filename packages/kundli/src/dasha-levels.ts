import type { AntardashaPeriod, MahadashaPeriod } from "./advanced.ts";
import type { PlanetKey } from "./ephemeris.ts";

export const VIMSHOTTARI_SEQ: readonly PlanetKey[] = [
  "Ketu",
  "Venus",
  "Sun",
  "Moon",
  "Mars",
  "Rahu",
  "Jupiter",
  "Saturn",
  "Mercury",
] as const;

export const VIMSHOTTARI_PLANET_YEARS: Readonly<Record<string, number>> = {
  Ketu: 7,
  Venus: 20,
  Sun: 6,
  Moon: 10,
  Mars: 7,
  Rahu: 18,
  Jupiter: 16,
  Saturn: 19,
  Mercury: 17,
};

export type DashaLevel = "mahadasha" | "antardasha" | "pratyantar" | "sookshma" | "praana";

export interface SubDashaPeriod {
  level: DashaLevel;
  lord: PlanetKey;
  startMs: number;
  endMs: number;
  /** YYYY-MM-DD in IST for display/comparison. */
  startDate: string;
  endDate: string;
  /** Exact IST date + 24h time (`DD-MM-YYYY HH:MM`) for Sookshma & Praana precision. */
  startIst: string;
  endIst: string;
  durationDays: number;
  isCurrent: boolean;
}

export interface FiveLevelDashaStack {
  mahadasha: SubDashaPeriod;
  antardasha: SubDashaPeriod;
  pratyantar: SubDashaPeriod;
  sookshma: SubDashaPeriod;
  praana: SubDashaPeriod;
  pratyantars: SubDashaPeriod[];
  sookshmas: SubDashaPeriod[];
  praanas: SubDashaPeriod[];
}

export interface PraanaDashaWindowGroup {
  mdLord: PlanetKey;
  adLord: PlanetKey;
  pdLord: PlanetKey;
  sookshma: SubDashaPeriod;
  praanas: SubDashaPeriod[];
}

const IST_OFFSET_MS = 5.5 * 3600 * 1000;

/** Parses an ISO `YYYY-MM-DD` date string using the same noon-UTC anchor as `buildVimshottariDashas`. */
export function parseDashaDateMs(isoDate: string): number {
  return Date.parse(`${isoDate.slice(0, 10)}T12:00:00Z`);
}

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

/** Formats a timestamp as `DD-MM-YYYY` or `DD-MM-YYYY HH:MM` in IST (+05:30). */
export function formatDashaIst(ms: number, includeTime = false): string {
  const d = new Date(ms + IST_OFFSET_MS);
  const datePart = `${pad2(d.getUTCDate())}-${pad2(d.getUTCMonth() + 1)}-${d.getUTCFullYear()}`;
  if (!includeTime) return datePart;
  return `${datePart} ${pad2(d.getUTCHours())}:${pad2(d.getUTCMinutes())}`;
}

/** Formats a compact IST timestamp (`DD-MM HH:MM`) for multi-block Praana tables. */
export function formatDashaCompactIst(ms: number): string {
  const d = new Date(ms + IST_OFFSET_MS);
  return `${pad2(d.getUTCDate())}-${pad2(d.getUTCMonth() + 1)} ${pad2(d.getUTCHours())}:${pad2(d.getUTCMinutes())}`;
}

function toIsoDateIst(ms: number): string {
  const d = new Date(ms + IST_OFFSET_MS);
  return `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}`;
}

/** Human-compact duration text (e.g. `1y 4m`, `18d 6h`, `4h 20m`). */
export function formatDashaSpan(durationDays: number, lang: "en" | "hi" = "en"): string {
  const hi = lang === "hi";
  if (durationDays >= 365) {
    const yrs = Math.floor(durationDays / 365.2425);
    const mos = Math.round(((durationDays - yrs * 365.2425) / 30.436875));
    if (mos >= 12) return `${yrs + 1}${hi ? " व" : "y"}`;
    return mos > 0 ? `${yrs}${hi ? " व " : "y "}${mos}${hi ? " मा" : "m"}` : `${yrs}${hi ? " व" : "y"}`;
  }
  if (durationDays >= 60) {
    const mos = Math.floor(durationDays / 30.436875);
    const days = Math.round(durationDays - mos * 30.436875);
    return days > 0 ? `${mos}${hi ? " मा " : "m "}${days}${hi ? " दि" : "d"}` : `${mos}${hi ? " मा" : "m"}`;
  }
  if (durationDays >= 2) {
    const days = Math.floor(durationDays);
    const hrs = Math.round((durationDays - days) * 24);
    return hrs > 0 && days < 15 ? `${days}${hi ? " दि " : "d "}${hrs}${hi ? " घं" : "h"}` : `${days}${hi ? " दि" : "d"}`;
  }
  const totalMins = Math.max(1, Math.round(durationDays * 24 * 60));
  const hrs = Math.floor(totalMins / 60);
  const mins = totalMins % 60;
  if (hrs === 0) return `${mins}${hi ? " मि" : "m"}`;
  return mins > 0 ? `${hrs}${hi ? " घं " : "h "}${mins}${hi ? " मि" : "m"}` : `${hrs}${hi ? " घं" : "h"}`;
}

/**
 * Computes the exact 9 Vimshottari sub-periods for any parent period (Pratyantar inside AD,
 * Sookshma inside Pratyantar, or Praana inside Sookshma).
 * Each sub-period takes `parentDuration * (VIMSHOTTARI_PLANET_YEARS[subLord] / 120)`.
 */
export function computeVimshottariSubDashas(params: {
  parentLord: PlanetKey;
  parentStartMs: number;
  parentEndMs: number;
  level: DashaLevel;
  nowMs?: number;
}): SubDashaPeriod[] {
  const { parentLord, parentStartMs, parentEndMs, level, nowMs = Date.now() } = params;
  const spanMs = Math.max(0, parentEndMs - parentStartMs);
  const startIdx = VIMSHOTTARI_SEQ.indexOf(parentLord);
  const safeIdx = startIdx >= 0 ? startIdx : 0;

  const out: SubDashaPeriod[] = [];
  let cursor = parentStartMs;
  for (let i = 0; i < 9; i++) {
    const lord = VIMSHOTTARI_SEQ[(safeIdx + i) % 9]!;
    const partMs = i === 8 ? Math.max(0, parentEndMs - cursor) : (spanMs * (VIMSHOTTARI_PLANET_YEARS[lord] ?? 0)) / 120;
    const end = cursor + partMs;
    const showTime = level === "sookshma" || level === "praana";
    out.push({
      level,
      lord,
      startMs: cursor,
      endMs: end,
      startDate: toIsoDateIst(cursor),
      endDate: toIsoDateIst(end),
      startIst: formatDashaIst(cursor, showTime),
      endIst: formatDashaIst(end, showTime),
      durationDays: partMs / 86400000,
      isCurrent: nowMs >= cursor && nowMs < end,
    });
    cursor = end;
  }
  return out;
}

/** Convenience wrapper returning the 9 Pratyantar Dashas inside an Antardasha. */
export function getPratyantarDashas(ad: AntardashaPeriod, nowMs = Date.now()): SubDashaPeriod[] {
  return computeVimshottariSubDashas({
    parentLord: ad.lord as PlanetKey,
    parentStartMs: parseDashaDateMs(ad.startDate),
    parentEndMs: parseDashaDateMs(ad.endDate),
    level: "pratyantar",
    nowMs,
  });
}

/** Convenience wrapper returning the 9 Sookshma Dashas inside a Pratyantar Dasha. */
export function getSookshmaDashas(pd: SubDashaPeriod, nowMs = Date.now()): SubDashaPeriod[] {
  return computeVimshottariSubDashas({
    parentLord: pd.lord,
    parentStartMs: pd.startMs,
    parentEndMs: pd.endMs,
    level: "sookshma",
    nowMs,
  });
}

/** Convenience wrapper returning the 9 Praana Dashas inside a Sookshma Dasha. */
export function getPraanaDashas(sd: SubDashaPeriod, nowMs = Date.now()): SubDashaPeriod[] {
  return computeVimshottariSubDashas({
    parentLord: sd.lord,
    parentStartMs: sd.startMs,
    parentEndMs: sd.endMs,
    level: "praana",
    nowMs,
  });
}

function wrapPeriod(lord: PlanetKey, startMs: number, endMs: number, level: DashaLevel, nowMs: number): SubDashaPeriod {
  const showTime = level === "sookshma" || level === "praana";
  return {
    level,
    lord,
    startMs,
    endMs,
    startDate: toIsoDateIst(startMs),
    endDate: toIsoDateIst(endMs),
    startIst: formatDashaIst(startMs, showTime),
    endIst: formatDashaIst(endMs, showTime),
    durationDays: Math.max(0, endMs - startMs) / 86400000,
    isCurrent: nowMs >= startMs && nowMs < endMs,
  };
}

/** Resolves the active 5-level Vimshottari hierarchy (MD → AD → PD → SD → PrD) at `nowMs`. */
export function getCurrentFiveLevelDasha(periods: MahadashaPeriod[], nowMs = Date.now()): FiveLevelDashaStack | null {
  if (!periods.length) return null;
  const md =
    periods.find((p) => nowMs >= parseDashaDateMs(p.startDate) && nowMs < parseDashaDateMs(p.endDate)) ??
    periods.find((p) => p.isCurrent) ??
    periods[0]!;
  const ad =
    md.antardashas.find((a) => nowMs >= parseDashaDateMs(a.startDate) && nowMs < parseDashaDateMs(a.endDate)) ??
    md.antardashas.find((a) => a.isCurrent) ??
    md.antardashas[0];
  if (!ad) return null;

  const pratyantars = getPratyantarDashas(ad, nowMs);
  const pd = pratyantars.find((x) => x.isCurrent) ?? pratyantars[0]!;
  const sookshmas = getSookshmaDashas(pd, nowMs);
  const sd = sookshmas.find((x) => x.isCurrent) ?? sookshmas[0]!;
  const praanas = getPraanaDashas(sd, nowMs);
  const prd = praanas.find((x) => x.isCurrent) ?? praanas[0]!;

  return {
    mahadasha: wrapPeriod(md.lord as PlanetKey, parseDashaDateMs(md.startDate), parseDashaDateMs(md.endDate), "mahadasha", nowMs),
    antardasha: wrapPeriod(ad.lord as PlanetKey, parseDashaDateMs(ad.startDate), parseDashaDateMs(ad.endDate), "antardasha", nowMs),
    pratyantar: pd,
    sookshma: sd,
    praana: prd,
    pratyantars,
    sookshmas,
    praanas,
  };
}

/**
 * Returns every Sookshma block and its 9 Praana sub-periods covering a continuous
 * window of `days` days (default 30 = 1 month) starting at `nowMs`, crossing
 * Pratyantar, Antardasha, and Mahadasha boundaries seamlessly.
 */
export function getPraanaDashaWindow(
  periods: MahadashaPeriod[],
  nowMs = Date.now(),
  days = 30
): PraanaDashaWindowGroup[] {
  if (!periods.length || days <= 0) return [];
  const firstMs = parseDashaDateMs(periods[0]!.startDate);
  const lastMs = parseDashaDateMs(periods[periods.length - 1]!.endDate);
  if (!Number.isFinite(firstMs) || !Number.isFinite(lastMs) || lastMs <= firstMs) return [];

  const windowSpanMs = days * 86400000;
  let anchorStart = nowMs;
  if (anchorStart < firstMs) anchorStart = firstMs;
  else if (anchorStart >= lastMs) anchorStart = Math.max(firstMs, lastMs - windowSpanMs);
  const windowEnd = Math.min(lastMs, anchorStart + windowSpanMs);

  const out: PraanaDashaWindowGroup[] = [];
  for (const md of periods) {
    const mdStart = parseDashaDateMs(md.startDate);
    const mdEnd = parseDashaDateMs(md.endDate);
    if (mdEnd <= anchorStart || mdStart >= windowEnd) continue;
    const mdLord = md.lord as PlanetKey;
    for (const ad of md.antardashas) {
      const adStart = parseDashaDateMs(ad.startDate);
      const adEnd = parseDashaDateMs(ad.endDate);
      if (adEnd <= anchorStart || adStart >= windowEnd) continue;
      const adLord = ad.lord as PlanetKey;
      const pds = getPratyantarDashas(ad, nowMs);
      for (const pd of pds) {
        if (pd.endMs <= anchorStart || pd.startMs >= windowEnd) continue;
        const sds = getSookshmaDashas(pd, nowMs);
        for (const sd of sds) {
          if (sd.endMs <= anchorStart || sd.startMs >= windowEnd) continue;
          out.push({
            mdLord,
            adLord,
            pdLord: pd.lord,
            sookshma: sd,
            praanas: getPraanaDashas(sd, nowMs),
          });
        }
      }
    }
  }
  return out;
}
