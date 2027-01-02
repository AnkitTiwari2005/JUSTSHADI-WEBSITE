"use client";

import React, { useMemo, useState } from "react";
import {
  buildFaladesh,
  computeExtraFaladesh,
  computeShubhVichar,
  computeTrikonaRatnas,
  computeTwelveBhavaFaladesh,
  formatDashaSpan,
  GANDAMOOL_NAKSHATRAS,
  NAKSHATRA_FALADESH_27,
  PLANET_NAMES,
  PLANET_PRACTICE,
  PLANET_REMEDY,
  RASHIS,
  RASHI_LORDS,
  TRIKONA_RATNA_GUIDELINES,
  type FullPersonKundliReport,
  type PlanetKey,
  currentAndComingDhaiya,
} from "@justshadi/kundli";
import { date, HINDI, localizeSyllablesInText, stripLatinParens } from "@/components/print/words";

type Lang = "en" | "hi";

const spanDays = (s: string, e: string) => Math.max(0, (Date.parse(e) - Date.parse(s)) / 86400000);
const word = (v: string, hi: boolean) => (hi ? HINDI[v] ?? v : v);
const pName = (key: PlanetKey, hi: boolean) => (hi ? PLANET_NAMES[key].hi : PLANET_NAMES[key].en);
const rName = (idx: number, hi: boolean) => (hi ? RASHIS[idx]!.hi : RASHIS[idx]!.en.split(" ")[0]!);

export function YoginiAndCharaExpandablePanels({ report, lang }: { report: FullPersonKundliReport; lang: Lang }) {
  const hi = lang === "hi";
  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pt-2 border-t border-gold/20">
      {/* Full 15-Cycle Yogini Dasha with 8 Antardashas inside each */}
      <div className="rounded-2xl border border-gold/25 bg-white/85 p-4 space-y-3">
        <div>
          <h3 className="font-serif text-lg font-bold text-maroon-deep">
            {hi ? "2. योगिनी दशा (सभी 15 चक्र · अंतर्दशा सहित)" : "2. Yogini Dasha (All 15 Cycles · with Antardashas)"}
          </h3>
          <p className="text-[11px] text-maroon-mid/85">
            {hi ? "अंतर्दशा देखने हेतु किसी भी योगिनी चक्र पर क्लिक करें" : "Expand any cycle to view its 8 Yogini Antardashas"}
          </p>
        </div>
        <div className="space-y-1.5 text-xs">
          {report.yogini.periods.map((y, idx) => (
            <details
              key={`${y.yogini}-${idx}`}
              open={Boolean(y.isCurrent)}
              className={`rounded-xl border transition-colors ${y.isCurrent ? "border-maroon bg-ivory" : "border-gold/20 bg-cream/70"}`}
            >
              <summary className="cursor-pointer list-none px-3 py-2 flex items-center justify-between gap-2 font-semibold text-maroon">
                <span>
                  {idx + 1}. {word(y.yogini, hi)} ({pName(y.lord as PlanetKey, hi)}, {formatDashaSpan(spanDays(y.startDate, y.endDate), lang)})
                  {y.isCurrent ? (hi ? " ★ वर्तमान" : " ★ Current") : ""}
                </span>
                <span className="font-mono text-[11px] tabular-nums whitespace-nowrap">
                  {date(y.startDate)} – {date(y.endDate)}
                </span>
              </summary>
              <div className="px-3 pb-2.5 pt-1.5 border-t border-gold/15 grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {y.sub.map((sb, si) => (
                  <div
                    key={`${sb.yogini}-${si}`}
                    className={`rounded-lg border px-2.5 py-1 flex items-center justify-between gap-1 text-[11px] ${
                      sb.isCurrent ? "border-maroon bg-amber-100/90 font-bold text-maroon" : "border-gold/15 bg-white text-maroon-mid/85"
                    }`}
                  >
                    <span>{word(sb.yogini, hi)}</span>
                    <span className="font-mono text-[10px] tabular-nums">{date(sb.startDate)} – {date(sb.endDate)}</span>
                  </div>
                ))}
              </div>
            </details>
          ))}
        </div>
      </div>

      {/* Full 12-Sign Jaimini Chara Dasha with 12 Rashi Antardashas */}
      <div className="rounded-2xl border border-gold/25 bg-white/85 p-4 space-y-3">
        <div>
          <h3 className="font-serif text-lg font-bold text-maroon-deep">
            {hi ? "3. जैमिनी चर दशा (अंतर्दशा सहित)" : "3. Jaimini Chara Dasha (with 12 Antardashas)"}
          </h3>
          <p className="text-[11px] text-maroon-mid/85">{hi ? report.charaDasha.directionHi : report.charaDasha.directionEn}</p>
        </div>
        <div className="space-y-1.5 text-xs">
          {report.charaDasha.periods.map((c, idx) => (
            <details
              key={`${c.signEn}-${idx}`}
              open={Boolean(c.isCurrent)}
              className={`rounded-xl border transition-colors ${c.isCurrent ? "border-maroon bg-ivory" : "border-gold/20 bg-cream/70"}`}
            >
              <summary className="cursor-pointer list-none px-3 py-2 flex items-center justify-between gap-2 font-semibold text-maroon">
                <span>
                  {idx + 1}. {hi ? c.signHi : c.signEn} ({c.years} {hi ? "व" : "y"})
                  {c.isCurrent ? (hi ? " ★ वर्तमान" : " ★ Current") : ""}
                </span>
                <span className="font-mono text-[11px] tabular-nums whitespace-nowrap">
                  {date(c.startDate)} – {date(c.endDate)}
                </span>
              </summary>
              <div className="px-3 pb-2.5 pt-1.5 border-t border-gold/15 grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {c.sub.map((sb, si) => (
                  <div
                    key={`${sb.signEn}-${si}`}
                    className={`rounded-lg border px-2.5 py-1 flex items-center justify-between gap-1 text-[11px] ${
                      sb.isCurrent ? "border-maroon bg-amber-100/90 font-bold text-maroon" : "border-gold/15 bg-white text-maroon-mid/85"
                    }`}
                  >
                    <span>{hi ? sb.signHi : sb.signEn}</span>
                    <span className="font-mono text-[10px] tabular-nums">{date(sb.startDate)} – {date(sb.endDate)}</span>
                  </div>
                ))}
              </div>
            </details>
          ))}
        </div>
      </div>
    </div>
  );
}

