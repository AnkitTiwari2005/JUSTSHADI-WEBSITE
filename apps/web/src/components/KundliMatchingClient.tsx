"use client";

import React, { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import type { KundliMatchResult } from "@justshadi/kundli";
import { useToast } from "@/components/ToastProvider";
import {
  CompatibilityFitArc,
  NorthIndianKundliSvg,
  VedicMandalaMedallion,
} from "@/components/BespokeSvgElements";

const CITY_COORDS = [
  { nameEn: "New Delhi (IST)", nameHi: "नई दिल्ली (IST)", lat: 28.6139, lng: 77.209, tz: 5.5 },
  { nameEn: "Mumbai (IST)", nameHi: "मुंबई (IST)", lat: 19.076, lng: 72.8777, tz: 5.5 },
  { nameEn: "Jaipur (IST)", nameHi: "जयपुर (IST)", lat: 26.9124, lng: 75.7873, tz: 5.5 },
  { nameEn: "Bengaluru (IST)", nameHi: "बेंगलुरु (IST)", lat: 12.9716, lng: 77.5946, tz: 5.5 },
  { nameEn: "Chandigarh (IST)", nameHi: "चंडीगढ़ (IST)", lat: 30.7333, lng: 76.7794, tz: 5.5 },
  { nameEn: "Ahmedabad (IST)", nameHi: "अहमदाबाद (IST)", lat: 23.0225, lng: 72.5714, tz: 5.5 },
  { nameEn: "Kolkata (IST)", nameHi: "कोलकाता (IST)", lat: 22.5726, lng: 88.3639, tz: 5.5 },
  { nameEn: "London (GMT)", nameHi: "लंदन (GMT)", lat: 51.5072, lng: -0.1276, tz: 0 },
  { nameEn: "New York (EST)", nameHi: "न्यूयॉर्क (EST)", lat: 40.7128, lng: -74.006, tz: -5 },
];

const KOOTA_NOTES_HI: Record<string, string> = {
  varna: "कार्य-शैली व आध्यात्मिक तालमेल",
  vashya: "परस्पर आकर्षण व सहयोग",
  tara: "भाग्य, स्वास्थ्य व दीर्घायु योग",
  yoni: "स्वभाव व दांपत्य सामंजस्य",
  maitri: "बौद्धिक समझ व मित्रता (राशि स्वामी)",
  gana: "दैनिक स्वभाव व जीवनशैली",
  bhakoot: "भावनात्मक सुख व पारिवारिक समृद्धि",
  nadi: "स्वास्थ्य, ऊर्जा व वंश संतति संतुलन",
};

export function KundliMatchingClient() {
  const { toast } = useToast();
  const [lang, setLang] = useState<"en" | "hi">("en");
  const [mode, setMode] = useState<"birth" | "name">("birth");
  const [gName, setGName] = useState("RohanTest");
  const [gDob, setGDob] = useState("1993-08-20");
  const [gTime, setGTime] = useState("14:15");
  const [gCityIdx, setGCityIdx] = useState(0);
  const [bName, setBName] = useState("AnanyaTest");
  const [bDob, setBDob] = useState("1995-05-15");
  const [bTime, setBTime] = useState("10:30");
  const [bCityIdx, setBCityIdx] = useState(0);
  const [result, setResult] = useState<KundliMatchResult | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function onMatch(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    const gc = CITY_COORDS[gCityIdx] ?? CITY_COORDS[0]!;
    const bc = CITY_COORDS[bCityIdx] ?? CITY_COORDS[0]!;
    try {
      const res = await fetch("/api/kundli", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          lang,
          groom: { name: gName, mode, dob: gDob, time: gTime, lat: gc.lat, lng: gc.lng, tzOffsetHours: gc.tz },
          bride: { name: bName, mode, dob: bDob, time: bTime, lat: bc.lat, lng: bc.lng, tzOffsetHours: bc.tz },
        }),
      });
      const json = (await res.json()) as { error?: string; result?: KundliMatchResult };
      if (!res.ok || !json.result) {
        const errText = json.error ?? (lang === "hi" ? "कुण्डली गणना नहीं हो सकी।" : "Could not calculate Kundli.");
        setError(errText);
        toast.error(errText);
      } else {
        setResult(json.result);
        toast.success(
          lang === "hi"
            ? `${json.result.totalScore} / 36 गुण मिलान तैयार है।`
            : `Ashtakoot result ready: ${json.result.totalScore} / 36 Gunas.`
        );
      }
    } catch {
      const msg = lang === "hi" ? "नेटवर्क त्रुटि। कृपया पुनः प्रयास करें।" : "Network error running Kundli calculation.";
      setError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div lang={lang === "hi" ? "hi" : "en-IN"} className="py-10 sm:py-14 bg-ivory min-h-[82vh]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-8">
        <div className="bg-maroon-deep jali text-ivory rounded-3xl p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center shadow-card">
          <div className="lg:col-span-8 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs font-bold uppercase tracking-widest text-gold-soft">
                {lang === "hi" ? "निःशुल्क द्विभाषी वैदिक टूल" : "Free Bilingual Vedic Tool"}
              </span>
              <div role="group" aria-label="Language" className="inline-flex bg-white/10 p-1 rounded-full border border-gold/30 text-xs font-bold">
                {(["en", "hi"] as const).map((l) => (
                  <button
                    key={l}
                    type="button"
                    aria-pressed={lang === l}
                    onClick={() => setLang(l)}
                    className={`min-h-[34px] px-4 py-1 rounded-full transition-colors ${
                      lang === l ? "bg-gold text-maroon-deep" : "text-ivory/80 hover:text-white"
                    }`}
                  >
                    {l === "en" ? "English" : "हिंदी"}
                  </button>
                ))}
              </div>
            </div>

            <h1 className={`text-3xl sm:text-5xl font-bold text-white ${lang === "hi" ? "font-dev" : "font-serif"}`}>
              {lang === "hi" ? "36-गुण अष्टकूट कुण्डली मिलान" : "36-Guna Ashtakoot Kundli Matching"}
            </h1>
            <p className="text-xs sm:text-sm text-ivory/85 max-w-2xl leading-relaxed">
              {lang === "hi"
                ? "लाहिड़ी अयनांश पर आधारित सटीक जन्म-समय या नाम के अनुसार वर-वधू अष्टकूट गुण मिलान और मांगलिक जांच — बिना लॉगिन के।"
                : "Instant Sidereal Lahiri Ashtakoot compatibility across all 8 Kootas plus classical Manglik review—zero login required."}
            </p>
          </div>
          <div className="lg:col-span-4 relative aspect-[4/3] rounded-2xl overflow-hidden border border-gold/40">
            <Image
              src="/images/vedic-kundli-brass.jpg"
              alt={lang === "hi" ? "पीतल का वैदिक यंत्र और हस्तनिर्मित कुण्डली" : "Brass Vedic astrolabe and handmade parchment horoscope"}
              fill
              sizes="(max-width: 1024px) 92vw, 320px"
              className="object-cover"
            />
          </div>
        </div>

        <form onSubmit={onMatch} className="bg-cream border border-gold/40 rounded-3xl p-6 sm:p-8 shadow-card space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div role="group" aria-label={lang === "hi" ? "गणना प्रकार" : "Calculation mode"} className="flex gap-2">
              {(["birth", "name"] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  aria-pressed={mode === m}
                  onClick={() => setMode(m)}
                  className={`min-h-[42px] px-5 py-2 rounded-xl text-xs font-bold border transition-colors ${
                    mode === m ? "bg-maroon-deep text-ivory border-maroon-deep" : "bg-ivory border-maroon/15 text-ink hover:border-gold"
                  }`}
                >
                  {m === "birth" ? (lang === "hi" ? "जन्म विवरण (सटीक)" : "Birth Details (Exact)") : lang === "hi" ? "नाम अक्षर द्वारा" : "By Name Syllable"}
                </button>
              ))}
            </div>
            <span className="text-[11px] text-ink-muted">
              {lang === "hi" ? "उदाहरण विवरण पहले से भरे हैं · कोई भी तिथि या शहर चुनें" : "Synthetic test input prefilled · Edit with any date or city"}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-sm">
            <fieldset className="p-5 rounded-2xl bg-ivory border border-maroon/12 space-y-3.5">
              <legend className={`font-bold text-xl text-maroon-deep px-1 ${lang === "hi" ? "font-dev" : "font-serif"}`}>
                {lang === "hi" ? "वर विवरण" : "Groom Details"}
              </legend>
              <div>
                <label htmlFor="km-gname" className="block text-xs font-semibold text-ink-muted mb-1">
                  {lang === "hi" ? "वर का नाम *" : "Groom first name *"}
                </label>
                <input id="km-gname" value={gName} onChange={(e) => setGName(e.target.value)} required className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-maroon/20 bg-white" />
              </div>
              {mode === "birth" && (
                <>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="km-gdob" className="block text-xs font-semibold text-ink-muted mb-1">
                        {lang === "hi" ? "जन्म तिथि" : "Birth date"}
                      </label>
                      <input id="km-gdob" type="date" max={new Date().toISOString().slice(0, 10)} value={gDob} onChange={(e) => setGDob(e.target.value)} required className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-maroon/20 bg-white" />
                    </div>
                    <div>
                      <label htmlFor="km-gtime" className="block text-xs font-semibold text-ink-muted mb-1">
                        {lang === "hi" ? "जन्म समय" : "Birth time"}
                      </label>
                      <input id="km-gtime" type="time" value={gTime} onChange={(e) => setGTime(e.target.value)} required className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-maroon/20 bg-white" />
                    </div>
                  </div>
                  <div>
                    <label htmlFor="km-gcity" className="block text-xs font-semibold text-ink-muted mb-1">
                      {lang === "hi" ? "जन्म स्थान" : "Birth city / timezone"}
                    </label>
                    <select id="km-gcity" value={gCityIdx} onChange={(e) => setGCityIdx(Number(e.target.value))} className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-maroon/20 bg-white">
                      {CITY_COORDS.map((c, idx) => (
                        <option key={c.nameEn} value={idx}>{lang === "hi" ? c.nameHi : c.nameEn}</option>
                      ))}
                    </select>
                  </div>
                </>
              )}
            </fieldset>

            <fieldset className="p-5 rounded-2xl bg-ivory border border-maroon/12 space-y-3.5">
              <legend className={`font-bold text-xl text-maroon-deep px-1 ${lang === "hi" ? "font-dev" : "font-serif"}`}>
                {lang === "hi" ? "वधू विवरण" : "Bride Details"}
              </legend>
              <div>
                <label htmlFor="km-bname" className="block text-xs font-semibold text-ink-muted mb-1">
                  {lang === "hi" ? "वधू का नाम *" : "Bride first name *"}
                </label>
                <input id="km-bname" value={bName} onChange={(e) => setBName(e.target.value)} required className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-maroon/20 bg-white" />
              </div>
              {mode === "birth" && (
                <>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="km-bdob" className="block text-xs font-semibold text-ink-muted mb-1">
                        {lang === "hi" ? "जन्म तिथि" : "Birth date"}
                      </label>
                      <input id="km-bdob" type="date" max={new Date().toISOString().slice(0, 10)} value={bDob} onChange={(e) => setBDob(e.target.value)} required className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-maroon/20 bg-white" />
                    </div>
                    <div>
                      <label htmlFor="km-btime" className="block text-xs font-semibold text-ink-muted mb-1">
                        {lang === "hi" ? "जन्म समय" : "Birth time"}
                      </label>
                      <input id="km-btime" type="time" value={bTime} onChange={(e) => setBTime(e.target.value)} required className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-maroon/20 bg-white" />
                    </div>
                  </div>
                  <div>
                    <label htmlFor="km-bcity" className="block text-xs font-semibold text-ink-muted mb-1">
                      {lang === "hi" ? "जन्म स्थान" : "Birth city / timezone"}
                    </label>
                    <select id="km-bcity" value={bCityIdx} onChange={(e) => setBCityIdx(Number(e.target.value))} className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-maroon/20 bg-white">
                      {CITY_COORDS.map((c, idx) => (
                        <option key={c.nameEn} value={idx}>{lang === "hi" ? c.nameHi : c.nameEn}</option>
                      ))}
                    </select>
                  </div>
                </>
              )}
            </fieldset>
          </div>

          {error && (
            <p role="alert" className="text-xs font-semibold text-red-700 bg-red-50 p-3 rounded-xl">
              {error}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <button type="submit" disabled={loading} className="min-h-[48px] px-8 py-3 rounded-full bg-maroon-deep text-ivory font-bold text-sm hover:bg-maroon transition-colors shadow-sm">
              {loading
                ? lang === "hi" ? "गणना हो रही है..." : "Calculating..."
                : lang === "hi" ? "कुण्डली मिलान देखें →" : "Calculate 36-Guna Match →"}
            </button>
            <Link href="/pandit-ji" className="text-xs font-bold text-maroon-deep underline decoration-gold">
              {lang === "hi" ? "पंडित संतोष शास्त्री से व्यक्तिगत समीक्षा बुक करें →" : "Book manual Pandit Ji review →"}
            </Link>
          </div>
        </form>

        {result && (
          <section aria-live="polite" className="relative overflow-hidden bg-maroon-deep jali text-ivory rounded-3xl p-6 sm:p-8 space-y-6 shadow-lift">
            <VedicMandalaMedallion
              tone="dark"
              className="pointer-events-none select-none absolute -top-24 -right-24 w-72 h-72 opacity-[0.09]"
            />
            <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-5 border-b border-gold/25 pb-6">
              <div className="flex flex-col sm:flex-row sm:items-center gap-5">
                <CompatibilityFitArc value={result.totalScore} max={36} label="Gunas / 36" size={92} tone="dark" />
                <div>
                  <div className="text-xs uppercase tracking-widest text-gold-soft">
                    {lang === "hi" ? "अष्टकूट मिलान परिणाम" : "Ashtakoot Milan Result"}
                  </div>
                  <h2 className="font-serif text-3xl sm:text-5xl font-bold mt-1 tabular-nums">
                    {result.totalScore} / 36 {lang === "hi" ? "गुण" : "Gunas"} —{" "}
                    <span className="text-gold-soft">{lang === "hi" ? result.verdict.titleHi : result.verdict.titleEn}</span>
                  </h2>
                  <p className="text-sm text-ivory/85 mt-2 max-w-2xl leading-relaxed">
                    {lang === "hi" ? result.verdict.summaryHi : result.verdict.summaryEn}
                  </p>
                </div>
              </div>
              <div className="text-xs bg-white/10 border border-gold/35 rounded-2xl p-4 space-y-1.5 shrink-0">
                <div>
                  <strong>{lang === "hi" ? "वर:" : "Groom:"}</strong>{" "}
                  {lang === "hi" ? result.groomSummary.rashi.hi : result.groomSummary.rashi.en} ·{" "}
                  {lang === "hi" ? result.groomSummary.nakshatra.hi : result.groomSummary.nakshatra.en} ({result.groomSummary.charan})
                </div>
                <div>
                  <strong>{lang === "hi" ? "वधू:" : "Bride:"}</strong>{" "}
                  {lang === "hi" ? result.brideSummary.rashi.hi : result.brideSummary.rashi.en} ·{" "}
                  {lang === "hi" ? result.brideSummary.nakshatra.hi : result.brideSummary.nakshatra.en} ({result.brideSummary.charan})
                </div>
                <div className="text-gold-soft font-bold pt-1">
                  {result.manglikCompatible
                    ? lang === "hi" ? "✓ मांगलिक स्थिति अनुकूल है" : "✓ Manglik Placement Compatible"
                    : lang === "hi" ? "⚠ पंडित जी से मांगलिक समीक्षा कराएं" : "⚠ Pandit Manglik Review Advised"}
                </div>
              </div>
            </div>

            {mode === "birth" && (
              <div className="relative z-10 grid grid-cols-1 md:grid-cols-2 gap-4 bg-white/5 border border-gold/25 rounded-2xl p-4 sm:p-5">
                <div className="flex items-center gap-4">
                  <NorthIndianKundliSvg
                    title={gName || "Groom"}
                    lagnaIndex={result.groomSummary.lagna.index}
                    rashiIndex={result.groomSummary.rashi.index}
                    marsHouse={result.groomSummary.marsHouse}
                    className="w-36 h-36 sm:w-40 sm:h-40"
                  />
                  <div className="text-xs space-y-1">
                    <div className="font-bold text-gold-soft uppercase tracking-wider">{lang === "hi" ? "वर लग्न कुण्डली" : "Groom Lagna Chart"}</div>
                    <div className="font-serif text-base font-bold text-white">{gName}</div>
                    <div className="text-ivory/80">{lang === "hi" ? "लग्न:" : "Lagna:"} {lang === "hi" ? result.groomSummary.lagna.hi : result.groomSummary.lagna.en}</div>
                    <div className="text-ivory/80">{lang === "hi" ? "मंगल भाव:" : "Kuja House:"} {result.groomSummary.marsHouse}</div>
                  </div>
                </div>
                <div className="flex items-center gap-4">
                  <NorthIndianKundliSvg
                    title={bName || "Bride"}
                    lagnaIndex={result.brideSummary.lagna.index}
                    rashiIndex={result.brideSummary.rashi.index}
                    marsHouse={result.brideSummary.marsHouse}
                    className="w-36 h-36 sm:w-40 sm:h-40"
                  />
                  <div className="text-xs space-y-1">
                    <div className="font-bold text-gold-soft uppercase tracking-wider">{lang === "hi" ? "वधू लग्न कुण्डली" : "Bride Lagna Chart"}</div>
                    <div className="font-serif text-base font-bold text-white">{bName}</div>
                    <div className="text-ivory/80">{lang === "hi" ? "लग्न:" : "Lagna:"} {lang === "hi" ? result.brideSummary.lagna.hi : result.brideSummary.lagna.en}</div>
                    <div className="text-ivory/80">{lang === "hi" ? "मंगल भाव:" : "Kuja House:"} {result.brideSummary.marsHouse}</div>
                  </div>
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
              {result.kootas.map((k) => {
                const hiNote = KOOTA_NOTES_HI[k.key.toLowerCase()] ?? k.note;
                return (
                  <div key={k.key} className="p-4 rounded-2xl bg-white/5 border border-gold/25 flex flex-col justify-between gap-2">
                    <div>
                      <div className="text-xs text-gold-soft font-bold">{lang === "hi" ? k.labelHi : k.labelEn}</div>
                      <div className="font-serif text-2xl font-bold mt-0.5 tabular-nums">{k.score} / {k.max}</div>
                    </div>
                    <div className="h-1.5 rounded-full bg-white/15 overflow-hidden">
                      <div className="h-full bg-gold rounded-full" style={{ width: `${Math.round((k.score / k.max) * 100)}%` }} />
                    </div>
                    <div className="text-[11px] text-ivory/75">{lang === "hi" ? hiNote : k.note}</div>
                  </div>
                );
              })}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
