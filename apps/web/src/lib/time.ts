/** India has no DST: IST is always UTC+05:30. Member-facing monthly limits reset at 00:00 IST on the 1st, not 05:30 IST. */
const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

/** First instant (00:00 IST) of the current calendar month in India, as a Date. */
export function istMonthStart(now: Date = new Date()): Date {
  const ist = new Date(now.getTime() + IST_OFFSET_MS);
  return new Date(Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth(), 1) - IST_OFFSET_MS);
}

/** Start (00:00 IST) of the current day in India. */
export function istDayStart(now: Date = new Date()): Date {
  const ist = new Date(now.getTime() + IST_OFFSET_MS);
  return new Date(Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth(), ist.getUTCDate()) - IST_OFFSET_MS);
}

/** 00:00 IST of a "YYYY-MM-DD" date string, or null when it is not a real date. */
export function istDateStart(ymd: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(ymd)) return null;
  const d = new Date(`${ymd}T00:00:00+05:30`);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** Last millisecond (23:59:59.999 IST) of a "YYYY-MM-DD" date string, or null when it is not a real date. */
export function istDateEnd(ymd: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(ymd)) return null;
  const d = new Date(`${ymd}T23:59:59.999+05:30`);
  return Number.isNaN(d.getTime()) ? null : d;
}