export function ShubhRatnaDoshaSadeSatiFaladeshPanel({
  report,
  full,
  lang,
}: {
  report: FullPersonKundliReport;
  full: boolean;
  lang: Lang;
}) {
  const hi = lang === "hi";
  const a = report.avakahada;
  const reading = useMemo(() => buildFaladesh(report), [report]);
  const shubh = useMemo(() => computeShubhVichar(report), [report]);
  const ratnas = useMemo(() => computeTrikonaRatnas(report), [report]);
  const extraFaladesh = useMemo(() => (full ? computeExtraFaladesh(report) : []), [report, full]);
  const twelveBhavas = useMemo(() => (full ? computeTwelveBhavaFaladesh(report) : []), [report, full]);
  const [falaTab, setFalaTab] = useState<"core" | "extra" | "bhava" | "nakshatra" | "gandamool" | "remedies">("core");

  const moonIdx = ((a.rashiIndex % 12) + 12) % 12;
  const shaniBav = report.ashtakavarga.bav.find((b) => b.planet === "Saturn")?.points ?? [];
  const sav = report.ashtakavarga.savTotals;
  const sadePhases = [
    { title: hi ? "प्रथम ढैय्या · उदय (12वाँ)" : "1st Dhaiya · Rising (12th)", sIdx: (moonIdx + 11) % 12 },
    { title: hi ? "द्वितीय ढैय्या · शिखर (1ला)" : "2nd Dhaiya · Peak (1st)", sIdx: moonIdx },
    { title: hi ? "तृतीय ढैय्या · अस्त (2रा)" : "3rd Dhaiya · Setting (2nd)", sIdx: (moonIdx + 1) % 12 },
  ];
  const birthNakIdx = ((a.nakshatraIndex % 27) + 27) % 27;
  const gmActive = GANDAMOOL_NAKSHATRAS.find((g) => g.nakshatraIndex === birthNakIdx);
  const lagnaLordKey = RASHI_LORDS[report.timeUnknown ? a.rashiIndex : report.lagnaSignIndex]!;

  return (
    <div className="space-y-6">
      {/* 1. Manglik Dosha & Parashari Cancellations */}
      {full && (
        <div className="rounded-3xl border border-gold/25 bg-cream p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-serif text-xl font-bold text-maroon-deep">
                {hi ? "मांगलिक दोष एवं शास्त्रीय परिहार" : "Manglik Dosha & Parashari Cancellations"}
              </h3>
              <p className="text-xs text-maroon-mid/85 mt-0.5">
                {hi ? stripLatinParens(report.manglik.summaryHi, lang) : report.manglik.summaryEn}
              </p>
            </div>
            <span
              className={`rounded-full px-3 py-1 text-xs font-bold ${
                !report.manglik.isManglik || report.manglik.cancelled
                  ? "bg-emerald-100 text-emerald-900 border border-emerald-200"
                  : "bg-rose-100 text-rose-900 border border-rose-200"
              }`}
            >
              {hi ? stripLatinParens(report.manglik.labelHi, lang) : report.manglik.labelEn}
              {report.manglik.cancelled ? (hi ? " (निरस्त)" : " (Cancelled)") : ""}
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            {[
              [hi ? "मंगल राशि" : "Mars Sign", rName(report.manglik.marsSignIndex, hi)],
              [hi ? "लग्न से भाव" : "From Lagna", report.timeUnknown ? (hi ? "अज्ञात" : "Unknown") : String(report.manglik.marsHouseLagna)],
              [hi ? "चंद्र से भाव" : "From Moon", String(report.manglik.marsHouseMoon)],
              [hi ? "शुक्र से भाव" : "From Venus", String(report.manglik.marsHouseVenus)],
            ].map(([k, v]) => (
              <div key={k} className="rounded-xl border border-gold/20 bg-ivory px-3 py-2">
                <p className="text-[10px] font-bold uppercase text-maroon-mid/85">{k}</p>
                <p className="mt-0.5 font-bold text-maroon text-sm">{v}</p>
              </div>
            ))}
          </div>

          {(hi ? report.manglik.exceptionsHi : report.manglik.exceptionsEn).length > 0 && (
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-3.5 text-xs text-emerald-950 space-y-1">
              <p className="font-bold">{hi ? "शास्त्रीय परिहार / अपवाद:" : "Parashari Cancellations:"}</p>
              {(hi ? report.manglik.exceptionsHi : report.manglik.exceptionsEn).map((ex, i) => (
                <p key={i}>✓ {ex}</p>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 2. Shani Sade Sati Bindus, Explainer, Lifetime Cycles & Dhaiya */}
      <div className="rounded-3xl border border-gold/25 bg-cream p-5 space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="font-serif text-xl font-bold text-maroon-deep">
            {hi ? "शनि साढ़ेसाती, ढैय्या व अष्टकवर्ग बल" : "Shani Sade Sati, Dhaiya & Ashtakavarga Strength"}
          </h3>
          <span className="rounded-full border border-gold/35 bg-ivory px-3 py-1 text-xs font-bold text-maroon">
            {hi ? stripLatinParens(report.sadeSati.currentStatusHi, lang) : report.sadeSati.currentStatusEn}
          </span>
        </div>

        <p className="rounded-2xl border border-gold/25 bg-ivory px-4 py-3 text-xs text-maroon leading-relaxed">
          {hi
            ? "क्या साढ़ेसाती सदैव अशुभ होती है? नहीं। शनि अनुशासन, धैर्य और स्थायी सफलता देते हैं। यदि शनि भिन्नअष्टक में 4+ बिंदु व सर्वाष्टकवर्ग में 28+ बिंदु हों तो यह काल पदोन्नति, संपत्ति व विवाह भी देता है।"
            : "Is Sade Sati always harmful? No. Saturn builds lasting foundations and maturity; strong Shani BAV (4+) and SAV (28+) bindus often support career growth, property, and marriage."}
        </p>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          {sadePhases.map((pc) => {
            const bav = shaniBav[pc.sIdx] ?? 0;
            const savVal = sav[pc.sIdx] ?? 0;
            const badge =
              bav >= 4 && savVal >= 28
                ? { cls: "bg-emerald-100 text-emerald-900", label: hi ? "सकारात्मक / शुभ" : "Supportive" }
                : bav <= 2 || savVal < 25
                  ? { cls: "bg-amber-100 text-amber-950", label: hi ? "धैर्य व उपाय" : "Extra Patience" }
                  : { cls: "bg-ivory text-maroon border border-gold/30", label: hi ? "संतुलित" : "Balanced" };
            return (
              <div key={pc.title} className="rounded-2xl border border-gold/25 bg-white p-3.5 text-center space-y-1">
                <p className="text-[11px] font-bold text-maroon-mid/85">{pc.title}</p>
                <p className="font-serif text-lg font-bold text-maroon-deep">{rName(pc.sIdx, hi)}</p>
                <p className="text-xs font-semibold tabular-nums text-maroon/85">
                  {hi ? "शनि:" : "Shani:"} <b>{bav}/8</b> · {hi ? "सर्व:" : "SAV:"} <b>{savVal}</b>
                </p>
                <span className={`inline-block rounded-full px-2.5 py-0.5 text-[10px] font-bold ${badge.cls}`}>{badge.label}</span>
              </div>
            );
          })}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {report.sadeSati.cycles.map((c) => (
            <div key={c.cycleNumber} className={`rounded-2xl border p-3.5 space-y-1.5 ${c.isCurrent ? "border-maroon bg-ivory" : "border-gold/20 bg-white/80"}`}>
              <p className="font-bold text-xs text-maroon">
                {hi ? `चक्र ${c.cycleNumber}` : `Cycle ${c.cycleNumber}`}: {date(c.startDate)} – {date(c.endDate)}
                {c.isCurrent ? (hi ? " ★ वर्तमान" : " ★ Active") : ""}
              </p>
              <div className="space-y-0.5 text-[11px] text-maroon-mid/85">
                {c.phases.map((ph, idx) => (
                  <div key={idx} className={ph.isCurrent ? "font-bold text-maroon" : ""}>
                    {hi ? ph.phaseHi : ph.phaseEn} ({hi ? ph.signHi : ph.signEn}): <span className="font-mono tabular-nums">{date(ph.startDate)}–{date(ph.endDate)}</span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>

        {currentAndComingDhaiya(report.sadeSati).length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
            {currentAndComingDhaiya(report.sadeSati).map((dh, idx) => (
              <div key={idx} className={`rounded-xl border px-3 py-2 ${dh.isCurrent ? "border-maroon bg-amber-50 font-bold" : "border-gold/20 bg-white"}`}>
                <p className="text-maroon font-semibold">{hi ? dh.phaseHi : dh.phaseEn} · {hi ? dh.signHi : dh.signEn}</p>
                <p className="font-mono text-[11px] text-maroon-mid/85 tabular-nums mt-0.5">{date(dh.startDate)} – {date(dh.endDate)}</p>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 3. Shubh Vichar (Lucky/Avoid) & Trikona Ratna */}
      <div className="rounded-3xl border border-gold/25 bg-cream p-5 space-y-4">
        <h3 className="font-serif text-xl font-bold text-maroon-deep">
          {hi ? "शुभ विचार एवं त्रिकोण रत्न परामर्श" : "Lucky Guide & Trikona Ratna Advisory"}
        </h3>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5 text-xs">
          {[
            [hi ? "शुभ दिन (सामान्य)" : "Lucky Days (General)", shubh.luckyDaysGeneral[lang]],
            [hi ? "शुभ दिन (कार्य / विद्या)" : "Lucky Days (Career)", shubh.luckyDaysCareer[lang]],
            [hi ? "शुभ दिन (यात्रा)" : "Lucky Days (Travel)", shubh.luckyDaysTravel[lang]],
            [hi ? "वर्ज्य दिन" : "Days to Avoid", shubh.avoidDays[lang]],
            [hi ? "शुभ अंक" : "Lucky Numbers", shubh.luckyNumbers],
            [hi ? "वर्ज्य अंक" : "Numbers to Avoid", shubh.avoidNumbers],
            [hi ? "शुभ रंग" : "Lucky Colours", shubh.luckyColors[lang]],
            [hi ? "वर्ज्य रंग" : "Colours to Avoid", shubh.avoidColors[lang]],
            [hi ? "इष्टदेव" : "Ishta Devata", hi ? stripLatinParens(a.ishtaDevataHi, lang) : a.ishtaDevataEn],
            [hi ? "लग्न स्वामी" : "Lagna Lord", pName(lagnaLordKey, hi)],
            [hi ? "राशि / नक्षत्र स्वामी" : "Rashi / Star Lord", `${hi ? a.rashiLordHi : a.rashiLordEn} · ${word(a.nakshatraLord, hi)}`],
          ].map(([k, v]) => (
            <div key={k} className="rounded-xl border border-gold/20 bg-ivory/75 px-3 py-2">
              <p className="text-[10px] font-bold uppercase text-maroon-mid/85">{k}</p>
              <p className="mt-0.5 font-bold text-maroon">{v}</p>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {ratnas.map((rc) => (
            <div key={rc.kind} className="rounded-2xl border border-gold/30 bg-white p-4 space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2">
                <h4 className="font-serif text-base font-bold text-maroon-deep">{hi ? rc.titleHi : rc.titleEn}</h4>
                <span className="rounded-full bg-ivory px-2 py-0.5 text-[10px] font-bold text-maroon border border-gold/25">
                  {hi ? `${rc.houseNumber}वाँ भाव (${rc.signHi})` : `${rc.houseNumber}th (${rc.signEn})`}
                </span>
              </div>
              <p className="font-bold text-emerald-900 text-sm">{hi ? rc.primaryHi : rc.primaryEn}</p>
              <p className="text-maroon-mid/85">{hi ? `उपरत्न: ${rc.alternatesHi}` : `Alternates: ${rc.alternatesEn}`}</p>
              <p className="text-maroon-mid/85">{hi ? `धातु व अँगुली: ${rc.metalHi} · ${rc.fingerHi}` : `Metal & Finger: ${rc.metalEn} · ${rc.fingerEn}`}</p>
              <p className="text-maroon-mid/85">{hi ? `धारणीय समय: ${rc.dayTimeHi}` : `Timing: ${rc.dayTimeEn}`}</p>
              <p className="font-serif font-bold text-maroon-deep bg-ivory rounded-lg px-2.5 py-1.5 text-center">{rc.mantra}</p>
            </div>
          ))}
        </div>

        <ul className="list-disc pl-5 text-[11.5px] text-maroon-mid/85 space-y-0.5">
          {TRIKONA_RATNA_GUIDELINES[lang].map((g, i) => (
            <li key={i}>{g}</li>
          ))}
        </ul>
      </div>

      {/* 4. Classical Vedic Yogas */}
      <div className="rounded-3xl border border-gold/25 bg-cream p-5 space-y-3">
        <h3 className="font-serif text-xl font-bold text-maroon-deep">
          {hi ? "कुंडली में प्रमुख योग" : "Classical Vedic Yogas Detected"}
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {report.yogas.map((y, idx) => (
            <div key={idx} className={`rounded-2xl border p-4 ${y.present && y.category === "benefic" ? "border-emerald-200 bg-emerald-50/50" : y.present ? "border-amber-300 bg-amber-50/60" : "border-gold/20 bg-white/80"}`}>
              <div className="flex items-center justify-between gap-2">
                <h4 className="font-serif text-base font-bold text-maroon-deep">{hi ? stripLatinParens(y.nameHi, lang) : y.nameEn}</h4>
                <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${y.present ? "bg-maroon text-gold-soft" : "bg-ivory text-maroon-mid/85"}`}>
                  {y.present ? (hi ? "सक्रिय" : "Active") : (hi ? "अनुपस्थित" : "Absent")}
                </span>
              </div>
              <p className="mt-1 text-xs text-maroon-mid/85">{hi ? stripLatinParens(y.summaryHi, lang) : y.summaryEn}</p>
            </div>
          ))}
        </div>
      </div>

      {/* 5. Switchable Complete Falādesh, 12 Bhava, 27 Nakshatra, Gandamool & Remedies */}
      <div className="rounded-3xl border border-gold/25 bg-cream p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="font-serif text-xl font-bold text-maroon-deep">
            {hi ? "संपूर्ण फलादेश, गण्डमूल एवं उपाय" : "Complete Falādesh, Bhava, Nakshatra & Remedies"}
          </h3>
          <div className="flex flex-wrap gap-1.5 text-xs font-semibold">
            {(
              [
                ["core", hi ? "मुख्य फलादेश" : "Core Falādesh"],
                ...(full ? ([["extra", hi ? "रहन-सहन व जीवन" : "Lifestyle & Love"], ["bhava", hi ? "12 भाव फल" : "12 Bhavas"]] as const) : []),
                ["nakshatra", hi ? "27 नक्षत्र फल" : "27 Nakshatras"],
                ["gandamool", hi ? "गण्डमूल विचार" : "Gandamool"],
                ["remedies", hi ? "नवग्रह उपाय" : "Remedies"],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setFalaTab(id)}
                className={`rounded-xl px-3 py-1.5 border transition-colors ${
                  falaTab === id ? "bg-maroon text-gold-soft border-maroon" : "bg-ivory text-maroon border-gold/25 hover:bg-white"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {falaTab === "core" && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {[...reading.nature, ...reading.grahaPhal, ...reading.lifeAreas, ...reading.wellbeing, ...reading.dasha].map((b, i) => (
              <div key={i} className="rounded-2xl border border-gold/20 bg-white p-4 space-y-1">
                <h4 className="font-serif text-base font-bold text-maroon-deep">{b.title[lang]}</h4>
                <p className="text-xs text-maroon-mid/85 leading-relaxed">{localizeSyllablesInText(b.text[lang], a.nakshatraEn, a.syllables, lang)}</p>
              </div>
            ))}
          </div>
        )}

        {falaTab === "extra" && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {extraFaladesh.map((b, i) => (
              <div key={i} className="rounded-2xl border border-gold/20 bg-white p-4 space-y-1">
                <h4 className="font-serif text-base font-bold text-maroon-deep">{b.title[lang]}</h4>
                <p className="text-xs text-maroon-mid/85 leading-relaxed">{b.text[lang]}</p>
              </div>
            ))}
          </div>
        )}

        {falaTab === "bhava" && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {twelveBhavas.map((bf) => (
              <div key={bf.house} className="rounded-2xl border border-gold/20 bg-white p-4 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="font-serif text-base font-bold text-maroon-deep">
                    {hi ? `${bf.house}. ${bf.sanskritNameHi} (${bf.signHi})` : `${bf.house}. ${bf.sanskritNameEn} (${bf.signEn})`}
                  </h4>
                  <span className="text-[11px] font-semibold text-maroon-mid/85">{hi ? bf.themeHi : bf.themeEn}</span>
                </div>
                <p className="text-xs text-maroon-mid/85 leading-relaxed">{hi ? bf.readingHi : bf.readingEn}</p>
              </div>
            ))}
          </div>
        )}

        {falaTab === "nakshatra" && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
            {NAKSHATRA_FALADESH_27.map((nk) => {
              const mine = nk.index === birthNakIdx;
              return (
                <div key={nk.index} className={`rounded-2xl border p-3.5 space-y-1 ${mine ? "border-maroon bg-amber-50/90 ring-1 ring-gold" : "border-gold/20 bg-white"}`}>
                  <div className="flex items-center justify-between gap-1">
                    <h4 className="font-serif text-sm font-bold text-maroon-deep">
                      {nk.number}. {hi ? nk.nameHi : nk.nameEn}{mine ? (hi ? " ★ जन्म" : " ★ Birth") : ""}
                    </h4>
                    <span className="text-[10px] font-semibold text-maroon-mid/85">{pName(nk.lord, hi)}</span>
                  </div>
                  <p className="text-[11px] text-maroon-mid/85 leading-relaxed">{hi ? nk.faladeshHi : nk.faladeshEn}</p>
                </div>
              );
            })}
          </div>
        )}

        {falaTab === "gandamool" && (
          <div className="space-y-3">
            <p className={`rounded-xl border px-3.5 py-2.5 text-xs font-semibold ${gmActive ? "border-amber-300 bg-amber-50 text-amber-950" : "border-emerald-200 bg-emerald-50/60 text-emerald-950"}`}>
              {gmActive
                ? hi
                  ? `गण्डमूल सक्रिय: ${gmActive.nameHi} (चरण ${a.pada}) — पंडित जी द्वारा मूल शांति पूजन शुभ एवं फलदायी माना जाता है।`
                  : `Gandamool active: ${gmActive.nameEn} (Pada ${a.pada}) — traditional Mool Shanti puja with Pandit Ji is auspicious.`
                : hi
                  ? `इस कुंडली में गण्डमूल नहीं है (जन्म नक्षत्र: ${a.nakshatraHi})। नीचे 6 गण्डमूल नक्षत्रों की संदर्भ तालिका है।`
                  : `Gandamool is not active (${a.nakshatraEn}). Reference table for all 6 Gandamool Nakshatras below.`}
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {GANDAMOOL_NAKSHATRAS.map((gm) => {
                const mine = gm.nakshatraIndex === birthNakIdx;
                return (
                  <div key={gm.nakshatraIndex} className={`rounded-2xl border overflow-hidden ${mine ? "border-maroon bg-ivory" : "border-gold/25 bg-white"}`}>
                    <div className={`px-3 py-2 text-xs font-bold ${mine ? "bg-maroon text-gold-soft" : "bg-ivory text-maroon border-b border-gold/20"}`}>
                      {hi ? `${gm.nameHi} — 4 चरण फल` : `${gm.nameEn} (4 Padas)`}{mine ? " ★" : ""}
                    </div>
                    <div className="p-3 space-y-1 text-xs">
                      {gm.padas.map((pd, pIdx) => (
                        <div key={pIdx} className={mine && a.pada === pIdx + 1 ? "font-bold text-maroon" : "text-maroon/85"}>
                          {pIdx + 1}. {pd[lang]}
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {falaTab === "remedies" && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
            {(Object.keys(PLANET_REMEDY) as PlanetKey[]).map((pk) => (
              <div key={pk} className="rounded-2xl border border-gold/20 bg-white p-3.5 space-y-1">
                <h4 className="font-serif text-base font-bold text-maroon-deep">
                  {pName(pk, hi)} · {PLANET_PRACTICE[pk].deity[lang]}
                </h4>
                <p className="font-semibold text-maroon/90">{PLANET_PRACTICE[pk].practice[lang]}</p>
                <p className="text-maroon-mid/85">{hi ? "वार व दान:" : "Day & Daan:"} {PLANET_REMEDY[pk].day[lang]} · {PLANET_REMEDY[pk].daan[lang]}</p>
                <p className="font-serif font-bold text-maroon-deep bg-ivory rounded px-2 py-1 mt-1 text-center">{PLANET_REMEDY[pk].mantra}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
