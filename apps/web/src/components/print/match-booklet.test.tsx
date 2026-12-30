import assert from "node:assert/strict";
import test from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { calculateCompleteMatchReport } from "@justshadi/kundli";
import { KundliMatchPrintBooklet } from "../KundliMatchPrintBooklet";

const GROOM_BIRTH = {
  name: "आरव शर्मा",
  mode: "birth" as const,
  dob: "1993-08-20",
  time: "14:15",
  place: "नई दिल्ली",
  lat: 28.6139,
  lng: 77.209,
  tzOffsetHours: 5.5,
  ayanamsa: "lahiri" as const,
  rahuMode: "true" as const,
  gender: "male" as const,
};

const BRIDE_BIRTH = {
  name: "मीरा वर्मा",
  mode: "birth" as const,
  dob: "1995-05-15",
  time: "10:30",
  place: "जयपुर",
  lat: 26.9124,
  lng: 75.7873,
  tzOffsetHours: 5.5,
  ayanamsa: "lahiri" as const,
  rahuMode: "true" as const,
  gender: "female" as const,
};

test("Hindi Matchmaking booklet stays within 8 pages, starts with Avakahada on P2 (2 columns), includes Antardasha, and drops Gochar/Vivah Muhurat", () => {
  const report = calculateCompleteMatchReport(GROOM_BIRTH, BRIDE_BIRTH, "hi");
  const html = renderToStaticMarkup(<KundliMatchPrintBooklet report={report} lang="hi" borderStyle="classic" />);

  const pageMatches = [...html.matchAll(/data-page="(\d+)"/g)].map((m) => Number(m[1]));
  assert.deepEqual(pageMatches, [1, 2, 3, 4, 5, 6, 7, 8]);

  // Page 1 cover uses Ganesh mantra + blank box when patrikaMeta is omitted (public tool)
  const p2Idx = html.indexOf('data-page="2"');
  const p1Html = html.slice(0, p2Idx);
  assert.ok(p1Html.includes("वक्रतुण्ड महाकाय"));
  assert.ok(!p1Html.includes("निर्माता"));
  assert.ok(!p1Html.includes("Office A7/14"));

  // Page 2 is Birth & Avakahada with only 2 table headers (no विवरण column) and Devanagari syllables
  const p3Idx = html.indexOf('data-page="3"');
  const p2Html = html.slice(p2Idx, p3Idx);
  assert.ok(p2Html.includes("जन्म विवरण व अवकहड़ा"));
  const p2Ths = [...p2Html.matchAll(/<th\b[^>]*>([\s\S]*?)<\/th>/g)].map((m) => m[1]);
  assert.equal(p2Ths.length, 2);
  assert.ok(!p2Html.includes("विवरण</th>"));
  assert.ok(p2Html.includes("टे, टो, पा, पी"));
  assert.ok(!p2Html.includes("Te, To, Pa, Pi"));
  assert.ok(!p2Html.includes("te, to, pa, pi"));

  // Dashas & Yogas includes Antardasha alongside Mahadasha
  assert.ok(html.includes("महादशा"));
  assert.ok(html.includes("अंतर्दशा"));

  // Vartman Graha Gochar & Vivah Muhurat removed from PDF
  assert.ok(!html.includes("वर्तमान ग्रह गोचर"));
  assert.ok(!html.includes("विवाह मुहूर्त"));
  assert.ok(!html.includes("विवाह की तिथि मुहूर्त पृष्ठ से चुनें"));

  // Hindi booklet uses डी-1 / डी-9 instead of D1 / D9
  assert.ok(html.includes("डी-1"));
  assert.ok(html.includes("डी-9"));
  assert.ok(!/\(D1\)|\(D9\)|\(SAV\)/.test(html));
});

test("Admin patrikaMeta prints Pandit Ji details inside Page 1 box, and Nakshatra mode caps at 5 pages", () => {
  const fullReport = calculateCompleteMatchReport(GROOM_BIRTH, BRIDE_BIRTH, "hi");
  const adminHtml = renderToStaticMarkup(
    <KundliMatchPrintBooklet
      report={fullReport}
      lang="hi"
      borderStyle="swastik"
      patrikaMeta={{ panditName: "पं. संतोष कुमार शास्त्री", panditPhone: "92502 31375", panditAddress: "रोहिणी, दिल्ली" }}
    />
  );
  const p1Admin = adminHtml.slice(0, adminHtml.indexOf('data-page="2"'));
  assert.ok(p1Admin.includes("पं. संतोष कुमार शास्त्री"));
  assert.ok(p1Admin.includes("92502 31375"));
  assert.ok(p1Admin.includes("रोहिणी, दिल्ली"));
  assert.ok(adminHtml.includes('data-border="swastik"'));

  const nakReport = calculateCompleteMatchReport(
    { name: "Var", mode: "nakshatra", rashiIndex: 5, nakshatraIndex: 11, charan: 2, ayanamsa: "lahiri", rahuMode: "true", gender: "male" },
    { name: "Vadhu", mode: "nakshatra", rashiIndex: 7, nakshatraIndex: 16, charan: 3, ayanamsa: "lahiri", rahuMode: "true", gender: "female" },
    "en"
  );
  const shortHtml = renderToStaticMarkup(<KundliMatchPrintBooklet report={nakReport} lang="en" />);
  const shortPages = [...shortHtml.matchAll(/data-page="(\d+)"/g)].map((m) => Number(m[1]));
  assert.deepEqual(shortPages, [1, 2, 3, 4, 5]);
});

test("Jatin Jain x Aditi Jain booklet renders exact 26/36 Gunas and non-contradictory Bhakoot Parihara", () => {
  const report = calculateCompleteMatchReport(
    { name: "जतिन जैन", mode: "birth", dob: "1996-10-21", time: "00:30", place: "रोहिणी, दिल्ली", lat: 28.7041, lng: 77.1025, tzOffsetHours: 5.5, ayanamsa: "lahiri", rahuMode: "true", gender: "male" },
    { name: "अदिति जैन", mode: "birth", dob: "1997-11-16", time: "15:05", place: "रोहिणी, दिल्ली", lat: 28.7041, lng: 77.1025, tzOffsetHours: 5.5, ayanamsa: "lahiri", rahuMode: "true", gender: "female" },
    "hi"
  );
  assert.equal(report.baseMatch.totalScore, 26);
  const html = renderToStaticMarkup(<KundliMatchPrintBooklet report={report} lang="hi" borderStyle="classic" />);
  assert.ok(html.includes("26 / 36 गुण"));
  assert.ok(!html.includes("33 / 36"));
  assert.ok(!html.includes("7/7 अंक"));
  assert.ok(html.includes("0/7"));
  assert.ok(html.includes("भकूट दोष: निरस्त") || html.includes("भकूट दोष"));
});
