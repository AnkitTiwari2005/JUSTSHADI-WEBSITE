import assert from "node:assert/strict";
import test from "node:test";
import { parseIncomeLakhsPerYear, parseIncomeRank } from "./income.ts";

test("income ranges use the midpoint, not substring luck", () => {
  assert.equal(parseIncomeRank("15-25 LPA"), 7); // 20L
  assert.equal(parseIncomeRank("30-50 LPA"), 8); // 40L
  assert.equal(parseIncomeRank("150 LPA"), 9);
  assert.equal(parseIncomeRank("3-6 LPA"), 4);
  assert.equal(parseIncomeRank("6-10 LPA"), 5);
  assert.equal(parseIncomeRank("10-15 LPA"), 6);
});

test("units: crore, lakh, monthly and plain rupees", () => {
  assert.equal(parseIncomeLakhsPerYear("1.2 Cr"), 120);
  assert.equal(parseIncomeLakhsPerYear("₹40 lakh"), 40);
  assert.equal(parseIncomeLakhsPerYear("1,20,000 per month"), 14.4);
  assert.equal(parseIncomeLakhsPerYear("12,00,000"), 12);
});

test("unknown text stays unknown", () => {
  assert.equal(parseIncomeRank("confidential"), null);
  assert.equal(parseIncomeRank(""), null);
  assert.equal(parseIncomeRank(null), null);
});
