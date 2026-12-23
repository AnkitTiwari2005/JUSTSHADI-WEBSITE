"use client";

import React, { useEffect, useId, useMemo, useState } from "react";
import Link from "next/link";
import { motion } from "motion/react";
import { Bookmark, Calendar, CheckCircle2, HeartHandshake, Printer } from "lucide-react";
import {
  computeCompletePersonReport,
  convertVikramSamvatToGregorian,
  NAKSHATRAS,
  RASHIS,
  type AyanamsaSystem,
  type FullPersonKundliReport,
  type RahuNodeMode,
} from "@justshadi/kundli";
import { GocharAndVivahPanel } from "@/components/GocharAndVivahPanel";
import { KundliLocationField, type KundliGeoValue } from "@/components/KundliLocationField";
import { KundliPrintShell } from "@/components/KundliPrintLetterhead";
import { PlanetaryTable } from "@/components/PlanetaryTable";
import { SudarshanChakraSvg } from "@/components/SudarshanChakraSvg";
import { SampleDataNotice } from "@/components/SampleDataNotice";
import { ToolsQuickSwitch } from "@/components/ToolsQuickSwitch";
import { useLanguage } from "@/components/LanguageContext";
import { useToast } from "@/components/ToastProvider";
import { VarshphalSection } from "@/components/VarshphalSection";
import { VedicChartCard } from "@/components/VedicChartCard";
import { VedicReportTabs } from "@/components/VedicReportTabs";
import { WesternAspectsCard } from "@/components/WesternAspectsCard";

type KundliTab =
  | "charts"
  | "sudarshan"
  | "varshphal"
  | "planets"
  | "panchang"
  | "dashas"
  | "ashtakavarga"
  | "vargas"
  | "sadesati"
  | "gochar";

