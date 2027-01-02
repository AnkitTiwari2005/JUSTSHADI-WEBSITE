"use client";

import React, { useMemo } from "react";
import {
  buildMilanPhaladesh,
  computeOuterPlanets,
  formatDashaSpan,
  PLANET_NAMES,
  RASHIS,
  type FullKundliMatchReport,
  type FullPersonKundliReport,
  type PlanetKey,
} from "@justshadi/kundli";
import { VedicChartCard } from "@/components/VedicChartCard";
import { PlanetaryTable } from "@/components/PlanetaryTable";
import {
  date,
  HINDI,
  localizeSyllables,
  localizeTimeForPatrika,
  SIGN_SHORT,
  stripLatinParens,
} from "@/components/print/words";

type Lang = "en" | "hi";

const spanDays = (s: string, e: string) => Math.max(0, (Date.parse(e) - Date.parse(s)) / 86400000);
const fmtMmYyyy = (iso: string) => iso.slice(0, 7).split("-").reverse().join("-");
const pName = (key: string, lang: Lang) =>
  lang === "hi" ? PLANET_NAMES[key as PlanetKey]?.hi ?? HINDI[key] ?? key : PLANET_NAMES[key as PlanetKey]?.en ?? key;

export function MatchAvakahadaAndFaladeshPanel({ report, lang }: { report: FullKundliMatchReport; lang: Lang }) {
  const hi = lang === "hi";
  const full = report.groom.mode === "birth";
  const { groom, bride } = report;
  const word = (v: string) => (hi ? HINDI[v] ?? v : v);
  const reading = useMemo(() => buildMilanPhaladesh(report), [report]);

  const rows: [string, string, string][] = [
    ...(full
      ? ([
          [hi ? "जन्म तिथि" : "Date of Birth", date(groom.dob), date(bride.dob)],
          [
            hi ? "जन्म समय" : "Time of Birth",
            groom.timeUnknown ? (hi ? "अज्ञात" : "Unknown") : localizeTimeForPatrika(groom.time, lang),
            bride.timeUnknown ? (hi ? "अज्ञात" : "Unknown") : localizeTimeForPatrika(bride.time, lang),
          ],
          [hi ? "जन्म स्थान" : "Place of Birth", groom.place, bride.place],
          [
            hi ? "लग्न" : "Lagna",
            groom.timeUnknown ? "—" : `${hi ? groom.lagnaSignHi : groom.lagnaSignEn} ${groom.lagnaDms}`,
            bride.timeUnknown ? "—" : `${hi ? bride.lagnaSignHi : bride.lagnaSignEn} ${bride.lagnaDms}`,
          ],
        ] as [string, string, string][])
      : []),
    [hi ? "चंद्र राशि व स्वामी" : "Moon Sign & Lord", `${hi ? groom.avakahada.rashiHi : groom.avakahada.rashiEn} (${hi ? groom.avakahada.rashiLordHi : groom.avakahada.rashiLordEn})`, `${hi ? bride.avakahada.rashiHi : bride.avakahada.rashiEn} (${hi ? bride.avakahada.rashiLordHi : bride.avakahada.rashiLordEn})`],
    [hi ? "नक्षत्र व चरण" : "Nakshatra & Charan", `${hi ? groom.avakahada.nakshatraHi : groom.avakahada.nakshatraEn} (${groom.avakahada.pada})`, `${hi ? bride.avakahada.nakshatraHi : bride.avakahada.nakshatraEn} (${bride.avakahada.pada})`],
    [hi ? "वर्ण / वश्य" : "Varna / Vashya", `${hi ? groom.avakahada.varnaHi : groom.avakahada.varnaEn} · ${hi ? groom.avakahada.vashyaHi : groom.avakahada.vashyaEn}`, `${hi ? bride.avakahada.varnaHi : bride.avakahada.varnaEn} · ${hi ? bride.avakahada.vashyaHi : bride.avakahada.vashyaEn}`],
    [hi ? "गण / योनि" : "Gana / Yoni", `${word(groom.avakahada.ganaEn)} · ${word(groom.avakahada.yoniEn)}`, `${word(bride.avakahada.ganaEn)} · ${word(bride.avakahada.yoniEn)}`],
    [hi ? "नाड़ी / रज्जु" : "Nadi / Rajju", `${word(groom.avakahada.nadiEn)} · ${hi ? groom.avakahada.rajjuHi : groom.avakahada.rajjuEn}`, `${word(bride.avakahada.nadiEn)} · ${hi ? bride.avakahada.rajjuHi : bride.avakahada.rajjuEn}`],
    [hi ? "तत्व" : "Element", hi ? groom.avakahada.tatvaHi : groom.avakahada.tatvaEn, hi ? bride.avakahada.tatvaHi : bride.avakahada.tatvaEn],
    [
      hi ? "नामाक्षर" : "Name Letters",
      localizeSyllables(groom.avakahada.nakshatraEn, groom.avakahada.syllables, lang).join(", "),
      localizeSyllables(bride.avakahada.nakshatraEn, bride.avakahada.syllables, lang).join(", "),
    ],
    ...(full
      ? ([
          [
            hi ? "मांगलिक स्थिति" : "Manglik Status",
            `${hi ? groom.manglik.labelHi : groom.manglik.labelEn}${groom.manglik.cancelled ? (hi ? " (निरस्त)" : " (cancelled)") : ""}`,
            `${hi ? bride.manglik.labelHi : bride.manglik.labelEn}${bride.manglik.cancelled ? (hi ? " (निरस्त)" : " (cancelled)") : ""}`,
          ],
        ] as [string, string, string][])
      : []),
  ];

  return (
    <div className="space-y-6">
      {/* 2-Column Birth & Avakahada Comparison (matching PDF Page 2 layout) */}
      <div className="rounded-3xl border border-gold/25 bg-cream p-5 space-y-4">
        <h3 className="font-serif text-xl font-bold text-maroon-deep">
          {full ? (hi ? "जन्म विवरण व अवकहड़ा तुलना" : "Birth Details & Avakahada Comparison") : hi ? "राशि व नक्षत्र तुलना" : "Rashi & Nakshatra Comparison"}
        </h3>
        <div tabIndex={0} role="region" aria-label={hi ? "वर-वधू अवकहड़ा तुलना" : "Avakahada Comparison Table"} className="overflow-x-auto rounded-2xl border border-gold/25 bg-white">
          <table className="w-full min-w-[560px] text-left text-xs border-collapse">
            <thead>
              <tr className="bg-maroon text-gold-soft">
                <th className="w-1/2 px-4 py-3 font-bold text-sm">{hi ? `वर: ${groom.name}` : `Groom: ${groom.name}`}</th>
                <th className="w-1/2 px-4 py-3 font-bold text-sm">{hi ? `वधू: ${bride.name}` : `Bride: ${bride.name}`}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gold/15">
              {rows.map(([label, gVal, bVal]) => (
                <tr key={label} className="hover:bg-ivory/40">
                  <td className="px-4 py-2.5">
                    <span className="font-bold text-maroon">{label}: </span>
                    <span className="text-maroon/90 font-medium">{gVal}</span>
                  </td>
                  <td className="px-4 py-2.5">
                    <span className="font-bold text-maroon">{label}: </span>
                    <span className="text-maroon/90 font-medium">{bVal}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Complete 8-Koota Mutual Compatibility Reading & Summary Guidance */}
      <div className="rounded-3xl border border-gold/25 bg-cream p-5 space-y-4">
        <h3 className="font-serif text-xl font-bold text-maroon-deep">
          {hi ? "अष्टकूट मिलान फलादेश (सभी 8 कूट व परामर्श)" : "Detailed 8-Koota Reading & Guidance"}
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {reading.kootas.map((k) => (
            <div key={k.key} className="rounded-2xl border border-gold/25 bg-white p-4 space-y-1">
              <div className="flex items-center justify-between gap-2">
                <h4 className="font-serif text-base font-bold text-maroon-deep">{k.title[lang]}</h4>
                <span className="rounded-full bg-ivory px-2.5 py-0.5 text-xs font-bold text-maroon tabular-nums">
                  {k.score} / {k.max}
                </span>
              </div>
              <p className="text-xs text-maroon-mid/85 leading-relaxed">{k.text[lang]}</p>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {reading.summary.map((s) => (
            <div key={s.title.en} className="rounded-2xl border border-gold/30 border-t-4 border-t-maroon bg-white p-4 space-y-1">
              <h4 className="font-serif text-base font-bold text-maroon-deep">{s.title[lang]}</h4>
              <p className="text-xs text-maroon-mid/85 leading-relaxed">{s.text[lang].replace(/\b(\d{4})-(\d{2})-(\d{2})\b/g, "$3-$2-$1")}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function MatchChartsDashasSavComparison({
  report,
  planetViewWho,
  setPlanetViewWho,
  lang,
}: {
  report: FullKundliMatchReport;
  planetViewWho: "groom" | "bride";
  setPlanetViewWho: (who: "groom" | "bride") => void;
  lang: Lang;
}) {
  const hi = lang === "hi";
  const groomOuter = useMemo(() => computeOuterPlanets(report.groom), [report.groom]);
  const brideOuter = useMemo(() => computeOuterPlanets(report.bride), [report.bride]);
  const activePerson: FullPersonKundliReport = planetViewWho === "groom" ? report.groom : report.bride;
  const activeOuter = planetViewWho === "groom" ? groomOuter : brideOuter;

  const renderChartRow = (kind: "chandra" | "navamsa") => (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
      {[
        { p: report.groom, role: hi ? "वर" : "Groom" },
        { p: report.bride, role: hi ? "वधू" : "Bride" },
      ].map(({ p }) => {
        const moon = p.avakahada.rashiIndex;
        const d9 = p.vargas.find((v) => v.code === "D9")!;
        const asc = kind === "chandra" ? moon : p.timeUnknown ? d9.planetSignIndices[1]! : d9.lagnaSignIndex;
        const chartPlanets =
          kind === "chandra"
            ? p.planets.map((pl) => ({ ...pl, house: ((pl.signIndex - moon + 12) % 12) + 1 }))
            : p.planets.map((pl, idx) => {
                const s = d9.planetSignIndices[idx]!;
                return { ...pl, signIndex: s, house: ((s - asc + 12) % 12) + 1 };
              });
        return (
          <VedicChartCard
            key={`${p.name}-${kind}`}
            title={
              kind === "chandra"
                ? `${p.name} — ${hi ? "चंद्र कुंडली" : "Chandra Chart"}`
                : `${p.name} — ${hi ? "नवांश कुंडली (डी-9)" : "Navamsa Chart (D9)"}`
            }
            subtitle={
              kind === "chandra"
                ? `${hi ? "चंद्र राशि:" : "Moon:"} ${hi ? p.avakahada.rashiHi : p.avakahada.rashiEn}`
                : hi
                  ? `नवांश लग्न: ${RASHIS[d9.lagnaSignIndex]!.hi} (विवाह व धर्म)`
                  : `Navamsa Asc: ${RASHIS[d9.lagnaSignIndex]!.en} (Marriage)`
            }
            lagnaIndex={asc}
            planets={chartPlanets}
            showAsc={kind === "navamsa" && !p.timeUnknown}
            centerDateLabel={date(p.dob)}
            lang={lang}
          />
        );
      })}
    </div>
  );

  return (
    <div className="space-y-6">
      {/* Chandra & Navamsa D9 Charts Side by Side */}
      {renderChartRow("chandra")}
      {renderChartRow("navamsa")}

      {/* Planet Switcher with Outer Planets + Sign/Nakshatra Lords */}
      <div className="space-y-3">
        <div className="inline-flex rounded-xl border border-gold/25 bg-cream p-1">
          {(["groom", "bride"] as const).map((who) => {
            const p = who === "groom" ? report.groom : report.bride;
            return (
              <button
                key={who}
                type="button"
                onClick={() => setPlanetViewWho(who)}
                className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold ${
                  planetViewWho === who ? "bg-maroon text-gold-soft" : "text-maroon-mid/85"
                }`}
              >
                {p.name} ({hi ? "सभी ग्रह" : "Planets"})
              </button>
            );
          })}
        </div>

        <PlanetaryTable
          caption={`${activePerson.name} ${hi ? "ग्रह स्थिति" : "Planetary Positions"}`}
          planets={activePerson.planets}
          outerPlanets={activeOuter}
          lagnaSignIndex={activePerson.lagnaSignIndex}
          lagnaSignEn={activePerson.lagnaSignEn}
          lagnaSignHi={activePerson.lagnaSignHi}
          lagnaDms={activePerson.lagnaDms}
          timeUnknown={activePerson.timeUnknown}
          lang={lang}
        />
      </div>

      {/* Sarvashtakavarga 337 Bindus Comparison */}
      <div className="rounded-3xl border border-gold/25 bg-cream p-5 space-y-3">
        <h3 className="font-serif text-xl font-bold text-maroon-deep">
          {hi ? "सर्वाष्टकवर्ग तुलना (337 बिंदु · 28+ अनुकूल)" : "Sarvashtakavarga Compared (337 Bindus · 28+ Supportive)"}
        </h3>
        <div tabIndex={0} role="region" aria-label={hi ? "सर्वाष्टकवर्ग तुलना" : "Sarvashtakavarga Comparison"} className="overflow-x-auto rounded-2xl border border-gold/25 bg-white">
          <table className="w-full min-w-[600px] text-center text-xs border-collapse tabular-nums">
            <thead>
              <tr className="bg-maroon text-gold-soft">
                <th className="text-left px-3 py-2.5">{hi ? "पक्ष" : "Partner"}</th>
                {SIGN_SHORT[lang].map((s) => (
                  <th key={s} className="px-2 py-2.5">{s}</th>
                ))}
                <th className="px-3 py-2.5">{hi ? "कुल" : "Total"}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gold/15">
              {[
                { label: `${hi ? "वर" : "Groom"}: ${report.groom.name}`, av: report.groom.ashtakavarga },
                { label: `${hi ? "वधू" : "Bride"}: ${report.bride.name}`, av: report.bride.ashtakavarga },
              ].map((b) => (
                <tr key={b.label}>
                  <th scope="row" className="text-left px-3 py-2 font-bold text-maroon whitespace-nowrap">{b.label}</th>
                  {b.av.savTotals.map((pts, idx) => (
                    <td key={idx} className={`px-2 py-2 ${pts >= 28 ? "font-bold text-emerald-800 bg-emerald-50/70" : "text-maroon-mid/85"}`}>{pts}</td>
                  ))}
                  <td className="px-3 py-2 font-bold text-maroon">{b.av.grandTotal}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Mahadasha & Active Antardasha + Classical Yogas for Both */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {[
          { person: report.groom, role: hi ? "वर" : "Groom" },
          { person: report.bride, role: hi ? "वधू" : "Bride" },
        ].map(({ person, role }) => {
          const mdNow = person.vimshottari.periods.find((m) => m.isCurrent) ?? person.vimshottari.periods[0]!;
          const adNow = mdNow?.antardashas.find((a) => a.isCurrent);
          const yogas = person.yogas.filter((y) => y.present).slice(0, 6);
          return (
            <div key={role} className="rounded-3xl border border-gold/25 bg-cream p-5 space-y-4">
              <div>
                <h3 className="font-serif text-lg font-bold text-maroon-deep">{role}: {person.name}</h3>
                {mdNow && (
                  <p className="text-xs font-semibold text-maroon-mid/85 mt-0.5 tabular-nums">
                    {hi ? "वर्तमान:" : "Active:"} {pName(mdNow.lord, lang)} {hi ? "महादशा" : "MD"}
                    {adNow ? ` / ${pName(adNow.lord, lang)} ${hi ? "अंतर्दशा" : "AD"} (${date(adNow.startDate)} – ${date(adNow.endDate)})` : ""}
                  </p>
                )}
              </div>

              <div tabIndex={0} role="region" aria-label={`${person.name} Mahadasha & Antardasha`} className="overflow-x-auto rounded-2xl border border-gold/25 bg-white">
                <table className="w-full text-left text-xs border-collapse tabular-nums">
                  <thead>
                    <tr className="bg-maroon text-gold-soft">
                      <th className="px-3 py-2">{hi ? "महादशा" : "Mahadasha"}</th>
                      <th className="px-2.5 py-2">{hi ? "अवधि" : "Span"}</th>
                      <th className="px-2.5 py-2">{hi ? "से" : "From"}</th>
                      <th className="px-2.5 py-2">{hi ? "तक" : "To"}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gold/15">
                    {person.vimshottari.periods.map((m, mi) => (
                      <tr key={mi} className={m.isCurrent ? "bg-amber-100/80 font-bold" : ""}>
                        <td className="px-3 py-1.5 font-semibold">{pName(m.lord, lang)}</td>
                        <td className="px-2.5 py-1.5">{formatDashaSpan(spanDays(m.startDate, m.endDate), lang)}</td>
                        <td className="px-2.5 py-1.5 font-mono text-[11px]">{fmtMmYyyy(m.startDate)}</td>
                        <td className="px-2.5 py-1.5 font-mono text-[11px]">{fmtMmYyyy(m.endDate)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {mdNow && (
                <div tabIndex={0} role="region" aria-label={`${person.name} Antardasha`} className="overflow-x-auto rounded-2xl border border-gold/25 bg-white">
                  <table className="w-full text-left text-xs border-collapse tabular-nums">
                    <thead>
                      <tr className="bg-ivory text-maroon">
                        <th className="px-3 py-2 font-bold">{pName(mdNow.lord, lang)} · {hi ? "अंतर्दशा" : "Antardasha"}</th>
                        <th className="px-2.5 py-2 font-bold">{hi ? "अवधि" : "Span"}</th>
                        <th className="px-2.5 py-2 font-bold">{hi ? "से" : "From"}</th>
                        <th className="px-2.5 py-2 font-bold">{hi ? "तक" : "To"}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gold/15">
                      {mdNow.antardashas.map((ad, ai) => (
                        <tr key={ai} className={ad.isCurrent ? "bg-amber-100/80 font-bold" : ""}>
                          <td className="px-3 py-1.5 font-semibold">{pName(ad.lord, lang)}</td>
                          <td className="px-2.5 py-1.5">{formatDashaSpan(spanDays(ad.startDate, ad.endDate), lang)}</td>
                          <td className="px-2.5 py-1.5 font-mono text-[11px]">{date(ad.startDate)}</td>
                          <td className="px-2.5 py-1.5 font-mono text-[11px]">{date(ad.endDate)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              <div className="rounded-2xl border border-gold/20 bg-white p-3.5 space-y-1.5 text-xs">
                <p className="font-bold text-maroon">{hi ? "प्रमुख योग:" : "Active Classical Yogas:"}</p>
                {yogas.length === 0 ? (
                  <p className="text-maroon-mid/85">{hi ? "जांचे गए प्रमुख योगों में से कोई सक्रिय नहीं है।" : "None of the checked yogas are formed."}</p>
                ) : (
                  yogas.map((y) => (
                    <p key={y.nameEn} className="text-maroon/85">
                      <b className="text-emerald-800">✔ {hi ? stripLatinParens(y.nameHi, lang) : y.nameEn}:</b>{" "}
                      {hi ? stripLatinParens(y.summaryHi, lang) : y.summaryEn}
                    </p>
                  ))
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function MatchSadeSatiPanel({ report, lang }: { report: FullKundliMatchReport; lang: Lang }) {
  const hi = lang === "hi";
  if (report.groom.mode !== "birth") return null;

  return (
    <div className="rounded-3xl border border-gold/25 bg-cream p-5 space-y-3">
      <h3 className="font-serif text-xl font-bold text-maroon-deep">
        {hi ? "वर-वधू शनि साढ़ेसाती व ढैय्या तुलना" : "Groom & Bride Shani Sade Sati Status"}
      </h3>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
        {[
          { p: report.groom, role: hi ? "वर" : "Groom" },
          { p: report.bride, role: hi ? "वधू" : "Bride" },
        ].map(({ p, role }) => (
          <div key={role} className={`rounded-2xl border p-4 space-y-1.5 ${p.sadeSati.inSadeSati ? "border-amber-300 bg-amber-50/75" : "border-emerald-200 bg-emerald-50/60"}`}>
            <p className="font-bold text-maroon text-sm">{role}: {p.name}</p>
            <p className="font-semibold text-maroon/90">
              {hi ? stripLatinParens(p.sadeSati.currentStatusHi, lang) : p.sadeSati.currentStatusEn}
            </p>
            <div className="text-[11px] text-maroon-mid/85 space-y-0.5 pt-1">
              {p.sadeSati.cycles.slice(0, 3).map((c) => (
                <div key={c.cycleNumber}>
                  {hi ? `चक्र ${c.cycleNumber}:` : `Cycle ${c.cycleNumber}:`} {date(c.startDate)} – {date(c.endDate)}
                  {c.isCurrent ? (hi ? " ★ वर्तमान" : " ★ Current") : ""}
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
