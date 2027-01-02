import assert from "node:assert/strict";
import test from "node:test";
import {
  computeCompletePersonReport,
  computePlanetaryState,
  resolveHistoricalTzOffsetHours,
} from "./index.ts";

test("historical DST resolves London BST (+1) vs GMT (0) and Toronto EDT (-4) vs EST (-5)", () => {
  // Summer 1995 in London = British Summer Time (+1)
  assert.equal(
    resolveHistoricalTzOffsetHours({
      dob: "1995-07-15",
      time: "12:00",
      tzName: "Europe/London",
      tzOffsetHours: 0,
    }),
    1
  );
  // Winter 1995 in London = GMT (0)
  assert.equal(
    resolveHistoricalTzOffsetHours({
      dob: "1995-01-15",
      time: "12:00",
      tzName: "Europe/London",
      tzOffsetHours: 0,
    }),
    0
  );
  // Historical pre-2007 US/Canada rule: April 10, 2005 in Toronto = EDT (-4), Oct 31 = EST (-5)
  assert.equal(
    resolveHistoricalTzOffsetHours({
      dob: "2005-04-10",
      time: "10:00",
      place: "Toronto, Ontario, Canada",
      tzOffsetHours: -5,
    }),
    -4
  );
  assert.equal(
    resolveHistoricalTzOffsetHours({
      dob: "1995-07-15",
      time: "10:00",
      lat: 51.5074,
      lng: -0.1278,
      tzOffsetHours: 0,
    }),
    1
  );
  // Australia Sydney Southern Hemisphere summer (Jan) = AEDT (+11), July = AEST (+10)
  // even when world-locations snapshot stored +11
  assert.equal(
    resolveHistoricalTzOffsetHours({
      dob: "1998-07-15",
      time: "09:00",
      place: "Sydney",
      lat: -33.8688,
      lng: 151.2093,
      tzOffsetHours: 11,
    }),
    10
  );
  assert.equal(
    resolveHistoricalTzOffsetHours({
      dob: "1998-01-15",
      time: "09:00",
      place: "Sydney",
      lat: -33.8688,
      lng: 151.2093,
      tzOffsetHours: 10,
    }),
    11
  );

  // Full report agrees with planetary state and uses DST-adjusted UTC instant (BST 12:00 = 11:00 UTC)
  const bstReport = computeCompletePersonReport({
    name: "London Summer",
    mode: "birth",
    dob: "2000-07-15",
    time: "12:00",
    place: "London",
    lat: 51.5074,
    lng: -0.1278,
    tzOffsetHours: 0,
  });
  assert.equal(bstReport.tzOffsetHours, 1);

  const utcEquivalent = computePlanetaryState({
    dob: "2000-07-15",
    time: "11:00",
    lat: 51.5074,
    lng: -0.1278,
    tzOffsetHours: 0,
  });
  assert.equal(bstReport.lagnaSignIndex, utcEquivalent.lagnaSignIndex);
});
