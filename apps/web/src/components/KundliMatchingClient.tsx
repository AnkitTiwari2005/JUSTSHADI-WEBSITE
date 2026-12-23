"use client";

import React, { useEffect, useId, useMemo, useState } from "react";
import { motion } from "motion/react";
import {
  ArrowLeftRight,
  Calendar,
  CheckCircle2,
  Heart,
  Printer,
  Share2,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import {
  calculateCompleteMatchReport,
  convertVikramSamvatToGregorian,
  NAKSHATRAS,
  RASHIS,
  type AyanamsaSystem,
  type ExtendedKundliInput,
  type FullKundliMatchReport,
  type RahuNodeMode,
} from "@justshadi/kundli";
import { CompatibilityFitArc } from "@/components/BespokeSvgElements";
import { GocharAndVivahPanel } from "@/components/GocharAndVivahPanel";
import { KundliLocationField, type KundliGeoValue } from "@/components/KundliLocationField";
import { KundliPrintShell } from "@/components/KundliPrintLetterhead";
import { PlanetaryTable } from "@/components/PlanetaryTable";
import { useLanguage } from "@/components/LanguageContext";
import { PanditSlotBooking } from "@/components/PanditSlotBooking";
import { useToast } from "@/components/ToastProvider";
import { SampleDataNotice } from "@/components/SampleDataNotice";
import { ToolsQuickSwitch } from "@/components/ToolsQuickSwitch";
import { VedicChartCard } from "@/components/VedicChartCard";
import { VedicReportTabs } from "@/components/VedicReportTabs";

type MatchTab = "guna" | "porutham" | "charts" | "dosha" | "gochar";

interface PersonFormState {
  name: string;
  dob: string;
  time: string;
  timeUnknown: boolean;
  geo: KundliGeoValue;
  rashiIndex: number;
  nakshatraIndex: number;
  charan: number;
}

interface SavedKundliRecord {
  id: string;
  label: string;
  personPayload?: {
    name?: string;
    dob?: string;
    time?: string;
    timeUnknown?: boolean;
    place?: string;
    lat?: number;
    lng?: number;
    tz?: number;
  };
}

const DEFAULT_GROOM: PersonFormState = {
  name: "Sample Groom",
  dob: "1993-08-20",
  time: "14:15",
  timeUnknown: false,
  geo: { place: "New Delhi, Delhi", lat: 28.6139, lng: 77.209, tzOffsetHours: 5.5 },
  rashiIndex: 5,
  nakshatraIndex: 11,
  charan: 2,
};

const DEFAULT_BRIDE: PersonFormState = {
  name: "Sample Bride",
  dob: "1995-05-15",
  time: "10:30",
  timeUnknown: false,
  geo: { place: "New Delhi, Delhi", lat: 28.6139, lng: 77.209, tzOffsetHours: 5.5 },
  rashiIndex: 7,
  nakshatraIndex: 16,
  charan: 3,
};

function toEngineInput(
  s: PersonFormState,
  mode: "birth" | "nakshatra" | "name",
  ayanamsa: AyanamsaSystem,
  rahuMode: RahuNodeMode,
  gender: "male" | "female"
): ExtendedKundliInput {
  return {
    name: s.name.trim() || (gender === "male" ? "Groom" : "Bride"),
    mode,
    dob: s.dob,
    time: s.time,
    timeUnknown: s.timeUnknown,
    place: s.geo.place,
    lat: s.geo.lat,
    lng: s.geo.lng,
    tzOffsetHours: s.geo.tzOffsetHours,
    rashiIndex: s.rashiIndex,
    nakshatraIndex: s.nakshatraIndex,
    charan: s.charan,
    ayanamsa,
    rahuMode,
    gender,
  };
}

export function KundliMatchingClient() {
  const { toast } = useToast();
  const modePillId = useId();
  const langPillId = useId();

  const { lang, setLang } = useLanguage();
  const [mode, setMode] = useState<"birth" | "nakshatra" | "name">("birth");
  const [ayanamsa, setAyanamsa] = useState<AyanamsaSystem>("lahiri");
  const [rahuMode, setRahuMode] = useState<RahuNodeMode>("true");

  const [groom, setGroom] = useState<PersonFormState>(DEFAULT_GROOM);
  const [bride, setBride] = useState<PersonFormState>(DEFAULT_BRIDE);

  const [activeTab, setActiveTab] = useState<MatchTab>("guna");
  const [planetViewWho, setPlanetViewWho] = useState<"groom" | "bride">("groom");
  const [savedCharts, setSavedCharts] = useState<SavedKundliRecord[]>([]);
  const [formError, setFormError] = useState("");

  // Optional Vikram Samvat Lookup widget
  const [showSamvatHelper, setShowSamvatHelper] = useState(false);
  const [samvatTarget, setSamvatTarget] = useState<"groom" | "bride">("groom");
  const [vsYear, setVsYear] = useState(2052);
  const [vsMasa, setVsMasa] = useState(1);
  const [vsPaksha, setVsPaksha] = useState<"Shukla" | "Krishna">("Shukla");
  const [vsTithi, setVsTithi] = useState(5);

  // Sync URL query params if arriving from /free-kundli "Match This Chart"
  useEffect(() => {
    const sp = new URLSearchParams(window.location.search);
    const gDob = sp.get("groomDob");
    if (gDob && /^\d{4}-\d{2}-\d{2}$/.test(gDob)) {
      setGroom((prev) => ({
        ...prev,
        name: sp.get("groomName") || prev.name,
        dob: gDob,
        time: sp.get("groomTime") || prev.time,
        timeUnknown: sp.get("groomTimeUnknown") === "true",
        geo: {
          place: sp.get("groomPlace") || prev.geo.place,
          lat: Number(sp.get("groomLat")) || prev.geo.lat,
          lng: Number(sp.get("groomLng")) || prev.geo.lng,
          tzOffsetHours: Number(sp.get("groomTz")) || prev.geo.tzOffsetHours,
        },
      }));
    }
    const ay = sp.get("ayanamsa");
    if (ay === "lahiri" || ay === "raman") setAyanamsa(ay);

    // Fetch saved member horoscopes quietly if logged in
    fetch("/api/kundli/saved")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.ok && Array.isArray(d.items)) setSavedCharts(d.items);
      })
      .catch(() => {});
  }, []);

  function applySavedChart(target: "groom" | "bride", id: string) {
    const found = savedCharts.find((x) => x.id === id);
    const p = found?.personPayload;
    if (!p) return;
    const setter = target === "groom" ? setGroom : setBride;
    setter((prev) => ({
      ...prev,
      name: p.name || found.label || prev.name,
      dob: p.dob || prev.dob,
      time: p.time || prev.time,
      timeUnknown: Boolean(p.timeUnknown),
      geo: {
        place: p.place || prev.geo.place,
        lat: p.lat ?? prev.geo.lat,
        lng: p.lng ?? prev.geo.lng,
        tzOffsetHours: p.tz ?? prev.geo.tzOffsetHours,
      },
    }));
    toast.success(lang === "hi" ? "सहेजी गई कुंडली भरी गई" : `Loaded "${found.label}" into ${target}`);
  }

  function applySamvatDate() {
    const greg = convertVikramSamvatToGregorian({
      vikramYear: Number(vsYear) || 2052,
      masaIndex: vsMasa,
      paksha: vsPaksha,
      tithiDay: vsTithi,
    });
    const setter = samvatTarget === "groom" ? setGroom : setBride;
    setter((prev) => ({ ...prev, dob: greg }));
    toast.success(
      lang === "hi"
        ? `अनुमानित अंग्रेज़ी तिथि लागू: ${greg}`
        : `Mapped Vikram Samvat date to ${greg} for ${samvatTarget}`
    );
  }

  function swapCouple() {
    setGroom(bride);
    setBride(groom);
  }

  const computation = useMemo<{
    report: FullKundliMatchReport | null;
    error: string;
  }>(() => {
    try {
      const r = calculateCompleteMatchReport(
        toEngineInput(groom, mode, ayanamsa, rahuMode, "male"),
        toEngineInput(bride, mode, ayanamsa, rahuMode, "female"),
        lang
      );
      return { report: r, error: "" };
    } catch (err) {
      return { report: null, error: err instanceof Error ? err.message : "Invalid birth input" };
    }
  }, [groom, bride, mode, ayanamsa, rahuMode, lang]);

  useEffect(() => {
    setFormError(computation.error);
  }, [computation.error]);

  async function handleShare() {
    if (!computation.report) return;
    const r = computation.report;
    const { baseMatch, porutham } = r;
    const manglikLine = r.doshaCards[2]!.cancelled
      ? lang === "hi" ? "मांगलिक संतुलन अनुकूल (परिहार सहित)" : "Manglik Compatible / Balanced"
      : lang === "hi" ? "मांगलिक समीक्षा अनुशंसित" : "Manglik Review Suggested";
    const summaryText =
      lang === "hi"
        ? [
            `॥ शुभ विवाह · *JustShadi कुंडली मिलान रिपोर्ट* ॥`,
            "",
            `*वर:* ${groom.name} | *वधू:* ${bride.name}`,
            `• *अष्टकूट स्कोर:* ${baseMatch.totalScore} / 36 गुण (${baseMatch.verdict.titleHi})`,
            `• *दक्षिण पोरुथम:* ${porutham.score} / 10 (${porutham.verdictHi})`,
            `• *मांगलिक स्थिति:* ${manglikLine}`,
            "",
            `निःशुल्क पूर्ण रिपोर्ट, चार्ट एवं विवाह मुहूर्त देखें:`,
            `https://justshadi.in/kundli-matching`,
          ].join("\n")
        : [
            `॥ शुभ विवाह · *JustShadi Kundli Milan Summary* ॥`,
            "",
            `*Groom:* ${groom.name} | *Bride:* ${bride.name}`,
            `• *Ashtakoot Score:* ${baseMatch.totalScore} / 36 Gunas (${baseMatch.verdict.titleEn})`,
            `• *10-Porutham Check:* ${porutham.score} / 10 (${porutham.verdictEn})`,
            `• *Manglik Balance:* ${manglikLine}`,
            "",
            `Inspect full North/South Lagna charts, Dashas & 24-month Vivah Muhurat:`,
            `https://justshadi.in/kundli-matching`,
          ].join("\n");
    try {
      if (navigator.share) {
        await navigator.share({ title: "JustShadi Kundli Milan", text: summaryText, url: window.location.href });
      } else {
        await navigator.clipboard.writeText(summaryText);
        toast.success(lang === "hi" ? "विस्तृत मिलान सारांश कॉपी हो गया!" : "Formatted family compatibility summary copied!");
      }
    } catch {
      // ignore user share dismiss
    }
  }

  const report = computation.report;

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-8 sm:py-10 print:py-0 print:px-0">
      <KundliPrintShell
        reportTitle={
          lang === "hi"
            ? `अष्टकूट व पोरुथम गुण मिलान — ${groom.name} एवं ${bride.name}`
            : `Ashtakoot & Porutham Milan Report — ${groom.name} & ${bride.name}`
        }
        lang={lang}
        ayanamsa={ayanamsa}
        rahuMode={rahuMode}
      >
        <div className="space-y-8 print:space-y-4">
          <div className="no-print">
            <ToolsQuickSwitch currentPath="/kundli-matching" />
          </div>

      {[{ person: groom, sample: DEFAULT_GROOM }, { person: bride, sample: DEFAULT_BRIDE }].some(
        ({ person, sample }) => person.name === sample.name && (mode !== "birth" || (person.dob === sample.dob && person.time === sample.time))
      ) && <SampleDataNotice lang={lang} />}

      {/* Editorial Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 no-print">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-gold-dark">
            {lang === "hi" ? "निःशुल्क पूर्ण वैदिक विश्लेषण · कोई लॉगिन नहीं" : "100% Unlocked Vedic Jyotish · Zero Blurred Gates"}
          </p>
          <h1 className="mt-1 font-serif text-3xl sm:text-4xl font-bold text-maroon tracking-tight">
            {lang === "hi" ? "36-गुण अष्टकूट एवं 10 पोरुथम मिलान" : "36-Guna Ashtakoot & 10-Porutham Milan"}
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-maroon/75 leading-relaxed">
            {lang === "hi"
              ? "निरयण लाहिड़ी व बी.वी. रमण अयनांश, नाड़ी/भकूट परिहार, मांगलिक संतुलन, 9 ग्रह कुंडली चक्र, गोचर व 24-माह विवाह मुहूर्त पूरी तरह निःशुल्क।"
              : "Sidereal Lahiri & B.V. Raman calculations with 8-Koota Gunas, 10-Porutham, full 9-planet North/South charts, Nadi & Manglik remedies, and 24-month Vivah timing."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div className="inline-flex rounded-xl border border-gold/30 bg-cream p-1" role="group" aria-label="Language">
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
                      layoutId={`km-lang-${langPillId}`}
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
      </div>

      {/* Mode & Calculation Settings Toolbar */}
      <div className="rounded-3xl border border-gold/25 bg-cream p-5 sm:p-6 shadow-sm space-y-5 no-print">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-gold/15">
          {/* 3 Matching Modes */}
          <div className="inline-flex flex-wrap rounded-xl border border-gold/25 bg-ivory p-1" role="group" aria-label="Matching Input Mode">
            {[
              { id: "birth" as const, en: "Birth Date, Time & City", hi: "जन्म विवरण (सटीक)" },
              { id: "nakshatra" as const, en: "Nakshatra & Charan", hi: "नक्षत्र व चरण" },
              { id: "name" as const, en: "By Name", hi: "नाम के अनुसार" },
            ].map((item) => {
              const active = mode === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setMode(item.id)}
                  aria-pressed={active}
                  className={`relative px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors ${
                    active ? "text-gold-soft" : "text-maroon/75 hover:text-maroon"
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId={`km-mode-${modePillId}`}
                      transition={{ type: "spring", stiffness: 380, damping: 32 }}
                      className="absolute inset-0 rounded-lg bg-maroon"
                    />
                  )}
                  <span className="relative z-10">{lang === "hi" ? item.hi : item.en}</span>
                </button>
              );
            })}
          </div>

          {/* Ayanamsa & Rahu Options */}
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <label className="inline-flex items-center gap-1.5 font-medium text-maroon/80">
              <span>{lang === "hi" ? "अयनांश:" : "Ayanamsa:"}</span>
              <select
                value={ayanamsa}
                onChange={(e) => setAyanamsa(e.target.value as AyanamsaSystem)}
                className="min-h-[38px] rounded-xl border border-gold/25 bg-ivory px-2.5 py-1 text-xs font-semibold text-maroon"
              >
                <option value="lahiri">N.C. Lahiri (Chitra)</option>
                <option value="raman">B.V. Raman</option>
              </select>
            </label>

            <label className="inline-flex items-center gap-1.5 font-medium text-maroon/80">
              <span>{lang === "hi" ? "राहु-केतु:" : "Nodes:"}</span>
              <select
                value={rahuMode}
                onChange={(e) => setRahuMode(e.target.value as RahuNodeMode)}
                className="min-h-[38px] rounded-xl border border-gold/25 bg-ivory px-2.5 py-1 text-xs font-semibold text-maroon"
              >
                <option value="true">True Node</option>
                <option value="mean">Mean Node</option>
              </select>
            </label>

            {mode === "birth" && (
              <button
                type="button"
                onClick={() => setShowSamvatHelper((v) => !v)}
                className="inline-flex items-center gap-1.5 min-h-[38px] rounded-xl border border-gold/30 bg-ivory px-3 py-1 text-xs font-semibold text-maroon hover:bg-gold-soft/20"
              >
                <Calendar className="h-3.5 w-3.5 text-gold-dark" />
                <span>{lang === "hi" ? "विक्रम संवत तिथि खोजें" : "Vikram Samvat Tithi"}</span>
              </button>
            )}
          </div>
        </div>

        {/* Collapsible Vikram Samvat Converter */}
        {showSamvatHelper && mode === "birth" && (
          <div className="rounded-2xl border border-gold/25 bg-ivory/80 p-4 space-y-3 text-xs">
            <p className="font-semibold text-maroon">
              {lang === "hi"
                ? "हिन्दू पंचांग (संवत / मास / पक्ष / तिथि) से अंग्रेज़ी जन्मतिथि निकालें:"
                : "Convert Hindu Vikram Samvat Tithi to Gregorian DOB:"}
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-6 gap-2 items-end">
              <div>
                <label className="block text-[10px] uppercase text-maroon/70">{lang === "hi" ? "किसके लिए" : "Apply To"}</label>
                <select aria-label={lang === "hi" ? "किसके लिए" : "Apply To"}
                  value={samvatTarget}
                  onChange={(e) => setSamvatTarget(e.target.value as "groom" | "bride")}
                  className="w-full rounded-lg border border-gold/25 bg-cream px-2 py-2"
                >
                  <option value="groom">{lang === "hi" ? "वर (Groom)" : "Groom"}</option>
                  <option value="bride">{lang === "hi" ? "वधू (Bride)" : "Bride"}</option>
                </select>
              </div>
              <div>
                <label className="block text-[10px] uppercase text-maroon/70">{lang === "hi" ? "संवत वर्ष" : "Samvat Year"}</label>
                <input aria-label={lang === "hi" ? "संवत वर्ष" : "Samvat Year"}
                  type="number"
                  value={vsYear}
                  onChange={(e) => setVsYear(Number(e.target.value))}
                  className="w-full rounded-lg border border-gold/25 bg-cream px-2 py-2 tabular-nums"
                />
              </div>
              <div>
                <label className="block text-[10px] uppercase text-maroon/70">{lang === "hi" ? "मास" : "Masa"}</label>
                <select aria-label={lang === "hi" ? "मास" : "Masa"}
                  value={vsMasa}
                  onChange={(e) => setVsMasa(Number(e.target.value))}
                  className="w-full rounded-lg border border-gold/25 bg-cream px-2 py-2"
                >
                  {["Chaitra", "Vaishakha", "Jyeshtha", "Ashadha", "Shravana", "Bhadrapada", "Ashwin", "Kartika", "Margashirsha", "Pausha", "Magha", "Phalguna"].map((m, i) => (
                    <option key={m} value={i}>{m}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[10px] uppercase text-maroon/70">{lang === "hi" ? "पक्ष" : "Paksha"}</label>
                <select aria-label={lang === "hi" ? "पक्ष" : "Paksha"}
                  value={vsPaksha}
                  onChange={(e) => setVsPaksha(e.target.value as "Shukla" | "Krishna")}
                  className="w-full rounded-lg border border-gold/25 bg-cream px-2 py-2"
                >
                  <option value="Shukla">Shukla</option>
                  <option value="Krishna">Krishna</option>
                </select>
              </div>
              <div>
                <label className="block text-[10px] uppercase text-maroon/70">{lang === "hi" ? "तिथि (1-15)" : "Tithi (1-15)"}</label>
                <input aria-label={lang === "hi" ? "तिथि (1-15)" : "Tithi (1-15)"}
                  type="number"
                  min={1}
                  max={15}
                  value={vsTithi}
                  onChange={(e) => setVsTithi(Number(e.target.value))}
                  className="w-full rounded-lg border border-gold/25 bg-cream px-2 py-2 tabular-nums"
                />
              </div>
              <button
                type="button"
                onClick={applySamvatDate}
                className="min-h-[36px] rounded-xl bg-maroon px-3 py-2 font-semibold text-gold-soft hover:bg-maroon-deep"
              >
                {lang === "hi" ? "तिथि निकालें" : "Convert"}
              </button>
            </div>
          </div>
        )}

        {/* Dual Partner Inputs */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 relative">
          {(["groom", "bride"] as const).map((side) => {
            const state = side === "groom" ? groom : bride;
            const setState = side === "groom" ? setGroom : setBride;
            const heading =
              side === "groom"
                ? lang === "hi" ? "वर विवरण (Boy / Groom)" : "Groom Details"
                : lang === "hi" ? "वधू विवरण (Girl / Bride)" : "Bride Details";

            return (
              <div key={side} className="rounded-2xl border border-gold/20 bg-ivory/60 p-4 sm:p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="font-serif text-lg font-bold text-maroon">{heading}</h2>
                  {savedCharts.length > 0 && (
                    <select aria-label="Load a saved chart"
                      defaultValue=""
                      onChange={(e) => {
                        if (e.target.value) applySavedChart(side, e.target.value);
                      }}
                      className="rounded-lg border border-gold/25 bg-cream px-2.5 py-1 text-[11px] font-medium text-maroon"
                    >
                      <option value="">
                        {lang === "hi" ? "सहेजी कुंडली चुनें..." : "Load saved chart..."}
                      </option>
                      {savedCharts.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-maroon/70 mb-1">
                    {lang === "hi" ? "पूरा नाम" : "Full Name"}
                  </label>
                  <input aria-label={lang === "hi" ? "पूरा नाम" : "Full Name"}
                    type="text"
                    maxLength={80}
                    value={state.name}
                    onChange={(e) => setState({ ...state, name: e.target.value })}
                    className="w-full min-h-[44px] rounded-xl border border-gold/25 bg-cream px-3 py-2 text-sm text-maroon"
                  />
                </div>

                {mode === "birth" && (
                  <>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold uppercase tracking-wider text-maroon/70 mb-1">
                          {lang === "hi" ? "जन्म तिथि" : "Birth Date"}
                        </label>
                        <input aria-label={lang === "hi" ? "जन्म तिथि" : "Birth Date"}
                          type="date"
                          value={state.dob}
                          min="1930-01-01"
                          max="2025-12-31"
                          onChange={(e) => setState({ ...state, dob: e.target.value })}
                          className="w-full min-h-[44px] rounded-xl border border-gold/25 bg-cream px-3 py-2 text-sm text-maroon tabular-nums"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold uppercase tracking-wider text-maroon/70 mb-1">
                          {lang === "hi" ? "जन्म समय" : "Birth Time"}
                        </label>
                        <input aria-label={lang === "hi" ? "जन्म समय" : "Birth Time"}
                          type="time"
                          disabled={state.timeUnknown}
                          value={state.time}
                          onChange={(e) => setState({ ...state, time: e.target.value })}
                          className="w-full min-h-[44px] rounded-xl border border-gold/25 bg-cream px-3 py-2 text-sm text-maroon tabular-nums disabled:opacity-50"
                        />
                      </div>
                    </div>

                    <label className="inline-flex items-center gap-2 text-xs font-medium text-maroon/80 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={state.timeUnknown}
                        onChange={(e) => setState({ ...state, timeUnknown: e.target.checked })}
                        className="h-4 w-4 rounded accent-maroon"
                      />
                      <span>
                        {lang === "hi"
                          ? "सटीक जन्म समय ज्ञात नहीं है (12:00 PM अनुमानित चंद्र मानें)"
                          : "I don't know exact birth time (compute Moon Nakshatra without Lagna shift)"}
                      </span>
                    </label>

                    <KundliLocationField
                      value={state.geo}
                      dobForGhati={state.dob}
                      lang={lang}
                      onChange={(geo) => setState({ ...state, geo })}
                      onTimeConverted={(hhmm) =>
                        setState({ ...state, time: hhmm, timeUnknown: false })
                      }
                    />
                  </>
                )}

                {mode === "nakshatra" && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-xs font-semibold uppercase tracking-wider text-maroon/70 mb-1">
                        {lang === "hi" ? "राशि" : "Rashi"}
                      </label>
                      <select aria-label={lang === "hi" ? "राशि" : "Rashi"}
                        value={state.rashiIndex}
                        onChange={(e) => setState({ ...state, rashiIndex: Number(e.target.value) })}
                        className="w-full min-h-[44px] rounded-xl border border-gold/25 bg-cream px-2.5 py-2 text-xs font-medium text-maroon"
                      >
                        {RASHIS.map((r) => (
                          <option key={r.index} value={r.index}>
                            {lang === "hi" ? r.hi : r.en}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold uppercase tracking-wider text-maroon/70 mb-1">
                        {lang === "hi" ? "नक्षत्र" : "Nakshatra"}
                      </label>
                      <select aria-label={lang === "hi" ? "नक्षत्र" : "Nakshatra"}
                        value={state.nakshatraIndex}
                        onChange={(e) => setState({ ...state, nakshatraIndex: Number(e.target.value) })}
                        className="w-full min-h-[44px] rounded-xl border border-gold/25 bg-cream px-2.5 py-2 text-xs font-medium text-maroon"
                      >
                        {NAKSHATRAS.map((n) => (
                          <option key={n.index} value={n.index}>
                            {lang === "hi" ? n.hi : n.en}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold uppercase tracking-wider text-maroon/70 mb-1">
                        {lang === "hi" ? "चरण" : "Charan"}
                      </label>
                      <select aria-label={lang === "hi" ? "चरण" : "Charan"}
                        value={state.charan}
                        onChange={(e) => setState({ ...state, charan: Number(e.target.value) })}
                        className="w-full min-h-[44px] rounded-xl border border-gold/25 bg-cream px-2.5 py-2 text-xs font-medium text-maroon"
                      >
                        {[1, 2, 3, 4].map((p) => (
                          <option key={p} value={p}>
                            Pada {p}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                )}

                {mode === "name" && (
                  <p className="text-xs text-maroon/70 rounded-xl bg-cream/80 border border-gold/15 p-3">
                    {lang === "hi"
                      ? "नाम के प्रथम अक्षर (नामाक्षर ध्वनि विज्ञान) के आधार पर नक्षत्र एवं चंद्र राशि की गणना की जा रही है।"
                      : "Deriving lunar Nakshatra & Rashi automatically from traditional Sanskrit phonetic syllable rules (Naam-Rashi)."}
                  </p>
                )}
              </div>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={swapCouple}
              className="inline-flex items-center gap-1.5 min-h-[40px] rounded-xl border border-gold/30 bg-ivory px-3.5 py-2 text-xs font-semibold text-maroon hover:bg-gold-soft/20"
            >
              <ArrowLeftRight className="h-3.5 w-3.5" />
              <span>{lang === "hi" ? "वर-वधू बदलें" : "Swap Groom & Bride"}</span>
            </button>
          </div>
          {formError && <p className="text-xs font-semibold text-rose-700">{formError}</p>}
        </div>
      </div>

      {/* Main Compatibility Report Output */}
      {report && (
        <div className="space-y-8 print:space-y-4">
          {/* Hero Summary Banner (Light-Ink A4 Safe on Print) */}
          <div className="rounded-3xl print:rounded-xl bg-maroon-deep bg-gradient-to-br from-maroon-deep via-maroon-mid to-maroon print:bg-none print:bg-[#FAF6EF] p-6 sm:p-8 print:p-4 text-cream print:text-[#2D0812] shadow-lg border border-gold/30 print:border-2 print:border-[#C8963E] print-avoid">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 print:gap-4">
              <div className="flex flex-col sm:flex-row items-start sm:items-center gap-6 print:gap-4">
                <CompatibilityFitArc
                  value={report.baseMatch.totalScore}
                  max={36}
                  label="/ 36"
                  size={112}
                  tone="dark"
                />
                <div className="space-y-2 print:space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs font-semibold uppercase tracking-widest text-gold-soft print:text-[#8C5E14]">
                    <span>{report.groom.name}</span>
                    <Heart className="h-3.5 w-3.5 fill-gold-soft print:fill-[#8B1D24] text-gold-soft print:text-[#8B1D24]" />
                    <span>{report.bride.name}</span>
                  </div>
                  <h2 className="font-serif text-2xl sm:text-3xl print:text-2xl font-bold text-white print:text-[#2D0812]">
                    {lang === "hi" ? report.baseMatch.verdict.titleHi : report.baseMatch.verdict.titleEn}
                  </h2>
                  <p className="max-w-xl text-sm print:text-xs text-ivory/85 print:text-[#5C3A21] leading-relaxed">
                    {lang === "hi" ? report.baseMatch.verdict.summaryHi : report.baseMatch.verdict.summaryEn}
                  </p>
                  <div className="flex flex-wrap gap-2 pt-1">
                    <span className="inline-flex items-center gap-1 rounded-full bg-white/10 print:bg-white print:border print:border-[#C8963E]/60 px-3 py-1 text-xs font-medium text-gold-soft print:text-[#2D0812]">
                      {report.porutham.criticalOk ? <ShieldCheck className="h-3.5 w-3.5" /> : <ShieldAlert className="h-3.5 w-3.5" />}
                      {lang === "hi" ? `पोरुथम ${report.porutham.score}/10` : `Porutham ${report.porutham.score}/10`}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-white/10 print:bg-white print:border print:border-[#C8963E]/60 px-3 py-1 text-xs font-medium text-ivory print:text-[#2D0812]">
                      {report.doshaCards[2]!.cancelled
                        ? lang === "hi" ? "मांगलिक अनुकूल" : "Manglik Compatible"
                        : lang === "hi" ? "मांगलिक समीक्षा योग्य" : "Review Manglik"}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-white/10 print:bg-white print:border print:border-[#C8963E]/60 px-3 py-1 text-xs font-medium text-ivory print:text-[#2D0812]">
                      {ayanamsa === "raman" ? "B.V. Raman" : "N.C. Lahiri"}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap lg:flex-col gap-2 shrink-0 no-print">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center justify-center gap-2 min-h-[42px] rounded-xl bg-gold-soft px-4 py-2 text-xs font-bold text-maroon-deep hover:bg-gold transition-colors"
                >
                  <Printer className="h-4 w-4" />
                  <span>{lang === "hi" ? "रिपोर्ट प्रिंट / PDF" : "Print / Save PDF"}</span>
                </button>
                <button
                  type="button"
                  onClick={handleShare}
                  className="inline-flex items-center justify-center gap-2 min-h-[42px] rounded-xl border border-gold/40 bg-white/10 px-4 py-2 text-xs font-semibold text-cream hover:bg-white/20 transition-colors"
                >
                  <Share2 className="h-4 w-4" />
                  <span>{lang === "hi" ? "साझा करें" : "Share Summary"}</span>
                </button>
                <a
                  href="#km-pandit-slot"
                  className="inline-flex items-center justify-center gap-2 min-h-[40px] rounded-xl border border-gold/30 px-4 py-2 text-xs font-semibold text-gold-soft hover:bg-white/10 transition-colors"
                >
                  <span>{lang === "hi" ? "पंडित जी से सलाह →" : "Consult Pandit Ji →"}</span>
                </a>
              </div>
            </div>

            {/* 4 Strength Pillar Bars */}
            <div className="mt-6 print:mt-3 pt-5 print:pt-3 border-t border-white/15 print:border-[#C8963E]/40 grid grid-cols-2 lg:grid-cols-4 print:grid-cols-4 gap-4 text-xs">
              {[
                { labelEn: "Love & Romance", labelHi: "प्रेम एवं आकर्षण", val: report.baseMatch.strengths.loveRomancePct },
                { labelEn: "Mind & Understanding", labelHi: "वैचारिक तालमेल", val: report.baseMatch.strengths.mindCommunicationPct },
                { labelEn: "Temperament Pace", labelHi: "स्वभाव सामंजस्य", val: report.baseMatch.strengths.temperamentPct },
                { labelEn: "Health & Lineage", labelHi: "स्वास्थ्य एवं वंश", val: report.baseMatch.strengths.healthFamilyPct },
              ].map((st) => (
                <div key={st.labelEn} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-ivory/80 print:text-[#5C3A21]">{lang === "hi" ? st.labelHi : st.labelEn}</span>
                    <span className="font-bold text-gold-soft print:text-[#2D0812] tabular-nums">{st.val}%</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-white/15 print:bg-[#E5D8C0] overflow-hidden">
                    <div className="h-full rounded-full bg-gold-soft print:bg-[#8B1D24] transition-all duration-500" style={{ width: `${st.val}%` }} />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="print:hidden space-y-6">
          {/* Interactive Tabbed Report Navigation */}
          <VedicReportTabs
            layoutIdPrefix="km-tabs"
            ariaLabel={lang === "hi" ? "कुंडली मिलान अनुभाग" : "Kundli Matching Report Sections"}
            activeId={activeTab}
            onSelect={setActiveTab}
            tabs={[
              { id: "guna", label: lang === "hi" ? "अष्टकूट गुण मिलान" : "Guna Milan", badge: `${report.baseMatch.totalScore}/36` },
              { id: "porutham", label: lang === "hi" ? "10 पोरुथम (दक्षिण)" : "10 Porutham (South)", badge: `${report.porutham.score}/10` },
              { id: "charts", label: lang === "hi" ? "कुंडली व नवग्रह" : "Charts & 9 Planets" },
              { id: "dosha", label: lang === "hi" ? "दोष व मुफ्त उपाय" : "Manglik, Dosha & Remedies" },
              { id: "gochar", label: lang === "hi" ? "गोचर व विवाह मुहूर्त" : "Gochar & Vivah Timing" },
            ]}
          />

          {/* Tab Panel 1: 8-Koota Ashtakoot */}
          {activeTab === "guna" && (
            <div className="space-y-6">
              <div tabIndex={0} role="region" aria-label="Ashtakoot Guna Milan" className="overflow-x-auto rounded-3xl border border-gold/25 bg-cream">
                <table className="w-full min-w-[600px] border-separate border-spacing-0 text-left text-xs">
                  <thead>
                    <tr className="bg-ivory text-[11px] uppercase tracking-wider text-maroon/70">
                      <th className="px-4 py-3.5 font-semibold border-b border-gold/20">{lang === "hi" ? "कूट" : "Koota"}</th>
                      <th className="px-4 py-3.5 font-semibold border-b border-gold/20">{lang === "hi" ? "विवरण" : "Traditional Focus"}</th>
                      <th className="px-4 py-3.5 font-semibold border-b border-gold/20">{lang === "hi" ? "प्राप्तांक" : "Score"}</th>
                      <th className="px-4 py-3.5 font-semibold border-b border-gold/20">{lang === "hi" ? "बल" : "Strength"}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gold/15">
                    {report.baseMatch.kootas.map((k) => {
                      const pct = Math.round((k.score / k.max) * 100);
                      return (
                        <tr key={k.key} className="hover:bg-ivory/50">
                          <th scope="row" className="px-4 py-3 font-bold text-maroon text-sm">
                            {lang === "hi" ? k.labelHi : k.labelEn}
                          </th>
                          <td className="px-4 py-3 text-maroon/80 max-w-md">{lang === "hi" ? k.noteHi ?? k.note : k.note}</td>
                          <td className="px-4 py-3 font-serif text-base font-bold text-maroon tabular-nums whitespace-nowrap">
                            {k.score} <span className="text-xs font-normal text-maroon/70">/ {k.max}</span>
                          </td>
                          <td className="px-4 py-3 w-40">
                            <div className="h-2 rounded-full bg-ivory overflow-hidden border border-gold/20">
                              <div
                                className={`h-full rounded-full ${pct >= 65 ? "bg-emerald-700" : pct >= 35 ? "bg-gold-dark" : "bg-rose-600"}`}
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                  <tfoot>
                    <tr className="bg-ivory/90 font-bold text-maroon">
                      <td colSpan={2} className="px-4 py-3.5 text-sm">{lang === "hi" ? "कुल अष्टकूट योग" : "Aggregate Ashtakoot Score"}</td>
                      <td className="px-4 py-3.5 font-serif text-lg tabular-nums">{report.baseMatch.totalScore} / 36</td>
                      <td className="px-4 py-3.5 text-xs uppercase tracking-wider">{Math.round((report.baseMatch.totalScore / 36) * 100)}% Fit</td>
                    </tr>
                  </tfoot>
                </table>
              </div>

              {/* Qualitative Strengths & Watch-outs */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div className="rounded-3xl border border-emerald-200 bg-emerald-50/60 p-5 space-y-3">
                  <h3 className="font-serif text-lg font-bold text-emerald-950">
                    {lang === "hi" ? "मजबूत पक्ष (Strengths)" : "Strong Foundations"}
                  </h3>
                  <ul className="space-y-2.5 text-xs text-emerald-950/85">
                    {(lang === "hi" ? report.strengthsNarrativeHi : report.strengthsNarrativeEn).map((item, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700 mt-0.5" />
                        <span>
                          <strong className="font-semibold">{item.title}: </strong>
                          {item.body}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="rounded-3xl border border-amber-200 bg-amber-50/50 p-5 space-y-3">
                  <h3 className="font-serif text-lg font-bold text-amber-950">
                    {lang === "hi" ? "परिवार संग विचारणीय बिंदु" : "Topics for Thoughtful Discussion"}
                  </h3>
                  {(lang === "hi" ? report.watchoutsNarrativeHi : report.watchoutsNarrativeEn).length > 0 ? (
                    <ul className="space-y-2.5 text-xs text-amber-950/85">
                      {(lang === "hi" ? report.watchoutsNarrativeHi : report.watchoutsNarrativeEn).map((item, idx) => (
                        <li key={idx} className="flex items-start gap-2">
                          <ShieldAlert className="h-4 w-4 shrink-0 text-amber-700 mt-0.5" />
                          <span>
                            <strong className="font-semibold">{item.title}: </strong>
                            {item.body}
                          </span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-xs text-emerald-900 font-medium">
                      {lang === "hi" ? "किसी भी कूट में गंभीर न्यूनता नहीं पाई गई।" : "Balanced scoring across all 8 Kootas — no critical friction areas flagged."}
                    </p>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Tab Panel 2: 10 Porutham (South Indian) */}
          {activeTab === "porutham" && (
            <div className="space-y-5">
              <div className={`rounded-2xl border p-4 ${report.porutham.criticalOk ? "border-emerald-200 bg-emerald-50/70" : "border-amber-200 bg-amber-50/70"}`}>
                <h3 className="font-serif text-lg font-bold text-maroon">
                  {lang === "hi"
                    ? `${report.porutham.score} / 10 पोरुथम अनुकूल · ${report.porutham.verdictHi}`
                    : `${report.porutham.score} / 10 Poruthams Match · ${report.porutham.verdictEn}`}
                </h3>
                <p className="mt-1 text-xs text-maroon/75">
                  {lang === "hi"
                    ? "तमिलनाडु, केरल, कर्नाटक एवं आंध्र परंपरा में रज्जु एवं वेधै पोरुथम को अत्यंत प्रमुख माना जाता है।"
                    : "Used across Tamil Nadu, Kerala, Karnataka & Telugu families. Rajju and Vedhai are marked Essential."}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                {report.porutham.items.map((item) => (
                  <div
                    key={item.key}
                    className={`rounded-2xl border p-4 space-y-1.5 ${
                      item.ok
                        ? "border-emerald-200 bg-cream"
                        : item.critical
                        ? "border-rose-300 bg-rose-50/70"
                        : "border-amber-200 bg-amber-50/40"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className={`text-xs font-bold ${item.ok ? "text-emerald-800" : item.critical ? "text-rose-800" : "text-amber-800"}`}>
                        {item.ok ? "✓ Match" : item.critical ? "✕ Essential" : "• Neutral"}
                      </span>
                      {item.critical && (
                        <span className="rounded bg-maroon/10 px-1.5 py-0.5 text-[9px] font-bold uppercase text-maroon">Key</span>
                      )}
                    </div>
                    <h4 className="font-serif text-sm font-bold text-maroon">
                      {lang === "hi" ? item.nameHi : item.nameEn}
                    </h4>
                    <p className="text-[11px] text-maroon/75 leading-relaxed">
                      {lang === "hi" ? item.summaryHi : item.summaryEn}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Tab Panel 3: North/South Charts & 9 Planets */}
          {activeTab === "charts" && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <VedicChartCard
                  title={`${report.groom.name} — Lagna D1`}
                  subtitle={`${lang === "hi" ? report.groom.lagnaSignHi : report.groom.lagnaSignEn} Lagna · ${lang === "hi" ? report.groom.avakahada.rashiHi : report.groom.avakahada.rashiEn} Moon`}
                  lagnaIndex={report.groom.lagnaSignIndex}
                  planets={report.groom.planets}
                  centerDateLabel={report.groom.dob}
                  lang={lang}
                />
                <VedicChartCard
                  title={`${report.bride.name} — Lagna D1`}
                  subtitle={`${lang === "hi" ? report.bride.lagnaSignHi : report.bride.lagnaSignEn} Lagna · ${lang === "hi" ? report.bride.avakahada.rashiHi : report.bride.avakahada.rashiEn} Moon`}
                  lagnaIndex={report.bride.lagnaSignIndex}
                  planets={report.bride.planets}
                  centerDateLabel={report.bride.dob}
                  lang={lang}
                />
              </div>

              {/* Active Mahadasha comparison */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {[report.groom, report.bride].map((p, idx) => {
                  const md = p.vimshottari.periods.find((x) => x.isCurrent);
                  const ad = md?.antardashas.find((a) => a.isCurrent);
                  return (
                    <div key={idx} className="rounded-2xl border border-gold/25 bg-cream p-4">
                      <p className="text-[11px] font-semibold uppercase text-maroon/70">
                        {p.name} — {lang === "hi" ? "वर्तमान विंशोत्तरी दशा" : "Active Vimshottari Dasha"}
                      </p>
                      <p className="mt-1 font-serif text-base font-bold text-maroon">
                        {md ? `${md.lord} Mahadasha${ad ? ` / ${ad.lord} Antardasha` : ""}` : "—"}
                      </p>
                      {ad && (
                        <p className="text-xs text-maroon/70 mt-0.5 tabular-nums">
                          {ad.startDate} – {ad.endDate}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="space-y-3">
                <div className="inline-flex rounded-xl border border-gold/25 bg-cream p-1">
                  <button
                    type="button"
                    onClick={() => setPlanetViewWho("groom")}
                    className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold ${
                      planetViewWho === "groom" ? "bg-maroon text-gold-soft" : "text-maroon/75"
                    }`}
                  >
                    {report.groom.name} (9 Planets)
                  </button>
                  <button
                    type="button"
                    onClick={() => setPlanetViewWho("bride")}
                    className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold ${
                      planetViewWho === "bride" ? "bg-maroon text-gold-soft" : "text-maroon/75"
                    }`}
                  >
                    {report.bride.name} (9 Planets)
                  </button>
                </div>

                {planetViewWho === "groom" ? (
                  <PlanetaryTable
                    caption={`${report.groom.name} Planetary Positions`}
                    planets={report.groom.planets}
                    lagnaSignEn={report.groom.lagnaSignEn}
                    lagnaSignHi={report.groom.lagnaSignHi}
                    lagnaDms={report.groom.lagnaDms}
                    lang={lang}
                  />
                ) : (
                  <PlanetaryTable
                    caption={`${report.bride.name} Planetary Positions`}
                    planets={report.bride.planets}
                    lagnaSignEn={report.bride.lagnaSignEn}
                    lagnaSignHi={report.bride.lagnaSignHi}
                    lagnaDms={report.bride.lagnaDms}
                    lang={lang}
                  />
                )}
              </div>
            </div>
          )}

          {/* Tab Panel 4: Doshas, Parashari Exceptions & Free Remedies */}
          {activeTab === "dosha" && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {report.doshaCards.map((dc) => {
                  const isClear = !dc.present || dc.cancelled;
                  const parihara = lang === "hi" ? dc.pariharaHi : dc.pariharaEn;
                  const remedies = lang === "hi" ? dc.remediesHi : dc.remediesEn;
                  return (
                    <div
                      key={dc.key}
                      className={`rounded-3xl border p-5 space-y-3 ${
                        isClear
                          ? "border-emerald-200 bg-emerald-50/50"
                          : dc.severity === "high"
                          ? "border-rose-300 bg-rose-50/60"
                          : "border-amber-200 bg-amber-50/60"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="font-serif text-lg font-bold text-maroon">
                          {lang === "hi" ? dc.nameHi : dc.nameEn}
                        </h3>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                            isClear ? "bg-emerald-100 text-emerald-900" : "bg-rose-100 text-rose-900"
                          }`}
                        >
                          {!dc.present
                            ? lang === "hi" ? "दोष रहित" : "Clear"
                            : dc.cancelled
                            ? lang === "hi" ? "निरस्त" : "Cancelled"
                            : lang === "hi" ? "ध्यान दें" : "Present"}
                        </span>
                      </div>
                      <p className="text-xs text-maroon/80 leading-relaxed">
                        {lang === "hi" ? dc.summaryHi : dc.summaryEn}
                      </p>
                      {parihara.length > 0 && (
                        <div className="rounded-xl bg-white/80 p-2.5 text-[11px] text-emerald-900 font-medium">
                          <strong>{lang === "hi" ? "शास्त्रीय परिहार: " : "Parihara: "}</strong>
                          {parihara.join(" ")}
                        </div>
                      )}
                      {remedies.length > 0 && (
                        <div className="space-y-1 pt-1">
                          <p className="text-[11px] font-bold uppercase tracking-wider text-maroon/70">
                            {lang === "hi" ? "पारंपरिक उपाय (निःशुल्क)" : "Suggested Remedies (Free)"}
                          </p>
                          <ul className="list-disc pl-4 space-y-1 text-[11px] text-maroon/85">
                            {remedies.map((r, idx) => (
                              <li key={idx}>{r}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Tab Panel 5: Gochar & 24-Mo Vivah Muhurat */}
          {activeTab === "gochar" && (
            <GocharAndVivahPanel
              mode="pair"
              primaryPerson={report.groom}
              secondaryPerson={report.bride}
              vivahWindows={report.vivahWindows}
              lang={lang}
            />
          )}

          {/* Direct 15-Min Pandit Ji IST Slot Booking with Attached 36-Guna Context */}
          <PanditSlotBooking
            id="km-pandit-slot"
            source="kundli_matching"
            overrideLang={lang}
            attachedKundli={{
              title: `${report.groom.name} × ${report.bride.name}`,
              scoreLabel: `${report.baseMatch.totalScore}/36 ${lang === "hi" ? "गुण" : "Guna"}`,
              summaryLine: `${lang === "hi" ? report.groom.avakahada.nakshatraHi : report.groom.avakahada.nakshatraEn} (${report.groom.dob}) × ${lang === "hi" ? report.bride.avakahada.nakshatraHi : report.bride.avakahada.nakshatraEn} (${report.bride.dob}) · Porutham ${report.porutham.score}/10`,
            }}
          />
          </div>

          {/* Dedicated Complete 2-Page A4 Ashtakoot & Porutham Booklet */}
          <div className="hidden print:block space-y-4">
            {/* Page 1: Full 8-Koota Table + Qualitative Strengths & Discussions */}
            <div className="rounded-xl border border-[#C8963E]/60 bg-white overflow-hidden print-avoid">
              <table className="w-full border-collapse text-left text-[11px]">
                <thead>
                  <tr className="bg-[#FAF6EF] text-[10px] uppercase tracking-wider text-[#2D0812] border-b border-[#C8963E]">
                    <th className="px-3 py-2 font-bold">{lang === "hi" ? "कूट" : "Koota"}</th>
                    <th className="px-3 py-2 font-bold">{lang === "hi" ? "विवरण" : "Traditional Focus"}</th>
                    <th className="px-3 py-2 font-bold text-right">{lang === "hi" ? "प्राप्तांक" : "Score"}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5D8C0]">
                  {report.baseMatch.kootas.map((k) => (
                    <tr key={k.key}>
                      <th scope="row" className="px-3 py-2 font-bold text-[#2D0812]">{lang === "hi" ? k.labelHi : k.labelEn}</th>
                      <td className="px-3 py-2 text-[#5C3A21]">{lang === "hi" ? k.noteHi ?? k.note : k.note}</td>
                      <td className="px-3 py-2 text-right font-serif font-bold text-[#2D0812] tabular-nums whitespace-nowrap">
                        {k.score} / {k.max}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="bg-[#FAF6EF] font-bold text-[#2D0812] border-t-2 border-[#C8963E]">
                    <td colSpan={2} className="px-3 py-2">{lang === "hi" ? "कुल अष्टकूट योग" : "Aggregate Ashtakoot Score"}</td>
                    <td className="px-3 py-2 text-right font-serif text-sm tabular-nums">{report.baseMatch.totalScore} / 36</td>
                  </tr>
                </tfoot>
              </table>
            </div>

            <div className="grid grid-cols-2 gap-3 print-avoid text-[10.5px]">
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-3 space-y-1.5">
                <h3 className="font-serif text-sm font-bold text-emerald-950">
                  {lang === "hi" ? "मजबूत पक्ष (Strengths)" : "Strong Foundations"}
                </h3>
                <ul className="space-y-1 text-emerald-950/85">
                  {(lang === "hi" ? report.strengthsNarrativeHi : report.strengthsNarrativeEn).map((item, idx) => (
                    <li key={idx}>• <strong>{item.title}:</strong> {item.body}</li>
                  ))}
                </ul>
              </div>
              <div className="rounded-xl border border-amber-200 bg-amber-50/40 p-3 space-y-1.5">
                <h3 className="font-serif text-sm font-bold text-amber-950">
                  {lang === "hi" ? "विचारणीय बिंदु" : "Topics for Thoughtful Discussion"}
                </h3>
                {(lang === "hi" ? report.watchoutsNarrativeHi : report.watchoutsNarrativeEn).length > 0 ? (
                  <ul className="space-y-1 text-amber-950/85">
                    {(lang === "hi" ? report.watchoutsNarrativeHi : report.watchoutsNarrativeEn).map((item, idx) => (
                      <li key={idx}>• <strong>{item.title}:</strong> {item.body}</li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-emerald-900 font-medium">
                    {lang === "hi" ? "किसी भी कूट में गंभीर न्यूनता नहीं पाई गई।" : "Balanced scoring across all 8 Kootas."}
                  </p>
                )}
              </div>
            </div>

            {/* Page 2: Couple Side-by-Side D1 Charts + 10 Porutham + Dosha Parihara + Vivah Windows */}
            <div className="print-break-before space-y-4">
              <div className="grid grid-cols-2 gap-4 print-avoid">
                <VedicChartCard
                  title={`${report.groom.name} — Lagna D1`}
                  subtitle={`${lang === "hi" ? report.groom.lagnaSignHi : report.groom.lagnaSignEn} Lagna · ${lang === "hi" ? report.groom.avakahada.rashiHi : report.groom.avakahada.rashiEn} Moon`}
                  lagnaIndex={report.groom.lagnaSignIndex}
                  planets={report.groom.planets}
                  centerDateLabel={report.groom.dob}
                  lang={lang}
                />
                <VedicChartCard
                  title={`${report.bride.name} — Lagna D1`}
                  subtitle={`${lang === "hi" ? report.bride.lagnaSignHi : report.bride.lagnaSignEn} Lagna · ${lang === "hi" ? report.bride.avakahada.rashiHi : report.bride.avakahada.rashiEn} Moon`}
                  lagnaIndex={report.bride.lagnaSignIndex}
                  planets={report.bride.planets}
                  centerDateLabel={report.bride.dob}
                  lang={lang}
                />
              </div>

              <div className="rounded-xl border border-[#C8963E]/55 bg-white p-3 space-y-2 print-avoid">
                <div className="flex items-center justify-between border-b border-[#E5D8C0] pb-1">
                  <h3 className="font-serif text-sm font-bold text-[#2D0812]">
                    {lang === "hi" ? `10 पोरुथम मिलान (${report.porutham.score}/10)` : `South Indian 10-Porutham (${report.porutham.score}/10)`}
                  </h3>
                  <span className="text-[10px] font-semibold text-[#5C3A21]">
                    {lang === "hi" ? report.porutham.verdictHi : report.porutham.verdictEn}
                  </span>
                </div>
                <div className="grid grid-cols-5 gap-1.5 text-[9.5px]">
                  {report.porutham.items.map((item) => (
                    <div key={item.key} className="rounded border border-[#E5D8C0] bg-[#FAF6EF] px-2 py-1.5">
                      <div className={`font-bold ${item.ok ? "text-emerald-800" : item.critical ? "text-rose-800" : "text-amber-800"}`}>
                        {item.ok ? "✓ Match" : item.critical ? "✕ Key" : "• Neutral"}
                      </div>
                      <div className="font-bold text-[#2D0812]">{lang === "hi" ? item.nameHi : item.nameEn}</div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2.5 print-avoid text-[10px]">
                {report.doshaCards.map((dc) => {
                  const isClear = !dc.present || dc.cancelled;
                  const parihara = lang === "hi" ? dc.pariharaHi : dc.pariharaEn;
                  return (
                    <div key={dc.key} className="rounded-xl border border-[#C8963E]/55 bg-white p-2.5 space-y-1">
                      <div className="flex items-center justify-between gap-1">
                        <strong className="font-serif text-xs text-[#2D0812]">{lang === "hi" ? dc.nameHi : dc.nameEn}</strong>
                        <span className={`font-bold uppercase text-[9px] ${isClear ? "text-emerald-800" : "text-rose-800"}`}>
                          {!dc.present ? "Clear" : dc.cancelled ? "Cancelled" : "Present"}
                        </span>
                      </div>
                      <p className="text-[#5C3A21] leading-snug">{lang === "hi" ? dc.summaryHi : dc.summaryEn}</p>
                      {parihara.length > 0 && (
                        <p className="text-emerald-900 font-medium leading-snug">{parihara[0]}</p>
                      )}
                    </div>
                  );
                })}
              </div>

              {report.vivahWindows.filter((w) => w.verdict === "shubh").slice(0, 4).length > 0 && (
                <div className="rounded-xl border border-[#C8963E]/55 bg-[#FAF6EF] px-3 py-2 text-[10px] text-[#2D0812] print-avoid">
                  <strong>{lang === "hi" ? "शीघ्र शुभ विवाह मुहूर्त: " : "Upcoming Shubh Vivah Windows: "}</strong>
                  {report.vivahWindows
                    .filter((w) => w.verdict === "shubh")
                    .slice(0, 4)
                    .map((w) => `${w.startDate} – ${w.endDate}`)
                    .join("  |  ")}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
        </div>
      </KundliPrintShell>
    </div>
  );
}
