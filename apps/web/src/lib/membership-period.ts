/**
 * How a paid membership purchase changes a member's period. Pure and unit-tested; used by the payment fulfilment code.
 *
 * Rules (all based on what the member actually paid, so nobody gains or loses value by the order they buy in):
 *  - First paid plan: starts now.
 *  - Renewing the SAME plan: the new period is added after the current one ends.
 *  - Upgrading to a higher plan: the higher plan starts now, and the unused value of the old plan is converted into
 *    bonus days of the new plan (credit / new daily rate).
 *  - Each paid row remembers the rupees it stands for (`valueInr`: what was paid plus any credit carried into it). Upgrade
 *    credit is that value pro-rated by the time left, so it never depends on the billing-cycle label of a merged row.
 *  - Buying a LOWER plan while a higher one is active: the member keeps the higher plan, and the purchase extends it by the
 *    equivalent number of days (value-for-value). The checkout refuses this case up front; this is the safe fallback for
 *    a payment that was already in flight.
 */
export const DAY_MS = 86_400_000;
const MAX_HORIZON_DAYS = 2 * 365;

export type PlanPrice = { code: string; monthlyInr: number; annualInr: number };
export type ActivePaidSub = { planCode: string; billingCycle: string; endsAt: Date; startsAt?: Date; valueInr?: number | null };
export type PeriodResult = {
  planCode: string;
  endsAt: Date;
  mode: "new" | "renewal" | "upgrade" | "kept_higher";
  bonusDays: number;
  /** Billing cycle to store on the new row. A kept higher plan keeps its own. */
  billingCycle: string;
  /** Unused rupee value taken over from the rows this one replaces. Add the amount paid to get the new row's `valueInr`. */
  carriedInr: number;
};

export const planRank = (p: PlanPrice | undefined) => p?.monthlyInr ?? 0;

export function dailyRate(plan: PlanPrice, cycle: string): number {
  const perDay = cycle === "ANNUAL" ? plan.annualInr / 365 : plan.monthlyInr / 30;
  return perDay > 0 ? perDay : 0;
}

/** Rupees of a paid period that have not been used up yet. */
export function unusedValue(sub: ActivePaidSub, plans: Map<string, PlanPrice>, nowMs: number): number {
  const left = Math.max(0, sub.endsAt.getTime() - nowMs);
  if (sub.valueInr != null && sub.startsAt) {
    const total = sub.endsAt.getTime() - sub.startsAt.getTime();
    return total > 0 ? sub.valueInr * Math.min(1, left / total) : 0;
  }
  // Rows created before the value was recorded (or granted without one): price the remaining days from the plan table.
  const plan = plans.get(sub.planCode);
  return plan ? (left / DAY_MS) * dailyRate(plan, sub.billingCycle) : 0;
}

export function highestActive(active: ActivePaidSub[], plans: Map<string, PlanPrice>): ActivePaidSub | null {
  let best: ActivePaidSub | null = null;
  for (const s of active) {
    const rank = planRank(plans.get(s.planCode));
    const bestRank = best ? planRank(plans.get(best.planCode)) : -1;
    if (rank > bestRank || (rank === bestRank && best && s.endsAt.getTime() > best.endsAt.getTime())) best = s;
  }
  return best;
}

export function computeMembershipPeriod(args: {
  nowMs: number;
  ordered: PlanPrice;
  orderedCycle: string;
  durationDays: number;
  plans: Map<string, PlanPrice>;
  active: ActivePaidSub[];
}): PeriodResult {
  const { nowMs, ordered, orderedCycle, durationDays, plans } = args;
  const active = args.active.filter((s) => s.endsAt.getTime() > nowMs && planRank(plans.get(s.planCode)) > 0);
  const horizon = nowMs + MAX_HORIZON_DAYS * DAY_MS;
  const top = highestActive(active, plans);
  const orderedDaily = dailyRate(ordered, orderedCycle);

  if (!top) {
    return { planCode: ordered.code, endsAt: new Date(nowMs + durationDays * DAY_MS), mode: "new", bonusDays: 0, billingCycle: orderedCycle, carriedInr: 0 };
  }
  // Every active paid row is replaced by the new one, so all of their unused value moves with it.
  const carriedInr = active.reduce((sum, s) => sum + unusedValue(s, plans, nowMs), 0);

  const endOfPlan = (code: string) => active.filter((s) => s.planCode === code).reduce((max, s) => Math.max(max, s.endsAt.getTime()), nowMs);

  if (top.planCode === ordered.code) {
    const start = Math.min(endOfPlan(ordered.code), horizon);
    return { planCode: ordered.code, endsAt: new Date(start + durationDays * DAY_MS), mode: "renewal", bonusDays: 0, billingCycle: orderedCycle, carriedInr };
  }

  if (planRank(ordered) >= planRank(plans.get(top.planCode))) {
    // (the tiny epsilon stops floating-point noise from rounding a whole day away)
    const bonusDays = orderedDaily > 0 ? Math.min(Math.floor(carriedInr / orderedDaily + 1e-6), MAX_HORIZON_DAYS) : 0;
    return { planCode: ordered.code, endsAt: new Date(nowMs + (durationDays + bonusDays) * DAY_MS), mode: "upgrade", bonusDays, billingCycle: orderedCycle, carriedInr };
  }

  // Lower plan bought while a higher one is active: keep the higher plan, extend it by the equivalent value.
  const topPlan = plans.get(top.planCode)!;
  const topDaily = dailyRate(topPlan, top.billingCycle);
  const converted = topDaily > 0 ? Math.floor((durationDays * orderedDaily) / topDaily) : 0;
  const start = Math.min(endOfPlan(top.planCode), horizon);
  return { planCode: top.planCode, endsAt: new Date(start + converted * DAY_MS), mode: "kept_higher", bonusDays: converted, billingCycle: top.billingCycle, carriedInr };
}
