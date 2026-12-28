/** What a Studio admin may add to a printed Janam Patrika. */
export interface KundliPatrikaMeta {
  fatherName?: string;
  motherName?: string;
  grandfatherName?: string;
  gotra?: string;
  panditName?: string;
  panditPhone?: string;
}

/** Who a chart is about, for telling one person's family details from another's. */
export function chartPersonKey(name: string, dob: string): string {
  return `${name.trim().replace(/\s+/g, " ").toLowerCase()}|${dob}`;
}

export function hasFamilyDetails(meta: KundliPatrikaMeta): boolean {
  return [meta.fatherName, meta.motherName, meta.grandfatherName, meta.gotra].some((v) => Boolean(v?.trim()));
}

/**
 * Family details belong to the person they were typed for. On anyone else's chart they are left off, so one
 * family's names can never be printed on another's patrika. The Pandit Ji's own name and number always stay.
 */
export function metaForChart(meta: KundliPatrikaMeta, typedFor: string, chartFor: string): KundliPatrikaMeta {
  if (typedFor === chartFor) return meta;
  return { panditName: meta.panditName, panditPhone: meta.panditPhone };
}
