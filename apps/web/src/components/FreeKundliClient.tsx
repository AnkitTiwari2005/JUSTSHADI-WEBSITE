"use client";

import React, { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { Bookmark, Calendar, CheckCircle2, ChevronDown, Download, HeartHandshake, Loader2, Printer, Share2 } from "lucide-react";
import { shareFormattedSummary } from "@/lib/share-summary";
import { downloadPatrikaPdf } from "@/lib/direct-pdf";
import { openSaveAsPdf, canOpenSaveAsPdf, saveAsPdfHint, settleBeforePrint } from "@/lib/save-pdf";
import { chartPersonKey, hasFamilyDetails, metaForChart, type KundliPatrikaMeta } from "@/lib/patrika-meta";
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
import { printBlackAndWhite } from "@/lib/print-ink";
import { KundliLocationField, type KundliGeoValue } from "@/components/KundliLocationField";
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

// The 22-page printed Patrika is large and only needed on paper, so it loads after the screen is usable.
const loadBooklet = () => import("@/components/FreeKundliPrintBooklet");
const FreeKundliPrintBooklet = dynamic(() => loadBooklet().then((m) => m.FreeKundliPrintBooklet), { ssr: false });

/** Waits for the printed pages to be laid out before opening the print dialog. */
async function printBooklet(ink: "colour" | "bw" = "colour") {
  await loadBooklet();
  await document.fonts?.ready;
  requestAnimationFrame(() => requestAnimationFrame(() => (ink === "bw" ? printBlackAndWhite() : window.print())));
}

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

export interface KundliPersonPrefill {
  name?: string;
  gender?: "male" | "female";
  dob?: string;
  time?: string;
  timeUnknown?: boolean;
  place?: string;
  lat?: number;
  lng?: number;
  tzOffsetHours?: number;
  ayanamsa?: AyanamsaSystem;
  nonce?: number;
}

export interface FreeKundliClientProps {
  embedded?: boolean;
  defaultAyanamsa?: AyanamsaSystem;
  prefill?: KundliPersonPrefill | null;
  externalSavedCharts?: {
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
  }[];
  onSaveChart?: (payload: {
    label: string;
    name: string;
    dob: string;
    time?: string;
    timeUnknown: boolean;
    place: string;
    lat: number;
    lng: number;
    tz: number;
  }) => Promise<boolean>;
  onSendToMatch?: (person: KundliPersonPrefill) => void;
}

export function FreeKundliClient({
  embedded = false,
  defaultAyanamsa,
  prefill = null,
  externalSavedCharts,
  onSaveChart,
  onSendToMatch,
}: FreeKundliClientProps = {}) {
  const { toast } = useToast();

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

  const [ayanamsa, setAyanamsa] = useState<AyanamsaSystem>(defaultAyanamsa ?? "lahiri");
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

  // Admin-only optional family & Pandit Ji metadata printed on the Janam Patrika
  const [showFamilyMeta, setShowFamilyMeta] = useState(false);
  const [patrikaMeta, setPatrikaMeta] = useState<KundliPatrikaMeta>({
    fatherName: "",
    motherName: "",
    grandfatherName: "",
    gotra: "",
    panditName: "",
    panditPhone: "",
  });
  // Whose family details are in the form: they are not printed on anybody else's chart.
  const [familyTypedFor, setFamilyTypedFor] = useState({ key: "", name: "" });
  const [pdfProgress, setPdfProgress] = useState<string | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);

  async function handleDownloadDirectPdf(ink: "colour" | "bw" = "colour") {
    if (!report || pdfProgress) return;
    setPdfProgress(lang === "hi" ? "तैयारी..." : "Preparing...");
    try {
      await loadBooklet();
      const filename = `JustShadi-Kundli-${report.name || "Member"}${ink === "bw" ? "-BW" : ""}.pdf`;
      if (ink === "colour" && canOpenSaveAsPdf()) toast.info(saveAsPdfHint(lang));
      await settleBeforePrint();
      if (ink === "colour" && openSaveAsPdf(filename)) return;
      // No print window in this browser: build the file here instead.
      const pages = await downloadPatrikaPdf({
        root: rootRef.current,
        filename,
        ink,
        onProgress: (cur, total) => setPdfProgress(`${cur}/${total}`),
      });
      toast.success(
        lang === "hi"
          ? `${pages} पृष्ठ की कुंडली PDF डाउनलोड हो गई!`
          : `Downloaded ${pages}-page Kundli PDF directly!`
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

  useEffect(() => {
    if (defaultAyanamsa) setAyanamsa(defaultAyanamsa);
  }, [defaultAyanamsa]);

  useEffect(() => {
    if (!prefill || !prefill.nonce) return;
    setMode("birth");
    if (prefill.name) setName(prefill.name);
    if (prefill.gender) setGender(prefill.gender);
    if (prefill.dob) setDob(prefill.dob);
    if (prefill.time !== undefined) setTime(prefill.time || "12:00");
    if (prefill.timeUnknown !== undefined) setTimeUnknown(prefill.timeUnknown);
    if (prefill.place) {
      setGeo({
        place: prefill.place,
        lat: prefill.lat ?? 28.6139,
        lng: prefill.lng ?? 77.209,
        tzOffsetHours: prefill.tzOffsetHours ?? 5.5,
      });
    }
    if (prefill.ayanamsa) setAyanamsa(prefill.ayanamsa);
  }, [prefill]);

  useEffect(() => {
    if (externalSavedCharts) {
      setSavedItems(externalSavedCharts);
      return;
    }
    if (embedded) return;
    // Ask who is signed in first, so visitors do not get a failed request for saved charts they cannot have.
    fetch("/api/auth/session", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((session) => (session?.signedIn ? fetch("/api/kundli/saved").then((r) => (r.ok ? r.json() : null)) : null))
      .then((d) => {
        if (d?.ok && Array.isArray(d.items)) setSavedItems(d.items);
      })
      .catch(() => {});
  }, [embedded, externalSavedCharts]);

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
      if (onSaveChart) {
        const ok = await onSaveChart({
          label: `${name.trim() || "Horoscope"} (${computed.report.avakahada.rashiEn})`,
          name: name.trim() || "Member",
          dob,
          time: timeUnknown ? undefined : time,
          timeUnknown,
          place: geo.place,
          lat: geo.lat,
          lng: geo.lng,
          tz: geo.tzOffsetHours,
        });
        if (ok) setSaveFeedback(lang === "hi" ? "ऑफिस डेस्क पर सहेजा गया!" : "Saved to Office Desk!");
        return;
      }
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
  // Laid out at low priority so typing in the form stays quick.
  const printedReport = useDeferredValue(report);
  // From a Nakshatra or a name only the Moon sign and star are known. Planets, houses, dashas and
  // the birth panchang need the birth date, time and place, so they are not shown in those modes.
  const full = report?.mode === "birth";

  const chartKey = report ? chartPersonKey(report.name, report.dob) : "";
  const familyStale = hasFamilyDetails(patrikaMeta) && familyTypedFor.key !== chartKey;
  const printMeta = metaForChart(patrikaMeta, familyTypedFor.key, chartKey);
  // The two-page Rashi patrika has no birth page, so only the Pandit Ji's details reach it.
  const filledMetaCount = Object.values(full ? patrikaMeta : { panditName: patrikaMeta.panditName, panditPhone: patrikaMeta.panditPhone }).filter((v) => Boolean(v?.trim())).length;

  function setFamilyField(field: "fatherName" | "motherName" | "grandfatherName" | "gotra", value: string) {
    setFamilyTypedFor({ key: chartKey, name: report?.name ?? "" });
    setPatrikaMeta((prev) => ({ ...prev, [field]: value }));
  }
  const tab: KundliTab = full || activeTab === "gochar" ? activeTab : "panchang";

  async function handleShare() {
    if (!report) return;
    const moonOnly =
      lang === "hi"
        ? `*JustShadi राशि सारांश*\n\n*नाम:* ${report.name}\n• *राशि:* ${report.avakahada.rashiHi}\n• *नक्षत्र:* ${report.avakahada.nakshatraHi} (चरण ${report.avakahada.pada})\n\nhttps://justshadi.in/free-kundli`
        : `*JustShadi Rashi Summary*\n\n*Name:* ${report.name}\n• *Moon Sign:* ${report.avakahada.rashiEn}\n• *Nakshatra:* ${report.avakahada.nakshatraEn} (Pada ${report.avakahada.pada})\n\nhttps://justshadi.in/free-kundli`;
    const summaryText = !full
      ? moonOnly
      : lang === "hi"
        ? [
            `॥ शुभ विवाह · *JustShadi जन्म कुंडली सारांश* ॥`,
            "",
            `*नाम:* ${report.name}`,
            `• *जन्म:* ${report.dob}${report.timeUnknown ? " (समय अज्ञात)" : ` · ${report.time}`} · ${report.place}`,
            `• *लग्न:* ${report.timeUnknown ? "—" : report.lagnaSignHi} | *राशि:* ${report.avakahada.rashiHi}`,
            `• *नक्षत्र:* ${report.avakahada.nakshatraHi} (चरण ${report.avakahada.pada})`,
            `• *मांगलिक:* ${report.manglik.isManglik ? "मांगलिक" : "अमांगलिक"}${report.manglik.cancelled ? " (परिहार सहित)" : ""}`,
            "",
            `निःशुल्क पूर्ण वैदिक जन्म पत्रिका देखें:`,
            `https://justshadi.in/free-kundli`,
          ].join("\n")
        : [
            `॥ शुभ विवाह · *JustShadi Janam Kundli Summary* ॥`,
            "",
            `*Name:* ${report.name}`,
            `• *Birth:* ${report.dob}${report.timeUnknown ? " (Time unknown)" : ` · ${report.time}`} · ${report.place}`,
            `• *Lagna:* ${report.timeUnknown ? "—" : report.lagnaSignEn} | *Moon Sign:* ${report.avakahada.rashiEn}`,
            `• *Nakshatra:* ${report.avakahada.nakshatraEn} (Pada ${report.avakahada.pada})`,
            `• *Manglik:* ${report.manglik.isManglik ? "Manglik" : "Non-Manglik"}${report.manglik.cancelled ? " (Cancelled / Parihara)" : ""}`,
            "",
            `Generate full bilingual Janam Patrika free:`,
            `https://justshadi.in/free-kundli`,
          ].join("\n");
    const outcome = await shareFormattedSummary({
      title: `JustShadi Kundli — ${report.name}`,
      text: summaryText,
      url: "https://justshadi.in/free-kundli",
    });
    if (outcome === "copied") {
      toast.success(lang === "hi" ? "कुंडली सारांश कॉपी हो गया — व्हाट्सऐप पर भेजें!" : "Kundli summary copied — ready to share on WhatsApp!");
    } else if (outcome === "failed") {
      toast.error(lang === "hi" ? "सारांश साझा नहीं हो सका।" : "Could not share summary.");
    }
  }
  const d9Chart = report?.vargas.find((v) => v.code === "D9");
  const matchHref = report
    ? `/kundli-matching?groomName=${encodeURIComponent(name)}&groomDob=${encodeURIComponent(dob)}&groomTime=${encodeURIComponent(time)}&groomPlace=${encodeURIComponent(geo.place)}&groomLat=${geo.lat}&groomLng=${geo.lng}&groomTz=${geo.tzOffsetHours}&groomTimeUnknown=${timeUnknown}&ayanamsa=${ayanamsa}`
    : "/kundli-matching";

  return (
    <div ref={rootRef} className={embedded ? "print:py-0 print:px-0" : "mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-8 sm:py-10 print:py-0 print:px-0"}>
      <div className={embedded ? "space-y-6 print:hidden" : "space-y-8 print:hidden"}>
        {!embedded && (
          <div>
            <ToolsQuickSwitch currentPath="/free-kundli" />
          </div>
        )}

        {name === "Sample Chart" && (mode !== "birth" || (dob === "1993-08-20" && time === "14:15")) && <SampleDataNotice lang={lang} />}

      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          {embedded ? (
            <h2 className="font-serif text-2xl sm:text-3xl font-bold text-maroon tracking-tight">
              {lang === "hi" ? "जन्म कुंडली एवं वैदिक पत्रिका" : "Janam Kundli & Vedic Patrika Builder"}
            </h2>
          ) : (
            <h1 className="font-serif text-3xl sm:text-4xl font-bold text-maroon tracking-tight">
              {lang === "hi" ? "निःशुल्क जन्म कुंडली एवं ग्रह विश्लेषण" : "Free Janam Kundli & Vedic Patrika"}
            </h1>
          )}
          <p className="mt-2 max-w-2xl text-[15px] text-ink-muted leading-relaxed">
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
                className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
                  active ? "bg-maroon text-gold-soft shadow-xs" : "text-maroon/75 hover:text-maroon"
                }`}
              >
                {l === "en" ? "English" : "हिन्दी"}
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
                  className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors ${
                    active ? "bg-maroon text-gold-soft shadow-xs" : "text-maroon/75 hover:text-maroon"
                  }`}
                >
                  {lang === "hi" ? item.hi : item.en}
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

        {/* Admin-Only Optional Family & Pandit Ji Details for the Printed/Downloaded Patrika */}
        {embedded && (
          <div className="rounded-2xl border border-gold/30 bg-ivory/65 overflow-hidden">
            <button
              type="button"
              onClick={() => setShowFamilyMeta((v) => !v)}
              aria-expanded={showFamilyMeta}
              className="w-full px-4 py-3 flex items-center justify-between gap-2 text-left hover:bg-ivory transition-colors"
            >
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-maroon">
                  {lang === "hi"
                    ? "पारिवारिक एवं पंडित जी विवरण (वैकल्पिक)"
                    : "Family & Pandit Ji Details (Optional · Printed on Patrika)"}
                </span>
                <span className="rounded-full bg-maroon/10 px-2 py-0.5 text-[10px] font-bold uppercase text-maroon">
                  {lang === "hi" ? "केवल एडमिन" : "Admin Only"}
                </span>
                {filledMetaCount > 0 && (
                  <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-900">
                    {filledMetaCount}/{full ? 6 : 2} {lang === "hi" ? "भरे" : "filled"}
                  </span>
                )}
              </div>
              <ChevronDown
                className={`h-4 w-4 text-maroon/70 transition-transform ${showFamilyMeta ? "rotate-180" : ""}`}
                aria-hidden="true"
              />
            </button>

            {full && familyStale && (
              <div role="alert" className="mx-4 mb-3 rounded-xl border border-amber-400 bg-amber-50 px-3 py-2.5 text-xs text-amber-950 flex flex-wrap items-center justify-between gap-2">
                <span>
                  {lang === "hi"
                    ? `परिवार का विवरण “${familyTypedFor.name}” के लिए भरा गया था, इसलिए “${report?.name}” की पत्रिका पर नहीं छपेगा।`
                    : `The family details were typed for “${familyTypedFor.name}”, so they are not printed on “${report?.name}”.`}
                </span>
                <span className="flex gap-3">
                  <button type="button" className="font-bold underline" onClick={() => setFamilyTypedFor({ key: chartKey, name: report?.name ?? "" })}>
                    {lang === "hi" ? "इन्हीं पर छापें" : "Use for this chart"}
                  </button>
                  <button type="button" className="font-bold underline" onClick={() => setPatrikaMeta((prev) => ({ panditName: prev.panditName, panditPhone: prev.panditPhone }))}>
                    {lang === "hi" ? "साफ करें" : "Clear them"}
                  </button>
                </span>
              </div>
            )}

            {showFamilyMeta && (
              <div className="px-4 pb-4 pt-2 border-t border-gold/20 space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {full && (
                    <>
                  <div>
                    <label htmlFor="fk-father-name" className="block text-[11px] font-semibold uppercase tracking-wider text-maroon/75 mb-1">
                      {lang === "hi" ? "पिता का नाम (श्री)" : "Father's Name (Shree)"}
                    </label>
                    <input
                      id="fk-father-name"
                      type="text"
                      maxLength={80}
                      value={patrikaMeta.fatherName ?? ""}
                      disabled={familyStale}
                      onChange={(e) => setFamilyField("fatherName", e.target.value)}
                      placeholder={lang === "hi" ? "जैसे राजेश कुमार अग्रवाल" : "e.g. Rajesh Kumar Aggarwal"}
                      className="w-full min-h-[42px] rounded-xl border border-gold/30 bg-white px-3 py-2 text-sm text-maroon"
                    />
                  </div>
                  <div>
                    <label htmlFor="fk-mother-name" className="block text-[11px] font-semibold uppercase tracking-wider text-maroon/75 mb-1">
                      {lang === "hi" ? "माता का नाम (श्रीमती)" : "Mother's Name (Smt.)"}
                    </label>
                    <input
                      id="fk-mother-name"
                      type="text"
                      maxLength={80}
                      value={patrikaMeta.motherName ?? ""}
                      disabled={familyStale}
                      onChange={(e) => setFamilyField("motherName", e.target.value)}
                      placeholder={lang === "hi" ? "जैसे सुनीता अग्रवाल" : "e.g. Sunita Aggarwal"}
                      className="w-full min-h-[42px] rounded-xl border border-gold/30 bg-white px-3 py-2 text-sm text-maroon"
                    />
                  </div>
                  <div>
                    <label htmlFor="fk-grandfather-name" className="block text-[11px] font-semibold uppercase tracking-wider text-maroon/75 mb-1">
                      {lang === "hi" ? "दादा का नाम (श्री)" : "Grandfather's Name (Shree)"}
                    </label>
                    <input
                      id="fk-grandfather-name"
                      type="text"
                      maxLength={80}
                      value={patrikaMeta.grandfatherName ?? ""}
                      disabled={familyStale}
                      onChange={(e) => setFamilyField("grandfatherName", e.target.value)}
                      placeholder={lang === "hi" ? "जैसे रमेश चंद अग्रवाल" : "e.g. Ramesh Chand Aggarwal"}
                      className="w-full min-h-[42px] rounded-xl border border-gold/30 bg-white px-3 py-2 text-sm text-maroon"
                    />
                  </div>
                  <div>
                    <label htmlFor="fk-gotra" className="block text-[11px] font-semibold uppercase tracking-wider text-maroon/75 mb-1">
                      {lang === "hi" ? "गोत्र" : "Gotra"}
                    </label>
                    <input
                      id="fk-gotra"
                      type="text"
                      maxLength={60}
                      value={patrikaMeta.gotra ?? ""}
                      disabled={familyStale}
                      onChange={(e) => setFamilyField("gotra", e.target.value)}
                      placeholder={lang === "hi" ? "जैसे सिंघल" : "e.g. Singhal"}
                      className="w-full min-h-[42px] rounded-xl border border-gold/30 bg-white px-3 py-2 text-sm text-maroon"
                    />
                  </div>
                    </>
                  )}
                  <div>
                    <label htmlFor="fk-pandit-name" className="block text-[11px] font-semibold uppercase tracking-wider text-maroon/75 mb-1">
                      {lang === "hi" ? "निर्माता (पंडित जी)" : "Created by (Pandit Ji)"}
                    </label>
                    <input
                      id="fk-pandit-name"
                      type="text"
                      maxLength={80}
                      value={patrikaMeta.panditName ?? ""}
                      onChange={(e) => setPatrikaMeta((prev) => ({ ...prev, panditName: e.target.value }))}
                      placeholder={lang === "hi" ? "पं. संतोष कुमार शास्त्री" : "Pt. Santosh Kumar Shastri"}
                      className="w-full min-h-[42px] rounded-xl border border-gold/30 bg-white px-3 py-2 text-sm text-maroon"
                    />
                  </div>
                  <div>
                    <label htmlFor="fk-pandit-phone" className="block text-[11px] font-semibold uppercase tracking-wider text-maroon/75 mb-1">
                      {lang === "hi" ? "पंडित जी का नंबर" : "Pandit Ji's Number"}
                    </label>
                    <input
                      id="fk-pandit-phone"
                      type="tel"
                      maxLength={24}
                      value={patrikaMeta.panditPhone ?? ""}
                      onChange={(e) => setPatrikaMeta((prev) => ({ ...prev, panditPhone: e.target.value }))}
                      placeholder={lang === "hi" ? "जैसे 9811XXXXXX" : "e.g. 9811XXXXXX"}
                      className="w-full min-h-[42px] rounded-xl border border-gold/30 bg-white px-3 py-2 text-sm tabular-nums text-maroon"
                    />
                  </div>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-ink-muted">
                  <span>
                    {lang === "hi"
                      ? "खाली छोड़ने पर पत्रिका पर लिखने के लिए खाली रेखाएँ और डिफ़ॉल्ट परामर्श नाम छपेगा।"
                      : "Leave blank to keep dotted handwritten lines and default advisor credit on the PDF."}
                  </span>
                  {filledMetaCount > 0 && (
                    <button
                      type="button"
                      onClick={() =>
                        setPatrikaMeta({
                          fatherName: "",
                          motherName: "",
                          grandfatherName: "",
                          gotra: "",
                          panditName: "",
                          panditPhone: "",
                        })
                      }
                      className="font-semibold text-maroon underline hover:text-maroon-deep"
                    >
                      {lang === "hi" ? "सभी साफ करें" : "Clear optional fields"}
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Report Output */}
      {report && (
        <div className="space-y-8 print:space-y-4">
          {/* Hero Summary Banner (Light-Ink A4 Safe on Print) */}
          <div className="rounded-3xl print:rounded-xl bg-maroon-deep bg-gradient-to-br from-maroon-deep via-maroon-mid to-maroon print:bg-none print:bg-[#FAF6EF] p-6 sm:p-8 print:p-4 text-cream print:text-[#2D0812] shadow-lg border border-gold/30 print:border-2 print:border-[#C8963E] print-avoid">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 print:gap-3">
              <div className="space-y-2 print:space-y-1.5">
                <p className="text-xs font-semibold uppercase tracking-widest text-gold-soft print:text-[#8C5E14]">
                  {full
                    ? `${report.dob} (${lang === "hi" ? report.panchang.weekdayHi : report.panchang.weekdayEn}) · ${report.timeUnknown ? (lang === "hi" ? "समय अज्ञात" : "Time Unknown") : report.time} · ${report.place}`
                    : lang === "hi"
                      ? "नक्षत्र व चरण के आधार पर · पूर्ण कुंडली हेतु जन्म तिथि, समय व स्थान दें"
                      : "From Nakshatra and Charan · enter birth date, time and place for the full Kundli"}
                </p>
                <h2 className="font-serif text-3xl print:text-2xl font-bold text-white print:text-[#2D0812]">{report.name}</h2>
                <div className="flex flex-wrap gap-2 pt-1 text-xs">
                  {full && !report.timeUnknown && (
                  <span className="rounded-full bg-white/10 print:bg-white print:border print:border-[#C8963E]/60 px-3 py-1 font-medium text-gold-soft print:text-[#2D0812]">
                    {lang === "hi" ? `लग्न: ${report.lagnaSignHi}` : `Lagna: ${report.lagnaSignEn}`} ({report.lagnaDms})
                  </span>
                  )}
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

              <div className="flex flex-wrap gap-2 shrink-0 lg:max-w-[560px] lg:justify-end no-print">
                {full && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={saveToFamilyHoroscopes}
                  className="inline-flex items-center gap-2 min-h-[42px] rounded-xl border border-gold/40 bg-white/10 px-4 py-2 text-xs font-semibold text-cream hover:bg-white/20 transition-colors"
                >
                  <Bookmark className="h-4 w-4 text-gold-soft" />
                  <span>
                    {saving
                      ? "Saving..."
                      : embedded
                        ? lang === "hi" ? "डेस्क पर सहेजें" : "Save to Office Desk"
                        : lang === "hi" ? "कुंडली सहेजें" : "Save to My Horoscopes"}
                  </span>
                </button>
                )}
                {onSendToMatch && full ? (
                  <button
                    type="button"
                    onClick={() =>
                      onSendToMatch({
                        name: name.trim() || "Member",
                        gender,
                        dob,
                        time,
                        timeUnknown,
                        place: geo.place,
                        lat: geo.lat,
                        lng: geo.lng,
                        tzOffsetHours: geo.tzOffsetHours,
                        ayanamsa,
                        nonce: Date.now(),
                      })
                    }
                    className="inline-flex items-center gap-2 min-h-[42px] rounded-xl bg-gold-soft px-4 py-2 text-xs font-bold text-maroon-deep hover:bg-gold transition-colors"
                  >
                    <HeartHandshake className="h-4 w-4" />
                    <span>{lang === "hi" ? "गुण मिलान करें →" : "Compare in 36-Guna Match →"}</span>
                  </button>
                ) : (
                  <Link
                    href={full ? matchHref : "/kundli-matching"}
                    className="inline-flex items-center gap-2 min-h-[42px] rounded-xl bg-gold-soft px-4 py-2 text-xs font-bold text-maroon-deep hover:bg-gold transition-colors"
                  >
                    <HeartHandshake className="h-4 w-4" />
                    <span>{lang === "hi" ? "गुण मिलान करें →" : "Compare in 36-Guna Match →"}</span>
                  </Link>
                )}
                <button
                  type="button"
                  onClick={() => void handleShare()}
                  className="inline-flex items-center gap-2 min-h-[42px] rounded-xl border border-gold/30 px-4 py-2 text-xs font-semibold text-gold-soft hover:bg-white/10"
                >
                  <Share2 className="h-4 w-4" />
                  <span>{lang === "hi" ? "साझा करें" : "Share"}</span>
                </button>
                <button
                  type="button"
                  disabled={Boolean(pdfProgress)}
                  onClick={() => void handleDownloadDirectPdf("colour")}
                  className="inline-flex items-center gap-2 min-h-[42px] rounded-xl bg-white text-maroon-deep px-4 py-2 text-xs font-bold hover:bg-ivory transition-colors disabled:opacity-70"
                >
                  {pdfProgress ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
                  <span>
                    {pdfProgress
                      ? `PDF ${pdfProgress}`
                      : lang === "hi"
                        ? "PDF डाउनलोड"
                        : "Download PDF"}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => void printBooklet("bw")}
                  className="inline-flex items-center gap-2 min-h-[42px] rounded-xl border border-gold/30 px-4 py-2 text-xs font-semibold text-gold-soft hover:bg-white/10"
                >
                  <Printer className="h-4 w-4" />
                  <span>{lang === "hi" ? "ब्लैक एंड व्हाइट प्रिंट" : "Black & White Print"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => void printBooklet()}
                  className="inline-flex items-center gap-2 min-h-[42px] rounded-xl border border-gold/30 px-4 py-2 text-xs font-semibold text-gold-soft hover:bg-white/10"
                >
                  <Printer className="h-4 w-4" />
                  <span>{lang === "hi" ? "प्रिंट" : "Print"}</span>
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
              {full && (
              <div>
                <p className="text-ivory/65 print:text-[#5C3A21]">{lang === "hi" ? "मांगलिक स्थिति" : "Manglik Status"}</p>
                <p className="mt-0.5 font-semibold text-white print:text-[#2D0812]">{lang === "hi" ? report.manglik.labelHi : report.manglik.labelEn}</p>
              </div>
              )}
            </div>
          </div>

          <div className="print:hidden space-y-6">
          <VedicReportTabs
            layoutIdPrefix="fk-tabs"
            ariaLabel={lang === "hi" ? "जन्म कुंडली अनुभाग" : "Janam Kundli Sections"}
            activeId={tab}
            onSelect={setActiveTab}
            tabs={
              full
                ? [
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
                  ]
                : [
                    { id: "panchang", label: lang === "hi" ? "राशि व नक्षत्र" : "Rashi & Nakshatra" },
                    { id: "gochar", label: lang === "hi" ? "गोचर व विवाह" : "Gochar & Vivah" },
                  ]
            }
          />

          {/* Panel 1: D1 + Chandra + D9 + Bhav Chalit */}
          {tab === "charts" && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
                <VedicChartCard
                  title={lang === "hi" ? "लग्न कुंडली (D1)" : "Lagna Chart (D1)"}
                  subtitle={report.timeUnknown ? (lang === "hi" ? "जन्म समय अज्ञात: चंद्र लग्न से" : "Birth time unknown: from the Moon") : `${lang === "hi" ? report.lagnaSignHi : report.lagnaSignEn} ${report.lagnaDms}`}
                  lagnaIndex={report.lagnaSignIndex}
                  moonSignIndex={report.timeUnknown ? report.avakahada.rashiIndex : undefined}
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
                    moonSignIndex={report.timeUnknown ? d9Chart.planetSignIndices[1] : undefined}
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
          {tab === "sudarshan" && (
            <SudarshanChakraSvg
              report={report.sudarshan}
              timeUnknown={report.timeUnknown}
              lang={lang}
            />
          )}

          {/* Panel: Tajika Annual Varshphal */}
          {tab === "varshphal" && (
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
          {tab === "planets" && (
            <div className="space-y-6">
              <PlanetaryTable
                caption={`${report.name} Sidereal Planetary Table`}
                planets={report.planets}
                lagnaSignEn={report.lagnaSignEn}
                lagnaSignHi={report.lagnaSignHi}
                lagnaDms={report.lagnaDms}
                timeUnknown={report.timeUnknown}
                lang={lang}
              />
              <WesternAspectsCard aspects={report.westernAspects} lang={lang} />
            </div>
          )}

          {/* Panel 3: Avakahada & Panchang */}
          {tab === "panchang" && (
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

              {full && (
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
              )}
            </div>
          )}

          {/* Panel 4: Vimshottari, Yogini & Chara Dashas */}
          {tab === "dashas" && (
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
          {tab === "ashtakavarga" && (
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
          {tab === "vargas" && (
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
          {tab === "sadesati" && (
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
          {tab === "gochar" && (
            <GocharAndVivahPanel
              mode="single"
              primaryPerson={report}
              vivahWindows={report.vivahWindows}
              lang={lang}
            />
          )}
          </div>
        </div>
      )}
      </div>

      {/* Printed Janam Patrika: 22 A4 pages in large type */}
      {printedReport && (
        <FreeKundliPrintBooklet
          report={printedReport}
          lang={lang}
          ayanamsa={ayanamsa}
          rahuMode={rahuMode}
          patrikaMeta={embedded ? printMeta : undefined}
        />
      )}
    </div>
  );
}
