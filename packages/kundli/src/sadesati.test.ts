import test from "node:test";
import assert from "node:assert/strict";
import { computeCompletePersonReport, currentAndComingDhaiya } from "./advanced.ts";

const years = (a: string, b: string) => (Date.parse(b) - Date.parse(a)) / (365.25 * 86400000);

test("each Sade Sati is one cycle of about seven and a half years with its three phases", () => {
  for (const dob of ["1965-01-20", "1980-07-01", "1990-11-09", "1997-04-12", "2004-02-28"]) {
    const { sadeSati } = computeCompletePersonReport({ name: "x", mode: "birth", dob, time: "14:20", lat: 28.61, lng: 77.2, tzOffsetHours: 5.5 });
    const cycles = sadeSati.cycles;
    assert.ok(cycles.length >= 2, dob);
    cycles.forEach((cycle, i) => {
      assert.ok(cycle.phases.length <= 3, `${dob}: ${cycle.phases.length} phases`);
      assert.equal(new Set(cycle.phases.map((p) => p.signIndex)).size, cycle.phases.length);
      // The first may already be running at birth and the last may run past the end of the table.
      if (i > 0 && i < cycles.length - 1) {
        const span = years(cycle.startDate, cycle.endDate);
        assert.ok(span > 6.5 && span < 9, `${dob}: cycle of ${span.toFixed(1)} years`);
        assert.equal(cycle.phases.length, 3);
      }
      if (i > 0) assert.ok(years(cycles[i - 1]!.endDate, cycle.startDate) > 15, `${dob}: cycles too close`);
    });
  }
});

test("the Dhaiya shown to a reader starts from today, not from birth", () => {
  const { sadeSati } = computeCompletePersonReport({ name: "x", mode: "birth", dob: "1994-08-17", time: "07:45", lat: 28.61, lng: 77.2, tzOffsetHours: 5.5 });
  const today = new Date().toISOString().slice(0, 10);
  const shown = currentAndComingDhaiya(sadeSati);
  assert.ok(shown.length > 0);
  assert.ok(shown.every((d) => d.isCurrent || d.startDate > today));
  const running = sadeSati.dhaiya.find((d) => d.isCurrent);
  if (running) assert.equal(shown[0], running);
});
