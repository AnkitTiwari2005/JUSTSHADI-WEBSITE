"use client";

import React, { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeftRight,
  Calendar,
  CheckCircle2,
  Download,
  Eye,
  Heart,
  Loader2,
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
import { downloadPatrikaPdf, preloadDirectPdf } from "@/lib/direct-pdf";
import { PatrikaPreviewModal } from "@/components/PatrikaPreviewModal";
import { PatrikaBorderPicker, PatrikaPanditFields } from "@/components/print/PatrikaControls";
import type { PatrikaBorderStyle } from "@/components/print/Patrika";
import { DEFAULT_PANDIT_META, getCurrentLocalDateTimeAndBounds, type KundliPatrikaMeta } from "@/lib/patrika-meta";
import { printBlackAndWhite } from "@/lib/print-ink";
import { GocharAndVivahPanel } from "@/components/GocharAndVivahPanel";
import { date } from "@/components/print/words";
import {
  MatchAvakahadaAndFaladeshPanel,
  MatchChartsDashasSavComparison,
  MatchSadeSatiPanel,
} from "@/components/kundli/MatchExtraPanels";
import { KundliLocationField, type KundliGeoValue } from "@/components/KundliLocationField";
import dynamic from "next/dynamic";
import { useLanguage } from "@/components/LanguageContext";
import { PanditSlotBooking } from "@/components/PanditSlotBooking";
import { useToast } from "@/components/ToastProvider";
import { SampleDataNotice } from "@/components/SampleDataNotice";
import { ToolsQuickSwitch } from "@/components/ToolsQuickSwitch";
import { VedicChartCard } from "@/components/VedicChartCard";
import { VedicReportTabs } from "@/components/VedicReportTabs";
import type { KundliPersonPrefill } from "@/components/FreeKundliClient";

const loadBooklet = () => import("@/components/KundliMatchPrintBooklet");
const KundliMatchPrintBooklet = dynamic(() => loadBooklet().then((m) => m.KundliMatchPrintBooklet), { ssr: false });

/** Waits for the printed pages to be laid out before opening the print dialog. */
async function printBooklet(ink: "colour" | "bw" = "colour") {
  await loadBooklet();
  await document.fonts?.ready;
  requestAnimationFrame(() => requestAnimationFrame(() => (ink === "bw" ? printBlackAndWhite() : window.print())));
}

type MatchTab = "guna" | "avakahada" | "porutham" | "charts" | "dosha" | "gochar";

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

export interface KundliMatchingClientProps {
  embedded?: boolean;
  defaultAyanamsa?: AyanamsaSystem;
  prefillGroom?: KundliPersonPrefill | null;
  prefillBride?: KundliPersonPrefill | null;
  externalSavedCharts?: SavedKundliRecord[];
}

const PARTNER_CARD_TONES = {
  groom: {
    card: "border-[#476BB0] bg-[#264685] shadow-md",
    header: "bg-[#1D376B] border-b border-[#476BB0]",
    title: "text-[#F8FAFF]",
    dot: "bg-[#93C5FD]",
    badge: "bg-[#2E5299] border-[#6B93DB] text-[#EFF6FF]",
    label: "text-[#EDF4FF]",
    input: "border-[#6B93DB] bg-white focus:outline-none focus:border-[#BAE6FD]",
    select: "border-[#6B93DB] bg-white text-[#14274E] focus:outline-none focus:border-[#BAE6FD]",
    check: "accent-[#93C5FD]",
    note: "border-[#476BB0] bg-[#1D376B] text-[#E6F0FF]",
  },
  bride: {
    card: "border-[#AC4B71] bg-[#7D2448] shadow-md",
    header: "bg-[#661B3A] border-b border-[#AC4B71]",
    title: "text-[#FFF5F8]",
    dot: "bg-[#FBCFE8]",
    badge: "bg-[#912E56] border-[#C97194] text-[#FDF2F8]",
    label: "text-[#FFF0F5]",
    input: "border-[#C97194] bg-white focus:outline-none focus:border-[#FBCFE8]",
    select: "border-[#C97194] bg-white text-[#4A0E26] focus:outline-none focus:border-[#FBCFE8]",
    check: "accent-[#FBCFE8]",
    note: "border-[#AC4B71] bg-[#661B3A] text-[#FFE8F0]",
  },
} as const;

export function KundliMatchingClient({
  embedded = false,
  defaultAyanamsa,
  prefillGroom = null,
  prefillBride = null,
  externalSavedCharts,
}: KundliMatchingClientProps = {}) {
  const { toast } = useToast();

  const { lang, setLang } = useLanguage();
  const [mode, setMode] = useState<"birth" | "nakshatra" | "name">("birth");
  const [ayanamsa, setAyanamsa] = useState<AyanamsaSystem>(defaultAyanamsa ?? "lahiri");
  const [rahuMode, setRahuMode] = useState<RahuNodeMode>("true");
  const [pdfProgress, setPdfProgress] = useState<string | null>(null);
  // Which of the two download buttons shows the page counter.
  const [pdfInk, setPdfInk] = useState<"colour" | "bw">("colour");
  const rootRef = useRef<HTMLDivElement>(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [dateBounds, setDateBounds] = useState<{ min: string; max: string }>({
    min: "1906-01-01",
    max: "2146-12-31",
  });
  const [borderStyle, setBorderStyle] = useState<PatrikaBorderStyle>("classic");
  const [panditMeta, setPanditMeta] = useState<Pick<KundliPatrikaMeta, "panditName" | "panditPhone" | "panditAddress">>({
    panditName: DEFAULT_PANDIT_META.panditName,
    panditPhone: DEFAULT_PANDIT_META.panditPhone,
    panditAddress: DEFAULT_PANDIT_META.panditAddress,
  });
  const printMeta = useDeferredValue(panditMeta);

  useEffect(() => {
    const cur = getCurrentLocalDateTimeAndBounds();
    setDateBounds({ min: cur.minDate, max: cur.maxDate });
  }, []);

  async function openPreviewModal() {
    if (!report) return;
    await loadBooklet();
    preloadDirectPdf();
    setPreviewOpen(true);
  }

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

  useEffect(() => {
    if (defaultAyanamsa) setAyanamsa(defaultAyanamsa);
  }, [defaultAyanamsa]);

  useEffect(() => {
    if (!prefillGroom || !prefillGroom.nonce) return;
    setMode("birth");
    setGroom((prev) => ({
      ...prev,
      name: prefillGroom.name || prev.name,
      dob: prefillGroom.dob || prev.dob,
      time: prefillGroom.time !== undefined ? prefillGroom.time || "12:00" : prev.time,
      timeUnknown: prefillGroom.timeUnknown ?? prev.timeUnknown,
      geo: prefillGroom.place
        ? {
            place: prefillGroom.place,
            lat: prefillGroom.lat ?? 28.6139,
            lng: prefillGroom.lng ?? 77.209,
            tzOffsetHours: prefillGroom.tzOffsetHours ?? 5.5,
          }
        : prev.geo,
    }));
    if (prefillGroom.ayanamsa) setAyanamsa(prefillGroom.ayanamsa);
  }, [prefillGroom]);

  useEffect(() => {
    if (!prefillBride || !prefillBride.nonce) return;
    setMode("birth");
    setBride((prev) => ({
      ...prev,
      name: prefillBride.name || prev.name,
      dob: prefillBride.dob || prev.dob,
      time: prefillBride.time !== undefined ? prefillBride.time || "12:00" : prev.time,
      timeUnknown: prefillBride.timeUnknown ?? prev.timeUnknown,
      geo: prefillBride.place
        ? {
            place: prefillBride.place,
            lat: prefillBride.lat ?? 28.6139,
            lng: prefillBride.lng ?? 77.209,
            tzOffsetHours: prefillBride.tzOffsetHours ?? 5.5,
          }
        : prev.geo,
    }));
    if (prefillBride.ayanamsa) setAyanamsa(prefillBride.ayanamsa);
  }, [prefillBride]);

  // Sync URL query params if arriving from /free-kundli "Match This Chart"
  useEffect(() => {
    if (externalSavedCharts) {
      setSavedCharts(externalSavedCharts);
    }
    if (embedded) return;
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
    // Ask who is signed in first, so visitors do not get a failed request for saved charts they cannot have.
    fetch("/api/auth/session", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((session) => (session?.signedIn ? fetch("/api/kundli/saved").then((r) => (r.ok ? r.json() : null)) : null))
      .then((d) => {
        if (d?.ok && Array.isArray(d.items)) setSavedCharts(d.items);
      })
      .catch(() => {});
  }, [embedded, externalSavedCharts]);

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
    const manglikCard = r.doshaCards[2]!;
    const manglikLine = !manglikCard.assessed
      ? lang === "hi" ? "नहीं जांचा गया (जन्म तिथि व समय आवश्यक)" : "Not checked (needs birth date & time)"
      : manglikCard.cancelled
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
            `निःशुल्क पूर्ण रिपोर्ट एवं विवाह मुहूर्त देखें:`,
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
            `See the full report and 24-month Vivah Muhurat:`,
            `https://justshadi.in/kundli-matching`,
          ].join("\n");
    try {
      if (navigator.share) {
        await navigator.share({
          title: "JustShadi Kundli Milan",
          text: summaryText,
          url: embedded ? "https://justshadi.in/kundli-matching" : window.location.href,
        });
      } else {
        await navigator.clipboard.writeText(summaryText);
        toast.success(lang === "hi" ? "विस्तृत मिलान सारांश कॉपी हो गया!" : "Formatted family compatibility summary copied!");
      }
    } catch {
      // ignore user share dismiss
    }
  }

  const report = computation.report;
  const printedReport = useDeferredValue(report);
  // From a Nakshatra or a name only the Moon sign and star are known, so there are no charts to show.
  const full = report?.groom.mode === "birth";
  const tab: MatchTab = full || activeTab !== "charts" ? activeTab : "guna";

  async function handleDownloadDirectPdf(ink: "colour" | "bw" = "colour") {
    if (!report || pdfProgress) return;
    setPdfInk(ink);
    setPdfProgress(lang === "hi" ? "तैयारी..." : "Preparing...");
    try {
      await loadBooklet();
      const filename = `JustShadi-Milan-${report.groom.name || "Groom"}-${report.bride.name || "Bride"}${ink === "bw" ? "-BW" : ""}.pdf`;
      const pages = await downloadPatrikaPdf({
        root: rootRef.current,
        filename,
        ink,
        onProgress: (cur, total) => setPdfProgress(`${cur}/${total}`),
      });
      toast.success(
        lang === "hi"
          ? `${pages} पृष्ठ की मिलान PDF डाउनलोड हो गई!`
          : `Downloaded ${pages}-page Kundli Matching PDF directly!`
      );
    } catch {
      toast.error(
        lang === "hi"
          ? "सीधे PDF नहीं बन सका — प्रिंट बटन आज़माएं।"
          : "Could not download PDF directly. Try the Print button instead."
      );
    } finally {
      setPdfProgress(null);
    }
  }

  return (
    <div ref={rootRef} className={embedded ? "print:py-0 print:px-0" : "mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-8 sm:py-10 print:py-0 print:px-0"}>
      <div className={embedded ? "space-y-6 print:hidden" : "space-y-8 print:hidden"}>
        {!embedded && (
          <div>
            <ToolsQuickSwitch currentPath="/kundli-matching" />
          </div>
        )}

      {[{ person: groom, sample: DEFAULT_GROOM }, { person: bride, sample: DEFAULT_BRIDE }].some(
        ({ person, sample }) => person.name === sample.name && (mode !== "birth" || (person.dob === sample.dob && person.time === sample.time))
      ) && <SampleDataNotice lang={lang} />}

      {/* Editorial Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          {embedded ? (
            <h2 className="font-serif text-2xl sm:text-3xl font-bold text-maroon-deep tracking-tight">
              {lang === "hi" ? "36-गुण अष्टकूट एवं 10 पोरुथम मिलान" : "36-Guna Ashtakoot & 10-Porutham Matchmaking"}
            </h2>
          ) : (
            <h1 className="font-serif text-3xl sm:text-4xl font-bold text-maroon-deep tracking-tight">
              {lang === "hi" ? "36-गुण अष्टकूट एवं 10 पोरुथम मिलान" : "36-Guna Ashtakoot & 10-Porutham Milan"}
            </h1>
          )}
          <p className="mt-2 max-w-2xl text-[15px] text-ink-muted leading-relaxed">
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
                  className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
                    active ? "bg-maroon text-gold-soft shadow-xs" : "text-maroon-mid/85 hover:text-maroon"
                  }`}
                >
                  {l === "en" ? "English" : "हिन्दी"}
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
                  className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors ${
                    active ? "bg-maroon text-gold-soft shadow-xs" : "text-maroon-mid/85 hover:text-maroon"
                  }`}
                >
                  {lang === "hi" ? item.hi : item.en}
                </button>
              );
            })}
          </div>

          {/* Ayanamsa & Rahu Options */}
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <label className="inline-flex items-center gap-1.5 font-medium text-maroon-mid/85">
              <span>{lang === "hi" ? "अयनांश:" : "Ayanamsa:"}</span>
              <select
                value={ayanamsa}
                onChange={(e) => setAyanamsa(e.target.value as AyanamsaSystem)}
                className="min-h-[38px] rounded-xl border border-gold/25 bg-ivory px-2.5 py-1 text-xs font-semibold text-maroon"
              >
                <option value="lahiri">{lang === "hi" ? "एन.सी. लाहिड़ी (चित्रा)" : "N.C. Lahiri (Chitra)"}</option>
                <option value="raman">{lang === "hi" ? "बी.वी. रमन" : "B.V. Raman"}</option>
              </select>
            </label>

            <label className="inline-flex items-center gap-1.5 font-medium text-maroon-mid/85">
              <span>{lang === "hi" ? "राहु-केतु:" : "Nodes:"}</span>
              <select
                value={rahuMode}
                onChange={(e) => setRahuMode(e.target.value as RahuNodeMode)}
                className="min-h-[38px] rounded-xl border border-gold/25 bg-ivory px-2.5 py-1 text-xs font-semibold text-maroon"
              >
                <option value="true">{lang === "hi" ? "स्पष्ट राहु" : "True Node"}</option>
                <option value="mean">{lang === "hi" ? "मध्यम राहु" : "Mean Node"}</option>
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
                <label className="block text-[10px] uppercase text-maroon-mid/85">{lang === "hi" ? "किसके लिए" : "Apply To"}</label>
                <select aria-label={lang === "hi" ? "किसके लिए" : "Apply To"}
                  value={samvatTarget}
                  onChange={(e) => setSamvatTarget(e.target.value as "groom" | "bride")}
                  className="w-full rounded-lg border border-gold/25 bg-cream px-2 py-2"
                >
                  <option value="groom">{lang === "hi" ? "वर" : "Groom"}</option>
                  <option value="bride">{lang === "hi" ? "वधू" : "Bride"}</option>
                </select>
              </div>
              <div>
                <label className="block text-[10px] uppercase text-maroon-mid/85">{lang === "hi" ? "संवत वर्ष" : "Samvat Year"}</label>
                <input aria-label={lang === "hi" ? "संवत वर्ष" : "Samvat Year"}
                  type="number"
                  value={vsYear}
                  onChange={(e) => setVsYear(Number(e.target.value))}
                  className="w-full rounded-lg border border-gold/25 bg-cream px-2 py-2 tabular-nums"
                />
              </div>
              <div>
                <label className="block text-[10px] uppercase text-maroon-mid/85">{lang === "hi" ? "मास" : "Masa"}</label>
                <select aria-label={lang === "hi" ? "मास" : "Masa"}
                  value={vsMasa}
                  onChange={(e) => setVsMasa(Number(e.target.value))}
                  className="w-full rounded-lg border border-gold/25 bg-cream px-2 py-2"
                >
                  {[
                    { en: "Chaitra", hi: "चैत्र" },
                    { en: "Vaishakha", hi: "वैशाख" },
                    { en: "Jyeshtha", hi: "ज्येष्ठ" },
                    { en: "Ashadha", hi: "आषाढ़" },
                    { en: "Shravana", hi: "श्रावण" },
                    { en: "Bhadrapada", hi: "भाद्रपद" },
                    { en: "Ashwin", hi: "आश्विन" },
                    { en: "Kartika", hi: "कार्तिक" },
                    { en: "Margashirsha", hi: "मार्गशीर्ष" },
                    { en: "Pausha", hi: "पौष" },
                    { en: "Magha", hi: "माघ" },
                    { en: "Phalguna", hi: "फाल्गुन" },
                  ].map((m, i) => (
                    <option key={m.en} value={i}>{lang === "hi" ? m.hi : m.en}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[10px] uppercase text-maroon-mid/85">{lang === "hi" ? "पक्ष" : "Paksha"}</label>
                <select aria-label={lang === "hi" ? "पक्ष" : "Paksha"}
                  value={vsPaksha}
                  onChange={(e) => setVsPaksha(e.target.value as "Shukla" | "Krishna")}
                  className="w-full rounded-lg border border-gold/25 bg-cream px-2 py-2"
                >
                  <option value="Shukla">{lang === "hi" ? "शुक्ल पक्ष" : "Shukla"}</option>
                  <option value="Krishna">{lang === "hi" ? "कृष्ण पक्ष" : "Krishna"}</option>
                </select>
              </div>
              <div>
                <label className="block text-[10px] uppercase text-maroon-mid/85">{lang === "hi" ? "तिथि (1-15)" : "Tithi (1-15)"}</label>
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
            const tone = PARTNER_CARD_TONES[side];
            const heading =
              side === "groom"
                ? lang === "hi" ? "वर विवरण" : "Groom Details"
                : lang === "hi" ? "वधू विवरण" : "Bride Details";
            const badgeText =
              side === "groom"
                ? lang === "hi" ? "वर पक्ष" : "Groom"
                : lang === "hi" ? "वधू पक्ष" : "Bride";

            return (
              <div key={side} className={`rounded-2xl border ${tone.card}`}>
                <div className={`rounded-t-2xl px-4 sm:px-5 py-3 flex flex-wrap items-center justify-between gap-2 ${tone.header}`}>
                  <div className="flex items-center gap-2">
                    <span className={`h-2.5 w-2.5 rounded-full shrink-0 ${tone.dot}`} aria-hidden="true" />
                    <h2 className={`font-serif text-lg font-bold ${tone.title}`}>{heading}</h2>
                    <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${tone.badge}`}>
                      {badgeText}
                    </span>
                  </div>
                  {savedCharts.length > 0 && (
                    <select aria-label="Load a saved chart"
                      defaultValue=""
                      onChange={(e) => {
                        if (e.target.value) applySavedChart(side, e.target.value);
                      }}
                      className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold ${tone.select}`}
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

                <div className="p-4 sm:p-5 space-y-4">
                <div>
                  <label className={`block text-xs font-semibold uppercase tracking-wider mb-1 ${tone.label}`}>
                    {lang === "hi" ? "पूरा नाम" : "Full Name"}
                  </label>
                  <input aria-label={lang === "hi" ? "पूरा नाम" : "Full Name"}
                    type="text"
                    maxLength={80}
                    value={state.name}
                    onChange={(e) => setState({ ...state, name: e.target.value })}
                    className={`w-full min-h-[44px] rounded-xl border px-3 py-2 text-sm text-maroon ${tone.input}`}
                  />
                </div>

                {mode === "birth" && (
                  <>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className={`block text-xs font-semibold uppercase tracking-wider mb-1 ${tone.label}`}>
                          {lang === "hi" ? "जन्म तिथि" : "Birth Date"}
                        </label>
                        <input aria-label={lang === "hi" ? "जन्म तिथि" : "Birth Date"}
                          type="date"
                          value={state.dob}
                          min={dateBounds.min}
                          max={dateBounds.max}
                          onChange={(e) => setState({ ...state, dob: e.target.value })}
                          className={`w-full min-h-[44px] rounded-xl border px-3 py-2 text-sm text-maroon tabular-nums ${tone.input}`}
                        />
                      </div>
                      <div>
                        <label className={`block text-xs font-semibold uppercase tracking-wider mb-1 ${tone.label}`}>
                          {lang === "hi" ? "जन्म समय" : "Birth Time"}
                        </label>
                        <input aria-label={lang === "hi" ? "जन्म समय" : "Birth Time"}
                          type="time"
                          disabled={state.timeUnknown}
                          value={state.time}
                          onChange={(e) => setState({ ...state, time: e.target.value })}
                          className={`w-full min-h-[44px] rounded-xl border px-3 py-2 text-sm text-maroon tabular-nums disabled:opacity-75 disabled:bg-stone-200 ${tone.input}`}
                        />
                      </div>
                    </div>

                    <label className={`inline-flex items-center gap-2 text-xs font-medium cursor-pointer ${tone.label}`}>
                      <input
                        type="checkbox"
                        checked={state.timeUnknown}
                        onChange={(e) => setState({ ...state, timeUnknown: e.target.checked })}
                        className={`h-4 w-4 rounded ${tone.check}`}
                      />
                      <span>
                        {lang === "hi"
                          ? "सटीक जन्म समय ज्ञात नहीं है (दोपहर 12:00 बजे अनुमानित चंद्र मानें)"
                          : "I don't know exact birth time (compute Moon Nakshatra without Lagna shift)"}
                      </span>
                    </label>

                    <KundliLocationField
                      value={state.geo}
                      dobForGhati={state.dob}
                      lang={lang}
                      tone={side}
                      enableBrowseMode={embedded}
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
                      <label className={`block text-xs font-semibold uppercase tracking-wider mb-1 ${tone.label}`}>
                        {lang === "hi" ? "राशि" : "Rashi"}
                      </label>
                      <select aria-label={lang === "hi" ? "राशि" : "Rashi"}
                        value={state.rashiIndex}
                        onChange={(e) => setState({ ...state, rashiIndex: Number(e.target.value) })}
                        className={`w-full min-h-[44px] rounded-xl border px-2.5 py-2 text-xs font-medium text-maroon ${tone.input}`}
                      >
                        {RASHIS.map((r) => (
                          <option key={r.index} value={r.index}>
                            {lang === "hi" ? r.hi : r.en}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className={`block text-xs font-semibold uppercase tracking-wider mb-1 ${tone.label}`}>
                        {lang === "hi" ? "नक्षत्र" : "Nakshatra"}
                      </label>
                      <select aria-label={lang === "hi" ? "नक्षत्र" : "Nakshatra"}
                        value={state.nakshatraIndex}
                        onChange={(e) => setState({ ...state, nakshatraIndex: Number(e.target.value) })}
                        className={`w-full min-h-[44px] rounded-xl border px-2.5 py-2 text-xs font-medium text-maroon ${tone.input}`}
                      >
                        {NAKSHATRAS.map((n) => (
                          <option key={n.index} value={n.index}>
                            {lang === "hi" ? n.hi : n.en}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className={`block text-xs font-semibold uppercase tracking-wider mb-1 ${tone.label}`}>
                        {lang === "hi" ? "चरण" : "Charan"}
                      </label>
                      <select aria-label={lang === "hi" ? "चरण" : "Charan"}
                        value={state.charan}
                        onChange={(e) => setState({ ...state, charan: Number(e.target.value) })}
                        className={`w-full min-h-[44px] rounded-xl border px-2.5 py-2 text-xs font-medium text-maroon ${tone.input}`}
                      >
                        {[1, 2, 3, 4].map((p) => (
                          <option key={p} value={p}>
                            {lang === "hi" ? `चरण ${p}` : `Pada ${p}`}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                )}

                {mode === "name" && (
                  <p className={`text-xs rounded-xl border p-3 ${tone.note}`}>
                    {lang === "hi"
                      ? "नाम के प्रथम अक्षर (नामाक्षर ध्वनि विज्ञान) के आधार पर नक्षत्र एवं चंद्र राशि की गणना की जा रही है।"
                      : "Deriving lunar Nakshatra & Rashi automatically from traditional Sanskrit phonetic syllable rules (Naam-Rashi)."}
                  </p>
                )}
                </div>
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

        {/* Patrika Border Design Picker (plus Admin-only Pandit Ji Cover Details) */}
        <div className={embedded ? "grid grid-cols-1 lg:grid-cols-2 gap-4 items-start pt-1" : "pt-1"}>
          <PatrikaBorderPicker lang={lang} value={borderStyle} onChange={setBorderStyle} />
          {embedded && (
            <PatrikaPanditFields
              lang={lang}
              idPrefix="km"
              value={panditMeta}
              onChange={setPanditMeta}
            />
          )}
        </div>
      </div>

      {/* Main Compatibility Report Output */}
      {report && (
        <div className="space-y-8 print:space-y-4">
          {/* Hero Summary Banner (Light-Ink A4 Safe on Print) */}
          <div className="rounded-3xl print:rounded-xl bg-maroon-deep bg-gradient-to-br from-maroon-deep via-maroon-mid to-maroon print:bg-none print:bg-[#FAF6EF] p-5 sm:p-6 print:p-4 text-cream print:text-[#2D0812] shadow-lg border border-gold/35 print:border-2 print:border-[#C8963E] print-avoid">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 sm:gap-5 print:gap-4">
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
                  {[report.groom, report.bride].map((person) =>
                    person.moonDoubt ? (
                      <p key={person.name} role="note" className="max-w-xl text-sm print:text-xs font-semibold text-gold-soft print:text-[#8B1D24] leading-relaxed">
                        {person.name}: {person.moonDoubt[lang]}
                      </p>
                    ) : null
                  )}
                  <div className="flex flex-wrap gap-2 pt-1">
                    <span className="inline-flex items-center gap-1 rounded-full bg-white/10 print:bg-white print:border print:border-[#C8963E]/60 px-3 py-1 text-xs font-medium text-gold-soft print:text-[#2D0812]">
                      {report.porutham.criticalOk ? <ShieldCheck className="h-3.5 w-3.5" /> : <ShieldAlert className="h-3.5 w-3.5" />}
                      {lang === "hi" ? `पोरुथम ${report.porutham.score}/10` : `Porutham ${report.porutham.score}/10`}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-white/10 print:bg-white print:border print:border-[#C8963E]/60 px-3 py-1 text-xs font-medium text-ivory print:text-[#2D0812]">
                      {!report.doshaCards[2]!.assessed
                        ? lang === "hi" ? "मांगलिक नहीं जांचा" : "Manglik not checked"
                        : !report.doshaCards[2]!.present || report.doshaCards[2]!.cancelled
                        ? lang === "hi" ? "मांगलिक अनुकूल" : "Manglik Compatible"
                        : lang === "hi" ? "मांगलिक समीक्षा योग्य" : "Review Manglik"}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-white/10 print:bg-white print:border print:border-[#C8963E]/60 px-3 py-1 text-xs font-medium text-ivory print:text-[#2D0812]">
                      {lang === "hi"
                        ? ayanamsa === "raman" ? "बी.वी. रमन" : "एन.सी. लाहिड़ी"
                        : ayanamsa === "raman" ? "B.V. Raman" : "N.C. Lahiri"}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap lg:flex-col gap-2 shrink-0 no-print">
                <button
                  type="button"
                  onPointerEnter={preloadDirectPdf}
                  onFocus={preloadDirectPdf}
                  onClick={() => void openPreviewModal()}
                  className="inline-flex items-center justify-center gap-2 min-h-[42px] rounded-xl border border-gold/45 bg-white/15 px-4 py-2 text-xs font-bold text-ivory hover:bg-white/25 transition-colors"
                >
                  <Eye className="h-4 w-4 text-gold-soft" />
                  <span>{lang === "hi" ? "PDF देखें / चुनें" : "Preview PDF"}</span>
                </button>
                <button
                  type="button"
                  disabled={Boolean(pdfProgress)}
                  onPointerEnter={preloadDirectPdf}
                  onFocus={preloadDirectPdf}
                  onClick={() => void handleDownloadDirectPdf("colour")}
                  className="inline-flex items-center justify-center gap-2 min-h-[42px] rounded-xl bg-gold-soft px-4 py-2 text-xs font-bold text-maroon-deep hover:bg-gold transition-colors disabled:opacity-70"
                >
                  {pdfProgress && pdfInk === "colour" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
                  <span>
                    {pdfProgress && pdfInk === "colour"
                      ? `PDF ${pdfProgress}`
                      : lang === "hi"
                        ? "PDF डाउनलोड"
                        : "Download PDF"}
                  </span>
                </button>
                <button
                  type="button"
                  disabled={Boolean(pdfProgress)}
                  onPointerEnter={preloadDirectPdf}
                  onFocus={preloadDirectPdf}
                  onClick={() => void handleDownloadDirectPdf("bw")}
                  className="inline-flex items-center justify-center gap-2 min-h-[42px] rounded-xl border border-gold/40 bg-white/10 px-4 py-2 text-xs font-semibold text-cream hover:bg-white/20 transition-colors disabled:opacity-70"
                >
                  {pdfProgress && pdfInk === "bw" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
                  <span>
                    {pdfProgress && pdfInk === "bw"
                        ? `PDF ${pdfProgress}`
                        : lang === "hi"
                          ? "B&W PDF डाउनलोड"
                          : "Download B&W PDF"}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => void printBooklet()}
                  className="inline-flex items-center justify-center gap-2 min-h-[42px] rounded-xl border border-gold/40 bg-white/10 px-4 py-2 text-xs font-semibold text-cream hover:bg-white/20 transition-colors"
                >
                  <Printer className="h-4 w-4" />
                  <span>{lang === "hi" ? "रिपोर्ट प्रिंट करें" : "Print report"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => void printBooklet("bw")}
                  className="inline-flex items-center justify-center gap-2 min-h-[42px] rounded-xl border border-gold/40 bg-white/10 px-4 py-2 text-xs font-semibold text-cream hover:bg-white/20 transition-colors"
                >
                  <Printer className="h-4 w-4" />
                  <span>{lang === "hi" ? "ब्लैक एंड व्हाइट प्रिंट" : "Black & White Print"}</span>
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
            activeId={tab}
            onSelect={setActiveTab}
            tabs={[
              { id: "guna", label: lang === "hi" ? "अष्टकूट गुण मिलान" : "Guna Milan", badge: `${report.baseMatch.totalScore}/36` },
              { id: "avakahada", label: lang === "hi" ? "अवकहड़ा व फलादेश" : "Avakahada & Falādesh" },
              { id: "porutham", label: lang === "hi" ? "10 पोरुथम (दक्षिण)" : "10 Porutham (South)", badge: `${report.porutham.score}/10` },
              ...(full ? [{ id: "charts" as const, label: lang === "hi" ? "कुंडली, दशा व अष्टकवर्ग" : "Charts, Dashas & SAV" }] : []),
              { id: "dosha", label: lang === "hi" ? "दोष, साढ़ेसाती व उपाय" : "Dosha, Sade Sati & Remedies" },
              { id: "gochar", label: lang === "hi" ? "गोचर व विवाह मुहूर्त" : "Gochar & Vivah Timing" },
            ]}
          />

          {/* Tab Panel 1: 8-Koota Ashtakoot */}
          {tab === "guna" && (
            <div className="space-y-6">
              <div tabIndex={0} role="region" aria-label="Ashtakoot Guna Milan" className="overflow-x-auto rounded-3xl border border-gold/25 bg-cream">
                <table className="w-full sm:min-w-[640px] border-separate border-spacing-0 text-left text-sm">
                  <thead>
                    <tr className="bg-ivory text-[13px] uppercase tracking-wider text-maroon/85">
                      <th className="px-3 sm:px-4 py-3.5 font-bold border-b border-gold/20">{lang === "hi" ? "कूट" : "Koota"}</th>
                      <th className="hidden sm:table-cell px-3 sm:px-4 py-3.5 font-bold border-b border-gold/20">{lang === "hi" ? "विवरण" : "Traditional Focus"}</th>
                      <th className="px-3 sm:px-4 py-3.5 font-bold border-b border-gold/20">{lang === "hi" ? "प्राप्तांक" : "Score"}</th>
                      <th className="px-3 sm:px-4 py-3.5 font-bold border-b border-gold/20">{lang === "hi" ? "बल" : "Strength"}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gold/15">
                    {report.baseMatch.kootas.map((k) => {
                      const pct = Math.round((k.score / k.max) * 100);
                      return (
                        <tr key={k.key} className="hover:bg-ivory/50">
                          <th scope="row" className="px-3 sm:px-4 py-3.5 text-base font-bold text-maroon-deep">
                            {lang === "hi" ? k.labelHi : k.labelEn}
                            <span className="mt-0.5 block text-[13px] font-medium leading-snug text-ink-muted sm:hidden">{lang === "hi" ? k.noteHi ?? k.note : k.note}</span>
                          </th>
                          <td className="hidden sm:table-cell px-4 py-3.5 text-[15px] leading-snug text-ink max-w-md">{lang === "hi" ? k.noteHi ?? k.note : k.note}</td>
                          <td className="px-3 sm:px-4 py-3.5 text-xl font-bold text-maroon-deep lining-nums tabular-nums whitespace-nowrap">
                            {k.score} <span className="text-[15px] font-semibold text-ink-muted">/ {k.max}</span>
                          </td>
                          <td className="px-3 sm:px-4 py-3.5 w-20 sm:w-40">
                            <div className="h-2.5 rounded-full bg-ivory overflow-hidden border border-gold/30">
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
                    <tr className="bg-ivory/90 font-bold text-maroon-deep">
                      <td className="px-3 sm:px-4 py-4 text-base">{lang === "hi" ? "कुल अष्टकूट योग" : "Aggregate Ashtakoot Score"}</td>
                      <td className="hidden sm:table-cell" />
                      <td className="px-3 sm:px-4 py-4 text-2xl lining-nums tabular-nums whitespace-nowrap">{report.baseMatch.totalScore} / 36</td>
                      <td className="px-3 sm:px-4 py-4 text-sm uppercase tracking-wider">
                        {Math.round((report.baseMatch.totalScore / 36) * 100)}% {lang === "hi" ? "अनुकूल" : "Fit"}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>

              {/* Qualitative Strengths & Watch-outs */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div className="rounded-3xl border border-emerald-200 bg-emerald-50/60 p-5 space-y-3">
                  <h3 className="font-serif text-lg font-bold text-emerald-950">
                    {lang === "hi" ? "मजबूत पक्ष" : "Strong Foundations"}
                  </h3>
                  <ul className="space-y-2.5 text-sm leading-relaxed text-emerald-950">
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
                    <ul className="space-y-2.5 text-sm leading-relaxed text-amber-950">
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
                    <p className="text-sm text-emerald-900 font-medium">
                      {lang === "hi" ? "किसी भी कूट में गंभीर न्यूनता नहीं पाई गई।" : "Balanced scoring across all 8 Kootas — no critical friction areas flagged."}
                    </p>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Tab Panel 1B: Avakahada & Detailed Milan Faladesh */}
          {tab === "avakahada" && (
            <MatchAvakahadaAndFaladeshPanel report={report} lang={lang} />
          )}

          {/* Tab Panel 2: 10 Porutham (South Indian) */}
          {tab === "porutham" && (
            <div className="space-y-5">
              <div className={`rounded-2xl border p-4 ${report.porutham.criticalOk ? "border-emerald-200 bg-emerald-50/70" : "border-amber-200 bg-amber-50/70"}`}>
                <h3 className="font-serif text-lg font-bold text-maroon-deep">
                  {lang === "hi"
                    ? `${report.porutham.score} / 10 पोरुथम अनुकूल · ${report.porutham.verdictHi}`
                    : `${report.porutham.score} / 10 Poruthams Match · ${report.porutham.verdictEn}`}
                </h3>
                <p className="mt-1 text-sm text-maroon/85">
                  {lang === "hi"
                    ? "तमिलनाडु, केरल, कर्नाटक एवं आंध्र परंपरा में रज्जु एवं वेधै पोरुथम को अत्यंत प्रमुख माना जाता है।"
                    : "Used across Tamil Nadu, Kerala, Karnataka & Telugu families. Rajju and Vedhai are marked Essential."}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3">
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
                      <span className={`text-[13px] font-bold ${item.ok ? "text-emerald-800" : item.critical ? "text-rose-800" : "text-amber-800"}`}>
                        {item.ok
                          ? lang === "hi" ? "✓ अनुकूल" : "✓ Match"
                          : item.critical
                            ? lang === "hi" ? "✕ अनिवार्य" : "✕ Essential"
                            : lang === "hi" ? "• सामान्य" : "• Neutral"}
                      </span>
                      {item.critical && (
                        <span className="rounded bg-maroon/10 px-1.5 py-0.5 text-[11px] font-bold uppercase text-maroon">
                          {lang === "hi" ? "मुख्य" : "Key"}
                        </span>
                      )}
                    </div>
                    <h4 className="font-serif text-lg font-bold leading-tight text-maroon-deep">
                      {lang === "hi" ? item.nameHi : item.nameEn}
                    </h4>
                    <p className="text-[13px] text-maroon/90 leading-relaxed">
                      {lang === "hi" ? item.summaryHi : item.summaryEn}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Tab Panel 3: Lagna, Chandra, D9 Charts, Dashas, SAV & Planetary Positions */}
          {tab === "charts" && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <VedicChartCard
                  title={`${report.groom.name} — ${lang === "hi" ? "लग्न (डी-1)" : "Lagna D1"}`}
                  subtitle={
                    lang === "hi"
                      ? `${report.groom.timeUnknown ? "चंद्र" : report.groom.lagnaSignHi} लग्न · ${report.groom.avakahada.rashiHi} चंद्र`
                      : `${report.groom.timeUnknown ? "Chandra" : report.groom.lagnaSignEn} Lagna · ${report.groom.avakahada.rashiEn} Moon`
                  }
                  lagnaIndex={report.groom.lagnaSignIndex}
                  planets={report.groom.planets}
                  moonSignIndex={report.groom.timeUnknown ? report.groom.avakahada.rashiIndex : undefined}
                  centerDateLabel={date(report.groom.dob)}
                  lang={lang}
                />
                <VedicChartCard
                  title={`${report.bride.name} — ${lang === "hi" ? "लग्न (डी-1)" : "Lagna D1"}`}
                  subtitle={
                    lang === "hi"
                      ? `${report.bride.timeUnknown ? "चंद्र" : report.bride.lagnaSignHi} लग्न · ${report.bride.avakahada.rashiHi} चंद्र`
                      : `${report.bride.timeUnknown ? "Chandra" : report.bride.lagnaSignEn} Lagna · ${report.bride.avakahada.rashiEn} Moon`
                  }
                  lagnaIndex={report.bride.lagnaSignIndex}
                  planets={report.bride.planets}
                  moonSignIndex={report.bride.timeUnknown ? report.bride.avakahada.rashiIndex : undefined}
                  centerDateLabel={date(report.bride.dob)}
                  lang={lang}
                />
              </div>

              <MatchChartsDashasSavComparison
                report={report}
                planetViewWho={planetViewWho}
                setPlanetViewWho={setPlanetViewWho}
                lang={lang}
              />
            </div>
          )}

          {/* Tab Panel 4: Doshas, Parashari Exceptions, Sade Sati & Free Remedies */}
          {tab === "dosha" && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {report.doshaCards.map((dc) => {
                  const isClear = dc.assessed && (!dc.present || dc.cancelled);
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
                        <h3 className="font-serif text-lg font-bold text-maroon-deep">
                          {lang === "hi" ? dc.nameHi : dc.nameEn}
                        </h3>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                            isClear ? "bg-emerald-100 text-emerald-900" : "bg-rose-100 text-rose-900"
                          }`}
                        >
                          {!dc.assessed
                            ? lang === "hi" ? "जांच शेष" : "Not checked"
                            : !dc.present
                            ? lang === "hi" ? "दोष रहित" : "Clear"
                            : dc.cancelled
                            ? lang === "hi" ? "निरस्त" : "Cancelled"
                            : lang === "hi" ? "ध्यान दें" : "Present"}
                        </span>
                      </div>
                      <p className="text-xs text-maroon-mid/85 leading-relaxed">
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
                          <p className="text-[11px] font-bold uppercase tracking-wider text-maroon-mid/85">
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

              <MatchSadeSatiPanel report={report} lang={lang} />
            </div>
          )}

          {/* Tab Panel 5: Gochar & 24-Mo Vivah Muhurat */}
          {tab === "gochar" && (
            <GocharAndVivahPanel
              mode="pair"
              primaryPerson={report.groom}
              secondaryPerson={report.bride}
              vivahWindows={report.vivahWindows}
              lang={lang}
            />
          )}

          {/* Direct 15-Min Pandit Ji IST Slot Booking (hidden inside the Pandit's own Admin Desk) */}
          {!embedded && (
            <PanditSlotBooking
              id="km-pandit-slot"
              source="kundli_matching"
              overrideLang={lang}
              attachedKundli={{
                title: `${report.groom.name} × ${report.bride.name}`,
                scoreLabel: `${report.baseMatch.totalScore}/36 ${lang === "hi" ? "गुण" : "Guna"}`,
                summaryLine: `${lang === "hi" ? report.groom.avakahada.nakshatraHi : report.groom.avakahada.nakshatraEn} ${full ? `(${date(report.groom.dob)}) ` : ""}× ${lang === "hi" ? report.bride.avakahada.nakshatraHi : report.bride.avakahada.nakshatraEn}${full ? ` (${date(report.bride.dob)})` : ""} · ${lang === "hi" ? "पोरुथम" : "Porutham"} ${report.porutham.score}/10`,
              }}
            />
          )}
          </div>
        </div>
      )}
      </div>

      {/* Ceremonial Ganesha Cover (Page 1) + Compact Kundli Milan Patrika (up to 8 pages) */}
      {printedReport && (
        <KundliMatchPrintBooklet
          report={printedReport}
          lang={lang}
          ayanamsa={ayanamsa}
          rahuMode={rahuMode}
          patrikaMeta={embedded ? printMeta : undefined}
          borderStyle={borderStyle}
        />
      )}

      {report && (
        <PatrikaPreviewModal
          open={previewOpen}
          onClose={() => setPreviewOpen(false)}
          title={lang === "hi" ? "कुंडली मिलान पत्रिका पूर्वावलोकन" : "Kundli Milan Preview"}
          subtitle={`${report.groom.name} × ${report.bride.name} · ${report.baseMatch.totalScore}/36 ${lang === "hi" ? "गुण" : "Guna"}`}
          rootRef={rootRef}
          filenameBase={`JustShadi-Milan-${report.groom.name || "Groom"}-${report.bride.name || "Bride"}`}
          lang={lang}
          onLangChange={setLang}
          borderStyle={borderStyle}
          onBorderStyleChange={setBorderStyle}
          onShare={handleShare}
          snapshotKey={`${lang}|${borderStyle}|${report.groom.name}|${report.groom.dob}|${report.bride.name}|${report.bride.dob}|${ayanamsa}|${rahuMode}|${report.groom.mode}|${embedded ? JSON.stringify(printMeta) : ""}`}
        />
      )}
    </div>
  );
}
