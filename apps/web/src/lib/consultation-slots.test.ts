import assert from "node:assert/strict";
import test from "node:test";
import {
  ConsultationBookSchema,
  DAILY_IST_SLOTS,
  buildIstScheduleDays,
  getIstDateParts,
  isValidIstBookingDate,
  normalizeIndianMobile,
} from "./consultation-slots.ts";
import { SITE_DICTIONARY, type SiteDictionary } from "./i18n.ts";

test("getIstDateParts shifts UTC cleanly to Asia/Kolkata (+05:30)", () => {
  // 2026-12-15 05:30:00 UTC === 11:00:00 IST on 2026-12-15
  const instant = new Date("2026-12-15T05:30:00.000Z");
  const ist = getIstDateParts(instant);
  assert.equal(ist.dateIso, "2026-12-15");
  assert.equal(ist.hour, 11);
  assert.equal(ist.minute, 0);
  assert.equal(ist.minutesOfDay, 660);
});

test("buildIstScheduleDays enforces 30-min IST cutoff on today and opens all future slots", () => {
  // 11:15 AM IST -> 10:30, 11:00, 11:30 (< 11:45) unavailable; 12:00 PM onward open
  const instant = new Date("2026-12-15T05:45:00.000Z");
  const days = buildIstScheduleDays(7, instant);
  assert.equal(days.length, 7);
  assert.equal(days[0]!.dateIso, "2026-12-15");
  assert.equal(days[0]!.isToday, true);

  const slot1030 = days[0]!.slots.find((s) => s.id === "1030");
  const slot1130 = days[0]!.slots.find((s) => s.id === "1130");
  const slot1200 = days[0]!.slots.find((s) => s.id === "1200");
  assert.equal(slot1030?.available, false);
  assert.equal(slot1130?.available, false);
  assert.equal(slot1200?.available, true);

  // Future day (tomorrow) has all slots open
  assert.equal(days[1]!.isTomorrow, true);
  assert.equal(days[1]!.availableCount, DAILY_IST_SLOTS.length);
});

test("normalizeIndianMobile normalizes +91 and leading zero cleanly", () => {
  assert.equal(normalizeIndianMobile("+91 98110-12345"), "9811012345");
  assert.equal(normalizeIndianMobile("09811012345"), "9811012345");
  assert.equal(normalizeIndianMobile("9811012345"), "9811012345");
});

test("ConsultationBookSchema validates mobile, defaults free callback, and accepts Kundli context", () => {
  const okRes = ConsultationBookSchema.safeParse({
    name: "Rajesh Sharma",
    mobile: "+91 98110 12345",
    slotDate: "2026-12-16",
    slotTime: "11:00 AM",
    channel: "whatsapp_video",
    topic: "36-Guna Kundli & Ashtakoot",
    attachedKundliSummary: "Rohan Sharma × Ananya Verma (27/36 Guna)",
    consent: true,
  });
  assert.equal(okRes.success, true);
  if (okRes.success) {
    assert.equal(okRes.data.mobile, "9811012345");
    assert.equal(okRes.data.wantsPriorityToken, false);
  }

  const badRes = ConsultationBookSchema.safeParse({
    name: "R",
    mobile: "12345",
    slotDate: "2026-12-16",
    slotTime: "11:00 AM",
    topic: "Kundli",
  });
  assert.equal(badRes.success, false);
});

test("ConsultationBookSchema rejects free-text slots/topics and missing consent", () => {
  const base = {
    name: "Rajesh Sharma",
    mobile: "9811012345",
    slotDate: "2026-12-16",
    slotTime: "11:00 AM",
    topic: "36-Guna Kundli & Ashtakoot",
    consent: true as const,
  };
  assert.equal(ConsultationBookSchema.safeParse(base).success, true);
  assert.equal(ConsultationBookSchema.safeParse({ ...base, slotTime: "11:07 AM" }).success, false);
  assert.equal(ConsultationBookSchema.safeParse({ ...base, topic: "anything at all" }).success, false);
  assert.equal(ConsultationBookSchema.safeParse({ ...base, consent: false }).success, false);
  const { consent: _omit, ...noConsent } = base;
  assert.equal(ConsultationBookSchema.safeParse(noConsent).success, false);
  assert.equal(ConsultationBookSchema.safeParse({ ...base, mobile: "5811012345" }).success, false);
});

test("isValidIstBookingDate rejects past dates and dates past 14-day window", () => {
  const now = new Date("2026-12-15T06:00:00.000Z");
  assert.equal(isValidIstBookingDate("2026-12-14", now), false);
  assert.equal(isValidIstBookingDate("2026-12-15", now), true);
  assert.equal(isValidIstBookingDate("2026-12-28", now), true);
  assert.equal(isValidIstBookingDate("2027-01-15", now), false);
});

test("SITE_DICTIONARY maintains exact key parity and non-empty EN/HI strings", () => {
  const sections = Object.keys(SITE_DICTIONARY.en) as (keyof SiteDictionary)[];
  assert.deepEqual(Object.keys(SITE_DICTIONARY.hi), sections);

  for (const sec of sections) {
    const enKeys = Object.keys(SITE_DICTIONARY.en[sec]);
    const hiKeys = Object.keys(SITE_DICTIONARY.hi[sec]);
    assert.deepEqual(hiKeys, enKeys, `Missing/mismatched keys in hi.${sec}`);

    for (const key of enKeys) {
      const enVal = (SITE_DICTIONARY.en[sec] as Record<string, string>)[key];
      const hiVal = (SITE_DICTIONARY.hi[sec] as Record<string, string>)[key];
      assert.ok(enVal && enVal.trim().length > 0, `Empty en.${sec}.${key}`);
      assert.ok(hiVal && hiVal.trim().length > 0, `Empty hi.${sec}.${key}`);
    }
  }
});
