import assert from "node:assert/strict";
import test from "node:test";
import { chartPersonKey, hasFamilyDetails, metaForChart } from "./patrika-meta.ts";

const META = { fatherName: "Rajesh", motherName: "Sunita", gotra: "Singhal", panditName: "Pt. Sharma", panditPhone: "98110" };

test("family details are printed only on the chart of the person they were typed for", () => {
  const aarav = chartPersonKey("Aarav  Gupta ", "1993-08-20");
  assert.deepEqual(metaForChart(META, aarav, chartPersonKey("aarav gupta", "1993-08-20")), META);
  for (const other of [chartPersonKey("Priya Sharma", "1993-08-20"), chartPersonKey("Aarav Gupta", "1995-01-02")]) {
    const printed = metaForChart(META, aarav, other);
    assert.equal(hasFamilyDetails(printed), false);
    assert.equal(printed.panditName, "Pt. Sharma");
    assert.equal(printed.panditPhone, "98110");
  }
});
