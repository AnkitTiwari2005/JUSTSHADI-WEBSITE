"use client";

import React, { useMemo, useState } from "react";
import {
  computeAvakahadaExtras,
  computeDeepPanchang,
  computeGrahaDrishtiMatrix,
  computeJaiminiPaddhati,
  computeKpSystem,
  PLANET_NAMES,
  RASHIS,
  type FullPersonKundliReport,
  type PlanetKey,
} from "@justshadi/kundli";
import { VedicChartCard } from "@/components/VedicChartCard";
import { getPlanetColor } from "@/components/planetColors";
import { getGhatChakraForRashi } from "@/components/print/ghat-chakra";
import {
  date,
  HINDI,
  localizeSyllables,
  localizeTimeForPatrika,
  primarySyllable,
  stripLatinParens,
} from "@/components/print/words";

type Lang = "en" | "hi";

const planetName = (key: string, lang: Lang) =>
  lang === "hi" ? PLANET_NAMES[key as PlanetKey]?.hi ?? HINDI[key] ?? key : PLANET_NAMES[key as PlanetKey]?.en ?? key;

const signName = (idx: number, lang: Lang) => (lang === "hi" ? RASHIS[idx]!.hi : RASHIS[idx]!.en.split(" ")[0]!);
const ROMAN_RASHI_HI: Record<string, string> = {
  Mesha: "मेष",
  Vrishabha: "वृषभ",
  Mithuna: "मिथुन",
  Karka: "कर्क",
  Simha: "सिंह",
  Kanya: "कन्या",
  Tula: "तुला",
  Vrishchika: "वृश्चिक",
  Dhanu: "धनु",
  Makara: "मकर",
  Kumbha: "कुंभ",
  Meena: "मीन",
};
const localizeDms = (dms: string, lang: Lang) => {
  if (lang !== "hi") return dms;
  const parts = dms.split(" ");
  if (parts.length >= 2 && ROMAN_RASHI_HI[parts[0]!]) {
    return `${ROMAN_RASHI_HI[parts[0]!]} ${parts.slice(1).join(" ")}`;
  }
  return dms;
};

