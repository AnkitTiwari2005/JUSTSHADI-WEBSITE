import assert from "node:assert/strict";
import test from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  calculateCompleteMatchReport,
  computeCompletePersonReport,
  computeOuterPlanets,
} from "@justshadi/kundli";
import { PlanetaryTable } from "../PlanetaryTable";
import { VarshphalSection } from "../VarshphalSection";
import { WesternAspectsCard } from "../WesternAspectsCard";
import { GocharAndVivahPanel } from "../GocharAndVivahPanel";
import {
  BhavChalitPanel,
  DeepPanchangAndGhatPanel,
  GrahaDrishtiAndKpPanel,
  GrahaMaitriAllThreePanel,
  JaiminiPaddhatiPanel,
} from "./FreeKundliChartAndPanchangPanels";
import {
  ShubhRatnaDoshaSadeSatiFaladeshPanel,
  YoginiAndCharaExpandablePanels,
} from "./FreeKundliDashaAndFaladeshPanels";
import {
  MatchAvakahadaAndFaladeshPanel,
  MatchChartsDashasSavComparison,
  MatchSadeSatiPanel,
} from "./MatchExtraPanels";

const PERSON_INPUT = {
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

const BRIDE_INPUT = {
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

const HINDI_FORBIDDEN_LEAKS = [
  "SOLAR ASCENDANT",
  "MUNTHA",
  "YEAR RULER",
  "Grand Total",
  "Sarvashtakavarga",
  "Adhi Mitra",
  "Adhi Shatru",
  "Shatru",
  "P-1",
  "P-2",
  "P-3",
  "P-4",
  "Active",
  "Absent",
  "te, to, pa, pi",
  "na, ni, nu, ne",
  "मुददा दशा",
  "th चंद्र से",
  "Karka ",
];

function assertNoHindiLeaks(html: string, label: string) {
  for (const token of HINDI_FORBIDDEN_LEAKS) {
    assert.ok(!html.includes(token), `${label} leaked English/broken token "${token}" in Hindi mode`);
  }
  assert.ok(!/\b(AM|PM|IST)\b/.test(html), `${label} leaked AM/PM/IST token in Hindi mode`);
}

test("Free Kundli interactive UI panels render full PDF-parity Hindi content without English leaks", () => {
  const report = computeCompletePersonReport(PERSON_INPUT);
  const outer = computeOuterPlanets(report);

  const htmlAll = [
    renderToStaticMarkup(<BhavChalitPanel report={report} lang="hi" />),
    renderToStaticMarkup(<DeepPanchangAndGhatPanel report={report} gender="male" full={true} lang="hi" />),
    renderToStaticMarkup(<JaiminiPaddhatiPanel report={report} lang="hi" />),
    renderToStaticMarkup(<GrahaDrishtiAndKpPanel report={report} lang="hi" />),
    renderToStaticMarkup(<GrahaMaitriAllThreePanel report={report} lang="hi" />),
    renderToStaticMarkup(<YoginiAndCharaExpandablePanels report={report} lang="hi" />),
    renderToStaticMarkup(<ShubhRatnaDoshaSadeSatiFaladeshPanel report={report} full={true} lang="hi" />),
    renderToStaticMarkup(
      <PlanetaryTable
        caption={`${report.name} — निरयण ग्रह स्पष्ट सारणी`}
        planets={report.planets}
        outerPlanets={outer}
        lagnaSignIndex={report.lagnaSignIndex}
        lagnaSignEn={report.lagnaSignEn}
        lagnaSignHi={report.lagnaSignHi}
        lagnaDms={report.lagnaDms}
        lang="hi"
      />
    ),
    renderToStaticMarkup(
      <VarshphalSection
        mode="birth"
        dob={PERSON_INPUT.dob}
        time={PERSON_INPUT.time}
        timeUnknown={false}
        lat={PERSON_INPUT.lat}
        lng={PERSON_INPUT.lng}
        tzOffsetHours={5.5}
        ayanamsa="lahiri"
        rahuMode="true"
        lang="hi"
      />
    ),
    renderToStaticMarkup(<WesternAspectsCard aspects={report.westernAspects} lang="hi" />),
    renderToStaticMarkup(
      <GocharAndVivahPanel mode="single" primaryPerson={report} vivahWindows={report.vivahWindows} lang="hi" />
    ),
  ].join("\n");

  assertNoHindiLeaks(htmlAll, "FreeKundliPanels(hi)");

  // Key sections from PDF upgrades must appear cleanly
  assert.ok(htmlAll.includes("निरयण भाव चलित कुंडली"));
  assert.ok(htmlAll.includes("सूक्ष्म पंचांग, संवत एवं समय संस्कार"));
  assert.ok(htmlAll.includes("घात चक्र"));
  assert.ok(htmlAll.includes("अरुण") && htmlAll.includes("वरुण") && htmlAll.includes("यम"));
  assert.ok(htmlAll.includes("रा.स्वा.") && htmlAll.includes("न.स्वा."));
  assert.ok(htmlAll.includes("जैमिनी पद्धति (संपूर्ण विश्लेषण)"));
  assert.ok(htmlAll.includes("पद कुंडली (आरूढ़ पद)"));
  assert.ok(htmlAll.includes("कारकांश (जन्म कुंडली)"));
  assert.ok(htmlAll.includes("स्वांश (नवांश कुंडली)"));
  assert.ok(htmlAll.includes("उपपद लग्न कुंडली"));
  assert.ok(htmlAll.includes("दृष्टि राशियाँ"));
  assert.ok(htmlAll.includes("विशेष बिंदु"));
  assert.ok(htmlAll.includes("के.पी. पद्धति"));
  assert.ok(htmlAll.includes("पाराशरी स्फुट ग्रह दृष्टि चक्र (विरूप)"));
  assert.ok(htmlAll.includes("ग्रह मैत्री चक्र (नैसर्गिक, तात्कालिक व पंचधा)"));
  assert.ok(htmlAll.includes("2. योगिनी दशा (सभी 15 चक्र · अंतर्दशा सहित)"));
  assert.ok(htmlAll.includes("3. जैमिनी चर दशा (अंतर्दशा सहित)"));
  assert.ok(htmlAll.includes("शुभ विचार एवं त्रिकोण रत्न परामर्श"));
  assert.ok(htmlAll.includes("शनि साढ़ेसाती, ढैय्या व अष्टकवर्ग बल"));
  assert.ok(htmlAll.includes("टे, टो, पा, पी"));
  assert.ok(htmlAll.includes("मुद्दा दशा"));
});

test("Free Kundli panels handle Nakshatra-only mode (full=false) cleanly without errors", () => {
  const nakReport = computeCompletePersonReport({
    name: "आरव",
    mode: "nakshatra",
    rashiIndex: 5,
    nakshatraIndex: 11,
    charan: 2,
    ayanamsa: "lahiri",
    rahuMode: "true",
    gender: "male",
  });
  const pHtml = renderToStaticMarkup(<DeepPanchangAndGhatPanel report={nakReport} gender="male" full={false} lang="hi" />);
  const sHtml = renderToStaticMarkup(<ShubhRatnaDoshaSadeSatiFaladeshPanel report={nakReport} full={false} lang="hi" />);
  assertNoHindiLeaks(pHtml + sHtml, "FreeKundliPanels(nakshatra,hi)");
  assert.ok(pHtml.includes("घात चक्र"));
  assert.ok(sHtml.includes("साढ़ेसाती"));
});

test("Matchmaking extra interactive panels render Hindi Avakahada, D9, SAV 337, Dashas and Sade Sati cleanly", () => {
  const match = calculateCompleteMatchReport(PERSON_INPUT, BRIDE_INPUT, "hi");

  const mHtml = [
    renderToStaticMarkup(<MatchAvakahadaAndFaladeshPanel report={match} lang="hi" />),
    renderToStaticMarkup(
      <MatchChartsDashasSavComparison report={match} planetViewWho="groom" setPlanetViewWho={() => {}} lang="hi" />
    ),
    renderToStaticMarkup(<MatchSadeSatiPanel report={match} lang="hi" />),
    renderToStaticMarkup(
      <GocharAndVivahPanel
        mode="pair"
        primaryPerson={match.groom}
        secondaryPerson={match.bride}
        vivahWindows={match.vivahWindows}
        lang="hi"
      />
    ),
  ].join("\n");

  assertNoHindiLeaks(mHtml, "MatchExtraPanels(hi)");
  assert.ok(mHtml.includes("जन्म विवरण व अवकहड़ा"));
  assert.ok(mHtml.includes("अष्टकूट मिलान फलादेश (सभी 8 कूट व परामर्श)"));
  assert.ok(mHtml.includes("चंद्र कुंडली"));
  assert.ok(mHtml.includes("नवांश कुंडली (डी-9)"));
  assert.ok(mHtml.includes("सर्वाष्टकवर्ग तुलना (337 बिंदु · 28+ अनुकूल)"));
  assert.ok(mHtml.includes("महादशा") && mHtml.includes("अंतर्दशा") && mHtml.includes("प्रमुख योग"));
  assert.ok(mHtml.includes("वर-वधू शनि साढ़ेसाती व ढैय्या तुलना"));
  assert.ok(mHtml.includes("टे, टो, पा, पी"));
  assert.ok(mHtml.includes("ना, नी, नू, ने"));
});
