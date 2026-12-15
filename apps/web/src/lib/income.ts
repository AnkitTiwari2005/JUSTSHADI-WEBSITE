/**
 * Converts a free-text annual income ("15-25 LPA", "₹1.2 Cr", "40 lakh", "1,20,000/month") to a 4..9 rank.
 * The old implementation matched substrings, so "150 LPA" and "15-25 LPA" were both read through "5"/"50"
 * and unparseable text silently became rank 6. Unknown now stays unknown (null).
 */
export function parseIncomeLakhsPerYear(text: string | null | undefined): number | null {
  if (!text) return null;
  const t = text.toLowerCase().replace(/,/g, "").replace(/₹|rs\.?|inr/g, " ");
  const nums = [...t.matchAll(/(\d+(?:\.\d+)?)/g)].map((m) => Number(m[1]));
  if (nums.length === 0) return null;
  // Use the midpoint of a range ("15-25"), or the single figure.
  const first = nums[0]!;
  const last = nums[Math.min(nums.length, 2) - 1]!;
  let value = (first + last) / 2;
  if (/\b(cr|crore|crores)\b/.test(t)) value *= 100;
  else if (/\b(k|thousand)\b/.test(t) || /\/\s*(mo|month)|per\s*month|monthly|pm\b/.test(t)) {
    // monthly figure: if it looks like rupees (>= 1000) convert to lakhs/yr, else treat as lakhs/month.
    value = value >= 1000 ? (value * 12) / 100000 : value * 12;
    if (/\b(k|thousand)\b/.test(t)) value = (first + last) / 2 >= 1 ? ((first + last) / 2 * 1000 * 12) / 100000 : value;
  } else if (!/lpa|lakh|lac|l\b|pa\b|annum|year/.test(t) && value >= 1000) {
    value = value / 100000; // plain rupees per year
  }
  return Number.isFinite(value) && value > 0 ? value : null;
}

export function parseIncomeRank(text: string | null | undefined): number | null {
  const lakhs = parseIncomeLakhsPerYear(text);
  if (lakhs === null) return null;
  if (lakhs >= 50) return 9;
  if (lakhs >= 30) return 8;
  if (lakhs >= 18) return 7;
  if (lakhs >= 10) return 6;
  if (lakhs >= 6) return 5;
  return 4;
}
