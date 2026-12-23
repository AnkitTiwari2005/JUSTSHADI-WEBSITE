import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { computeMembershipPeriod, DAY_MS, type ActivePaidSub, type PlanPrice } from "./membership-period.ts";

const SILVER: PlanPrice = { code: "SILVER", monthlyInr: 799, annualInr: 6699 };
const GOLD: PlanPrice = { code: "GOLD", monthlyInr: 1499, annualInr: 12999 };
const PLAT: PlanPrice = { code: "PLATINUM", monthlyInr: 2999, annualInr: 24999 };
const plans = new Map([SILVER, GOLD, PLAT].map((p) => [p.code, p]));
const NOW = Date.UTC(2026, 11, 22);
const sub = (planCode: string, billingCycle: string, daysLeft: number): ActivePaidSub => ({ planCode, billingCycle, endsAt: new Date(NOW + daysLeft * DAY_MS) });
const days = (r: { endsAt: Date }) => (r.endsAt.getTime() - NOW) / DAY_MS;
const run = (ordered: PlanPrice, cycle: "MONTHLY" | "ANNUAL", active: ActivePaidSub[]) =>
  computeMembershipPeriod({ nowMs: NOW, ordered, orderedCycle: cycle, durationDays: cycle === "ANNUAL" ? 365 : 30, plans, active });

describe("membership period maths", () => {
  it("first purchase starts now", () => {
    const r = run(GOLD, "MONTHLY", []);
    assert.equal(r.mode, "new"); assert.equal(days(r), 30); assert.equal(r.planCode, "GOLD");
  });
  it("renewing the same plan stacks on the days already paid for", () => {
    const r = run(GOLD, "MONTHLY", [sub("GOLD", "MONTHLY", 10)]);
    assert.equal(r.mode, "renewal"); assert.equal(days(r), 40); assert.equal(r.planCode, "GOLD");
  });
  it("Silver annual then Platinum monthly: top tier for ~97 days, never 395", () => {
    const r = run(PLAT, "MONTHLY", [sub("SILVER", "ANNUAL", 365)]);
    assert.equal(r.mode, "upgrade"); assert.equal(r.planCode, "PLATINUM");
    assert.ok(days(r) > 90 && days(r) < 100, `got ${days(r)}`);
    // The value handed over equals what was paid: 97 days of Platinum monthly is about Rs 9,700 vs Rs 9,698 paid in total.
    assert.ok(days(r) * (PLAT.monthlyInr / 30) <= SILVER.annualInr + PLAT.monthlyInr + 100);
  });
  it("Platinum annual then Silver monthly: the paid-for Platinum year is kept (and extended by value)", () => {
    const r = run(SILVER, "MONTHLY", [sub("PLATINUM", "ANNUAL", 365)]);
    assert.equal(r.mode, "kept_higher"); assert.equal(r.planCode, "PLATINUM");
    assert.ok(days(r) >= 365 && days(r) <= 380, `got ${days(r)}`);
  });
  it("an expired or free-only history is treated as a first purchase", () => {
    assert.equal(run(SILVER, "MONTHLY", [sub("SILVER", "MONTHLY", -3)]).mode, "new");
    assert.equal(run(SILVER, "MONTHLY", [{ planCode: "FREE", billingCycle: "MONTHLY", endsAt: new Date("2099-01-01") }]).mode, "new");
  });
  it("stacking is capped at two years ahead", () => {
    const r = run(GOLD, "ANNUAL", [sub("GOLD", "ANNUAL", 900)]);
    assert.ok(days(r) <= 730 + 365 + 1, `got ${days(r)}`);
  });

  // A row as the billing code writes it: what it is worth, and when it started.
  const paidRow = (planCode: string, billingCycle: string, daysLeft: number, valueInr: number, elapsed = 0): ActivePaidSub => ({
    ...sub(planCode, billingCycle, daysLeft), valueInr, startsAt: new Date(NOW - elapsed * DAY_MS),
  });

  it("Silver annual + Silver monthly + Platinum monthly: credit is what was paid (105 days), not re-priced at the monthly rate (135)", () => {
    const first = run(SILVER, "ANNUAL", []);
    const annual = paidRow("SILVER", first.billingCycle, days(first), SILVER.annualInr + first.carriedInr);
    const second = run(SILVER, "MONTHLY", [annual]);
    assert.equal(days(second), 395);
    const merged = paidRow("SILVER", second.billingCycle, days(second), SILVER.monthlyInr + second.carriedInr);
    assert.equal(merged.valueInr, 6699 + 799);
    assert.equal(days(run(PLAT, "MONTHLY", [merged])), 105);
  });
  it("a kept higher plan keeps its own billing cycle and carries both payments", () => {
    const r = run(SILVER, "MONTHLY", [paidRow("PLATINUM", "ANNUAL", 365, PLAT.annualInr)]);
    assert.equal(r.billingCycle, "ANNUAL");
    assert.equal(r.carriedInr, PLAT.annualInr);
  });
  it("credit is pro-rated by the time left on the row", () => {
    const r = run(PLAT, "MONTHLY", [paidRow("SILVER", "ANNUAL", 100, 6000, 200)]);
    assert.ok(Math.abs(r.carriedInr - 2000) < 0.001, `carried ${r.carriedInr}`);
  });
  it("a grant recorded with nothing collected carries no credit; an old row without a value is priced from the plan table", () => {
    assert.equal(run(PLAT, "MONTHLY", [paidRow("SILVER", "OFFICE_MANUAL", 90, 0)]).bonusDays, 0);
    assert.ok(run(PLAT, "MONTHLY", [sub("SILVER", "MONTHLY", 90)]).bonusDays > 0);
  });
});
