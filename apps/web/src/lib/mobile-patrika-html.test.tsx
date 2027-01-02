import assert from "node:assert/strict";
import test from "node:test";
import {
  renderMobileBiodataHtml,
  renderMobileBudgetHtml,
  renderMobileKundliHtml,
  renderMobileManglikHtml,
  renderMobileMatchHtml,
} from "./mobile-patrika-html.tsx";

test("mobile-patrika-html renders full multi-page Kundli, Match, and Manglik booklets without admin pandit fields", async () => {
  const kundli = await renderMobileKundliHtml({
    input: {
      name: "Sample Chart",
      mode: "birth",
      dob: "1995-05-15",
      time: "10:30",
      place: "New Delhi, Delhi",
      lat: 28.6139,
      lng: 77.209,
      tzOffsetHours: 5.5,
      ayanamsa: "lahiri",
      rahuMode: "true",
      gender: "male",
    },
    lang: "hi",
    borderStyle: "classic",
    ink: "colour",
  });
  const kundliPages = [...kundli.html.matchAll(/data-page="(\d+)"/g)].map((m) => Number(m[1]));
  assert.ok(kundliPages.length >= 40, `Expected full booklet >= 40 pages, got ${kundliPages.length}`);
  assert.ok(!kundli.html.includes("Office A7/14"));
  assert.ok(!kundli.html.includes("/images/ganesha-patrika-cover.jpg"), "Images should be inlined as base64");

  const match = await renderMobileMatchHtml({
    groom: {
      name: "Sample Groom",
      mode: "birth",
      dob: "1993-08-20",
      time: "14:15",
      place: "New Delhi, Delhi",
      lat: 28.6139,
      lng: 77.209,
      tzOffsetHours: 5.5,
      ayanamsa: "lahiri",
      rahuMode: "true",
      gender: "male",
    },
    bride: {
      name: "Sample Bride",
      mode: "birth",
      dob: "1995-05-15",
      time: "10:30",
      place: "Jaipur, Rajasthan",
      lat: 26.9124,
      lng: 75.7873,
      tzOffsetHours: 5.5,
      ayanamsa: "lahiri",
      rahuMode: "true",
      gender: "female",
    },
    lang: "en",
    borderStyle: "swastik",
    ink: "bw",
  });
  const matchPages = [...match.html.matchAll(/data-page="(\d+)"/g)].map((m) => Number(m[1]));
  assert.deepEqual(matchPages, [1, 2, 3, 4, 5, 6, 7, 8]);
  assert.ok(match.html.includes('data-pdf-ink="bw"'));
  assert.ok(!match.html.includes("निर्माता"));

  const manglik = await renderMobileManglikHtml({
    input: {
      name: "Sample Chart",
      mode: "birth",
      dob: "1995-05-15",
      time: "10:30",
      place: "New Delhi, Delhi",
      lat: 28.6139,
      lng: 77.209,
      tzOffsetHours: 5.5,
    },
    lang: "en",
  });
  const manglikPages = [...manglik.html.matchAll(/data-page="(\d+)"/g)].map((m) => Number(m[1]));
  assert.deepEqual(manglikPages, [1, 2]);
});

test("mobile-patrika-html renders watermarked Biodata and 10-row Wedding Budget PDF HTML", () => {
  const biodata = renderMobileBiodataHtml({
    fields: { fullName: "Aarav Gupta", dob: "1997-04-12", community: "Hindu · Agarwal" },
    theme: "ivory",
    photoDataUrl: "javascript:alert(1)",
    lang: "en",
  });
  assert.ok(biodata.html.includes("Aarav Gupta"));
  assert.ok(biodata.html.includes("JUSTSHADI.IN"));
  assert.ok(!biodata.html.includes("javascript:alert"), "Unsafe photo URL must be stripped");

  const budget = renderMobileBudgetHtml({
    totalBudget: 2500000,
    guests: 300,
    brideSharedSharePct: 50,
    lang: "en",
  });
  assert.ok(budget.html.includes("Venue, Mandap &amp; Stay"));
  assert.ok(budget.html.includes("Grand Total Celebration Allocation (300 Guests)"));

  const budgetNan = renderMobileBudgetHtml({
    totalBudget: Number.NaN,
    guests: Number.NaN,
    brideSharedSharePct: Number.NaN,
    weights: { venue: Number.NaN },
    lang: "en",
  });
  assert.equal(budgetNan.html.includes("NaN"), false, "Budget HTML must never contain NaN%");
});
