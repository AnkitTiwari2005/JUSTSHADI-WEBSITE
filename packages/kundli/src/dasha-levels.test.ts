import assert from "node:assert/strict";
import test from "node:test";
import {
  computeVimshottariSubDashas,
  formatDashaCompactIst,
  formatDashaIst,
  formatDashaSpan,
  getCurrentFiveLevelDasha,
  getPraanaDashas,
  getPraanaDashaWindow,
  getPratyantarDashas,
  getSookshmaDashas,
  VIMSHOTTARI_PLANET_YEARS,
  VIMSHOTTARI_SEQ,
} from "./dasha-levels.ts";
import { computeCompletePersonReport } from "./advanced.ts";

test("Vimshottari sub-dashas always return 9 contiguous periods summing exactly to the parent span", () => {
  const startMs = Date.parse("2025-01-01T12:00:00Z");
  const endMs = startMs + 365.2425 * 86400000 * 3; // 3 years
  const subs = computeVimshottariSubDashas({
    parentLord: "Jupiter",
    parentStartMs: startMs,
    parentEndMs: endMs,
    level: "pratyantar",
    nowMs: startMs + 10 * 86400000,
  });

  assert.equal(subs.length, 9);
  assert.equal(subs[0]!.lord, "Jupiter");
  assert.equal(subs[0]!.startMs, startMs);
  assert.ok(Math.abs(subs[8]!.endMs - endMs) < 1);
  assert.equal(subs[0]!.isCurrent, true);
  assert.equal(subs.filter((s) => s.isCurrent).length, 1);

  for (let i = 1; i < subs.length; i++) {
    assert.ok(Math.abs(subs[i]!.startMs - subs[i - 1]!.endMs) < 0.001, "sub-dashas must be contiguous");
  }

  // Exact ratio check for first lord (Jupiter = 16 / 120)
  const expectedFirst = (endMs - startMs) * ((VIMSHOTTARI_PLANET_YEARS.Jupiter ?? 16) / 120);
  assert.ok(Math.abs(subs[0]!.endMs - subs[0]!.startMs - expectedFirst) < 1);
});

test("5-level Vimshottari drill-down resolves MD -> AD -> PD -> SD -> PrD with valid ordering", () => {
  const rep = computeCompletePersonReport({
    name: "Test",
    mode: "birth",
    dob: "1993-08-20",
    time: "14:15",
    place: "New Delhi, Delhi",
    lat: 28.6139,
    lng: 77.209,
    tzOffsetHours: 5.5,
  });
  const nowMs = Date.parse("2026-12-28T10:00:00Z");
  const stack = getCurrentFiveLevelDasha(rep.vimshottari.periods, nowMs);
  assert.ok(stack, "expected active 5-level stack");
  assert.equal(stack.pratyantars.length, 9);
  assert.equal(stack.sookshmas.length, 9);
  assert.equal(stack.praanas.length, 9);

  // Child periods always stay inside parent period and start with parent lord
  assert.equal(stack.pratyantars[0]!.lord, stack.antardasha.lord);
  assert.equal(stack.sookshmas[0]!.lord, stack.pratyantar.lord);
  assert.equal(stack.praanas[0]!.lord, stack.sookshma.lord);
  assert.ok(VIMSHOTTARI_SEQ.includes(stack.praana.lord));
  assert.ok(stack.praana.startMs <= nowMs && nowMs < stack.praana.endMs);
  assert.match(stack.praana.startIst, /^\d{2}-\d{2}-\d{4} \d{2}:\d{2}$/);

  // Explicit helper chain matches
  const ad = rep.vimshottari.periods[1]!.antardashas[0]!;
  const pds = getPratyantarDashas(ad, nowMs);
  const sds = getSookshmaDashas(pds[0]!, nowMs);
  const prds = getPraanaDashas(sds[0]!, nowMs);
  assert.equal(prds.length, 9);
  assert.ok(prds[0]!.durationDays > 0 && prds[0]!.durationDays < sds[0]!.durationDays);
});

test("formatDashaIst and formatDashaSpan produce clean IST strings and compact durations", () => {
  const ms = Date.parse("2026-12-28T10:00:00Z"); // 15:30 IST
  assert.equal(formatDashaIst(ms, false), "28-12-2026");
  assert.equal(formatDashaIst(ms, true), "28-12-2026 15:30");
  assert.equal(formatDashaCompactIst(ms), "28-12 15:30");
  assert.equal(formatDashaSpan(400, "en"), "1y 1m");
  assert.equal(formatDashaSpan(0.5, "en"), "12h");
});

test("getPraanaDashaWindow covers a continuous 30-day window across Sookshma and Pratyantar boundaries", () => {
  const rep = computeCompletePersonReport({
    name: "Test",
    mode: "birth",
    dob: "2026-12-29",
    time: "22:55",
    place: "New Delhi, Delhi",
    lat: 28.6139,
    lng: 77.209,
    tzOffsetHours: 5.5,
  });
  const life = [...rep.vimshottari.periods, rep.vimshottari.returning];
  const nowMs = Date.parse("2026-12-29T17:25:00Z");
  const groups = getPraanaDashaWindow(life, nowMs, 30);
  assert.ok(groups.length >= 1, "expected at least 1 Sookshma group in 30-day window");
  const firstStart = groups[0]!.sookshma.startMs;
  const lastEnd = groups[groups.length - 1]!.sookshma.endMs;
  assert.ok(firstStart <= nowMs, "first group should cover nowMs");
  assert.ok(lastEnd >= nowMs + 30 * 86400000, "last group should extend through 30 full days");
  for (let i = 0; i < groups.length; i++) {
    assert.equal(groups[i]!.praanas.length, 9);
    if (i > 0) {
      assert.ok(Math.abs(groups[i]!.sookshma.startMs - groups[i - 1]!.sookshma.endMs) < 5);
    }
  }
});