export function BhavChalitPanel({ report, lang }: { report: FullPersonKundliReport; lang: Lang }) {
  const hi = lang === "hi";
  const asc = report.timeUnknown ? report.avakahada.rashiIndex : report.lagnaSignIndex;

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-5">
          <VedicChartCard
            title={hi ? "निरयण भाव चलित कुंडली" : "Nirayana Bhav Chalit Chart"}
            subtitle={
              report.timeUnknown
                ? hi ? "जन्म समय अज्ञात — चंद्र राशि से" : "Birth time unknown — from Moon sign"
                : hi ? "भाव मध्य के अनुसार ग्रह स्थिति" : "True house cusp planet placement"
            }
            lagnaIndex={asc}
            planets={report.planets.map((p) => ({
              ...p,
              house: report.timeUnknown ? p.house : p.chalitHouse,
              signIndex: report.timeUnknown ? p.signIndex : (asc + p.chalitHouse - 1) % 12,
            }))}
            moonSignIndex={report.timeUnknown ? report.avakahada.rashiIndex : undefined}
            centerDateLabel={date(report.dob)}
            lang={lang}
          />
        </div>

        <div className="lg:col-span-7 rounded-3xl border border-gold/25 bg-cream p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-serif text-xl font-bold text-maroon-deep">
                {hi ? "भाव चलित: भाव मध्य व स्थानांतरित ग्रह" : "Bhav Chalit: 12 House Mid-Cusps & Shifts"}
              </h3>
              <p className="text-xs text-maroon-mid/85 mt-0.5 tabular-nums">
                {hi ? "दशम लग्न (मध्य आकाश):" : "Midheaven (MC):"} <strong>{localizeDms(report.chalit.mcDms, lang)}</strong>
              </p>
            </div>
          </div>

          {!report.timeUnknown ? (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5 text-xs">
                {report.chalit.cusps.map((c) => (
                  <div key={c.house} className="rounded-xl border border-gold/20 bg-ivory/75 px-3 py-2">
                    <div className="text-[10px] font-bold uppercase text-maroon-mid/85">
                      {hi ? `भाव ${c.house}` : `House ${c.house}`}
                    </div>
                    <div className="mt-0.5 font-semibold text-maroon tabular-nums">
                      {signName(c.signIndex, lang)} {c.midDms.slice(c.midDms.indexOf(" ") + 1)}
                    </div>
                  </div>
                ))}
              </div>
              <div className="rounded-2xl border border-gold/25 bg-ivory px-4 py-3 text-xs text-maroon">
                <strong>{hi ? "चलित में भाव बदलने वाले ग्रह: " : "Planets shifting house in Chalit: "}</strong>
                {report.chalit.shiftedPlanets.length > 0
                  ? report.chalit.shiftedPlanets
                      .map((sp) => `${hi ? sp.nameHi : sp.nameEn}: ${hi ? `भाव ${sp.rashiHouse}` : `H${sp.rashiHouse}`} → ${sp.chalitHouse}`)
                      .join(" · ")
                  : hi
                    ? "सभी 9 ग्रह अपनी लग्न कुंडली के भाव में ही स्थित हैं।"
                    : "All 9 planets remain in their D1 Rashi house cusps."}
              </div>
            </>
          ) : (
            <p className="rounded-2xl border border-amber-300 bg-amber-50/80 px-4 py-3 text-xs text-amber-950">
              {hi ? "जन्म समय अज्ञात होने पर भाव मध्य गणना उपलब्ध नहीं होती; चंद्र राशि से भाव पढ़े गए हैं।" : "House midpoints require exact birth time; positions are read from Moon sign."}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

export function DeepPanchangAndGhatPanel({
  report,
  gender,
  full,
  lang,
}: {
  report: FullPersonKundliReport;
  gender: "male" | "female";
  full: boolean;
  lang: Lang;
}) {
  const hi = lang === "hi";
  const a = report.avakahada;
  const p = report.panchang;
  const avExtras = useMemo(() => computeAvakahadaExtras(report), [report]);
  const deepPanchang = useMemo(() => (full ? computeDeepPanchang(report, lang, gender) : null), [report, full, lang, gender]);
  const ghat = useMemo(() => getGhatChakraForRashi(a.rashiIndex), [a.rashiIndex]);
  const word = (val: string) => (hi ? HINDI[val] ?? val : val);

  return (
    <div className="space-y-6">
      {/* 1. Extended Avakahada & Ghat Chakra Side by Side */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        <div className="rounded-3xl border border-gold/25 bg-cream p-5 space-y-3">
          <h3 className="font-serif text-xl font-bold text-maroon-deep">
            {hi ? "विस्तृत अवकहड़ा चक्र" : "Extended Avakahada Chakra"}
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
            {[
              [hi ? "चंद्र राशि व स्वामी" : "Moon Sign & Lord", `${hi ? a.rashiHi : a.rashiEn} · ${hi ? a.rashiLordHi : a.rashiLordEn}`],
              [hi ? "नक्षत्र व चरण" : "Nakshatra & Pada", `${hi ? a.nakshatraHi : a.nakshatraEn} (${a.pada})`],
              [hi ? "नक्षत्र स्वामी" : "Nakshatra Lord", planetName(a.nakshatraLord, lang)],
              [hi ? "योग" : "Yoga", hi ? stripLatinParens(p.yogaNameHi, lang) : p.yogaNameEn],
              [hi ? "करण" : "Karana", hi ? stripLatinParens(p.karanaNameHi, lang) : p.karanaNameEn],
              [
                hi ? "नामाक्षर (संपूर्ण व चरण)" : "Name Letters",
                `${primarySyllable(a.nakshatraEn, a.syllables, a.pada, lang)} (${localizeSyllables(a.nakshatraEn, a.syllables, lang).join(", ")})`,
              ],
              [hi ? "गण / नाड़ी" : "Gana / Nadi", `${word(a.ganaEn)} · ${word(a.nadiEn)}`],
              [hi ? "योनि / वर्ण" : "Yoni / Varna", `${word(a.yoniEn)} · ${hi ? a.varnaHi : a.varnaEn}`],
              [hi ? "वश्य / वर्ग" : "Vashya / Varga", `${hi ? a.vashyaHi : a.vashyaEn} · ${hi ? avExtras.vargaHi : avExtras.vargaEn}`],
              [hi ? "युंज / हंसक" : "Yunja / Hansak", `${hi ? avExtras.yunjaHi : avExtras.yunjaEn} · ${hi ? avExtras.hansakHi : avExtras.hansakEn}`],
              [hi ? "तत्व / रज्जु" : "Element / Rajju", `${hi ? a.tatvaHi : a.tatvaEn} · ${hi ? a.rajjuHi : a.rajjuEn}`],
              [hi ? "पाया (राशि / नक्षत्र)" : "Paya (Rashi / Nakshatra)", `${hi ? avExtras.rashiPayaHi : avExtras.rashiPayaEn} / ${hi ? avExtras.nakshatraPayaHi : avExtras.nakshatraPayaEn}`],
              [hi ? "शुभ रत्न व इष्टदेव" : "Lucky Gem & Deity", `${hi ? stripLatinParens(a.luckyGemHi, lang) : a.luckyGemEn} · ${hi ? stripLatinParens(a.ishtaDevataHi, lang) : a.ishtaDevataEn}`],
            ].map(([k, v]) => (
              <div key={k} className="rounded-xl border border-gold/20 bg-ivory/70 px-3 py-2">
                <p className="text-[10px] font-bold uppercase tracking-wider text-maroon-mid/85">{k}</p>
                <p className="mt-0.5 text-xs font-bold text-maroon">{v}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Ghat Chakra */}
        <div className="rounded-3xl border border-gold/25 bg-cream p-5 space-y-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="font-serif text-xl font-bold text-maroon-deep">
              {hi ? `घात चक्र (${ghat.rashiHi} राशि)` : `Ghat Chakra (${ghat.rashiEn} Moon Sign)`}
            </h3>
            <span className="text-[11px] font-semibold text-maroon-mid/85">
              {hi ? "यात्रा व नवीन कार्य सावधानी" : "Cautions for travel & new ventures"}
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
            {[
              [hi ? "घात मास" : "Ghat Month", hi ? ghat.monthHi : ghat.monthEn],
              [hi ? "घात तिथि" : "Ghat Tithi", hi ? ghat.tithiHi : ghat.tithiEn],
              [hi ? "घात वार" : "Ghat Day", hi ? ghat.dayHi : ghat.dayEn],
              [hi ? "घात नक्षत्र" : "Ghat Nakshatra", hi ? ghat.nakshatraHi : ghat.nakshatraEn],
              [hi ? "घात योग" : "Ghat Yoga", hi ? ghat.yogaHi : ghat.yogaEn],
              [hi ? "घात करण" : "Ghat Karana", hi ? ghat.karanaHi : ghat.karanaEn],
              [hi ? "घात प्रहर" : "Ghat Prahar", ghat.prahar],
              [hi ? "घात वर्ग / लग्न" : "Ghat Varga / Lagna", `${hi ? ghat.vargaHi : ghat.vargaEn} · ${hi ? ghat.lagnaHi : ghat.lagnaEn}`],
              [hi ? "घात चंद्र" : "Ghat Moon", hi ? ghat.moonHi : ghat.moonEn],
              [hi ? "घात ग्रह (राशि अनुसार)" : "Ghat Planets", hi ? ghat.planetsHi : ghat.planetsEn],
            ].map(([k, v]) => (
              <div key={k} className={`rounded-xl border border-gold/20 bg-ivory/70 px-3 py-2 ${k === (hi ? "घात ग्रह (राशि अनुसार)" : "Ghat Planets") ? "sm:col-span-2" : ""}`}>
                <p className="text-[10px] font-bold uppercase tracking-wider text-maroon-mid/85">{k}</p>
                <p className="mt-0.5 text-xs font-bold text-maroon tabular-nums">{v}</p>
              </div>
            ))}
          </div>
          <p className="rounded-xl border border-amber-200 bg-amber-50/70 px-3 py-2 text-[11px] text-amber-950">
            {hi
              ? "घात चक्र केवल सामान्य दैनिक व यात्रा सावधानियों हेतु है; विवाह, यज्ञ, उपनयन एवं तीर्थयात्रा में इसका परिहार मान्य है।"
              : "Ghat Chakra marks cautions for routine new ventures and travel; classical texts exempt Vivaha, Yagna, Upanayana, and pilgrimage."}
          </p>
        </div>
      </div>

      {/* 2. Deep Panchang & Time-Correction Tables */}
      {deepPanchang && (
        <div className="rounded-3xl border border-gold/25 bg-cream p-5 space-y-5">
          <div>
            <h3 className="font-serif text-xl font-bold text-maroon-deep">
              {hi ? "सूक्ष्म पंचांग, संवत एवं समय संस्कार" : "Samvat, Deep Panchang & Time Corrections"}
            </h3>
            <p className="text-xs text-maroon-mid/85 mt-0.5">
              {hi ? "स्थानीय एवं मानक सूर्योदय, वेलांतर, साम्पातिक काल व समाप्ति काल" : "Local & Standard sunrise/sunset, Equation of Time, LST & Samapti Kaal"}
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 text-xs tabular-nums">
            {[
              [hi ? "विक्रम संवत" : "Vikram Samvat", String(p.vikramSamvat)],
              [hi ? "शक संवत" : "Shaka Samvat", String(p.shakaSamvat)],
              [
                hi ? "इष्टकाल (घ-प-वि)" : "Ishtakaal",
                report.timeUnknown
                  ? "—"
                  : `${p.ishtakaal.ghati}:${String(p.ishtakaal.pal).padStart(2, "0")}:${String(p.ishtakaal.vipal).padStart(2, "0")}`,
              ],
              [hi ? "चंद्र मास (अमांत)" : "Masa (Amanta)", hi ? stripLatinParens(p.masaAmantaHi, lang) : p.masaAmantaEn],
              [hi ? "चंद्र मास (पूर्णिमांत)" : "Masa (Purnimanta)", hi ? stripLatinParens(p.masaPurnimantaHi, lang) : p.masaPurnimantaEn],
              [hi ? "जन्म वार" : "Weekday", hi ? p.weekdayHi : p.weekdayEn],
            ].map(([k, v]) => (
              <div key={k} className="rounded-xl border border-gold/20 bg-ivory px-3 py-2">
                <p className="text-[10px] font-bold uppercase text-maroon-mid/85">{k}</p>
                <p className="mt-0.5 font-bold text-maroon">{v}</p>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div tabIndex={0} role="region" aria-label={hi ? "समय संस्कार" : "Time Correction"} className="overflow-x-auto rounded-2xl border border-gold/25 bg-white">
              <table className="w-full text-left text-xs border-collapse tabular-nums">
                <thead>
                  <tr className="bg-maroon text-gold-soft">
                    <th className="px-3.5 py-2.5">{hi ? "समय संस्कार" : "Time Correction"}</th>
                    <th className="px-3.5 py-2.5 text-right">{hi ? "मान" : "Value"}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gold/15">
                  {[
                    [hi ? "देश / विभाग" : "Country / Region", hi ? deepPanchang.countryHi : deepPanchang.countryEn],
                    [hi ? "लिंग" : "Gender", hi ? deepPanchang.genderHi : deepPanchang.genderEn],
                    [hi ? "मानक रेखांश" : "Standard Meridian", deepPanchang.stdMeridian],
                    [hi ? "स्थानीय समय संस्कार" : "Local Time Correction (LMT)", deepPanchang.lmtCorrection],
                    [hi ? "ग्रीष्म / युद्ध समय संस्कार" : "DST / War Time Correction", deepPanchang.dstCorrection],
                    [hi ? "जन्म समय (मानक)" : "Standard Birth Time", report.timeUnknown ? (hi ? "अज्ञात" : "Unknown") : deepPanchang.standardBirthTime],
                    [hi ? "स्थानीय जन्म समय" : "Local Mean Birth Time", report.timeUnknown ? (hi ? "अज्ञात" : "Unknown") : deepPanchang.localBirthTime],
                    [hi ? "वेलांतर" : "Equation of Time", deepPanchang.equationOfTime],
                    [hi ? "साम्पातिक काल" : "Local Sidereal Time (LST)", report.timeUnknown ? "—" : deepPanchang.localSiderealTime],
                  ].map(([k, v]) => (
                    <tr key={k} className="hover:bg-ivory/40">
                      <th scope="row" className="px-3.5 py-2 font-semibold text-maroon">{k}</th>
                      <td className="px-3.5 py-2 text-right font-medium text-maroon/85">{v}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div tabIndex={0} role="region" aria-label={hi ? "सूर्य व चंद्र मान" : "Solar and Lunar Data"} className="overflow-x-auto rounded-2xl border border-gold/25 bg-white">
              <table className="w-full text-left text-xs border-collapse tabular-nums">
                <thead>
                  <tr className="bg-maroon text-gold-soft">
                    <th className="px-3.5 py-2.5">{hi ? "सूर्य व चंद्र मान" : "Solar & Lunar Data"}</th>
                    <th className="px-3.5 py-2.5 text-right">{hi ? "मान" : "Value"}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gold/15">
                  {[
                    [hi ? "सूर्योदय (स्थानीय / मानक)" : "Sunrise (Local / Standard)", `${deepPanchang.sunriseLocal} / ${deepPanchang.sunriseStandard}`],
                    [hi ? "सूर्यास्त (स्थानीय / मानक)" : "Sunset (Local / Standard)", `${deepPanchang.sunsetLocal} / ${deepPanchang.sunsetStandard}`],
                    [hi ? "दिनमान (स्थानीय / मानक)" : "Day Length (Local / Std)", `${deepPanchang.dayLengthLocal} / ${deepPanchang.dayLengthStandard}`],
                    [hi ? "सूर्योदय कालीन सूर्य" : "Sun at Sunrise", deepPanchang.sunAtSunrise],
                    [hi ? "सूर्योदय कालीन चंद्र" : "Moon at Sunrise", deepPanchang.moonAtSunrise],
                    [hi ? "जन्म कालीन सूर्य" : "Sun at Birth", deepPanchang.sunAtBirth],
                    [hi ? "जन्म कालीन चंद्र" : "Moon at Birth", deepPanchang.moonAtBirth],
                    [hi ? "अयन / गोल" : "Ayana / Gola", `${hi ? deepPanchang.ayanaHi : deepPanchang.ayanaEn} · ${hi ? deepPanchang.golaHi : deepPanchang.golaEn}`],
                    [hi ? "ऋतु" : "Season (Ritu)", hi ? deepPanchang.rituHi : deepPanchang.rituEn],
                  ].map(([k, v]) => (
                    <tr key={k} className="hover:bg-ivory/40">
                      <th scope="row" className="px-3.5 py-2 font-semibold text-maroon">{k}</th>
                      <td className="px-3.5 py-2 text-right font-medium text-maroon/85">{v}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div tabIndex={0} role="region" aria-label={hi ? "पंचांग समाप्ति काल" : "Panchang Samapti Kaal"} className="overflow-x-auto rounded-2xl border border-gold/25 bg-white">
            <table className="w-full min-w-[540px] text-left text-xs border-collapse tabular-nums">
              <thead>
                <tr className="bg-ivory text-maroon">
                  <th className="px-3.5 py-2.5 font-bold">{hi ? "पंचांग अंग" : "Element"}</th>
                  <th className="px-3.5 py-2.5 font-bold">{hi ? "सूर्योदय कालीन" : "At Sunrise"}</th>
                  <th className="px-3.5 py-2.5 font-bold">{hi ? "समाप्ति काल" : "Ending Time (IST)"}</th>
                  <th className="px-3.5 py-2.5 font-bold">{hi ? "जन्म समय पर उदित" : "At Birth Time"}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gold/15">
                {[
                  [hi ? "तिथि" : "Tithi", deepPanchang.tithiAtSunrise, deepPanchang.tithiEnd, deepPanchang.tithiAtBirth],
                  [hi ? "नक्षत्र" : "Nakshatra", deepPanchang.nakshatraAtSunrise, deepPanchang.nakshatraEnd, deepPanchang.nakshatraAtBirth],
                  [hi ? "योग" : "Yoga", deepPanchang.yogaAtSunrise, deepPanchang.yogaEnd, deepPanchang.yogaAtBirth],
                  [hi ? "करण" : "Karana", deepPanchang.karanaAtSunrise, deepPanchang.karanaEnd, deepPanchang.karanaAtBirth],
                ].map(([el, sr, end, br]) => (
                  <tr key={el}>
                    <th scope="row" className="px-3.5 py-2 font-bold text-maroon">{el}</th>
                    <td className="px-3.5 py-2 text-maroon/85">{sr}</td>
                    <td className="px-3.5 py-2 font-semibold text-maroon">{localizeTimeForPatrika(end ?? "—", lang)}</td>
                    <td className="px-3.5 py-2 text-maroon/90 font-medium">{br}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

export function JaiminiPaddhatiPanel({ report, lang }: { report: FullPersonKundliReport; lang: Lang }) {
  const hi = lang === "hi";
  const jaimini = useMemo(() => computeJaiminiPaddhati(report), [report]);
  const asc = report.timeUnknown ? report.avakahada.rashiIndex : report.lagnaSignIndex;
  const d9 = report.vargas.find((v) => v.code === "D9");
  const basePlanets = report.planets.map((p) => ({
    key: p.key,
    shortEn: p.shortEn,
    shortHi: p.shortHi,
    house: p.house,
    signIndex: p.signIndex,
    retrograde: p.retrograde,
  }));
  const padaTokens = jaimini.arudhaPadas.map((ap) => ({
    key: ap.code === "AL" ? "Mars" : ap.code === "UL" ? "Mercury" : "Saturn",
    shortEn: ap.code,
    shortHi: ap.labelHi,
    signIndex: ap.padaSignIndex,
    house: ((ap.padaSignIndex - asc + 12) % 12) + 1,
  }));

  return (
    <div className="space-y-6">
      <div className="rounded-3xl border border-gold/25 bg-cream p-5 space-y-5">
        <div>
          <h2 className="font-serif text-2xl font-bold text-maroon-deep">
            {hi ? "जैमिनी पद्धति (संपूर्ण विश्लेषण)" : "Jaimini Paddhati (Complete System)"}
          </h2>
          <p className="text-xs text-maroon-mid/85 mt-0.5">
            {hi
              ? "चर कारक, जन्म, नवांश, पद (आरूढ़), कारकांश, स्वांश, उपपद कुंडली, जैमिनी राशि दृष्टि एवं विशेष लग्न"
              : "Chara Karakas, D1, D9, Pad (Arudha), Karakamsha, Swansh, Upapada charts, Rashi Drishti & Special Lagnas"}
          </p>
        </div>

        {/* Row 1: Char Karak Table + Pad Kundli + Lagna/D9 */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-5 overflow-x-auto rounded-2xl border border-gold/25 bg-white" tabIndex={0} role="region" aria-label={hi ? "चर कारक चक्र" : "Chara Karaka Table"}>
            <table className="w-full text-left text-xs border-collapse tabular-nums">
              <thead>
                <tr className="bg-maroon text-gold-soft">
                  <th className="px-3 py-2.5">{hi ? "कोड" : "Code"}</th>
                  <th className="px-3 py-2.5">{hi ? "कारक" : "Karaka"}</th>
                  <th className="px-3 py-2.5">{hi ? "ग्रह" : "Planet"}</th>
                  <th className="px-3 py-2.5">{hi ? "राशि" : "Sign"}</th>
                  <th className="px-3 py-2.5 text-right">{hi ? "अंश" : "Degree"}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gold/15">
                {jaimini.karakaReport.karakas.map((k, idx) => (
                  <tr key={k.code} className={idx === 0 ? "bg-amber-50/90 font-bold" : "hover:bg-ivory/40"}>
                    <td className="px-3 py-2 font-bold text-maroon">{hi ? k.codeHi : k.code}</td>
                    <td className="px-3 py-2 text-maroon">{hi ? k.labelHi : k.labelEn}</td>
                    <td className="px-3 py-2 font-bold" style={{ color: getPlanetColor(k.planetKey).ink }}>
                      {planetName(k.planetKey, lang)}
                    </td>
                    <td className="px-3 py-2 text-maroon/85">{hi ? k.signHi : k.signEn}</td>
                    <td className="px-3 py-2 text-right font-mono text-[11px]">{k.dms.slice(0, k.dms.indexOf("'") + 1)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <VedicChartCard
              title={hi ? "पद कुंडली (आरूढ़ पद)" : "Pad Kundli (Arudha Pada)"}
              subtitle={hi ? "लग्न से आरूढ़ व उपपद स्थिति" : "Arudha AL..A11 & UL by house"}
              lagnaIndex={asc}
              planets={padaTokens}
              hideLegend
              lang={lang}
            />
            {d9 && (
              <VedicChartCard
                title={hi ? "नवांश कुंडली (डी-9)" : "Navamsha Kundli (D9)"}
                subtitle={`${signName(report.timeUnknown ? d9.planetSignIndices[1]! : d9.lagnaSignIndex, lang)} ${hi ? "नवांश" : "Navamsa"}`}
                lagnaIndex={report.timeUnknown ? d9.planetSignIndices[1]! : d9.lagnaSignIndex}
                planets={report.planets.map((p, i) => {
                  const sIdx = d9.planetSignIndices[i]!;
                  const d9Asc = report.timeUnknown ? d9.planetSignIndices[1]! : d9.lagnaSignIndex;
                  return { ...p, signIndex: sIdx, house: ((sIdx - d9Asc + 12) % 12) + 1 };
                })}
                lang={lang}
              />
            )}
          </div>
        </div>

        {/* Row 2: Karakamsha (D1), Swansh (D9), Upapada (D1) */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2 border-t border-gold/20">
          <VedicChartCard
            title={hi ? "कारकांश (जन्म कुंडली)" : "Karakamsha (Janam)"}
            subtitle={`${hi ? "कारकांश:" : "KL:"} ${signName(jaimini.karakamshaSignIndex, lang)}`}
            lagnaIndex={jaimini.karakamshaSignIndex}
            planets={basePlanets.map((p) => ({ ...p, house: ((p.signIndex - jaimini.karakamshaSignIndex + 12) % 12) + 1 }))}
            ascLabel={hi ? "का" : "KL"}
            lang={lang}
          />
          {d9 && (
            <VedicChartCard
              title={hi ? "स्वांश (नवांश कुंडली)" : "Swansh (Navamsa)"}
              subtitle={`${hi ? "स्वांश:" : "Swansh:"} ${signName(jaimini.karakamshaSignIndex, lang)}`}
              lagnaIndex={jaimini.karakamshaSignIndex}
              planets={report.planets.map((p, i) => {
                const sIdx = d9.planetSignIndices[i]!;
                return { ...p, signIndex: sIdx, house: ((sIdx - jaimini.karakamshaSignIndex + 12) % 12) + 1 };
              })}
              ascLabel={hi ? "स्वा" : "KL"}
              lang={lang}
            />
          )}
          <VedicChartCard
            title={hi ? "उपपद लग्न कुंडली" : "Upapada Lagna Kundli"}
            subtitle={`${hi ? "उपपद:" : "UL:"} ${signName(jaimini.upapadaSignIndex, lang)}`}
            lagnaIndex={jaimini.upapadaSignIndex}
            planets={basePlanets.map((p) => ({ ...p, house: ((p.signIndex - jaimini.upapadaSignIndex + 12) % 12) + 1 }))}
            ascLabel={hi ? "उप" : "UL"}
            lang={lang}
          />
        </div>

        {/* Row 3: Jaimini Rashi Drishti & Special Calculations */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 pt-2 border-t border-gold/20">
          <div className="overflow-x-auto rounded-2xl border border-gold/25 bg-white" tabIndex={0} role="region" aria-label={hi ? "जैमिनी दृष्टि" : "Jaimini Rashi Drishti"}>
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-maroon text-gold-soft">
                  <th className="px-3 py-2.5">{hi ? "स्रोत (राशि)" : "Source (Sign)"}</th>
                  <th className="px-3 py-2.5">{hi ? "दृष्टि राशियाँ" : "Aspects Signs"}</th>
                  <th className="px-3 py-2.5">{hi ? "स्थित ग्रह" : "Planets Hit"}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gold/15">
                {jaimini.drishtiRows.map((dr, idx) => (
                  <tr key={idx} className="hover:bg-ivory/40">
                    <th scope="row" className="px-3 py-2 font-bold text-maroon whitespace-nowrap">
                      {hi ? dr.sourceLabelHi : dr.sourceLabelEn} ({hi ? dr.sourceSignHi : dr.sourceSignEn})
                    </th>
                    <td className="px-3 py-2 text-maroon/85">{(hi ? dr.aspectedSignsHi : dr.aspectedSignsEn).join(", ")}</td>
                    <td className="px-3 py-2 font-semibold text-maroon">{(hi ? dr.aspectedPlanetsHi : dr.aspectedPlanetsEn).join(", ") || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-gold/25 bg-white" tabIndex={0} role="region" aria-label={hi ? "विशेष गणनाएं" : "Special Calculations"}>
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-maroon text-gold-soft">
                  <th className="px-3 py-2.5">{hi ? "विशेष बिंदु" : "Special Point"}</th>
                  <th className="px-3 py-2.5">{hi ? "राशि" : "Sign"}</th>
                  <th className="px-3 py-2.5">{hi ? "विवरण" : "Significance"}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gold/15">
                {jaimini.specialPoints.map((sp) => (
                  <tr key={sp.code} className="hover:bg-ivory/40">
                    <th scope="row" className="px-3 py-2 font-bold text-maroon">{hi ? sp.labelHi : sp.labelEn}</th>
                    <td className="px-3 py-2 font-semibold text-maroon whitespace-nowrap">{hi ? sp.signHi : sp.signEn}</td>
                    <td className="px-3 py-2 text-maroon-mid/85">{hi ? sp.noteHi : sp.noteEn}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}

export function GrahaDrishtiAndKpPanel({ report, lang }: { report: FullPersonKundliReport; lang: Lang }) {
  const hi = lang === "hi";
  const drishti = useMemo(() => computeGrahaDrishtiMatrix(report), [report]);
  const kp = useMemo(() => computeKpSystem(report), [report]);
  const [section, setSection] = useState<"drishti" | "kp">("drishti");

  const cellClass = (v: number) =>
    v >= 45
      ? "bg-emerald-100 text-emerald-950 font-bold"
      : v >= 30
        ? "bg-amber-100 text-amber-950 font-semibold"
        : v >= 15
          ? "bg-amber-50 text-maroon"
          : v >= 8
            ? "bg-ivory text-maroon-mid/85"
            : "text-maroon-mid/70";

  return (
    <div className="rounded-3xl border border-gold/25 bg-cream p-5 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-serif text-xl font-bold text-maroon-deep">
            {section === "drishti"
              ? hi ? "पाराशरी स्फुट ग्रह दृष्टि चक्र (विरूप)" : "Parashari Graha Drishti Matrix (Virupas)"
              : hi ? "कृष्णमूर्ति पद्धति (के.पी. भाव व उप-स्वामी)" : "Krishnamurti Paddhati (KP System)"}
          </h3>
          <p className="text-xs text-maroon-mid/85 mt-0.5">
            {section === "drishti"
              ? hi ? "स्तंभ के ग्रह द्वारा पंक्ति के ग्रह पर दृष्टि बल (0–60 विरूप; 60 = पूर्ण दृष्टि)" : "Column planet aspecting Row planet (0–60 Virupas; 60 = Full aspect)"
              : report.timeUnknown ? (hi ? "सटीक जन्म समय आवश्यक" : "Needs the exact birth time")
              : hi ? `के.पी. अयनांश: ${kp.ayanamsaDms} · प्लेसिडस भाव कस्प व उप-उप स्वामी` : `KP Ayanamsa: ${kp.ayanamsaDms} · Placidus cusps & Sub-Sub Lords`}
          </p>
        </div>

        <div className="inline-flex rounded-xl border border-gold/25 bg-ivory p-1 text-xs font-semibold">
          <button
            type="button"
            onClick={() => setSection("drishti")}
            className={`px-3 py-1.5 rounded-lg transition-colors ${section === "drishti" ? "bg-maroon text-gold-soft" : "text-maroon-mid/85 hover:text-maroon"}`}
          >
            {hi ? "ग्रह दृष्टि (विरूप)" : "Graha Drishti"}
          </button>
          <button
            type="button"
            onClick={() => setSection("kp")}
            className={`px-3 py-1.5 rounded-lg transition-colors ${section === "kp" ? "bg-maroon text-gold-soft" : "text-maroon-mid/85 hover:text-maroon"}`}
          >
            {hi ? "के.पी. पद्धति" : "KP System"}
          </button>
        </div>
      </div>

      {section === "drishti" ? (
        <div className="space-y-4">
          <div tabIndex={0} role="region" aria-label={hi ? "ग्रह दृष्टि तालिका" : "Graha Drishti Matrix"} className="overflow-x-auto rounded-2xl border border-gold/25 bg-white">
            <table className="w-full min-w-[660px] text-center text-xs border-collapse tabular-nums">
              <thead>
                <tr className="bg-maroon text-gold-soft">
                  <th className="px-3 py-2.5 text-left">{hi ? "दृष्ट ↓ / द्वारा →" : "On ↓ / By →"}</th>
                  {drishti.planets.map((pk) => (
                    <th key={pk} className="px-2 py-2.5">{planetName(pk, lang)}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gold/15">
                {drishti.cells.map((row, ri) => {
                  const rowKey = drishti.planets[ri]!;
                  return (
                    <tr key={rowKey}>
                      <th scope="row" className="px-3 py-2 text-left font-bold whitespace-nowrap" style={{ color: getPlanetColor(rowKey).ink }}>
                        {planetName(rowKey, lang)}
                      </th>
                      {row.map((cell, ci) => (
                        <td key={ci} className={`px-2 py-2 ${ri === ci ? "text-maroon/35" : cellClass(cell.virupas)}`}>
                          {ri === ci || cell.virupas === 0
                            ? "—"
                            : cell.fractionLabel
                              ? `${cell.fractionLabel} (${cell.virupas})`
                              : `(${cell.virupas})`}
                        </td>
                      ))}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="text-xs text-maroon-mid/85">
            {hi
              ? "शास्त्रीय पूर्ण दृष्टियाँ (60 विरूप): सभी ग्रह 7वें भाव पर; मंगल 4थे व 8वें; गुरु व राहु/केतु 5वें व 9वें; शनि 3रे व 10वें भाव पर पूर्ण दृष्टि रखते हैं।"
              : "Classical full aspects (60 Virupas): all planets 7th; Mars also 4th & 8th; Jupiter & Rahu/Ketu 5th & 9th; Saturn 3rd & 10th."}
          </p>
        </div>
      ) : report.timeUnknown ? (
        <p role="note" className="rounded-2xl border border-gold/25 bg-ivory px-4 py-3 text-sm text-maroon">
          {hi
            ? "के.पी. भाव कस्प व उप स्वामी के लिए सटीक जन्म समय आवश्यक है। समय न होने के कारण गलत आँकड़े नहीं दिखाए गए।"
            : "KP house cusps and sub-lords need the exact birth time. It was not given, so no figures are shown rather than wrong ones."}
        </p>
      ) : (
        <div className="space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-start">
            <VedicChartCard
              title={hi ? "के.पी. प्लेसिडस भाव कुंडली" : "KP Bhava Cusp Chart (Placidus)"}
              subtitle={hi ? "के.पी. भाव मध्य स्थिति अनुसार" : "Planets mapped by Placidus house cusps"}
              lagnaIndex={kp.lagnaSignIndex}
              planets={report.planets.map((p, idx) => {
                const kpSign = kp.planetKpHouseSigns[idx]!;
                return { ...p, signIndex: kpSign, house: ((kpSign - kp.lagnaSignIndex + 12) % 12) + 1 };
              })}
              lang={lang}
            />
            <div tabIndex={0} role="region" aria-label={hi ? "के.पी. ग्रह स्वामी" : "KP Planet Lords"} className="overflow-x-auto rounded-2xl border border-gold/25 bg-white">
              <table className="w-full min-w-[500px] text-left text-xs border-collapse tabular-nums">
                <thead>
                  <tr className="bg-maroon text-gold-soft">
                    <th className="px-2.5 py-2">{hi ? "ग्रह" : "Planet"}</th>
                    <th className="px-2 py-2">{hi ? "राशि / अंश" : "Sign / Deg"}</th>
                    <th className="px-2 py-2">{hi ? "रा.स्वा." : "SL"}</th>
                    <th className="px-2 py-2">{hi ? "न.स्वा." : "StL"}</th>
                    <th className="px-2 py-2">{hi ? "न.उप." : "Sub"}</th>
                    <th className="px-2 py-2">{hi ? "उप.उप." : "SS"}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gold/15">
                  {kp.planets.map((pr) => (
                    <tr key={pr.key} className={pr.key === "Lagna" ? "bg-amber-50 font-bold" : "hover:bg-ivory/40"}>
                      <th scope="row" className="px-2.5 py-1.5 font-bold whitespace-nowrap">{hi ? pr.nameHi : pr.nameEn}</th>
                      <td className="px-2 py-1.5 whitespace-nowrap">{hi ? pr.signHi : pr.signEn} {pr.dms}</td>
                      <td className="px-2 py-1.5">{hi ? pr.signLordShortHi : pr.signLordShortEn}</td>
                      <td className="px-2 py-1.5">{hi ? pr.starLordShortHi : pr.starLordShortEn}</td>
                      <td className="px-2 py-1.5 font-bold text-maroon">{hi ? pr.subLordShortHi : pr.subLordShortEn}</td>
                      <td className="px-2 py-1.5">{hi ? pr.subSubLordShortHi : pr.subSubLordShortEn}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div tabIndex={0} role="region" aria-label={hi ? "के.पी. भाव कस्प" : "KP Bhava Cusps"} className="overflow-x-auto rounded-2xl border border-gold/25 bg-white">
            <table className="w-full min-w-[580px] text-left text-xs border-collapse tabular-nums">
              <thead>
                <tr className="bg-ivory text-maroon">
                  <th className="px-3 py-2 font-bold">{hi ? "भाव कस्प" : "House Cusp"}</th>
                  <th className="px-2.5 py-2 font-bold">{hi ? "राशि / अंश" : "Sign / Deg"}</th>
                  <th className="px-2.5 py-2 font-bold">{hi ? "नक्षत्र (चरण)" : "Nakshatra"}</th>
                  <th className="px-2 py-2 font-bold">{hi ? "रा.स्वा." : "SL"}</th>
                  <th className="px-2 py-2 font-bold">{hi ? "न.स्वा." : "StL"}</th>
                  <th className="px-2 py-2 font-bold">{hi ? "न.उप." : "Sub"}</th>
                  <th className="px-2 py-2 font-bold">{hi ? "उप.उप." : "SS"}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gold/15">
                {kp.cusps.map((cp) => (
                  <tr key={cp.house} className={[1, 7, 10].includes(cp.house) ? "bg-amber-50/75 font-semibold" : "hover:bg-ivory/40"}>
                    <th scope="row" className="px-3 py-1.5 font-bold text-maroon">{hi ? cp.labelHi : cp.labelEn}</th>
                    <td className="px-2.5 py-1.5 whitespace-nowrap">{hi ? cp.signHi : cp.signEn} {cp.dms}</td>
                    <td className="px-2.5 py-1.5 whitespace-nowrap">{hi ? cp.nakshatraHi : cp.nakshatraEn} ({cp.pada})</td>
                    <td className="px-2 py-1.5">{hi ? cp.signLordShortHi : cp.signLordShortEn}</td>
                    <td className="px-2 py-1.5">{hi ? cp.starLordShortHi : cp.starLordShortEn}</td>
                    <td className="px-2 py-1.5 font-bold text-maroon">{hi ? cp.subLordShortHi : cp.subLordShortEn}</td>
                    <td className="px-2 py-1.5">{hi ? cp.subSubLordShortHi : cp.subSubLordShortEn}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

export function GrahaMaitriAllThreePanel({ report, lang }: { report: FullPersonKundliReport; lang: Lang }) {
  const hi = lang === "hi";
  const [matrixMode, setMatrixMode] = useState<"natural" | "temporary" | "compound">("compound");
  const matrices = {
    natural: { title: hi ? "1. नैसर्गिक मैत्री चक्र (स्थायी)" : "1. Naisargika Maitri (Natural)", rows: report.grahaMaitri.naturalMatrix },
    temporary: { title: hi ? "2. तात्कालिक मैत्री चक्र (कुंडली आधारित)" : "2. Tatkalika Maitri (Temporary)", rows: report.grahaMaitri.temporaryMatrix },
    compound: { title: hi ? "3. पंचधा मैत्री चक्र (संयुक्त मैत्री)" : "3. Panchadha Maitri (Compound)", rows: report.grahaMaitri.compoundMatrix },
  };
  const current = matrices[matrixMode];
  const cellCls = (rel: string) =>
    rel === "Adhi Mitra"
      ? "bg-emerald-100 text-emerald-950 font-bold"
      : rel === "Mitra"
        ? "bg-emerald-50 text-emerald-900 font-semibold"
        : rel === "Adhi Shatru"
          ? "bg-rose-100 text-rose-950 font-bold"
          : rel === "Shatru"
            ? "bg-rose-50 text-rose-900 font-semibold"
            : "text-maroon-mid/85";

  return (
    <div className="rounded-3xl border border-gold/25 bg-cream p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-serif text-xl font-bold text-maroon-deep">
            {hi ? "ग्रह मैत्री चक्र (नैसर्गिक, तात्कालिक व पंचधा)" : "Graha Maitri Chakras (All 3 Friendships)"}
          </h3>
          <p className="text-xs text-maroon-mid/85 mt-0.5">{current.title}</p>
        </div>
        <div className="inline-flex flex-wrap rounded-xl border border-gold/25 bg-ivory p-1 text-xs font-semibold">
          {(
            [
              ["natural", hi ? "नैसर्गिक" : "Naisargika"],
              ["temporary", hi ? "तात्कालिक" : "Tatkalika"],
              ["compound", hi ? "पंचधा" : "Panchadha"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setMatrixMode(id)}
              className={`px-3 py-1.5 rounded-lg transition-colors ${matrixMode === id ? "bg-maroon text-gold-soft" : "text-maroon-mid/85 hover:text-maroon"}`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div tabIndex={0} role="region" aria-label={current.title} className="overflow-x-auto rounded-2xl border border-gold/25 bg-white">
        <table className="w-full min-w-[600px] text-center text-xs border-collapse">
          <thead>
            <tr className="bg-maroon text-gold-soft">
              <th className="text-left px-3 py-2.5">{hi ? "ग्रह" : "Planet"}</th>
              {report.grahaMaitri.planets.map((p) => (
                <th key={p} className="px-2 py-2.5">{planetName(p, lang)}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-gold/15">
            {current.rows.map((row) => (
              <tr key={row.planet}>
                <th scope="row" className="text-left px-3 py-2 font-bold whitespace-nowrap" style={{ color: getPlanetColor(row.planet).ink }}>
                  {planetName(row.planet, lang)}
                </th>
                {row.relations.map((rel, i) => (
                  <td key={i} className={`px-2 py-2 ${rel === "—" ? "text-maroon/40" : cellCls(rel)}`}>
                    {rel === "—" ? "—" : hi ? HINDI[rel] ?? rel : rel}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
