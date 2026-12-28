import assert from "node:assert/strict";
import test from "node:test";
import { chartPersonKey, hasFamilyDetails, metaForChart } from "./patrika-meta.ts";
import { localizeTimeForPatrika, stripLatinParens, VARGA_SHORT_HI } from "../components/print/words.ts";

const META = { fatherName: "Rajesh", motherName: "Sunita", gotra: "Singhal", panditName: "Pt. Sharma", panditPhone: "98110", panditAddress: "Rohini Sector 15" };

test("family details are printed only on the chart of the person they were typed for", () => {
  const aarav = chartPersonKey("Aarav  Gupta ", "1993-08-20");
  assert.deepEqual(metaForChart(META, aarav, chartPersonKey("aarav gupta", "1993-08-20")), META);
  for (const other of [chartPersonKey("Priya Sharma", "1993-08-20"), chartPersonKey("Aarav Gupta", "1995-01-02")]) {
    const printed = metaForChart(META, aarav, other);
    assert.equal(hasFamilyDetails(printed), false);
    assert.equal(printed.panditName, "Pt. Sharma");
    assert.equal(printed.panditPhone, "98110");
    assert.equal(printed.panditAddress, "Rohini Sector 15");
  }
});

test("Hindi Patrika helpers remove stray English labels cleanly", () => {
  assert.equal(localizeTimeForPatrika("06:14 AM", "hi"), "06:14 प्रातः");
  assert.equal(localizeTimeForPatrika("05:42 PM", "hi"), "05:42 सायं");
  assert.equal(stripLatinParens("पुखराज (Yellow Sapphire)", "hi"), "पुखराज");
  assert.equal(stripLatinParens("लग्न कुंडली (D1)", "hi"), "लग्न कुंडली");
  assert.equal(VARGA_SHORT_HI.D9, "डी-9");
});
