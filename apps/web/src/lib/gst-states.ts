/**
 * GST state codes (the first two digits of a GSTIN) and the place-of-supply rule used on invoices.
 * Safe to import from client components.
 */
export const GST_STATES: ReadonlyArray<{ code: string; name: string }> = [
  { code: "35", name: "Andaman and Nicobar Islands" },
  { code: "37", name: "Andhra Pradesh" },
  { code: "12", name: "Arunachal Pradesh" },
  { code: "18", name: "Assam" },
  { code: "10", name: "Bihar" },
  { code: "04", name: "Chandigarh" },
  { code: "22", name: "Chhattisgarh" },
  { code: "26", name: "Dadra and Nagar Haveli and Daman and Diu" },
  { code: "07", name: "Delhi" },
  { code: "30", name: "Goa" },
  { code: "24", name: "Gujarat" },
  { code: "06", name: "Haryana" },
  { code: "02", name: "Himachal Pradesh" },
  { code: "01", name: "Jammu and Kashmir" },
  { code: "20", name: "Jharkhand" },
  { code: "29", name: "Karnataka" },
  { code: "32", name: "Kerala" },
  { code: "38", name: "Ladakh" },
  { code: "31", name: "Lakshadweep" },
  { code: "23", name: "Madhya Pradesh" },
  { code: "27", name: "Maharashtra" },
  { code: "14", name: "Manipur" },
  { code: "17", name: "Meghalaya" },
  { code: "15", name: "Mizoram" },
  { code: "13", name: "Nagaland" },
  { code: "21", name: "Odisha" },
  { code: "34", name: "Puducherry" },
  { code: "03", name: "Punjab" },
  { code: "08", name: "Rajasthan" },
  { code: "11", name: "Sikkim" },
  { code: "33", name: "Tamil Nadu" },
  { code: "36", name: "Telangana" },
  { code: "16", name: "Tripura" },
  { code: "09", name: "Uttar Pradesh" },
  { code: "05", name: "Uttarakhand" },
  { code: "19", name: "West Bengal" },
  { code: "97", name: "Other Territory" },
  { code: "96", name: "Outside India" },
];

const BY_CODE = new Map(GST_STATES.map((s) => [s.code, s.name]));
const slugify = (v: string) => v.toLowerCase().trim().replace(/[^a-z]+/g, "-").replace(/^-|-$/g, "");
const BY_SLUG = new Map(GST_STATES.map((s) => [slugify(s.name), s.code]));
for (const [alias, code] of [["new-delhi", "07"], ["orissa", "21"], ["pondicherry", "34"], ["jammu-kashmir", "01"], ["uttaranchal", "05"]] as const) {
  BY_SLUG.set(alias, code);
}

export function isGstStateCode(v: unknown): v is string {
  return typeof v === "string" && BY_CODE.has(v);
}

export function gstStateLabel(code: string): string {
  return `${BY_CODE.get(code) ?? "State"} (${code})`;
}

/**
 * Where a supply is deemed to take place: a registered buyer's GSTIN state, else the billing state they gave, else the
 * state on their profile. `null` means no address is on record (the supplier's own state then applies).
 */
export function resolvePlaceOfSupply(args: {
  customerGstin?: string | null;
  billingState?: string | null;
  profileStateSlug?: string | null;
}): string | null {
  const fromGstin = args.customerGstin?.slice(0, 2);
  if (isGstStateCode(fromGstin)) return fromGstin;
  if (isGstStateCode(args.billingState)) return args.billingState;
  return (args.profileStateSlug && BY_SLUG.get(slugify(args.profileStateSlug))) || null;
}