export function FreeKundliClient() {
  const { toast } = useToast();
  const langPillId = useId();
  const modePillId = useId();

  const { lang, setLang } = useLanguage();
  const [mode, setMode] = useState<"birth" | "nakshatra" | "name">("birth");
  const [gender, setGender] = useState<"male" | "female">("male");
  const [name, setName] = useState("Sample Chart");
  const [dob, setDob] = useState("1993-08-20");
  const [time, setTime] = useState("14:15");
  const [timeUnknown, setTimeUnknown] = useState(false);
  const [geo, setGeo] = useState<KundliGeoValue>({
    place: "New Delhi, Delhi",
    lat: 28.6139,
    lng: 77.209,
    tzOffsetHours: 5.5,
  });
  const [rashiIndex, setRashiIndex] = useState(5);
  const [nakshatraIndex, setNakshatraIndex] = useState(11);
  const [charan, setCharan] = useState(2);

  const [ayanamsa, setAyanamsa] = useState<AyanamsaSystem>("lahiri");
  const [rahuMode, setRahuMode] = useState<RahuNodeMode>("true");
  const [activeTab, setActiveTab] = useState<KundliTab>("charts");

  const [saving, setSaving] = useState(false);
  const [saveFeedback, setSaveFeedback] = useState("");
  const [savedItems, setSavedItems] = useState<
    { id: string; label: string; personPayload?: { name?: string; dob?: string; time?: string; timeUnknown?: boolean; place?: string; lat?: number; lng?: number; tz?: number } }[]
  >([]);

  const [showSamvat, setShowSamvat] = useState(false);
  const [vsYear, setVsYear] = useState(2050);
  const [vsMasa, setVsMasa] = useState(4);
  const [vsPaksha, setVsPaksha] = useState<"Shukla" | "Krishna">("Shukla");
  const [vsTithi, setVsTithi] = useState(4);

  useEffect(() => {
    fetch("/api/kundli/saved")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.ok && Array.isArray(d.items)) setSavedItems(d.items);
      })
      .catch(() => {});
  }, []);

  const computed = useMemo<{ report: FullPersonKundliReport | null; error: string }>(() => {
    try {
      const rep = computeCompletePersonReport({
        name: name.trim() || "Member",
        mode,
        dob,
        time,
        timeUnknown,
        place: geo.place,
        lat: geo.lat,
        lng: geo.lng,
        tzOffsetHours: geo.tzOffsetHours,
        rashiIndex,
        nakshatraIndex,
        charan,
        ayanamsa,
        rahuMode,
        gender,
      });
      return { report: rep, error: "" };
    } catch (e) {
      return { report: null, error: e instanceof Error ? e.message : "Invalid birth date/time" };
    }
  }, [name, mode, dob, time, timeUnknown, geo, rashiIndex, nakshatraIndex, charan, ayanamsa, rahuMode, gender]);

  async function saveToFamilyHoroscopes() {
    if (!computed.report) return;
    setSaving(true);
    setSaveFeedback("");
    try {
      const res = await fetch("/api/kundli/saved", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          label: `${name.trim() || "Horoscope"} (${computed.report.avakahada.rashiEn})`,
          personPayload: {
            name: name.trim() || "Member",
            dob,
            time: timeUnknown ? undefined : time,
            timeUnknown,
            place: geo.place,
            lat: geo.lat,
            lng: geo.lng,
            tz: geo.tzOffsetHours,
          },
          computedSummary: {
            rashiEn: computed.report.avakahada.rashiEn,
            nakshatraEn: computed.report.avakahada.nakshatraEn,
            pada: computed.report.avakahada.pada,
            lagnaEn: computed.report.lagnaSignEn,
          },
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        if (res.status === 401) {
          toast.info(lang === "hi" ? "कुंडली सहेजने के लिए कृपया लॉगिन करें।" : "Sign in first to save horoscopes to your Family Account.");
        } else {
          toast.error(json?.error || "Could not save horoscope.");
        }
      } else {
        setSaveFeedback(lang === "hi" ? "परिवार खातों में सहेजा गया!" : "Saved to My Horoscopes!");
        toast.success(lang === "hi" ? "जन्म कुंडली सहेजी गई" : "Horoscope saved cleanly to your account");
      }
    } catch {
      toast.error("Network issue saving horoscope.");
    } finally {
      setSaving(false);
    }
  }

  const report = computed.report;
  const d9Chart = report?.vargas.find((v) => v.code === "D9");
  const matchHref = report
    ? `/kundli-matching?groomName=${encodeURIComponent(name)}&groomDob=${encodeURIComponent(dob)}&groomTime=${encodeURIComponent(time)}&groomPlace=${encodeURIComponent(geo.place)}&groomLat=${geo.lat}&groomLng=${geo.lng}&groomTz=${geo.tzOffsetHours}&groomTimeUnknown=${timeUnknown}&ayanamsa=${ayanamsa}`
    : "/kundli-matching";

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-8 sm:py-10 print:py-0 print:px-0">
      <KundliPrintShell
        reportTitle={lang === "hi" ? `संपूर्ण जन्म कुंडली — ${name}` : `Complete Janam Kundli — ${name}`}
        lang={lang}
        ayanamsa={ayanamsa}
        rahuMode={rahuMode}
      >
        <div className="space-y-8 print:space-y-4">
          <div className="no-print">
            <ToolsQuickSwitch currentPath="/free-kundli" />
          </div>

          {name === "Sample Chart" && (mode !== "birth" || (dob === "1993-08-20" && time === "14:15")) && <SampleDataNotice lang={lang} />}

      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 no-print">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-gold-dark">
            {lang === "hi" ? "निःशुल्क पूर्ण वैदिक पत्री · 9 ग्रह व षोडशवर्ग" : "100% Free Full Patrika · D1 to D60, Dashas & Ashtakavarga"}
          </p>
          <h1 className="mt-1 font-serif text-3xl sm:text-4xl font-bold text-maroon tracking-tight">
            {lang === "hi" ? "निःशुल्क जन्म कुंडली एवं ग्रह विश्लेषण" : "Free Janam Kundli & Vedic Patrika"}
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-maroon/75 leading-relaxed">
            {lang === "hi"
              ? "लग्न, चंद्र व नवांश (D9) उत्तर/दक्षिण कुंडली, 9 ग्रह अंश, पंचांग व इष्टकाल, विंशोत्तरी/योगिनी/चर दशा, अष्टकवर्ग एवं साढ़ेसाती रिपोर्ट।"
              : "Instant Lagna (D1), Chandra & Navamsa (D9) North/South Indian charts, 9-planet degrees, Panchang, Vimshottari/Yogini/Chara Dashas, 337-bindu Ashtakavarga, Shani Sade Sati & Transits."}
          </p>
        </div>

        <div className="inline-flex rounded-xl border border-gold/30 bg-cream p-1 shrink-0" role="group" aria-label="Language">
          {(["en", "hi"] as const).map((l) => {
            const active = lang === l;
            return (
              <button
                key={l}
                type="button"
                onClick={() => setLang(l)}
                aria-pressed={active}
                className={`relative px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
                  active ? "text-gold-soft" : "text-maroon/75 hover:text-maroon"
                }`}
              >
                {active && (
                  <motion.span
                    layoutId={`fk-lang-${langPillId}`}
                    transition={{ type: "spring", stiffness: 380, damping: 32 }}
                    className="absolute inset-0 rounded-lg bg-maroon"
                  />
                )}
                <span className="relative z-10">{l === "en" ? "English" : "हिन्दी"}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Form Card */}
      <div className="rounded-3xl border border-gold/25 bg-cream p-5 sm:p-6 shadow-sm space-y-5 no-print">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-4 border-b border-gold/15">
          <div className="inline-flex flex-wrap rounded-xl border border-gold/25 bg-ivory p-1">
            {[
              { id: "birth" as const, en: "Birth Date, Time & City", hi: "जन्म विवरण" },
              { id: "nakshatra" as const, en: "Nakshatra & Charan", hi: "नक्षत्र व चरण" },
              { id: "name" as const, en: "By Name", hi: "नाम से" },
            ].map((item) => {
              const active = mode === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setMode(item.id)}
                  className={`relative px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors ${
                    active ? "text-gold-soft" : "text-maroon/75 hover:text-maroon"
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId={`fk-mode-${modePillId}`}
                      transition={{ type: "spring", stiffness: 380, damping: 32 }}
                      className="absolute inset-0 rounded-lg bg-maroon"
                    />
                  )}
                  <span className="relative z-10">{lang === "hi" ? item.hi : item.en}</span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs">
            {savedItems.length > 0 && (
              <select aria-label="Load a saved chart"
                defaultValue=""
                onChange={(e) => {
                  const s = savedItems.find((x) => x.id === e.target.value)?.personPayload;
                  if (!s) return;
                  if (s.name) setName(s.name);
                  if (s.dob) setDob(s.dob);
                  if (s.time) setTime(s.time);
                  setTimeUnknown(Boolean(s.timeUnknown));
                  setGeo({
                    place: s.place || geo.place,
                    lat: s.lat ?? geo.lat,
                    lng: s.lng ?? geo.lng,
                    tzOffsetHours: s.tz ?? geo.tzOffsetHours,
                  });
                }}
                className="min-h-[38px] rounded-xl border border-gold/25 bg-ivory px-2.5 py-1 text-xs font-semibold text-maroon"
              >
                <option value="">{lang === "hi" ? "सहेजी कुंडली चुनें..." : "Load saved chart..."}</option>
                {savedItems.map((it) => (
                  <option key={it.id} value={it.id}>{it.label}</option>
                ))}
              </select>
            )}

            <select aria-label="Ayanamsa"
              value={ayanamsa}
              onChange={(e) => setAyanamsa(e.target.value as AyanamsaSystem)}
              className="min-h-[38px] rounded-xl border border-gold/25 bg-ivory px-2.5 py-1 text-xs font-semibold text-maroon"
            >
              <option value="lahiri">N.C. Lahiri (Chitra)</option>
              <option value="raman">B.V. Raman</option>
            </select>

            <select aria-label="Rahu and Ketu calculation"
              value={rahuMode}
              onChange={(e) => setRahuMode(e.target.value as RahuNodeMode)}
              className="min-h-[38px] rounded-xl border border-gold/25 bg-ivory px-2.5 py-1 text-xs font-semibold text-maroon"
            >
              <option value="true">True Node</option>
              <option value="mean">Mean Node</option>
            </select>

            {mode === "birth" && (
              <button
                type="button"
                onClick={() => setShowSamvat((v) => !v)}
                className="inline-flex items-center gap-1 min-h-[38px] rounded-xl border border-gold/25 bg-ivory px-3 py-1 text-xs font-semibold text-maroon hover:bg-gold-soft/20"
              >
                <Calendar className="h-3.5 w-3.5 text-gold-dark" />
                <span>{lang === "hi" ? "संवत तिथि" : "Samvat Tithi"}</span>
              </button>
            )}
          </div>
        </div>

        {showSamvat && mode === "birth" && (
          <div className="rounded-2xl border border-gold/25 bg-ivory/80 p-3 grid grid-cols-2 sm:grid-cols-5 gap-2 items-end text-xs">
            <input aria-label="Samvat Year" type="number" value={vsYear} onChange={(e) => setVsYear(Number(e.target.value))} placeholder="Samvat Year" className="rounded-lg border border-gold/25 bg-cream px-2 py-2 tabular-nums" />
            <select aria-label="Hindu month" value={vsMasa} onChange={(e) => setVsMasa(Number(e.target.value))} className="rounded-lg border border-gold/25 bg-cream px-2 py-2">
              {["Chaitra", "Vaishakha", "Jyeshtha", "Ashadha", "Shravana", "Bhadrapada", "Ashwin", "Kartika", "Margashirsha", "Pausha", "Magha", "Phalguna"].map((m, i) => (
                <option key={m} value={i}>{m}</option>
              ))}
            </select>
            <select aria-label="Paksha (lunar fortnight)" value={vsPaksha} onChange={(e) => setVsPaksha(e.target.value as "Shukla" | "Krishna")} className="rounded-lg border border-gold/25 bg-cream px-2 py-2">
              <option value="Shukla">Shukla</option>
              <option value="Krishna">Krishna</option>
            </select>
            <input aria-label="Tithi (1 to 15)" type="number" min={1} max={15} value={vsTithi} onChange={(e) => setVsTithi(Number(e.target.value))} className="rounded-lg border border-gold/25 bg-cream px-2 py-2 tabular-nums" />
            <button
              type="button"
              onClick={() => {
                const d = convertVikramSamvatToGregorian({ vikramYear: vsYear, masaIndex: vsMasa, paksha: vsPaksha, tithiDay: vsTithi });
                setDob(d);
                toast.success(`DOB updated to ${d}`);
              }}
              className="min-h-[36px] rounded-xl bg-maroon px-3 py-2 font-semibold text-gold-soft"
            >
              {lang === "hi" ? "लागू करें" : "Apply"}
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-maroon/70 mb-1">
              {lang === "hi" ? "पूरा नाम" : "Full Name"}
            </label>
            <input aria-label={lang === "hi" ? "पूरा नाम" : "Full Name"}
              type="text"
              maxLength={80}
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full min-h-[44px] rounded-xl border border-gold/25 bg-ivory/70 px-3 py-2 text-sm text-maroon"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-maroon/70 mb-1">
              {lang === "hi" ? "लिंग (विवाह बल हेतु)" : "Gender (For Vivah Timing)"}
            </label>
            <select aria-label={lang === "hi" ? "लिंग (विवाह बल हेतु)" : "Gender (For Vivah Timing)"}
              value={gender}
              onChange={(e) => setGender(e.target.value as "male" | "female")}
              className="w-full min-h-[44px] rounded-xl border border-gold/25 bg-ivory/70 px-3 py-2 text-sm text-maroon"
            >
              <option value="male">{lang === "hi" ? "वर / पुरुष (Surya Bal)" : "Male / Groom (Surya Bal)"}</option>
              <option value="female">{lang === "hi" ? "वधू / महिला (Guru Bal)" : "Female / Bride (Guru Bal)"}</option>
            </select>
          </div>

          {mode === "birth" && (
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-maroon/70 mb-1">
                  {lang === "hi" ? "जन्म तिथि" : "Birth Date"}
                </label>
                <input aria-label={lang === "hi" ? "जन्म तिथि" : "Birth Date"}
                  type="date"
                  value={dob}
                  min="1930-01-01"
                  max="2025-12-31"
                  onChange={(e) => setDob(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-gold/25 bg-ivory/70 px-2.5 py-2 text-sm tabular-nums text-maroon"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-maroon/70 mb-1">
                  {lang === "hi" ? "समय" : "Time"}
                </label>
                <input aria-label={lang === "hi" ? "समय" : "Time"}
                  type="time"
                  disabled={timeUnknown}
                  value={time}
                  onChange={(e) => setTime(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-gold/25 bg-ivory/70 px-2.5 py-2 text-sm tabular-nums text-maroon disabled:opacity-50"
                />
              </div>
            </div>
          )}
        </div>

        {mode === "birth" && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-end">
            <KundliLocationField
              value={geo}
              dobForGhati={dob}
              lang={lang}
              onChange={setGeo}
              onTimeConverted={(hhmm) => {
                setTime(hhmm);
                setTimeUnknown(false);
              }}
            />

            <label className="inline-flex items-center gap-2 text-xs font-medium text-maroon/85 cursor-pointer pb-2">
              <input
                type="checkbox"
                checked={timeUnknown}
                onChange={(e) => setTimeUnknown(e.target.checked)}
                className="h-4 w-4 rounded accent-maroon"
              />
              <span>
                {lang === "hi"
                  ? "सटीक जन्म समय अज्ञात (केवल चंद्र राशि व नक्षत्र दिखाएं)"
                  : "Don't know exact birth time (rely on Noon Moon without strict Lagna dependency)"}
              </span>
            </label>
          </div>
        )}

        {mode === "nakshatra" && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <select aria-label="Rashi (Moon sign)" value={rashiIndex} onChange={(e) => setRashiIndex(Number(e.target.value))} className="min-h-[44px] rounded-xl border border-gold/25 bg-ivory/70 px-3 text-sm text-maroon">
              {RASHIS.map((r) => (
                <option key={r.index} value={r.index}>{lang === "hi" ? r.hi : r.en}</option>
              ))}
            </select>
            <select aria-label="Nakshatra" value={nakshatraIndex} onChange={(e) => setNakshatraIndex(Number(e.target.value))} className="min-h-[44px] rounded-xl border border-gold/25 bg-ivory/70 px-3 text-sm text-maroon">
              {NAKSHATRAS.map((n) => (
                <option key={n.index} value={n.index}>{lang === "hi" ? n.hi : n.en}</option>
              ))}
            </select>
            <select aria-label="Charan (pada)" value={charan} onChange={(e) => setCharan(Number(e.target.value))} className="min-h-[44px] rounded-xl border border-gold/25 bg-ivory/70 px-3 text-sm text-maroon">
              {[1, 2, 3, 4].map((p) => (
                <option key={p} value={p}>Pada {p}</option>
              ))}
            </select>
          </div>
        )}

        {computed.error && <p className="text-xs font-semibold text-rose-700">{computed.error}</p>}
      </div>

      {/* Report Output */}
      {report && (
        <div className="space-y-8 print:space-y-4">
          {/* Hero Summary Banner (Light-Ink A4 Safe on Print) */}
          <div className="rounded-3xl print:rounded-xl bg-maroon-deep bg-gradient-to-br from-maroon-deep via-maroon-mid to-maroon print:bg-none print:bg-[#FAF6EF] p-6 sm:p-8 print:p-4 text-cream print:text-[#2D0812] shadow-lg border border-gold/30 print:border-2 print:border-[#C8963E] print-avoid">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 print:gap-3">
              <div className="space-y-2 print:space-y-1.5">
                <p className="text-xs font-semibold uppercase tracking-widest text-gold-soft print:text-[#8C5E14]">
                  {report.dob} ({lang === "hi" ? report.panchang.weekdayHi : report.panchang.weekdayEn}) · {report.timeUnknown ? (lang === "hi" ? "समय अज्ञात" : "Time Unknown") : report.time} · {report.place}
                </p>
                <h2 className="font-serif text-3xl print:text-2xl font-bold text-white print:text-[#2D0812]">{report.name}</h2>
                <div className="flex flex-wrap gap-2 pt-1 text-xs">
                  <span className="rounded-full bg-white/10 print:bg-white print:border print:border-[#C8963E]/60 px-3 py-1 font-medium text-gold-soft print:text-[#2D0812]">
                    {lang === "hi" ? `लग्न: ${report.lagnaSignHi}` : `Lagna: ${report.lagnaSignEn}`} ({report.lagnaDms})
                  </span>
                  <span className="rounded-full bg-white/10 print:bg-white print:border print:border-[#C8963E]/60 px-3 py-1 font-medium text-ivory print:text-[#2D0812]">
                    {lang === "hi" ? `चंद्र राशि: ${report.avakahada.rashiHi}` : `Moon: ${report.avakahada.rashiEn}`}
                  </span>
                  <span className="rounded-full bg-white/10 print:bg-white print:border print:border-[#C8963E]/60 px-3 py-1 font-medium text-ivory print:text-[#2D0812]">
                    {lang === "hi" ? `${report.avakahada.nakshatraHi} (${report.avakahada.pada})` : `${report.avakahada.nakshatraEn} P-${report.avakahada.pada}`}
                  </span>
                  <span className="rounded-full bg-white/10 print:bg-white print:border print:border-[#C8963E]/60 px-3 py-1 font-medium text-ivory print:text-[#2D0812]">
                    {lang === "hi" ? report.sadeSati.currentStatusHi : report.sadeSati.currentStatusEn}
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap gap-2 shrink-0 no-print">
                <button
                  type="button"
                  disabled={saving}
                  onClick={saveToFamilyHoroscopes}
                  className="inline-flex items-center gap-2 min-h-[42px] rounded-xl border border-gold/40 bg-white/10 px-4 py-2 text-xs font-semibold text-cream hover:bg-white/20 transition-colors"
                >
                  <Bookmark className="h-4 w-4 text-gold-soft" />
                  <span>{saving ? "Saving..." : lang === "hi" ? "कुंडली सहेजें" : "Save to My Horoscopes"}</span>
                </button>
                <Link
                  href={matchHref}
                  className="inline-flex items-center gap-2 min-h-[42px] rounded-xl bg-gold-soft px-4 py-2 text-xs font-bold text-maroon-deep hover:bg-gold transition-colors"
                >
                  <HeartHandshake className="h-4 w-4" />
                  <span>{lang === "hi" ? "गुण मिलान करें →" : "Compare in 36-Guna Match →"}</span>
                </Link>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-2 min-h-[42px] rounded-xl border border-gold/30 px-4 py-2 text-xs font-semibold text-gold-soft hover:bg-white/10"
                >
                  <Printer className="h-4 w-4" />
                  <span>{lang === "hi" ? "प्रिंट / PDF" : "PDF"}</span>
                </button>
              </div>
            </div>

            {saveFeedback && (
              <p className="mt-3 text-xs font-semibold text-emerald-200 flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4" /> {saveFeedback}
              </p>
            )}

            {/* 4 Avakahada Key Strip */}
            <div className="mt-6 print:mt-3 pt-5 print:pt-3 border-t border-white/15 print:border-[#C8963E]/40 grid grid-cols-2 sm:grid-cols-4 print:grid-cols-4 gap-4 text-xs">
              <div>
                <p className="text-ivory/65 print:text-[#5C3A21]">{lang === "hi" ? "नामाक्षर" : "Lucky Syllables"}</p>
                <p className="mt-0.5 font-serif text-base font-bold text-gold-soft print:text-[#2D0812] uppercase">{report.avakahada.syllables.join(" · ")}</p>
              </div>
              <div>
                <p className="text-ivory/65 print:text-[#5C3A21]">{lang === "hi" ? "भाग्य रत्न" : "Lucky Ratna"}</p>
                <p className="mt-0.5 font-semibold text-white print:text-[#2D0812]">{lang === "hi" ? report.avakahada.luckyGemHi : report.avakahada.luckyGemEn}</p>
              </div>
              <div>
                <p className="text-ivory/65 print:text-[#5C3A21]">{lang === "hi" ? "इष्ट देव" : "Ishta Devata"}</p>
                <p className="mt-0.5 font-semibold text-white print:text-[#2D0812]">{lang === "hi" ? report.avakahada.ishtaDevataHi : report.avakahada.ishtaDevataEn}</p>
              </div>
              <div>
                <p className="text-ivory/65 print:text-[#5C3A21]">{lang === "hi" ? "मांगलिक स्थिति" : "Manglik Status"}</p>
                <p className="mt-0.5 font-semibold text-white print:text-[#2D0812]">{lang === "hi" ? report.manglik.labelHi : report.manglik.labelEn}</p>
              </div>
            </div>
          </div>

          <div className="print:hidden space-y-6">
          <VedicReportTabs
            layoutIdPrefix="fk-tabs"
            ariaLabel={lang === "hi" ? "जन्म कुंडली अनुभाग" : "Janam Kundli Sections"}
            activeId={activeTab}
            onSelect={setActiveTab}
            tabs={[
              { id: "charts", label: lang === "hi" ? "कुंडली (D1·D9)" : "Charts (D1·D9)" },
              { id: "sudarshan", label: lang === "hi" ? "सुदर्शन चक्र" : "Sudarshan" },
              { id: "varshphal", label: lang === "hi" ? "वर्षफल" : "Varshphal" },
              { id: "planets", label: lang === "hi" ? "नवग्रह व दृष्टि" : "Planets & Aspects" },
              { id: "panchang", label: lang === "hi" ? "अवकहड़ा व पंचांग" : "Panchang" },
              { id: "dashas", label: lang === "hi" ? "दशा (विंशोत्तरी)" : "Dashas" },
              { id: "ashtakavarga", label: lang === "hi" ? "अष्टकवर्ग" : "Ashtakavarga" },
              { id: "vargas", label: lang === "hi" ? "षोडशवर्ग (12)" : "12 Vargas" },
              { id: "sadesati", label: lang === "hi" ? "साढ़ेसाती व योग" : "Sade Sati & Yogas" },
              { id: "gochar", label: lang === "hi" ? "गोचर व विवाह" : "Gochar & Vivah" },
            ]}
          />

          {/* Panel 1: D1 + Chandra + D9 + Bhav Chalit */}
          {activeTab === "charts" && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
                <VedicChartCard
                  title={lang === "hi" ? "लग्न कुंडली (D1)" : "Lagna Chart (D1)"}
                  subtitle={`${lang === "hi" ? report.lagnaSignHi : report.lagnaSignEn} ${report.lagnaDms}`}
                  lagnaIndex={report.lagnaSignIndex}
                  planets={report.planets}
                  centerDateLabel={report.dob}
                  lang={lang}
                />
                <VedicChartCard
                  title={lang === "hi" ? "चंद्र कुंडली" : "Chandra Chart (Moon)"}
                  subtitle={lang === "hi" ? "चंद्र राशि को प्रथम मानकर" : "Moon sign taken as 1st house"}
                  lagnaIndex={report.avakahada.rashiIndex}
                  planets={report.planets.map((p) => ({
                    ...p,
                    house: ((p.signIndex - report.avakahada.rashiIndex + 12) % 12) + 1,
                  }))}
                  showAsc={false}
                  centerDateLabel={report.dob}
                  lang={lang}
                />
                {d9Chart && (
                  <VedicChartCard
                    title={lang === "hi" ? "नवांश कुंडली (D9)" : "Navamsa Chart (D9)"}
                    subtitle={lang === "hi" ? "विवाह व धर्म बल" : "Marriage, spouse & dharma"}
                    lagnaIndex={d9Chart.lagnaSignIndex}
                    planets={report.planets.map((p, idx) => {
                      const d9Sign = d9Chart.planetSignIndices[idx]!;
                      return {
                        ...p,
                        signIndex: d9Sign,
                        house: ((d9Sign - d9Chart.lagnaSignIndex + 12) % 12) + 1,
                      };
                    })}
                    centerDateLabel="Navamsa D9"
                    lang={lang}
                  />
                )}
              </div>

              {/* Bhav Chalit Shifted Note */}
              <div className="rounded-3xl border border-gold/25 bg-cream p-5 space-y-2">
                <h3 className="font-serif text-lg font-bold text-maroon">
                  {lang === "hi" ? "भाव चलित विश्लेषण (Equal / Midheaven)" : "Bhav Chalit (House Cusps & Shifted Planets)"}
                </h3>
                <p className="text-xs text-maroon/75">
                  MC: <strong className="tabular-nums">{report.chalit.mcDms}</strong> ·{" "}
                  {report.chalit.shiftedPlanets.length > 0
                    ? report.chalit.shiftedPlanets
                        .map((sp) => `${lang === "hi" ? sp.nameHi : sp.nameEn}: House ${sp.rashiHouse} → ${sp.chalitHouse}`)
                        .join(" · ")
                    : lang === "hi"
                    ? "सभी ग्रह अपनी राशि कुंडली के भाव में ही स्थित हैं।"
                    : "All 9 planets remain in their D1 Rashi house cusps."}
                </p>
              </div>
            </div>
          )}

          {/* Panel: Sudarshan Chakra */}
          {activeTab === "sudarshan" && (
            <SudarshanChakraSvg
              report={report.sudarshan}
              timeUnknown={report.timeUnknown}
              lang={lang}
            />
          )}

          {/* Panel: Tajika Annual Varshphal */}
          {activeTab === "varshphal" && (
            <VarshphalSection
              mode={mode}
              dob={dob}
              time={time}
              timeUnknown={timeUnknown}
              lat={geo.lat}
              lng={geo.lng}
              tzOffsetHours={geo.tzOffsetHours}
              ayanamsa={ayanamsa}
              rahuMode={rahuMode}
              lang={lang}
              onSwitchToBirthMode={() => setMode("birth")}
            />
          )}

          {/* Panel 2: 9 Planets + Western Aspects */}
          {activeTab === "planets" && (
            <div className="space-y-6">
              <PlanetaryTable
                caption={`${report.name} Sidereal Planetary Table`}
                planets={report.planets}
                lagnaSignEn={report.lagnaSignEn}
                lagnaSignHi={report.lagnaSignHi}
                lagnaDms={report.lagnaDms}
                lang={lang}
              />
              <WesternAspectsCard aspects={report.westernAspects} lang={lang} />
            </div>
          )}

          {/* Panel 3: Avakahada & Panchang */}
          {activeTab === "panchang" && (
            <div className="space-y-6">
              <div>
                <h3 className="font-serif text-xl font-bold text-maroon mb-3">
                  {lang === "hi" ? "अवकहड़ा चक्र" : "Avakahada Chakra"}
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                  {[
                    [lang === "hi" ? "चंद्र राशि व स्वामी" : "Moon Sign & Lord", `${lang === "hi" ? report.avakahada.rashiHi : report.avakahada.rashiEn} (${report.avakahada.rashiLordEn})`],
                    [lang === "hi" ? "नक्षत्र व पद" : "Nakshatra & Pada", `${lang === "hi" ? report.avakahada.nakshatraHi : report.avakahada.nakshatraEn} · P-${report.avakahada.pada}`],
                    [lang === "hi" ? "नक्षत्र स्वामी" : "Nakshatra Lord", report.avakahada.nakshatraLord],
                    [lang === "hi" ? "वर्ण / वश्य" : "Varna / Vashya", `${lang === "hi" ? report.avakahada.varnaHi : report.avakahada.varnaEn} · ${lang === "hi" ? report.avakahada.vashyaHi : report.avakahada.vashyaEn}`],
                    [lang === "hi" ? "गण / नाड़ी / योनि" : "Gana / Nadi / Yoni", `${report.avakahada.ganaEn} · ${report.avakahada.nadiEn} · ${report.avakahada.yoniEn}`],
                    [lang === "hi" ? "तत्व / पाया" : "Tatva / Paya", `${lang === "hi" ? report.avakahada.tatvaHi : report.avakahada.tatvaEn} · ${lang === "hi" ? report.avakahada.payaHi : report.avakahada.payaEn}`],
                    [lang === "hi" ? "रज्जु" : "Rajju", lang === "hi" ? report.avakahada.rajjuHi : report.avakahada.rajjuEn],
                    [lang === "hi" ? "नामाक्षर" : "Name Letters", report.avakahada.syllables.join(", ").toUpperCase()],
                  ].map(([k, v]) => (
                    <div key={k} className="rounded-2xl border border-gold/20 bg-cream p-3.5">
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-maroon/70">{k}</p>
                      <p className="mt-1 text-sm font-bold text-maroon">{v}</p>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <h3 className="font-serif text-xl font-bold text-maroon mb-3">
                  {lang === "hi" ? "जन्म समय पंचांग व इष्टकाल" : "Birth Panchang & Ishtakaal"}
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                  {[
                    [lang === "hi" ? "वार" : "Weekday", lang === "hi" ? report.panchang.weekdayHi : report.panchang.weekdayEn],
                    [lang === "hi" ? "पक्ष एवं तिथि" : "Paksha & Tithi", `${lang === "hi" ? report.panchang.pakshaHi : report.panchang.pakshaEn} ${lang === "hi" ? report.panchang.tithiNameHi : report.panchang.tithiNameEn}`],
                    [lang === "hi" ? "नित्य योग" : "Nitya Yoga", lang === "hi" ? report.panchang.yogaNameHi : report.panchang.yogaNameEn],
                    [lang === "hi" ? "करण" : "Karana", lang === "hi" ? report.panchang.karanaNameHi : report.panchang.karanaNameEn],
                    [lang === "hi" ? "सूर्योदय / सूर्यास्त" : "Sunrise / Sunset", `${report.panchang.sunrise} · ${report.panchang.sunset}`],
                    [lang === "hi" ? "इष्टकाल (घटी-पल-विपल)" : "Ishtakaal", `${report.panchang.ishtakaal.ghati}g ${report.panchang.ishtakaal.pal}p ${report.panchang.ishtakaal.vipal}v`],
                    [lang === "hi" ? "चंद्र मास" : "Lunar Masa", `${lang === "hi" ? report.panchang.masaAmantaHi : report.panchang.masaAmantaEn} / ${lang === "hi" ? report.panchang.masaPurnimantaHi : report.panchang.masaPurnimantaEn}`],
                    [lang === "hi" ? "विक्रम / शक संवत" : "Samvat Years", `VS ${report.panchang.vikramSamvat} · Shaka ${report.panchang.shakaSamvat}`],
                  ].map(([k, v]) => (
                    <div key={k} className="rounded-2xl border border-gold/20 bg-cream p-3.5">
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-maroon/70">{k}</p>
                      <p className="mt-1 text-sm font-bold text-maroon tabular-nums">{v}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Panel 4: Vimshottari, Yogini & Chara Dashas */}
          {activeTab === "dashas" && (
            <div className="space-y-6">
              <div className="rounded-3xl border border-gold/25 bg-cream p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-serif text-xl font-bold text-maroon">
                    {lang === "hi" ? "विंशोत्तरी महादशा (120 वर्ष)" : "Vimshottari Mahadasha (120-Year Cycle)"}
                  </h3>
                  <span className="rounded-full bg-ivory border border-gold/25 px-3 py-1 text-xs font-semibold text-maroon tabular-nums">
                    Balance at birth: {report.vimshottari.balanceLord} ({report.vimshottari.balanceYears}y {report.vimshottari.balanceMonths}m {report.vimshottari.balanceDays}d)
                  </span>
                </div>

                <div className="space-y-2">
                  {report.vimshottari.periods.map((md) => (
                    <details
                      key={md.lord}
                      open={md.isCurrent}
                      className={`rounded-2xl border transition-colors ${
                        md.isCurrent ? "border-maroon bg-ivory/90" : "border-gold/20 bg-ivory/40"
                      }`}
                    >
                      <summary className="cursor-pointer list-none px-4 py-3 flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <span className="font-serif text-base font-bold text-maroon">{md.lord}</span>
                          <span className="text-xs text-maroon/70 tabular-nums">({md.years} yrs)</span>
                          {md.isCurrent && (
                            <span className="rounded-full bg-maroon px-2 py-0.5 text-[10px] font-bold text-gold-soft uppercase">
                              Running
                            </span>
                          )}
                        </div>
                        <span className="text-xs font-mono text-maroon/75 tabular-nums">
                          {md.startDate} – {md.endDate}
                        </span>
                      </summary>
                      <div className="px-4 pb-4 pt-2 border-t border-gold/15 grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                        {md.antardashas.map((ad) => (
                          <div
                            key={ad.lord}
                            className={`rounded-xl border px-3 py-2 flex items-center justify-between ${
                              ad.isCurrent ? "border-maroon bg-maroon text-gold-soft font-semibold" : "border-gold/20 bg-cream text-maroon/80"
                            }`}
                          >
                            <span>{md.lord}/{ad.lord}</span>
                            <span className="font-mono text-[10px] tabular-nums">{ad.startDate} – {ad.endDate}</span>
                          </div>
                        ))}
                      </div>
                    </details>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                <div className="rounded-3xl border border-gold/25 bg-cream p-5 space-y-3">
                  <h3 className="font-serif text-lg font-bold text-maroon">
                    {lang === "hi" ? "योगिनी दशा (36 वर्ष)" : "Yogini Dasha (36-Year Cycle)"}
                  </h3>
                  <div className="space-y-1.5 text-xs">
                    {report.yogini.periods.slice(0, 8).map((y, idx) => (
                      <div key={idx} className={`flex items-center justify-between rounded-xl px-3 py-2 border ${y.isCurrent ? "border-maroon bg-ivory font-bold text-maroon" : "border-gold/15 text-maroon/80"}`}>
                        <span>{y.yogini} ({y.lord})</span>
                        <span className="font-mono tabular-nums">{y.startDate} – {y.endDate}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="rounded-3xl border border-gold/25 bg-cream p-5 space-y-3">
                  <h3 className="font-serif text-lg font-bold text-maroon">
                    {lang === "hi" ? "जैमिनी चर दशा" : "Jaimini Chara Dasha"}
                  </h3>
                  <p className="text-[11px] text-maroon/70">{lang === "hi" ? report.charaDasha.directionHi : report.charaDasha.directionEn}</p>
                  <div className="space-y-1.5 text-xs">
                    {report.charaDasha.periods.map((c, idx) => (
                      <div key={idx} className={`flex items-center justify-between rounded-xl px-3 py-2 border ${c.isCurrent ? "border-maroon bg-ivory font-bold text-maroon" : "border-gold/15 text-maroon/80"}`}>
                        <span>{lang === "hi" ? c.signHi : c.signEn} ({c.lord}, {c.years}y)</span>
                        <span className="font-mono tabular-nums">{c.startDate} – {c.endDate}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Panel 5: Ashtakavarga & Panchadha Graha Maitri */}
          {activeTab === "ashtakavarga" && (
            <div className="space-y-6">
              <div className="rounded-3xl border border-gold/25 bg-cream p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-serif text-xl font-bold text-maroon">
                    {lang === "hi" ? "अष्टकवर्ग एवं सर्वाष्टकवर्ग (337 बिंदु)" : "Bhinnashtakavarga & Sarvashtakavarga"}
                  </h3>
                  <span className="text-xs font-bold text-maroon tabular-nums">
                    Grand Total: {report.ashtakavarga.grandTotal} Bindus
                  </span>
                </div>
                <div tabIndex={0} role="region" aria-label="Ashtakavarga Grid" className="overflow-x-auto">
                  <table className="w-full min-w-[600px] text-center text-xs border-separate border-spacing-0">
                    <thead>
                      <tr className="bg-ivory text-maroon/70">
                        <th className="text-left px-3 py-2.5">Planet</th>
                        {RASHIS.map((r) => (
                          <th key={r.index} className="px-2 py-2.5">{r.en.slice(0, 3)}</th>
                        ))}
                        <th className="px-3 py-2.5">Total</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gold/15">
                      {report.ashtakavarga.bav.map((row) => (
                        <tr key={row.planet}>
                          <th scope="row" className="text-left px-3 py-2 font-bold text-maroon">{row.planet}</th>
                          {row.points.map((pt, sIdx) => (
                            <td key={sIdx} className={`px-2 py-2 tabular-nums ${pt >= 5 ? "font-bold text-emerald-800 bg-emerald-50/70" : pt <= 2 ? "text-rose-700" : "text-maroon/80"}`}>
                              {pt}
                            </td>
                          ))}
                          <td className="px-3 py-2 font-bold text-maroon tabular-nums">{row.total}</td>
                        </tr>
                      ))}
                      <tr className="bg-ivory font-bold text-maroon">
                        <th scope="row" className="text-left px-3 py-2.5">Sarvashtakavarga</th>
                        {report.ashtakavarga.savTotals.map((tot, i) => (
                          <td key={i} className={`px-2 py-2.5 tabular-nums ${tot >= 30 ? "text-emerald-800" : ""}`}>{tot}</td>
                        ))}
                        <td className="px-3 py-2.5 tabular-nums">{report.ashtakavarga.grandTotal}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="rounded-3xl border border-gold/25 bg-cream p-5 space-y-3">
                <h3 className="font-serif text-xl font-bold text-maroon">
                  {lang === "hi" ? "पंचधा ग्रह मैत्री चक्र" : "Panchadha Graha Maitri (Compound Friendship)"}
                </h3>
                <div tabIndex={0} role="region" aria-label="Graha Maitri Table" className="overflow-x-auto">
                  <table className="w-full min-w-[540px] text-center text-xs">
                    <thead>
                      <tr className="bg-ivory text-maroon/70">
                        <th className="text-left px-3 py-2">Planet</th>
                        {report.grahaMaitri.planets.map((p) => (
                          <th key={p} className="px-2 py-2">{p}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gold/15">
                      {report.grahaMaitri.compoundMatrix.map((row) => (
                        <tr key={row.planet}>
                          <th scope="row" className="text-left px-3 py-2 font-bold text-maroon">{row.planet}</th>
                          {row.relations.map((rel, i) => (
                            <td key={i} className={`px-2 py-2 font-medium ${rel.includes("Mitra") ? "text-emerald-800" : rel.includes("Shatru") ? "text-rose-700" : "text-maroon/75"}`}>
                              {rel}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* Panel 6: 12 Shodashvarga */}
          {activeTab === "vargas" && (
            <div className="rounded-3xl border border-gold/25 bg-cream p-5 space-y-3">
              <h3 className="font-serif text-xl font-bold text-maroon">
                {lang === "hi" ? "षोडशवर्ग तालिका (D1 से D60)" : "Shodashvarga Divisional Table (D1 – D60)"}
              </h3>
              <div tabIndex={0} role="region" aria-label="Divisional Charts" className="overflow-x-auto">
                <table className="w-full min-w-[700px] text-left text-xs">
                  <thead>
                    <tr className="bg-ivory text-maroon/70">
                      <th className="px-3 py-2.5">{lang === "hi" ? "ग्रह / लग्न" : "Body"}</th>
                      {report.vargas.map((v) => (
                        <th key={v.code} className="px-2.5 py-2.5">{v.code}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gold/15">
                    <tr>
                      <th scope="row" className="px-3 py-2 font-bold text-maroon">Lagna</th>
                      {report.vargas.map((v) => (
                        <td key={v.code} className="px-2.5 py-2 font-medium text-maroon/85">
                          {RASHIS[v.lagnaSignIndex]!.en.split(" ")[0]}
                        </td>
                      ))}
                    </tr>
                    {report.planets.map((pl, pIdx) => (
                      <tr key={pl.key}>
                        <th scope="row" className="px-3 py-2 font-bold text-maroon">
                          {lang === "hi" ? pl.nameHi : pl.nameEn}
                        </th>
                        {report.vargas.map((v) => (
                          <td key={v.code} className="px-2.5 py-2 text-maroon/80">
                            {RASHIS[v.planetSignIndices[pIdx]!]!.en.split(" ")[0]}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Panel 7: Sade Sati, Yogas & Predictions */}
          {activeTab === "sadesati" && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {report.predictions.map((pr, idx) => (
                  <div key={idx} className="rounded-3xl border border-gold/25 bg-cream p-5 space-y-2">
                    <h3 className="font-serif text-lg font-bold text-maroon">{lang === "hi" ? pr.titleHi : pr.titleEn}</h3>
                    <p className="text-xs text-maroon/80 leading-relaxed">{lang === "hi" ? pr.textHi : pr.textEn}</p>
                  </div>
                ))}
              </div>

              <div>
                <h3 className="font-serif text-xl font-bold text-maroon mb-3">
                  {lang === "hi" ? "कुंडली में प्रमुख योग" : "Classical Vedic Yogas Detected"}
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {report.yogas.map((y, idx) => (
                    <div key={idx} className={`rounded-2xl border p-4 ${y.present && y.category === "benefic" ? "border-emerald-200 bg-emerald-50/50" : y.present ? "border-amber-300 bg-amber-50/60" : "border-gold/20 bg-cream"}`}>
                      <div className="flex items-center justify-between gap-2">
                        <h4 className="font-serif text-base font-bold text-maroon">{lang === "hi" ? y.nameHi : y.nameEn}</h4>
                        <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${y.present ? "bg-maroon text-gold-soft" : "bg-ivory text-maroon/70"}`}>
                          {y.present ? "Active" : "Absent"}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-maroon/75">{lang === "hi" ? y.summaryHi : y.summaryEn}</p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-3xl border border-gold/25 bg-cream p-5 space-y-4">
                <h3 className="font-serif text-xl font-bold text-maroon">
                  {lang === "hi" ? "जीवन भर शनि साढ़ेसाती व ढैय्या काल" : "Lifetime Shani Sade Sati & Dhaiya Cycles"}
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {report.sadeSati.cycles.map((c) => (
                    <div key={c.cycleNumber} className={`rounded-2xl border p-4 space-y-2 ${c.isCurrent ? "border-maroon bg-ivory" : "border-gold/20 bg-ivory/40"}`}>
                      <p className="font-bold text-sm text-maroon">Cycle {c.cycleNumber}: {c.startDate} – {c.endDate}</p>
                      <div className="space-y-1 text-xs text-maroon/80">
                        {c.phases.map((ph, idx) => (
                          <div key={idx} className={ph.isCurrent ? "font-bold text-maroon" : ""}>
                            {lang === "hi" ? ph.phaseHi : ph.phaseEn} ({lang === "hi" ? ph.signHi : ph.signEn}): <span className="font-mono text-[10px] tabular-nums">{ph.startDate}–{ph.endDate}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Panel 8: Gochar & Vivah Timing */}
          {activeTab === "gochar" && (
            <GocharAndVivahPanel
              mode="single"
              primaryPerson={report}
              vivahWindows={report.vivahWindows}
              lang={lang}
            />
          )}
          </div>

          {/* Dedicated Complete 3-Page Heirloom A4 Janampatri Print Booklet */}
          <div className="hidden print:block space-y-4">
            {/* Page 1: 3-Across D1 / Moon / D9 Charts + Bhav Chalit + Avakahada & Panchang */}
            <div className="print:grid print:grid-cols-3 print:gap-3 print-avoid">
              <VedicChartCard
                title={lang === "hi" ? "लग्न कुंडली (D1)" : "Lagna Chart (D1)"}
                subtitle={`${lang === "hi" ? report.lagnaSignHi : report.lagnaSignEn} ${report.lagnaDms}`}
                lagnaIndex={report.lagnaSignIndex}
                planets={report.planets}
                centerDateLabel={report.dob}
                lang={lang}
              />
              <VedicChartCard
                title={lang === "hi" ? "चंद्र कुंडली" : "Chandra Chart (Moon)"}
                subtitle={lang === "hi" ? "चंद्र राशि लग्न" : "Moon sign as 1st house"}
                lagnaIndex={report.avakahada.rashiIndex}
                planets={report.planets.map((p) => ({
                  ...p,
                  house: ((p.signIndex - report.avakahada.rashiIndex + 12) % 12) + 1,
                }))}
                showAsc={false}
                centerDateLabel={report.dob}
                lang={lang}
              />
              {d9Chart && (
                <VedicChartCard
                  title={lang === "hi" ? "नवांश कुंडली (D9)" : "Navamsa Chart (D9)"}
                  subtitle={lang === "hi" ? "विवाह व धर्म बल" : "Marriage & dharma"}
                  lagnaIndex={d9Chart.lagnaSignIndex}
                  planets={report.planets.map((p, idx) => {
                    const d9Sign = d9Chart.planetSignIndices[idx]!;
                    return {
                      ...p,
                      signIndex: d9Sign,
                      house: ((d9Sign - d9Chart.lagnaSignIndex + 12) % 12) + 1,
                    };
                  })}
                  centerDateLabel="Navamsa D9"
                  lang={lang}
                />
              )}
            </div>

            <div className="rounded-xl border border-[#C8963E]/55 bg-[#FAF6EF] p-3 print-avoid space-y-2 text-[10px]">
              <div className="flex items-center justify-between border-b border-[#C8963E]/35 pb-1">
                <strong className="font-serif text-xs text-[#2D0812]">
                  {lang === "hi" ? "अवकहड़ा चक्र एवं जन्म पंचांग" : "Avakahada Chakra & Birth Panchang Ledger"}
                </strong>
                <span className="text-[#5C3A21] font-mono">
                  MC {report.chalit.mcDms} · {lang === "hi" ? "इष्टकाल" : "Ishtakaal"} {report.panchang.ishtakaal.ghati}g {report.panchang.ishtakaal.pal}p
                </span>
              </div>
              <div className="grid grid-cols-4 gap-2">
                {[
                  [lang === "hi" ? "चंद्र राशि" : "Moon Sign", `${lang === "hi" ? report.avakahada.rashiHi : report.avakahada.rashiEn} (${report.avakahada.rashiLordEn})`],
                  [lang === "hi" ? "नक्षत्र / पद" : "Nakshatra", `${lang === "hi" ? report.avakahada.nakshatraHi : report.avakahada.nakshatraEn} · P-${report.avakahada.pada}`],
                  [lang === "hi" ? "वर्ण / वश्य" : "Varna / Vashya", `${report.avakahada.varnaEn} · ${report.avakahada.vashyaEn}`],
                  [lang === "hi" ? "गण / नाड़ी" : "Gana / Nadi", `${report.avakahada.ganaEn} · ${report.avakahada.nadiEn}`],
                  [lang === "hi" ? "योनि / रज्जु" : "Yoni / Rajju", `${report.avakahada.yoniEn} · ${report.avakahada.rajjuEn}`],
                  [lang === "hi" ? "पक्ष एवं तिथि" : "Paksha / Tithi", `${report.panchang.pakshaEn} ${report.panchang.tithiNameEn}`],
                  [lang === "hi" ? "सूर्योदय / अस्त" : "Sunrise / Set", `${report.panchang.sunrise} · ${report.panchang.sunset}`],
                  [lang === "hi" ? "संवत" : "Samvat", `VS ${report.panchang.vikramSamvat} · Shaka ${report.panchang.shakaSamvat}`],
                ].map(([k, v]) => (
                  <div key={String(k)} className="rounded-lg bg-white border border-[#E5D8C0] px-2 py-1.5">
                    <div className="text-[8.5px] uppercase tracking-wider text-[#5C3A21]">{k}</div>
                    <div className="font-bold text-[#2D0812] truncate">{v}</div>
                  </div>
                ))}
              </div>
            </div>

            {/* Page 2: Complete 9-Planet Degrees + Top Western Aspects + Classical Yogas & Manglik */}
            <div className="print-break-before space-y-4">
              <div className="print-avoid">
                <PlanetaryTable
                  caption={`${report.name} Sidereal Planetary Positions (Graha Spashta)`}
                  planets={report.planets}
                  lagnaSignEn={report.lagnaSignEn}
                  lagnaSignHi={report.lagnaSignHi}
                  lagnaDms={report.lagnaDms}
                  lang={lang}
                />
              </div>

              <div className="grid grid-cols-2 gap-3 print-avoid">
                <div className="rounded-xl border border-[#C8963E]/55 bg-white p-3 space-y-1.5">
                  <h3 className="font-serif text-sm font-bold text-[#2D0812] border-b border-[#E5D8C0] pb-1">
                    {lang === "hi" ? "सक्रिय वैदिक योग एवं मंगल विचार" : "Active Yogas & Kuja Dosha Summary"}
                  </h3>
                  <p className="text-[10px] font-semibold text-[#8B1D24]">
                    {lang === "hi" ? report.manglik.labelHi : report.manglik.labelEn} —{" "}
                    <span className="font-normal text-[#5C3A21]">{lang === "hi" ? report.manglik.summaryHi : report.manglik.summaryEn}</span>
                  </p>
                  <div className="grid grid-cols-1 gap-1 pt-1 text-[10px]">
                    {report.yogas.filter((y) => y.present).slice(0, 5).map((y, idx) => (
                      <div key={idx} className="rounded bg-[#FAF6EF] px-2 py-1 border border-[#E5D8C0]">
                        <strong className="text-[#2D0812]">{lang === "hi" ? y.nameHi : y.nameEn}:</strong>{" "}
                        <span className="text-[#5C3A21]">{lang === "hi" ? y.summaryHi : y.summaryEn}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="rounded-xl border border-[#C8963E]/55 bg-white p-3 space-y-1.5">
                  <h3 className="font-serif text-sm font-bold text-[#2D0812] border-b border-[#E5D8C0] pb-1">
                    {lang === "hi" ? "प्रमुख ग्रह दृष्टि व भाव चलित" : "Major Planetary Aspects & Bhav Chalit"}
                  </h3>
                  <p className="text-[10px] text-[#5C3A21]">
                    {report.chalit.shiftedPlanets.length > 0
                      ? report.chalit.shiftedPlanets.map((sp) => `${sp.nameEn}: H${sp.rashiHouse}→H${sp.chalitHouse}`).join(" · ")
                      : lang === "hi" ? "सभी ग्रह अपनी राशि भाव में स्थित हैं।" : "All planets stay in their D1 Rashi house cusps."}
                  </p>
                  <div className="grid grid-cols-1 gap-1 pt-1 text-[10px]">
                    {report.westernAspects.slice(0, 5).map((a, idx) => (
                      <div key={idx} className="flex items-center justify-between rounded bg-[#FAF6EF] px-2 py-1 border border-[#E5D8C0]">
                        <span className="font-semibold text-[#2D0812]">
                          {lang === "hi" ? a.planet1Hi : a.planet1} {a.symbol} {lang === "hi" ? a.planet2Hi : a.planet2} ({lang === "hi" ? a.nameHi.split(" ")[0] : a.nameEn.split(" ")[0]})
                        </span>
                        <span className="font-mono text-[#5C3A21] tabular-nums">{a.orbText}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* Page 3: Sudarshan Chakra Top Row + Dashas & Ashtakavarga Side-by-Side Bottom Row */}
            <div className="print-break-before space-y-3">
              <div className="rounded-xl border border-[#C8963E]/55 bg-white p-3 print-avoid">
                <SudarshanChakraSvg report={report.sudarshan} timeUnknown={report.timeUnknown} lang={lang} />
              </div>

              <div className="grid grid-cols-12 gap-3 items-start print-avoid">
                <div className="col-span-6 rounded-xl border border-[#C8963E]/55 bg-white p-3 space-y-1.5">
                  <h3 className="font-serif text-sm font-bold text-[#2D0812] border-b border-[#E5D8C0] pb-1">
                    {lang === "hi" ? "विंशोत्तरी महादशा (120 वर्ष)" : "Vimshottari Mahadasha (120 Yrs)"}
                  </h3>
                  <div className="grid grid-cols-1 gap-1 text-[9.5px]">
                    {report.vimshottari.periods.map((md) => (
                      <div
                        key={md.lord}
                        className={`flex items-center justify-between px-2 py-0.5 rounded border ${
                          md.isCurrent ? "bg-[#FAF6EF] border-[#8B1D24] font-bold text-[#2D0812]" : "border-[#E5D8C0] text-[#5C3A21]"
                        }`}
                      >
                        <span>{md.lord} ({md.years}y){md.isCurrent ? " ★" : ""}</span>
                        <span className="font-mono tabular-nums">{md.startDate} – {md.endDate}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="col-span-6 rounded-xl border border-[#C8963E]/55 bg-[#FAF6EF] p-3 space-y-2 text-[10px]">
                  <div className="flex justify-between font-bold text-[#2D0812] border-b border-[#C8963E]/35 pb-1">
                    <span>{lang === "hi" ? "अष्टकवर्ग व साढ़ेसाती" : "Ashtakavarga & Shani Sade Sati"}</span>
                    <span className="tabular-nums">{report.ashtakavarga.grandTotal} Bindus</span>
                  </div>
                  <p className="text-[#5C3A21] leading-relaxed">
                    <strong>SAV Sign Totals:</strong>{" "}
                    {RASHIS.map((r, i) => `${r.en.slice(0, 3)}:${report.ashtakavarga.savTotals[i]}`).join(" · ")}
                  </p>
                  <p className="text-[#2D0812] font-semibold">
                    {lang === "hi" ? report.sadeSati.currentStatusHi : report.sadeSati.currentStatusEn}
                  </p>
                  {report.vivahWindows.filter((w) => w.verdict === "shubh").slice(0, 3).length > 0 && (
                    <p className="text-emerald-900 font-medium leading-relaxed">
                      <strong>Upcoming Shubh Vivah:</strong>{" "}
                      {report.vivahWindows
                        .filter((w) => w.verdict === "shubh")
                        .slice(0, 3)
                        .map((w) => `${w.startDate} – ${w.endDate}`)
                        .join(" | ")}
                    </p>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
        </div>
      </KundliPrintShell>
    </div>
  );
}
