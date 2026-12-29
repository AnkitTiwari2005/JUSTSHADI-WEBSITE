/** What a Studio admin may add to a printed Janam Patrika. */
export interface KundliPatrikaMeta {
  fatherName?: string;
  motherName?: string;
  grandfatherName?: string;
  gotra?: string;
  panditName?: string;
  panditPhone?: string;
  panditAddress?: string;
}

/** Default Pt. Santosh Kumar Shastri office credit pre-filled in Admin Studio. */
export const DEFAULT_PANDIT_META: Pick<KundliPatrikaMeta, "panditName" | "panditPhone" | "panditAddress"> = {
  panditName: "Pt. Santosh Kumar Shastri",
  panditPhone: "92502 31375",
  panditAddress: "Office A7/14, Sector 15, Rohini, Delhi 110089",
};

/** Who a chart is about, for telling one person's family details from another's. */
export function chartPersonKey(name: string, dob: string): string {
  return `${name.trim().replace(/\s+/g, " ").toLowerCase()}|${dob}`;
}

export function hasFamilyDetails(meta: KundliPatrikaMeta): boolean {
  return [meta.fatherName, meta.motherName, meta.grandfatherName, meta.gotra].some((v) => Boolean(v?.trim()));
}

/**
 * Family details belong to the person they were typed for. On anyone else's chart they are left off, so one
 * family's names can never be printed on another's patrika. The Pandit Ji's own name, number and address always stay.
 */
export function metaForChart(meta: KundliPatrikaMeta, typedFor: string, chartFor: string): KundliPatrikaMeta {
  if (typedFor === chartFor) return meta;
  return { panditName: meta.panditName, panditPhone: meta.panditPhone, panditAddress: meta.panditAddress };
}

/** Current local date/time strings plus safe ±120-year bounds for DOB inputs. */
export function getCurrentLocalDateTimeAndBounds() {
  const now = new Date();
  const y = now.getFullYear();
  const m = now.getMonth() + 1;
  const d = now.getDate();
  const pad = (n: number) => String(n).padStart(2, "0");
  const isLeap = (yr: number) => (yr % 4 === 0 && yr % 100 !== 0) || yr % 400 === 0;
  const safeDay = (yr: number) => (m === 2 && d === 29 && !isLeap(yr) ? 28 : d);
  return {
    today: `${y}-${pad(m)}-${pad(d)}`,
    nowTime: `${pad(now.getHours())}:${pad(now.getMinutes())}`,
    minDate: `${y - 120}-${pad(m)}-${pad(safeDay(y - 120))}`,
    maxDate: `${y + 120}-${pad(m)}-${pad(safeDay(y + 120))}`,
  };
}
