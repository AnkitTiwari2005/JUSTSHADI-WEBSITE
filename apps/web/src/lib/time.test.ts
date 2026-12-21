import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { istDateEnd, istDateStart, istDayStart, istMonthStart } from "./time.ts";

describe("IST calendar helpers", () => {
  it("month starts at 00:00 IST on the 1st (18:30 UTC the evening before)", () => {
    assert.equal(istMonthStart(new Date("2026-03-15T10:00:00Z")).toISOString(), "2026-02-28T18:30:00.000Z");
    // 20:00 UTC on 28 Feb is already 1 March in India.
    assert.equal(istMonthStart(new Date("2026-02-28T20:00:00Z")).toISOString(), "2026-02-28T18:30:00.000Z");
    // 18:00 UTC on 28 Feb is still 28 Feb in India, so the month is February.
    assert.equal(istMonthStart(new Date("2026-02-28T18:00:00Z")).toISOString(), "2026-01-31T18:30:00.000Z");
  });
  it("day starts at 00:00 IST", () => {
    assert.equal(istDayStart(new Date("2026-03-15T20:00:00Z")).toISOString(), "2026-03-15T18:30:00.000Z");
    assert.equal(istDayStart(new Date("2026-03-15T10:00:00Z")).toISOString(), "2026-03-14T18:30:00.000Z");
  });
  it("date strings parse as IST days and reject garbage", () => {
    assert.equal(istDateStart("2026-03-11")?.toISOString(), "2026-03-10T18:30:00.000Z");
    assert.equal(istDateEnd("2026-03-11")?.toISOString(), "2026-03-11T18:29:59.999Z");
    for (const bad of ["", "garbage", "2026-13-40", "11-03-2026", "2026-3-1"]) {
      assert.equal(istDateStart(bad), null, bad);
      assert.equal(istDateEnd(bad), null, bad);
    }
  });
});
