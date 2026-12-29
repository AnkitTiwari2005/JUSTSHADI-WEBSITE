"use client";

import React, { useMemo, useState } from "react";
import { computeVarshphalReport, type AyanamsaSystem, type RahuNodeMode } from "@justshadi/kundli";
import { VedicChartCard } from "@/components/VedicChartCard";
import { date, localizeTimeForPatrika } from "@/components/print/words";

export function VarshphalSection({
  mode,
  dob,
  time,
  timeUnknown,
  lat,
  lng,
  tzOffsetHours,
  ayanamsa,
  rahuMode,
  lang = "en",
  onSwitchToBirthMode,
}: {
  mode: "birth" | "nakshatra" | "name";
  dob: string;
  time: string;
  timeUnknown: boolean;
  lat: number;
  lng: number;
  tzOffsetHours: number;
  ayanamsa: AyanamsaSystem;
  rahuMode: RahuNodeMode;
  lang?: "en" | "hi";
  onSwitchToBirthMode?: () => void;
}) {
  const birthYear = useMemo(() => {
    const y = Number(dob.split("-")[0]);
    return Number.isFinite(y) && y >= 1900 ? y : 1995;
  }, [dob]);

  const currentYear = new Date().getFullYear();
  const [targetYear, setTargetYear] = useState<number>(() => Math.max(birthYear, currentYear));

  const effectiveYear = Math.max(birthYear, Math.min(birthYear + 100, targetYear));
  const yearOptions = useMemo(() => {
    const start = Math.max(birthYear, currentYear - 5);
    const end = Math.min(birthYear + 95, currentYear + 12);
    const list: number[] = [];
    for (let y = start; y <= end; y++) list.push(y);
    return list;
  }, [birthYear, currentYear]);

  const varshReport = useMemo(() => {
    if (mode !== "birth") return null;
    try {
      return computeVarshphalReport({
        dob,
        time,
        timeUnknown,
        lat,
        lng,
        tzOffsetHours,
        ayanamsa,
        rahuMode,
        targetYear: effectiveYear,
      });
    } catch {
      return null;
    }
  }, [mode, dob, time, timeUnknown, lat, lng, tzOffsetHours, ayanamsa, rahuMode, effectiveYear]);

  if (mode !== "birth") {
    return (
      <div className="rounded-3xl border border-gold/40 bg-cream p-6 sm:p-8 text-center space-y-3 shadow-card">
        <h3 className="font-serif text-2xl font-bold text-maroon-deep">
          {lang === "hi"
            ? "वार्षिक वर्षफल (ताजिक) हेतु जन्म तिथि आवश्यक है"
            : "Birth Date & City Required for Tajika Annual Varshphal"}
        </h3>
        <p className="text-xs sm:text-sm text-ink-muted max-w-xl mx-auto">
          {lang === "hi"
            ? "ताजिक वर्षफल सूर्य के ठीक जन्म-अंश पर पुनः प्रवेश (Solar Return) से गणना करता है। कृपया 'जन्म तिथि, समय व शहर' मोड चुनें।"
            : "Annual Varshphal calculates your exact Solar Return timestamp, Muntha house progression & annual Mudda Dasha. Switch to Birth Date & City mode above to generate your year chart."}
        </p>
        {onSwitchToBirthMode && (
          <button
            type="button"
            onClick={onSwitchToBirthMode}
            className="min-h-[42px] px-5 py-2 rounded-full bg-maroon-deep text-ivory text-xs font-bold hover:bg-maroon transition-colors"
          >
            {lang === "hi" ? "जन्म विवरण मोड खोलें →" : "Switch to Birth Details Mode →"}
          </button>
        )}
      </div>
    );
  }

  if (!varshReport) {
    return (
      <div className="rounded-3xl border border-rose-200 bg-cream p-6 text-xs text-rose-800">
        {lang === "hi" ? "वैध जन्म तिथि चुनें।" : "Please enter a valid calendar birth date."}
      </div>
    );
  }

  const munthaBadgeCls =
    varshReport.munthaVerdictTone === "auspicious"
      ? "bg-emerald-50 border-emerald-200 text-emerald-900"
      : varshReport.munthaVerdictTone === "mindful"
      ? "bg-rose-50 border-rose-200 text-rose-900"
      : "bg-amber-50 border-amber-200 text-amber-900";

  return (
    <div className="space-y-6">
      {/* Header Control Bar */}
      <div className="rounded-3xl border border-gold/35 bg-cream p-5 sm:p-6 shadow-card flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <p className="text-[11px] font-bold uppercase tracking-widest text-gold-dark">
            {lang === "hi" ? "ताजिक वर्षफल · सूर्य पुनरागम व मुंथा फल" : "Tajika Solar Return · Muntha & Mudda Dasha"}
          </p>
          <h3 className="font-serif text-2xl font-bold text-maroon-deep">
            {lang === "hi" ? `वर्षफल ${varshReport.targetYear}–${varshReport.targetYear + 1}` : `Varshphal ${varshReport.targetYear}–${varshReport.targetYear + 1}`}
            <span className="ml-2 text-sm font-sans font-normal text-ink-muted">
              ({lang === "hi" ? `आयु ${varshReport.completedAgeYears} वर्ष` : `Age ${varshReport.completedAgeYears} yrs`})
            </span>
          </h3>
          <p className="text-xs text-ink-muted tabular-nums">
            {lang === "hi" ? "वर्ष प्रवेश (सौर जन्म समय):" : "Varsha Pravesh:"}{" "}
            <strong className="text-maroon-deep">
              {date(varshReport.varshaPraveshDate)} ({lang === "hi" ? varshReport.varshaPraveshWeekdayHi : varshReport.varshaPraveshWeekdayEn}) ·{" "}
              {localizeTimeForPatrika(varshReport.varshaPraveshTime, lang)}
            </strong>
          </p>
        </div>

        <div className="flex items-center gap-2 no-print self-start md:self-auto">
          <button
            type="button"
            aria-label={lang === "hi" ? "पिछला वर्ष" : "Previous Varshphal year"}
            disabled={effectiveYear <= birthYear}
            onClick={() => setTargetYear(effectiveYear - 1)}
            className="min-h-[40px] px-3 rounded-xl border border-maroon/20 bg-ivory text-xs font-bold text-maroon-deep hover:border-gold disabled:opacity-40"
          >
            ← {effectiveYear - 1}
          </button>
          <select
            aria-label={lang === "hi" ? "वर्ष चुनें" : "Select Varshphal Year"}
            value={effectiveYear}
            onChange={(e) => setTargetYear(Number(e.target.value))}
            className="min-h-[40px] rounded-xl border border-gold/45 bg-ivory px-3 py-1.5 text-sm font-bold text-maroon-deep tabular-nums"
          >
            {yearOptions.map((y) => (
              <option key={y} value={y}>
                {y} – {y + 1}
              </option>
            ))}
          </select>
          <button
            type="button"
            aria-label={lang === "hi" ? "अगला वर्ष" : "Next Varshphal year"}
            disabled={effectiveYear >= birthYear + 100}
            onClick={() => setTargetYear(effectiveYear + 1)}
            className="min-h-[40px] px-3 rounded-xl border border-maroon/20 bg-ivory text-xs font-bold text-maroon-deep hover:border-gold disabled:opacity-40"
          >
            {effectiveYear + 1} →
          </button>
        </div>
      </div>

      {varshReport.timeUnknownWarning && (
        <div className="rounded-2xl border border-amber-300 bg-amber-50/90 px-4 py-3 text-xs text-amber-950">
          {lang === "hi"
            ? "जन्म समय अज्ञात होने के कारण वर्ष लग्न अनुमानित मध्याह्न (12:00) पर आधारित है; मुंथा राशि और मुद्रा दशा क्रम फिर भी उपयोगी रहते हैं।"
            : "Birth time is marked unknown, so the annual Varsha Lagna uses Noon (12:00) solar longitude; Muntha Rashi progression and annual overview remain informative."}
        </div>
      )}

      {/* Key Highlight Pillars */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-2xl bg-cream border border-gold/30 p-4">
          <div className="text-[10px] font-bold uppercase tracking-wider text-ink-muted">
            {lang === "hi" ? "वर्ष लग्न" : "Varsha Lagna (Solar Ascendant)"}
          </div>
          <div className="mt-1 font-serif text-xl font-bold text-maroon-deep">
            {lang === "hi" ? varshReport.varshaLagnaHi : varshReport.varshaLagnaEn}
          </div>
          <div className="text-[11px] text-ink-muted tabular-nums mt-0.5">{varshReport.varshaLagnaDms}</div>
        </div>

        <div className="rounded-2xl bg-cream border border-gold/30 p-4">
          <div className="text-[10px] font-bold uppercase tracking-wider text-ink-muted">
            {lang === "hi" ? "मुंथा स्थिति" : "Annual Muntha"}
          </div>
          <div className="mt-1 flex items-center gap-2 flex-wrap">
            <span className="font-serif text-xl font-bold text-maroon-deep">
              {lang === "hi" ? varshReport.munthaSignHi : varshReport.munthaSignEn}
            </span>
            <span className={`px-2 py-0.5 rounded-full border text-[10px] font-bold ${munthaBadgeCls}`}>
              {lang === "hi" ? `भाव ${varshReport.munthaHouse}` : `House ${varshReport.munthaHouse}`}
            </span>
          </div>
          <div className="text-[11px] text-ink-muted mt-0.5">
            {lang === "hi" ? `मुंथेश: ${varshReport.munthaLordHi}` : `Muntha Lord: ${varshReport.munthaLord}`}
          </div>
        </div>

        <div className="rounded-2xl bg-cream border border-gold/30 p-4">
          <div className="text-[10px] font-bold uppercase tracking-wider text-ink-muted">
            {lang === "hi" ? "वर्षेश (वर्ष स्वामी)" : "Varsheshvara (Year Ruler)"}
          </div>
          <div className="mt-1 font-serif text-xl font-bold text-maroon-deep">
            {lang === "hi" ? varshReport.varsheshvaraHi : varshReport.varsheshvara}
          </div>
          <div className="text-[11px] text-ink-muted mt-0.5">
            {lang === "hi" ? "पञ्चवर्गी बल आधारित" : "Derived from Panchavargi dignity"}
          </div>
        </div>
      </div>

      {/* Main Chart + Muntha Reading + Mudda Dasha */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-5">
          <VedicChartCard
            title={lang === "hi" ? `वर्ष कुंडली (${varshReport.targetYear})` : `Varshphal Chart (${varshReport.targetYear})`}
            subtitle={
              lang === "hi"
                ? `मुंथा भाव ${varshReport.munthaHouse} चिह्नित`
                : `Muntha highlighted in House ${varshReport.munthaHouse}`
            }
            lagnaIndex={varshReport.varshaLagnaSignIndex}
            planets={varshReport.planets}
            highlightHouses={[varshReport.munthaHouse]}
            centerDateLabel={date(varshReport.varshaPraveshDate)}
            lang={lang}
          />
        </div>

        <div className="lg:col-span-7 space-y-5">
          <div className={`rounded-3xl border p-5 space-y-2 ${munthaBadgeCls}`}>
            <h4 className="font-serif text-lg font-bold">
              {lang === "hi" ? `मुंथा भाव ${varshReport.munthaHouse} फल` : `Muntha in House ${varshReport.munthaHouse} Interpretation`}
            </h4>
            <p className="text-xs sm:text-sm leading-relaxed">
              {lang === "hi" ? varshReport.munthaReadingHi : varshReport.munthaReadingEn}
            </p>
          </div>

          {/* Tajika Yogas */}
          <div className="rounded-3xl bg-cream border border-gold/30 p-5 space-y-3">
            <h4 className="font-serif text-lg font-bold text-maroon-deep">
              {lang === "hi" ? "प्रमुख ताजिक योग" : "Active Tajika Yogas"}
            </h4>
            <div className="space-y-2">
              {varshReport.tajikaYogas.map((yg, i) => (
                <div key={i} className="rounded-2xl bg-ivory border border-maroon/10 p-3">
                  <div className="font-semibold text-xs text-maroon-deep">
                    {lang === "hi" ? yg.nameHi : yg.nameEn}
                  </div>
                  <p className="text-xs text-ink-muted mt-0.5 leading-relaxed">
                    {lang === "hi" ? yg.summaryHi : yg.summaryEn}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Annual Mudda Dasha */}
          <div className="rounded-3xl bg-cream border border-gold/30 p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h4 className="font-serif text-lg font-bold text-maroon-deep">
                {lang === "hi" ? "वार्षिक मुद्दा दशा चक्र (365 दिन)" : "Annual Mudda Dasha (365-Day Breakdown)"}
              </h4>
              <span className="text-[11px] font-semibold text-ink-muted tabular-nums">
                {lang === "hi" ? "सौर अंतर" : "Δ☉"} {varshReport.solarMatchErrorDeg.toFixed(4)}°
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
              {varshReport.muddaDashas.map((md, idx) => (
                <div
                  key={`${md.lord}-${idx}`}
                  className={`rounded-xl px-3 py-2 border flex items-center justify-between gap-2 ${
                    md.isCurrent
                      ? "bg-maroon-deep border-maroon-deep text-ivory font-semibold"
                      : "bg-ivory border-maroon/10 text-maroon-deep"
                  }`}
                >
                  <span>
                    {lang === "hi" ? md.lordHi : md.lord}{" "}
                    <span className={`text-[10px] ${md.isCurrent ? "text-gold-soft" : "text-ink-muted"}`}>
                      ({md.days} {lang === "hi" ? "दि" : "d"})
                    </span>
                  </span>
                  <span className={`font-mono text-[10px] tabular-nums ${md.isCurrent ? "text-gold-soft" : "text-ink-muted"}`}>
                    {date(md.startDate)} – {date(md.endDate)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
