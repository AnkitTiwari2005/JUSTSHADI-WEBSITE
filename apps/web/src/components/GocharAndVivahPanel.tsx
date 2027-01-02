"use client";

import React, { useMemo, useState } from "react";
import { Calendar, ChevronLeft, ChevronRight } from "lucide-react";
import {
  computeGocharSky,
  computePersonalGocharAnalysis,
  nowIstDateTime,
  type FullPersonKundliReport,
  type VivahWindowRow,
} from "@justshadi/kundli";
import { VedicChartCard } from "./VedicChartCard";
import { date, localizeTimeForPatrika } from "./print/words";

function verdictBadgeClass(v: "good" | "blocked" | "eased" | "hard" | "mixed" | "bad" | "puja") {
  if (v === "good" || v === "eased") return "bg-emerald-100 text-emerald-900 border-emerald-200";
  if (v === "blocked" || v === "puja" || v === "mixed") return "bg-amber-100 text-amber-900 border-amber-200";
  return "bg-rose-100 text-rose-900 border-rose-200";
}

function verdictLabel(v: string, lang: "en" | "hi") {
  const map: Record<string, [string, string]> = {
    good: ["Favourable", "शुभ"],
    eased: ["Eased (Vipreet Vedha)", "विपरीत वेध राहत"],
    blocked: ["Blocked (Vedha)", "वेध से बाधित"],
    hard: ["Challenging", "अशुभ / सावधानी"],
    mixed: ["Mixed", "मिश्रित"],
    bad: ["Unfavourable", "प्रतिकूल"],
    puja: ["With Puja", "पूजा से शुभ"],
    shubh: ["Shubh", "शुभ"],
    madhyam: ["Madhyam · Puja", "मध्यम · पूजा सहित"],
    weak: ["Weak Bal", "बल कमज़ोर"],
    stop: ["Restricted", "निषेध (विवाह नहीं)"],
  };
  return lang === "hi" ? map[v]?.[1] ?? v : map[v]?.[0] ?? v;
}

export function GocharAndVivahPanel({
  mode,
  primaryPerson,
  secondaryPerson,
  vivahWindows,
  lang = "en",
}: {
  mode: "single" | "pair";
  primaryPerson: FullPersonKundliReport;
  secondaryPerson?: FullPersonKundliReport;
  vivahWindows: VivahWindowRow[];
  lang?: "en" | "hi";
}) {
  const [skyDate, setSkyDate] = useState(primaryPerson.gocharSky.date);
  const [inspectWho, setInspectWho] = useState<"primary" | "secondary">("primary");

  const sky = useMemo(
    () =>
      skyDate === primaryPerson.gocharSky.date
        ? primaryPerson.gocharSky
        : computeGocharSky(skyDate, primaryPerson.ayanamsa, primaryPerson.rahuMode),
    [skyDate, primaryPerson.gocharSky, primaryPerson.ayanamsa, primaryPerson.rahuMode]
  );

  const activePerson = mode === "pair" && inspectWho === "secondary" && secondaryPerson ? secondaryPerson : primaryPerson;

  const activeGochar = useMemo(
    () =>
      skyDate === primaryPerson.gocharSky.date
        ? activePerson.personalGochar
        : computePersonalGocharAnalysis({
            moonSignIndex: activePerson.avakahada.rashiIndex,
            moonNakshatraIndex: activePerson.avakahada.nakshatraIndex,
            lagnaSignIndex: activePerson.timeUnknown ? null : activePerson.lagnaSignIndex,
            // Bindus need a real birth chart.
            ashtakavarga: activePerson.mode === "birth" ? activePerson.ashtakavarga : undefined,
            sky,
          }),
    [skyDate, sky, activePerson, primaryPerson.gocharSky.date]
  );

  function shiftDate(days: number) {
    if (days === 0) {
      setSkyDate(nowIstDateTime().date);
      return;
    }
    const base = new Date(`${skyDate}T12:00:00Z`);
    base.setUTCDate(base.getUTCDate() + days);
    setSkyDate(base.toISOString().slice(0, 10));
  }

  const bestWindows = vivahWindows.filter((w) => w.verdict === "shubh").slice(0, 6);
  const transitTokensFromLagna = activeGochar.rows.map((r) => ({
    key: r.planetKey,
    shortEn: sky.planets[r.planetIndex]!.shortEn,
    shortHi: sky.planets[r.planetIndex]!.shortHi,
    signIndex: r.signIndex,
    house: ((r.signIndex - activePerson.lagnaSignIndex + 12) % 12) + 1,
    retrograde: r.retrograde,
  }));
  const transitTokensFromMoon = activeGochar.rows.map((r) => ({
    key: r.planetKey,
    shortEn: sky.planets[r.planetIndex]!.shortEn,
    shortHi: sky.planets[r.planetIndex]!.shortHi,
    signIndex: r.signIndex,
    house: r.fromMoonHouse,
    retrograde: r.retrograde,
  }));

  return (
    <div className="space-y-6">
      {/* Interactive Gochar Date Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-gold/25 bg-ivory/80 p-4 no-print">
        <div className="flex flex-wrap items-center gap-2">
          <Calendar className="h-4 w-4 text-maroon" />
          <label htmlFor="gochar-date-input" className="text-xs font-semibold uppercase tracking-wider text-maroon-mid/85">
            {lang === "hi" ? "गोचर तिथि:" : "Transit Date:"}
          </label>
          <input
            id="gochar-date-input"
            type="date"
            value={skyDate}
            onChange={(e) => {
              if (/^\d{4}-\d{2}-\d{2}$/.test(e.target.value)) setSkyDate(e.target.value);
            }}
            className="min-h-[38px] rounded-xl border border-gold/30 bg-cream px-3 py-1 text-xs font-medium text-maroon tabular-nums"
          />
          <div className="inline-flex items-center gap-1">
            <button
              type="button"
              onClick={() => shiftDate(-30)}
              className="inline-flex items-center gap-0.5 rounded-lg border border-gold/25 bg-cream px-2.5 py-1.5 text-xs font-semibold text-maroon hover:bg-ivory"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              {lang === "hi" ? "1 माह" : "1 Mo"}
            </button>
            <button
              type="button"
              onClick={() => shiftDate(0)}
              className="rounded-lg border border-gold/25 bg-cream px-2.5 py-1.5 text-xs font-semibold text-maroon hover:bg-ivory"
            >
              {lang === "hi" ? "आज" : "Today"}
            </button>
            <button
              type="button"
              onClick={() => shiftDate(30)}
              className="inline-flex items-center gap-0.5 rounded-lg border border-gold/25 bg-cream px-2.5 py-1.5 text-xs font-semibold text-maroon hover:bg-ivory"
            >
              {lang === "hi" ? "1 माह" : "1 Mo"}
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {mode === "pair" && secondaryPerson && (
          <div className="inline-flex rounded-xl border border-gold/25 bg-cream p-1">
            <button
              type="button"
              onClick={() => setInspectWho("primary")}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                inspectWho === "primary" ? "bg-maroon text-gold-soft" : "text-maroon-mid/85"
              }`}
            >
              {primaryPerson.name}
            </button>
            <button
              type="button"
              onClick={() => setInspectWho("secondary")}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                inspectWho === "secondary" ? "bg-maroon text-gold-soft" : "text-maroon-mid/85"
              }`}
            >
              {secondaryPerson.name}
            </button>
          </div>
        )}
      </div>

      {/* Key Transit Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-gold/25 bg-cream p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-maroon-mid/85">
            {lang === "hi" ? "शनि गोचर स्थिति" : "Shani (Saturn) Transit"}
          </p>
          <p className="mt-1 font-serif text-base font-bold text-maroon-deep">
            {lang === "hi" ? activeGochar.shaniTransit.statusHi : activeGochar.shaniTransit.statusEn}
          </p>
          <p className="mt-1 text-xs text-maroon-mid/85">
            {lang === "hi"
              ? `${activeGochar.rows[6]!.signNameHi} · चंद्र से ${activeGochar.rows[6]!.fromMoonHouse}वें`
              : `${activeGochar.rows[6]!.signNameEn} · ${activeGochar.rows[6]!.fromMoonHouse}th from Moon`}
          </p>
        </div>

        <div className="rounded-2xl border border-gold/25 bg-cream p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-maroon-mid/85">
            {lang === "hi" ? "गुरु (बृहस्पति) गोचर" : "Guru (Jupiter) Transit"}
          </p>
          <p className="mt-1 font-serif text-base font-bold text-maroon-deep">
            {verdictLabel(activeGochar.rows[4]!.verdict, lang)}
          </p>
          <p className="mt-1 text-xs text-maroon-mid/85">
            {lang === "hi"
              ? `${activeGochar.rows[4]!.signNameHi} · चंद्र से ${activeGochar.rows[4]!.fromMoonHouse}वें`
              : `${activeGochar.rows[4]!.signNameEn} · ${activeGochar.rows[4]!.fromMoonHouse}th from Moon`}
          </p>
        </div>

        <div className="rounded-2xl border border-gold/25 bg-cream p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-maroon-mid/85">
            {lang === "hi" ? "चंद्र बल व तारा बल" : "Chandra Bal & Tara Bal"}
          </p>
          <p className="mt-1 font-serif text-base font-bold text-maroon-deep">
            {lang === "hi"
              ? `${activeGochar.taraBal.nameHi} तारा (${activeGochar.taraBal.count}/27)`
              : `${activeGochar.taraBal.nameEn} Tara (${activeGochar.taraBal.count}/27)`}
          </p>
          <span className={`mt-1 inline-block rounded-full border px-2 py-0.5 text-[10px] font-semibold ${verdictBadgeClass(activeGochar.chandraBal.verdict)}`}>
            {lang === "hi" ? `चंद्र बल (${activeGochar.chandraBal.house}वाँ): ` : `Chandra Bal ${activeGochar.chandraBal.house}th: `}
            {verdictLabel(activeGochar.chandraBal.verdict, lang)}
          </span>
        </div>

        <div className="rounded-2xl border border-gold/25 bg-cream p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-maroon-mid/85">
            {lang === "hi" ? "राहु - केतु अक्ष" : "Rahu – Ketu Axis"}
          </p>
          <p className="mt-1 font-serif text-base font-bold text-maroon-deep">
            {lang === "hi" ? activeGochar.rows[7]!.signNameHi : activeGochar.rows[7]!.signNameEn} / {lang === "hi" ? activeGochar.rows[8]!.signNameHi : activeGochar.rows[8]!.signNameEn}
          </p>
          <p className="mt-1 text-xs text-maroon-mid/85 tabular-nums">
            {lang === "hi"
              ? `चंद्र से ${activeGochar.rows[7]!.fromMoonHouse}वें व ${activeGochar.rows[8]!.fromMoonHouse}वें`
              : `${activeGochar.rows[7]!.fromMoonHouse}th & ${activeGochar.rows[8]!.fromMoonHouse}th from Moon`}
          </p>
        </div>
      </div>

      {/* Lagna & Chandra Transit Charts */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {!activePerson.timeUnknown && (
          <VedicChartCard
            title={`${activePerson.name} — ${lang === "hi" ? "लग्न से गोचर" : "Gochar from Natal Lagna"}`}
            subtitle={`${date(skyDate)} · ${localizeTimeForPatrika(sky.time, lang)}`}
            lagnaIndex={activePerson.lagnaSignIndex}
            planets={transitTokensFromLagna}
            lang={lang}
          />
        )}
        <VedicChartCard
          title={`${activePerson.name} — ${lang === "hi" ? "चंद्र राशि से गोचर" : "Gochar from Moon (Chandra)"}`}
          subtitle={`${date(skyDate)} · ${localizeTimeForPatrika(sky.time, lang)}`}
          lagnaIndex={activePerson.avakahada.rashiIndex}
          planets={transitTokensFromMoon}
          showAsc={false}
          lang={lang}
        />
      </div>

      {/* 9-Planet Vedha Table */}
      <div
        tabIndex={0}
        role="region"
        aria-label={lang === "hi" ? "नवग्रह गोचर तालिका" : "9-Planet Gochar & Vedha Table"}
        className="overflow-x-auto rounded-2xl border border-gold/25 bg-cream"
      >
        <table className="w-full min-w-[640px] border-separate border-spacing-0 text-left text-xs">
          <thead>
            <tr className="bg-ivory/90 text-[11px] uppercase tracking-wider text-maroon-mid/85">
              <th className="sticky left-0 z-10 bg-ivory px-4 py-3 font-semibold border-b border-gold/20">
                {lang === "hi" ? "ग्रह" : "Planet"}
              </th>
              <th className="px-3 py-3 font-semibold border-b border-gold/20">{lang === "hi" ? "गोचर राशि" : "Transit Sign"}</th>
              <th className="px-3 py-3 font-semibold border-b border-gold/20">{lang === "hi" ? "नक्षत्र" : "Nakshatra"}</th>
              <th className="px-3 py-3 font-semibold border-b border-gold/20">{lang === "hi" ? "चंद्र से भाव" : "From Moon"}</th>
              <th className="px-3 py-3 font-semibold border-b border-gold/20">{lang === "hi" ? "वेध व बिंदु" : "Result / Vedha"}</th>
              <th className="px-3 py-3 font-semibold border-b border-gold/20">{lang === "hi" ? "अगला परिवर्तन" : "Next Sign Shift"}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gold/15">
            {activeGochar.rows.map((r) => (
              <tr key={r.planetKey} className="hover:bg-ivory/50">
                <th scope="row" className="sticky left-0 z-10 bg-cream px-4 py-2.5 font-semibold text-maroon border-b border-gold/10">
                  {lang === "hi" ? r.planetNameHi : r.planetNameEn}
                  {r.retrograde && r.planetIndex >= 2 && r.planetIndex <= 6 ? (lang === "hi" ? " (व)" : " (R)") : ""}
                </th>
                <td className="px-3 py-2.5 font-medium text-maroon border-b border-gold/10">
                  {lang === "hi" ? r.signNameHi : r.signNameEn}{" "}
                  <span className="font-mono text-[11px] text-maroon-mid/85 tabular-nums">{r.dms}</span>
                </td>
                <td className="px-3 py-2.5 text-maroon-mid/85 border-b border-gold/10">
                  {lang === "hi" ? r.nakshatraNameHi : r.nakshatraNameEn}-{r.pada}
                </td>
                <td className="px-3 py-2.5 font-bold tabular-nums text-maroon border-b border-gold/10">
                  {r.fromMoonHouse}
                </td>
                <td className="px-3 py-2.5 border-b border-gold/10">
                  <span className={`inline-block rounded-full border px-2 py-0.5 text-[10px] font-semibold ${verdictBadgeClass(r.verdict)}`}>
                    {verdictLabel(r.verdict, lang)}
                  </span>
                  {r.vedhaPlanetEn && (
                    <span className="ml-1.5 text-[11px] text-maroon-mid/85">
                      ({lang === "hi" ? `${r.vedhaPlanetHi} से` : `via ${r.vedhaPlanetEn}`})
                    </span>
                  )}
                  {r.bavBindus != null && (
                    <span className="ml-1.5 text-[11px] font-medium text-maroon-mid/85 tabular-nums">
                      · {r.bavBindus} {lang === "hi" ? "बिंदु" : "BAV"}
                    </span>
                  )}
                </td>
                <td className="px-3 py-2.5 text-[11px] text-maroon-mid/85 tabular-nums border-b border-gold/10">
                  {r.nextIngressDate ? `${date(r.nextIngressDate)} → ${lang === "hi" ? r.nextIngressSignHi : r.nextIngressSignEn}` : "—"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* 24-Month Vivah Muhurat Section */}
      <div className="rounded-3xl border border-gold/25 bg-cream p-6 space-y-4">
        <div>
          <h3 className="font-serif text-xl font-bold text-maroon-deep">
            {lang === "hi" ? "विवाह मुहूर्त समय — अगले 24 महीने" : "Auspicious Vivah Timing — Next 24 Months"}
          </h3>
          <p className="text-xs text-maroon-mid/85 mt-1">
            {lang === "hi"
              ? "सूर्य बल, गुरु बल, खरमास, चातुर्मास एवं गुरु/शुक्र अस्त पर आधारित संकेत।"
              : "Evaluates Surya Bal, Guru Bal, Kharmas, Chaturmas, Guru Asta & Shukra Asta across the next 24 months."}
          </p>
        </div>

        {bestWindows.length > 0 ? (
          <div className="flex flex-wrap gap-2">
            {bestWindows.map((w, i) => (
              <div
                key={i}
                className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-950 tabular-nums"
              >
                <span className="font-bold">
                  {date(w.startDate)} – {date(w.endDate)}
                </span>
                <span className="block text-[10px] text-emerald-800">
                  {lang === "hi" ? "सूर्य" : "Sun"}: {lang === "hi" ? w.sunSignHi : w.sunSignEn} · {lang === "hi" ? "गुरु" : "Guru"}: {lang === "hi" ? w.jupSignHi : w.jupSignEn}
                </span>
              </div>
            ))}
          </div>
        ) : (
          <p className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-xs text-amber-900">
            {lang === "hi"
              ? "अगले महीनों में कुछ समय के लिए बाधक योग (चातुर्मास/अस्त/बल न्यून) हैं — पूजा परिहार और विस्तृत सारणी नीचे देखें।"
              : "Upcoming windows carry seasonal restrictions or weak Bal — inspect the full 24-month breakdown below for puja-eligible windows."}
          </p>
        )}

        <details className="rounded-2xl border border-gold/20 bg-ivory/70">
          <summary className="cursor-pointer px-4 py-3 text-xs font-semibold text-maroon select-none">
            {lang === "hi"
              ? `पूरी 24-माह विवाह मुहूर्त तालिका देखें (${vivahWindows.length} अवधियाँ)`
              : `View complete 24-month Vivah period table (${vivahWindows.length} fortnightly periods)`}
          </summary>
          <div tabIndex={0} role="region" aria-label="24-month Vivah periods" className="overflow-x-auto border-t border-gold/15">
            <table className="w-full min-w-[600px] text-left text-xs">
              <thead>
                <tr className="bg-ivory text-[11px] uppercase text-maroon-mid/85">
                  <th className="px-4 py-2.5">{lang === "hi" ? "अवधि" : "Window"}</th>
                  <th className="px-3 py-2.5">{lang === "hi" ? "सूर्य" : "Sun"}</th>
                  <th className="px-3 py-2.5">{lang === "hi" ? "सूर्य बल" : "Surya Bal"}</th>
                  <th className="px-3 py-2.5">{lang === "hi" ? "गुरु" : "Jupiter"}</th>
                  <th className="px-3 py-2.5">{lang === "hi" ? "गुरु बल" : "Guru Bal"}</th>
                  <th className="px-3 py-2.5">{lang === "hi" ? "निषेध" : "Restrictions"}</th>
                  <th className="px-3 py-2.5">{lang === "hi" ? "निष्कर्ष" : "Verdict"}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gold/15">
                {vivahWindows.map((w, idx) => (
                  <tr key={idx} className={w.isCurrent ? "bg-gold-soft/20" : ""}>
                    <td className="px-4 py-2 font-mono text-[11px] tabular-nums text-maroon whitespace-nowrap">
                      {date(w.startDate)} – {date(w.endDate)}
                    </td>
                    <td className="px-3 py-2 text-maroon-mid/85">{lang === "hi" ? w.sunSignHi : w.sunSignEn}</td>
                    <td className="px-3 py-2">{w.suryaBal ? verdictLabel(w.suryaBal, lang) : "—"}</td>
                    <td className="px-3 py-2 text-maroon-mid/85">{lang === "hi" ? w.jupSignHi : w.jupSignEn}</td>
                    <td className="px-3 py-2">{w.guruBal ? verdictLabel(w.guruBal, lang) : "—"}</td>
                    <td className="px-3 py-2 text-[11px] text-rose-800">
                      {w.restrictionsEn.length
                        ? (lang === "hi" ? w.restrictionsHi : w.restrictionsEn).join(", ")
                        : "—"}
                    </td>
                    <td className="px-3 py-2">
                      <span
                        className={`inline-block rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                          w.verdict === "shubh"
                            ? "bg-emerald-100 text-emerald-900 border-emerald-200"
                            : w.verdict === "madhyam"
                            ? "bg-amber-100 text-amber-900 border-amber-200"
                            : "bg-rose-100 text-rose-900 border-rose-200"
                        }`}
                      >
                        {verdictLabel(w.verdict, lang)}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      </div>
    </div>
  );
}
