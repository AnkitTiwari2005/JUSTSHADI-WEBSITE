"use client";

import React, { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { Bookmark, Calendar, Check, CheckCircle2, ChevronDown, ChevronRight, Download, Eye, HeartHandshake, Loader2, Printer, Share2 } from "lucide-react";
import { shareFormattedSummary } from "@/lib/share-summary";
import { downloadPatrikaPdf, preloadDirectPdf } from "@/lib/direct-pdf";
import { KUNDLI_FULL_PRESETS, KUNDLI_FULL_SECTIONS, KUNDLI_SHORT_SECTIONS } from "@/lib/kundli-sections";
import { chartPersonKey, DEFAULT_PANDIT_META, hasFamilyDetails, metaForChart, type KundliPatrikaMeta } from "@/lib/patrika-meta";
import { mapProfileToKundli } from "@/lib/profile-autofill";
import type { PatrikaBorderStyle } from "@/components/print/Patrika";
import {
  computeCompletePersonReport,
  convertVikramSamvatToGregorian,
  formatDashaSpan,
  getCurrentFiveLevelDasha,
  getPraanaDashas,
  getPratyantarDashas,
  getSookshmaDashas,
  NAKSHATRAS,
  PLANET_NAMES,
  RASHIS,
  type AyanamsaSystem,
  type FullPersonKundliReport,
  type PlanetKey,
  type RahuNodeMode,
} from "@justshadi/kundli";
import { PatrikaPreviewModal } from "@/components/PatrikaPreviewModal";
import { getPlanetColor } from "@/components/planetColors";
import { GocharAndVivahPanel } from "@/components/GocharAndVivahPanel";
import { printBlackAndWhite } from "@/lib/print-ink";
import { primarySyllable } from "@/components/print/words";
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

// The 26-page printed Patrika is large and only needed on paper, so it loads after the screen is usable.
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

function getCurrentLocalDateTimeAndBounds() {
  const now = new Date();
  const y = now.getFullYear();
  const m = now.getMonth() + 1;
  const d = now.getDate();
  const pad = (n: number) => String(n).padStart(2, "0");
  const isLeap = (yr: number) => (yr % 4 === 0 && yr % 100 !== 0) || yr % 400 === 0;
  const safeDay = (yr: number) => (m === 2 && d === 29 && !isLeap(yr) ? 28 : d);
  return {
    today: `${y}-${pad(m)}-${pad(d)}`,
    nowTime: `${pad(now.getHours())}:${pad(now.getMinutes())}`,
    minDate: `${y - 120}-${pad(m)}-${pad(safeDay(y - 120))}`,
    maxDate: `${y + 120}-${pad(m)}-${pad(safeDay(y + 120))}`,
  };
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
  const [dob, setDob] = useState("2000-01-01");
  const [time, setTime] = useState("12:00");
  const [dateBounds, setDateBounds] = useState<{ min: string; max: string }>({
    min: "1906-01-01",
    max: "2146-12-31",
  });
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
  const [patrikaMeta, setPatrikaMeta] = useState<KundliPatrikaMeta>({
    fatherName: "",
    motherName: "",
    grandfatherName: "",
    gotra: "",
    panditName: DEFAULT_PANDIT_META.panditName,
    panditPhone: DEFAULT_PANDIT_META.panditPhone,
    panditAddress: DEFAULT_PANDIT_META.panditAddress,
  });
  const [borderStyle, setBorderStyle] = useState<PatrikaBorderStyle>("classic");
  const [loadedFromProfile, setLoadedFromProfile] = useState(false);
  const userEditedRef = useRef(false);
  // Whose family details are in the form: they are not printed on anybody else's chart.
  const [familyTypedFor, setFamilyTypedFor] = useState({ key: "", name: "" });
  const [pdfProgress, setPdfProgress] = useState<string | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [dashaView, setDashaView] = useState<"table" | "cards">("table");
  const [dashaFilter, setDashaFilter] = useState<string>("all");
  const [openAdKey, setOpenAdKey] = useState<string | null>(null);
  const [openPdKey, setOpenPdKey] = useState<string | null>(null);
  const [openSdKey, setOpenSdKey] = useState<string | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);

  async function openPreviewModal() {
    if (!report) return;
    await loadBooklet();
    preloadDirectPdf();
    setPreviewOpen(true);
  }

  async function handleDownloadDirectPdf(ink: "colour" | "bw" = "colour") {
    if (!report || pdfProgress) return;
    setPdfProgress(lang === "hi" ? "तैयारी..." : "Preparing...");
    try {
      await loadBooklet();
      const filename = `JustShadi-Kundli-${report.name || "Member"}${ink === "bw" ? "-BW" : ""}.pdf`;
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
    const cur = getCurrentLocalDateTimeAndBounds();
    setDateBounds({ min: cur.minDate, max: cur.maxDate });
    if (!prefill && !userEditedRef.current) {
      setDob(cur.today);
      setTime(cur.nowTime);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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
    let active = true;
    // Ask who is signed in first, so visitors do not get a failed request for saved charts or profile details.
    fetch("/api/auth/session", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then(async (session: { signedIn?: boolean; user?: { role?: string } } | null) => {
        if (!active || !session?.signedIn) return;
        const role = session.user?.role ?? "";
        const isMember = role === "MEMBER" || role === "PARENT_DELEGATE";
        const [savedRes, profileRes] = await Promise.all([
          fetch("/api/kundli/saved").then((r) => (r.ok ? r.json() : null)).catch(() => null),
          isMember && !prefill
            ? fetch("/api/profile/me", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).catch(() => null)
            : Promise.resolve(null),
        ]);
        if (!active) return;
        if (savedRes?.ok && Array.isArray(savedRes.items)) setSavedItems(savedRes.items);
        if (profileRes?.ok && profileRes.profile && !userEditedRef.current) {
          const filled = mapProfileToKundli(profileRes.profile);
          if (filled) {
            setMode("birth");
            setName(filled.name);
            setGender(filled.gender);
            setDob(filled.dob);
            setTime(filled.time);
            setTimeUnknown(filled.timeUnknown);
            setGeo({
              place: filled.place,
              lat: filled.lat,
              lng: filled.lng,
              tzOffsetHours: filled.tzOffsetHours,
            });
            setLoadedFromProfile(true);
          }
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [embedded, externalSavedCharts, prefill]);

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

        {loadedFromProfile ? (
          <p role="note" className="rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-2 text-xs font-semibold text-emerald-950">
            {lang === "hi"
              ? "आपकी JustShadi प्रोफ़ाइल से जन्म विवरण स्वतः भरे गए हैं।"
              : "Pre-filled from your saved JustShadi profile birth details."}
          </p>
        ) : (
          name === "Sample Chart" && <SampleDataNotice lang={lang} />
        )}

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

        {/* 3 Distinct Coloured Heritage Cards: Birth Details (Left) | Family Details (Right Top) + Pandit Ji Details (Right Bottom) */}
        <div className={embedded ? "grid grid-cols-1 xl:grid-cols-[minmax(0,1.22fr)_minmax(0,1fr)] gap-4 items-start" : "space-y-4"}>
          {/* Box 1 (Left): Birth Details — Warm Saffron-Parchment */}
          <fieldset className="rounded-2xl border border-[#D8AE63] bg-[#FFF7E8] p-4 space-y-3.5 min-w-0 shadow-xs">
            <legend className="px-2.5 py-0.5 rounded-full bg-[#F5DDB0] border border-[#D8AE63]/70 text-[10.5px] font-bold uppercase tracking-widest text-[#5C1A1B]">
              {lang === "hi" ? "1. जन्म विवरण" : "1. Birth Details"}
            </legend>

            <div className="grid grid-cols-1 sm:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] gap-3">
              <div>
                <label htmlFor="fk-full-name" className="block text-[11px] font-semibold uppercase tracking-wider text-maroon/80 mb-1">
                  {lang === "hi" ? "पूरा नाम" : "Full Name"}
                </label>
                <input
                  id="fk-full-name"
                  aria-label={lang === "hi" ? "पूरा नाम" : "Full Name"}
                  type="text"
                  maxLength={80}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full min-h-[42px] rounded-xl border border-[#D8AE63]/75 bg-white px-3 py-2 text-sm font-medium text-maroon focus:outline-none focus:border-maroon"
                />
              </div>

              <div>
                <label htmlFor="fk-gender" className="block text-[11px] font-semibold uppercase tracking-wider text-maroon/80 mb-1">
                  {lang === "hi" ? "लिंग (विवाह बल)" : "Gender (Vivah Bal)"}
                </label>
                <select
                  id="fk-gender"
                  aria-label={lang === "hi" ? "लिंग (विवाह बल हेतु)" : "Gender (For Vivah Timing)"}
                  value={gender}
                  onChange={(e) => setGender(e.target.value as "male" | "female")}
                  className="w-full min-h-[42px] rounded-xl border border-[#D8AE63]/75 bg-white px-3 py-2 text-sm text-maroon focus:outline-none focus:border-maroon"
                >
                  <option value="male">{lang === "hi" ? "वर / पुरुष (Surya Bal)" : "Male / Groom (Surya Bal)"}</option>
                  <option value="female">{lang === "hi" ? "वधू / महिला (Guru Bal)" : "Female / Bride (Guru Bal)"}</option>
                </select>
              </div>
            </div>

            {mode === "birth" && (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="fk-dob" className="block text-[11px] font-semibold uppercase tracking-wider text-maroon/80 mb-1">
                      {lang === "hi" ? "जन्म तिथि" : "Birth Date"}
                    </label>
                    <input
                      id="fk-dob"
                      aria-label={lang === "hi" ? "जन्म तिथि" : "Birth Date"}
                      type="date"
                      value={dob}
                      min={dateBounds.min}
                      max={dateBounds.max}
                      onChange={(e) => {
                        userEditedRef.current = true;
                        setLoadedFromProfile(false);
                        setDob(e.target.value);
                      }}
                      className="w-full min-h-[42px] rounded-xl border border-[#D8AE63]/75 bg-white px-3 py-2 text-sm tabular-nums text-maroon focus:outline-none focus:border-maroon"
                    />
                  </div>
                  <div>
                    <label htmlFor="fk-time" className="block text-[11px] font-semibold uppercase tracking-wider text-maroon/80 mb-1">
                      {lang === "hi" ? "जन्म समय" : "Birth Time"}
                    </label>
                    <input
                      id="fk-time"
                      aria-label={lang === "hi" ? "समय" : "Time"}
                      type="time"
                      disabled={timeUnknown}
                      value={time}
                      onChange={(e) => {
                        userEditedRef.current = true;
                        setTime(e.target.value);
                      }}
                      className="w-full min-h-[42px] rounded-xl border border-[#D8AE63]/75 bg-white px-3 py-2 text-sm tabular-nums text-maroon disabled:opacity-50 focus:outline-none focus:border-maroon"
                    />
                  </div>
                </div>

                <KundliLocationField
                  value={geo}
                  dobForGhati={dob}
                  lang={lang}
                  showCoordSummary
                  enableBrowseMode={embedded}
                  onChange={(next) => {
                    userEditedRef.current = true;
                    setGeo(next);
                  }}
                  onTimeConverted={(hhmm) => {
                    userEditedRef.current = true;
                    setTime(hhmm);
                    setTimeUnknown(false);
                  }}
                />

                <label className="inline-flex items-center gap-2 text-xs font-medium text-maroon/85 cursor-pointer pt-0.5">
                  <input
                    type="checkbox"
                    checked={timeUnknown}
                    onChange={(e) => setTimeUnknown(e.target.checked)}
                    className="h-4 w-4 rounded accent-maroon"
                  />
                  <span>
                    {lang === "hi"
                      ? "सटीक जन्म समय अज्ञात (केवल चंद्र राशि व नक्षत्र दिखाएं)"
                      : "Don't know exact birth time (rely on Noon Moon without strict Lagna)"}
                  </span>
                </label>
              </>
            )}

            {mode === "nakshatra" && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                <select aria-label="Rashi (Moon sign)" value={rashiIndex} onChange={(e) => setRashiIndex(Number(e.target.value))} className="min-h-[42px] rounded-xl border border-[#D8AE63]/75 bg-white px-3 text-sm text-maroon">
                  {RASHIS.map((r) => (
                    <option key={r.index} value={r.index}>{lang === "hi" ? r.hi : r.en}</option>
                  ))}
                </select>
                <select aria-label="Nakshatra" value={nakshatraIndex} onChange={(e) => setNakshatraIndex(Number(e.target.value))} className="min-h-[42px] rounded-xl border border-[#D8AE63]/75 bg-white px-3 text-sm text-maroon">
                  {NAKSHATRAS.map((n) => (
                    <option key={n.index} value={n.index}>{lang === "hi" ? n.hi : n.en}</option>
                  ))}
                </select>
                <select aria-label="Charan (pada)" value={charan} onChange={(e) => setCharan(Number(e.target.value))} className="min-h-[42px] rounded-xl border border-[#D8AE63]/75 bg-white px-3 text-sm text-maroon">
                  {[1, 2, 3, 4].map((p) => (
                    <option key={p} value={p}>Pada {p}</option>
                  ))}
                </select>
              </div>
            )}

            {/* Visual Border Design Preview Picker */}
            <div className="pt-3 border-t border-[#D8AE63]/45 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-maroon/80">
                  {lang === "hi" ? "पत्रिका PDF बॉर्डर डिज़ाइन चुनें" : "Choose Patrika PDF Border Design"}
                </span>
                <span className="text-[10.5px] font-medium text-maroon/65">
                  {borderStyle === "swastik"
                    ? lang === "hi" ? "चयनित: स्वस्तिक" : "Selected: Swastik"
                    : lang === "hi" ? "चयनित: पारंपरिक तोरण" : "Selected: Classic Toran"}
                </span>
              </div>
              <div
                className="grid grid-cols-1 sm:grid-cols-2 gap-2.5"
                role="group"
                aria-label={lang === "hi" ? "कुंडली बॉर्डर चुनें" : "Select Kundli border style"}
              >
                {([
                  {
                    id: "classic" as const,
                    title: lang === "hi" ? "पारंपरिक तोरण" : "Classic Toran",
                    desc: lang === "hi" ? "कमल कोने व सुनहरी दोहरी रेखा" : "Lotus corners & double gold rule",
                    thumbClass: "js-border-thumb-classic",
                  },
                  {
                    id: "swastik" as const,
                    title: lang === "hi" ? "स्वस्तिक बॉर्डर" : "Swastik Border",
                    desc: lang === "hi" ? "चारों ओर लाल-सुनहरा स्वस्तिक फ़्रेम" : "Repeating red & gold Swastik frame",
                    thumbClass: "js-border-thumb-swastik",
                  },
                ]).map((opt) => {
                  const active = borderStyle === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setBorderStyle(opt.id)}
                      className={`group relative flex items-center gap-3 rounded-xl border-2 p-2 text-left transition-all ${
                        active
                          ? "border-maroon bg-white shadow-sm ring-2 ring-gold/40"
                          : "border-[#D8AE63]/55 bg-white/65 hover:bg-white hover:border-maroon/45"
                      }`}
                    >
                      {/* Miniature live A4 sheet preview */}
                      <div className={`js-border-thumb ${opt.thumbClass} w-[44px] h-[58px] shrink-0`} aria-hidden="true">
                        <div className="w-full h-[9px] rounded-[1px] bg-[#9B1420]" />
                        <div className="w-full h-[3px] mt-[2px] bg-[#E8890C]/70 rounded-full" />
                        <div className="w-[78%] h-[16px] mt-[3px] rounded-[1px] border border-[#B8860B]/60 bg-[#FFF3D6]" />
                        <div className="w-[78%] h-[2px] mt-[3px] bg-[#9B1420]/30 rounded-full" />
                        <div className="w-[60%] h-[2px] mt-[2px] bg-[#9B1420]/20 rounded-full" />
                      </div>
                      <div className="min-w-0 flex-1 pr-5">
                        <div className={`text-xs font-bold leading-snug ${active ? "text-maroon" : "text-maroon/85"}`}>
                          {opt.title}
                        </div>
                        <div className="text-[10.5px] leading-snug text-ink-muted mt-0.5">
                          {opt.desc}
                        </div>
                      </div>
                      {active ? (
                        <span className="absolute top-2 right-2 flex h-5 w-5 items-center justify-center rounded-full bg-maroon text-gold-soft shadow-xs" aria-hidden="true">
                          <Check className="h-3 w-3" strokeWidth={3} />
                        </span>
                      ) : (
                        <span className="absolute top-2 right-2 h-5 w-5 rounded-full border border-[#D8AE63]/70 bg-white/80" aria-hidden="true" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {computed.error && <p className="text-xs font-semibold text-rose-700">{computed.error}</p>}
          </fieldset>

          {/* Right Column: Two Separate Coloured Boxes (Family Details + Pandit Ji Details, Admin Only) */}
          {embedded && (
            <div className="flex flex-col gap-4 min-w-0">
              {/* Box 2 (Right Top): Family Details — Soft Kumkum-Rose */}
              {full && (
                <fieldset className="rounded-2xl border border-[#DDA5AD] bg-[#FDEEEF] p-4 space-y-3 min-w-0 shadow-xs">
                  <legend className="px-2.5 py-0.5 rounded-full bg-[#F7D6DA] border border-[#DDA5AD]/70 flex items-center gap-1.5 text-[10.5px] font-bold uppercase tracking-widest text-[#6B1226]">
                    <span>{lang === "hi" ? "2. पारिवारिक विवरण" : "2. Family Details"}</span>
                    <span className="text-[9px] font-semibold opacity-80">{lang === "hi" ? "· वैकल्पिक" : "· Admin"}</span>
                  </legend>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#6B1226]/75 -mt-0.5">
                    <span>
                      {lang === "hi" ? "पृष्ठ 2 पर नाम व गोत्र छपेंगे (खाली = बिंदु रेखा)" : "Prints on Page 2 · blank keeps dotted lines"}
                    </span>
                    {(patrikaMeta.fatherName || patrikaMeta.motherName || patrikaMeta.grandfatherName || patrikaMeta.gotra) && (
                      <button
                        type="button"
                        onClick={() =>
                          setPatrikaMeta((prev) => ({
                            ...prev,
                            fatherName: "",
                            motherName: "",
                            grandfatherName: "",
                            gotra: "",
                          }))
                        }
                        className="font-semibold text-[#6B1226] underline hover:text-maroon-deep"
                      >
                        {lang === "hi" ? "साफ करें" : "Clear"}
                      </button>
                    )}
                  </div>

                  {familyStale && (
                    <div role="alert" className="rounded-xl border border-amber-400 bg-amber-50 px-3 py-2 text-xs text-amber-950 flex flex-wrap items-center justify-between gap-2">
                      <span>
                        {lang === "hi"
                          ? `विवरण “${familyTypedFor.name}” का है, इसलिए “${report?.name}” पर नहीं छपेगा।`
                          : `Typed for “${familyTypedFor.name}” — won't print on “${report?.name}”.`}
                      </span>
                      <span className="flex gap-3">
                        <button type="button" className="font-bold underline" onClick={() => setFamilyTypedFor({ key: chartKey, name: report?.name ?? "" })}>
                          {lang === "hi" ? "इन्हीं पर छापें" : "Use here"}
                        </button>
                        <button type="button" className="font-bold underline" onClick={() => setPatrikaMeta((prev) => ({ panditName: prev.panditName, panditPhone: prev.panditPhone, panditAddress: prev.panditAddress }))}>
                          {lang === "hi" ? "साफ करें" : "Clear"}
                        </button>
                      </span>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label htmlFor="fk-father-name" className="block text-[11px] font-semibold uppercase tracking-wider text-[#6B1226]/85 mb-1">
                        {lang === "hi" ? "पिता का नाम (श्री)" : "Father's Name (Shree)"}
                      </label>
                      <input
                        id="fk-father-name"
                        type="text"
                        maxLength={80}
                        value={patrikaMeta.fatherName ?? ""}
                        disabled={familyStale}
                        onChange={(e) => setFamilyField("fatherName", e.target.value)}
                        placeholder={lang === "hi" ? "राजेश कुमार अग्रवाल" : "Rajesh Kumar Aggarwal"}
                        className="w-full min-h-[40px] rounded-xl border border-[#DDA5AD]/80 bg-white px-3 py-1.5 text-sm text-maroon disabled:opacity-60 focus:outline-none focus:border-[#9B1420]"
                      />
                    </div>
                    <div>
                      <label htmlFor="fk-mother-name" className="block text-[11px] font-semibold uppercase tracking-wider text-[#6B1226]/85 mb-1">
                        {lang === "hi" ? "माता का नाम (श्रीमती)" : "Mother's Name (Smt.)"}
                      </label>
                      <input
                        id="fk-mother-name"
                        type="text"
                        maxLength={80}
                        value={patrikaMeta.motherName ?? ""}
                        disabled={familyStale}
                        onChange={(e) => setFamilyField("motherName", e.target.value)}
                        placeholder={lang === "hi" ? "सुनीता अग्रवाल" : "Sunita Aggarwal"}
                        className="w-full min-h-[40px] rounded-xl border border-[#DDA5AD]/80 bg-white px-3 py-1.5 text-sm text-maroon disabled:opacity-60 focus:outline-none focus:border-[#9B1420]"
                      />
                    </div>
                    <div>
                      <label htmlFor="fk-grandfather-name" className="block text-[11px] font-semibold uppercase tracking-wider text-[#6B1226]/85 mb-1">
                        {lang === "hi" ? "दादा का नाम (श्री)" : "Grandfather's Name"}
                      </label>
                      <input
                        id="fk-grandfather-name"
                        type="text"
                        maxLength={80}
                        value={patrikaMeta.grandfatherName ?? ""}
                        disabled={familyStale}
                        onChange={(e) => setFamilyField("grandfatherName", e.target.value)}
                        placeholder={lang === "hi" ? "रमेश चंद अग्रवाल" : "Ramesh Chand Aggarwal"}
                        className="w-full min-h-[40px] rounded-xl border border-[#DDA5AD]/80 bg-white px-3 py-1.5 text-sm text-maroon disabled:opacity-60 focus:outline-none focus:border-[#9B1420]"
                      />
                    </div>
                    <div>
                      <label htmlFor="fk-gotra" className="block text-[11px] font-semibold uppercase tracking-wider text-[#6B1226]/85 mb-1">
                        {lang === "hi" ? "गोत्र" : "Gotra"}
                      </label>
                      <input
                        id="fk-gotra"
                        type="text"
                        maxLength={60}
                        value={patrikaMeta.gotra ?? ""}
                        disabled={familyStale}
                        onChange={(e) => setFamilyField("gotra", e.target.value)}
                        placeholder={lang === "hi" ? "सिंघल / भारद्वाज" : "Singhal / Bhardwaj"}
                        className="w-full min-h-[40px] rounded-xl border border-[#DDA5AD]/80 bg-white px-3 py-1.5 text-sm text-maroon disabled:opacity-60 focus:outline-none focus:border-[#9B1420]"
                      />
                    </div>
                  </div>
                </fieldset>
              )}

              {/* Box 3 (Right Bottom): Pandit Ji Details — Calm Tulsi-Sage */}
              <fieldset className="rounded-2xl border border-[#9DC0A0] bg-[#EEF6EF] p-4 space-y-3 min-w-0 shadow-xs">
                <legend className="px-2.5 py-0.5 rounded-full bg-[#D4E9D6] border border-[#9DC0A0]/70 flex items-center gap-1.5 text-[10.5px] font-bold uppercase tracking-widest text-[#174A2B]">
                  <span>{lang === "hi" ? `${full ? "3. " : "2. "}पंडित जी विवरण` : `${full ? "3. " : "2. "}Pandit Ji Details`}</span>
                  <span className="text-[9px] font-semibold opacity-80">{lang === "hi" ? "· मुखपृष्ठ" : "· Cover Box"}</span>
                </legend>

                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#174A2B]/80 -mt-0.5">
                  <span>
                    {lang === "hi" ? "पृष्ठ 1 के सफेद बॉक्स में छपता है" : "Prints inside the white box on Page 1"}
                  </span>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() =>
                        setPatrikaMeta((prev) => ({
                          ...prev,
                          panditName: DEFAULT_PANDIT_META.panditName,
                          panditPhone: DEFAULT_PANDIT_META.panditPhone,
                          panditAddress: DEFAULT_PANDIT_META.panditAddress,
                        }))
                      }
                      className="font-semibold text-[#174A2B] underline hover:text-maroon"
                    >
                      {lang === "hi" ? "डिफ़ॉल्ट भरें" : "Default Pandit Ji"}
                    </button>
                    {(patrikaMeta.panditName || patrikaMeta.panditPhone || patrikaMeta.panditAddress) && (
                      <button
                        type="button"
                        onClick={() =>
                          setPatrikaMeta((prev) => ({
                            ...prev,
                            panditName: "",
                            panditPhone: "",
                            panditAddress: "",
                          }))
                        }
                        className="font-semibold text-maroon underline hover:text-maroon-deep"
                      >
                        {lang === "hi" ? "साफ करें" : "Clear"}
                      </button>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)] gap-2.5">
                  <div>
                    <label htmlFor="fk-pandit-name" className="block text-[11px] font-semibold uppercase tracking-wider text-[#174A2B]/85 mb-1">
                      {lang === "hi" ? "निर्माता (पंडित जी)" : "Created by (Pandit Ji)"}
                    </label>
                    <input
                      id="fk-pandit-name"
                      type="text"
                      maxLength={80}
                      value={patrikaMeta.panditName ?? ""}
                      onChange={(e) => setPatrikaMeta((prev) => ({ ...prev, panditName: e.target.value }))}
                      placeholder={lang === "hi" ? "पं. संतोष कुमार शास्त्री" : "Pt. Santosh Kumar Shastri"}
                      className="w-full min-h-[40px] rounded-xl border border-[#9DC0A0]/85 bg-white px-3 py-1.5 text-sm text-maroon focus:outline-none focus:border-[#174A2B]"
                    />
                  </div>
                  <div>
                    <label htmlFor="fk-pandit-phone" className="block text-[11px] font-semibold uppercase tracking-wider text-[#174A2B]/85 mb-1">
                      {lang === "hi" ? "पंडित जी का नंबर" : "Pandit Ji's Number"}
                    </label>
                    <input
                      id="fk-pandit-phone"
                      type="tel"
                      maxLength={24}
                      value={patrikaMeta.panditPhone ?? ""}
                      onChange={(e) => setPatrikaMeta((prev) => ({ ...prev, panditPhone: e.target.value }))}
                      placeholder={lang === "hi" ? "92502 31375" : "e.g. 92502 31375"}
                      className="w-full min-h-[40px] rounded-xl border border-[#9DC0A0]/85 bg-white px-3 py-1.5 text-sm tabular-nums text-maroon focus:outline-none focus:border-[#174A2B]"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label htmlFor="fk-pandit-address" className="block text-[11px] font-semibold uppercase tracking-wider text-[#174A2B]/85 mb-1">
                      {lang === "hi" ? "पंडित जी का पता (वैकल्पिक)" : "Address of Pandit Ji (Optional)"}
                    </label>
                    <input
                      id="fk-pandit-address"
                      type="text"
                      maxLength={140}
                      value={patrikaMeta.panditAddress ?? ""}
                      onChange={(e) => setPatrikaMeta((prev) => ({ ...prev, panditAddress: e.target.value }))}
                      placeholder={lang === "hi" ? "कार्यालय A7/14, सेक्टर 15, रोहिणी, दिल्ली 110089" : "Office A7/14, Sector 15, Rohini, Delhi 110089"}
                      className="w-full min-h-[40px] rounded-xl border border-[#9DC0A0]/85 bg-white px-3 py-1.5 text-sm text-maroon focus:outline-none focus:border-[#174A2B]"
                    />
                  </div>
                </div>
              </fieldset>
            </div>
          )}
        </div>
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

              <div className="flex flex-col items-start lg:items-end gap-2 shrink-0 no-print">
                <div className="flex flex-wrap lg:justify-end gap-2">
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
                </div>
                <div className="flex flex-wrap lg:justify-end gap-2">
                <button
                  type="button"
                  onPointerEnter={preloadDirectPdf}
                  onFocus={preloadDirectPdf}
                  onClick={() => void openPreviewModal()}
                  className="inline-flex items-center gap-2 min-h-[42px] rounded-xl border border-gold/45 bg-white/15 px-4 py-2 text-xs font-bold text-ivory hover:bg-white/25 transition-colors whitespace-nowrap"
                >
                  <Eye className="h-4 w-4 text-gold-soft" />
                  <span>{lang === "hi" ? "PDF देखें / चुनें" : "Preview / Select Parts"}</span>
                </button>
                <button
                  type="button"
                  disabled={Boolean(pdfProgress)}
                  onPointerEnter={preloadDirectPdf}
                  onFocus={preloadDirectPdf}
                  onClick={() => void handleDownloadDirectPdf("colour")}
                  className="inline-flex items-center gap-2 min-h-[42px] rounded-xl bg-white text-maroon-deep px-4 py-2 text-xs font-bold hover:bg-ivory transition-colors disabled:opacity-70 whitespace-nowrap"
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
                <div className="inline-flex gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => void printBooklet("bw")}
                  className="inline-flex items-center gap-2 min-h-[42px] rounded-xl border border-gold/30 px-3.5 py-2 text-xs font-semibold text-gold-soft hover:bg-white/10 whitespace-nowrap"
                >
                  <Printer className="h-4 w-4" />
                  <span>{lang === "hi" ? "ब्लैक एंड व्हाइट प्रिंट" : "Black & White Print"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => void printBooklet()}
                  className="inline-flex items-center gap-2 min-h-[42px] rounded-xl border border-gold/30 px-3.5 py-2 text-xs font-semibold text-gold-soft hover:bg-white/10 whitespace-nowrap"
                >
                  <Printer className="h-4 w-4" />
                  <span>{lang === "hi" ? "प्रिंट" : "Print"}</span>
                </button>
                </div>
                </div>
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
                <p className="text-ivory/65 print:text-[#5C3A21]">{lang === "hi" ? "नामाक्षर" : "Name Letter"}</p>
                <p className="mt-0.5 font-serif text-base font-bold text-gold-soft print:text-[#2D0812] uppercase">{primarySyllable(report.avakahada.nakshatraEn, report.avakahada.syllables, report.avakahada.pada, lang)}</p>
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
                    [lang === "hi" ? "योग / करण" : "Yoga / Karana", `${lang === "hi" ? report.panchang.yogaNameHi : report.panchang.yogaNameEn} · ${lang === "hi" ? report.panchang.karanaNameHi : report.panchang.karanaNameEn}`],
                    [lang === "hi" ? "वर्ण / वश्य" : "Varna / Vashya", `${lang === "hi" ? report.avakahada.varnaHi : report.avakahada.varnaEn} · ${lang === "hi" ? report.avakahada.vashyaHi : report.avakahada.vashyaEn}`],
                    [lang === "hi" ? "गण / नाड़ी / योनि" : "Gana / Nadi / Yoni", `${report.avakahada.ganaEn} · ${report.avakahada.nadiEn} · ${report.avakahada.yoniEn}`],
                    [lang === "hi" ? "तत्व / पाया" : "Tatva / Paya", `${lang === "hi" ? report.avakahada.tatvaHi : report.avakahada.tatvaEn} · ${lang === "hi" ? report.avakahada.payaHi : report.avakahada.payaEn}`],
                    [lang === "hi" ? "रज्जु" : "Rajju", lang === "hi" ? report.avakahada.rajjuHi : report.avakahada.rajjuEn],
                    [lang === "hi" ? "नामाक्षर" : "Name Letter", primarySyllable(report.avakahada.nakshatraEn, report.avakahada.syllables, report.avakahada.pada, lang).toUpperCase()],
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

          {/* Panel 4: Vimshottari (5-Level Live + Combined MD/AD with Interactive PD/SD/PrD Drill-Down), Yogini & Chara Dashas */}
          {tab === "dashas" && (() => {
            const birthMs = Date.parse(report.dob);
            const ageYears = (iso: string) => Math.max(0, Math.floor((Date.parse(iso) - birthMs) / (365.2425 * 86400000) + 0.005));
            const spanDays = (startIso: string, endIso: string) => Math.max(0, (Date.parse(endIso) - Date.parse(startIso)) / 86400000);
            const planetLabel = (key: string) => {
              const info = PLANET_NAMES[key as PlanetKey];
              return info ? (lang === "hi" ? info.hi : info.en) : key;
            };
            const fiveLevel = getCurrentFiveLevelDasha(report.vimshottari.periods);
            const visiblePeriods = report.vimshottari.periods.filter((md) => {
              if (dashaFilter === "current") return md.isCurrent;
              if (dashaFilter !== "all") return md.lord === dashaFilter;
              return true;
            });
            return (
              <div className="rounded-3xl border border-gold/30 bg-cream/90 p-5 space-y-6 shadow-sm">
                <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-gold/20 pb-3">
                  <div>
                    <h2 className="font-serif text-2xl font-bold text-maroon">
                      {lang === "hi" ? "सभी दशाएँ — संपूर्ण क्रम एवं अवधि" : "All Dashas — Complete Sequence & Periods"}
                    </h2>
                    <p className="text-xs text-maroon/75 mt-0.5">
                      {lang === "hi"
                        ? "विंशोत्तरी (महादशा → अंतर्दशा → प्रत्यंतर → सूक्ष्म → प्राण), योगिनी व जैमिनी चर दशा एक ही क्रम में अवधि सहित।"
                        : "Vimshottari (MD → AD → PD → SD → PrD), Yogini & Jaimini Chara dashas merged together in sequence with period durations."}
                    </p>
                  </div>
                </div>
                {fiveLevel && (
                  <div className="rounded-2xl border border-gold/40 bg-maroon-deep text-ivory p-4 shadow-md space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="font-serif text-lg font-bold text-gold-soft">
                        {lang === "hi" ? "वर्तमान 5-स्तरीय विंशोत्तरी दशा (महादशा → प्राण दशा)" : "Running Now · Complete 5-Level Vimshottari Dasha"}
                      </h3>
                      <span className="text-[11px] font-mono text-ivory/75">
                        {lang === "hi" ? "समय भारतीय मानक (IST)" : "All timestamps in IST (+05:30)"}
                      </span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 text-xs">
                      {[
                        { tag: lang === "hi" ? "महादशा (MD)" : "Mahadasha", p: fiveLevel.mahadasha },
                        { tag: lang === "hi" ? "अंतर्दशा (AD)" : "Antardasha", p: fiveLevel.antardasha },
                        { tag: lang === "hi" ? "प्रत्यंतर (PD)" : "Pratyantar", p: fiveLevel.pratyantar },
                        { tag: lang === "hi" ? "सूक्ष्म (SD)" : "Sookshma", p: fiveLevel.sookshma },
                        { tag: lang === "hi" ? "प्राण (PrD)" : "Praana", p: fiveLevel.praana },
                      ].map(({ tag, p }) => (
                        <div key={tag} className="rounded-2xl border border-gold/30 bg-white/10 px-3 py-2.5 space-y-0.5">
                          <div className="text-[10px] font-bold uppercase tracking-wider text-gold-soft/90">{tag}</div>
                          <div className="font-serif text-base font-bold text-white">{planetLabel(p.lord)}</div>
                          <div className="font-mono text-[10.5px] text-ivory/80 tabular-nums leading-tight">
                            {p.startIst} →<br />{p.endIst}
                          </div>
                          <div className="text-[10px] font-semibold text-gold-soft">{formatDashaSpan(p.durationDays, lang)}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="rounded-2xl border border-gold/25 bg-white/80 p-4 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="font-serif text-xl font-bold text-maroon">
                        {lang === "hi" ? "1. विंशोत्तरी महादशा व अंतर्दशा (120 वर्ष)" : "1. Vimshottari Mahadasha & Antardasha"}
                      </h3>
                      <p className="text-xs text-maroon/75 mt-0.5 tabular-nums">
                        {lang === "hi" ? "जन्म समय भोग्य दशा:" : "Balance at birth:"}{" "}
                        <strong>{planetLabel(report.vimshottari.balanceLord)}</strong> ({report.vimshottari.balanceYears}y {report.vimshottari.balanceMonths}m {report.vimshottari.balanceDays}d)
                        {" · "}
                        {lang === "hi" ? "प्रत्यंतर / सूक्ष्म / प्राण देखने के लिए किसी भी पंक्ति पर क्लिक करें।" : "Click any row to drill down into Pratyantar → Sookshma → Praana."}
                      </p>
                    </div>
                    <div className="inline-flex rounded-xl border border-gold/25 bg-ivory p-0.5 text-xs font-semibold">
                      <button
                        type="button"
                        onClick={() => setDashaView("table")}
                        className={`px-3 py-1.5 rounded-lg transition-colors ${dashaView === "table" ? "bg-maroon text-gold-soft" : "text-maroon/75 hover:text-maroon"}`}
                      >
                        {lang === "hi" ? "संयुक्त तालिका" : "Combined Table"}
                      </button>
                      <button
                        type="button"
                        onClick={() => setDashaView("cards")}
                        className={`px-3 py-1.5 rounded-lg transition-colors ${dashaView === "cards" ? "bg-maroon text-gold-soft" : "text-maroon/75 hover:text-maroon"}`}
                      >
                        {lang === "hi" ? "कार्ड दृश्य" : "Compact Cards"}
                      </button>
                    </div>
                  </div>

                  {/* Quick Mahadasha Filter Pills */}
                  <div className="flex flex-wrap gap-1.5 text-[11px]">
                    <button
                      type="button"
                      onClick={() => setDashaFilter("all")}
                      className={`rounded-full px-3 py-1 font-semibold border transition-colors ${
                        dashaFilter === "all" ? "bg-maroon text-gold-soft border-maroon" : "bg-ivory text-maroon border-gold/30 hover:bg-parchment"
                      }`}
                    >
                      {lang === "hi" ? "सभी (120 वर्ष)" : "All 120 yrs"}
                    </button>
                    <button
                      type="button"
                      onClick={() => setDashaFilter("current")}
                      className={`rounded-full px-3 py-1 font-semibold border transition-colors ${
                        dashaFilter === "current" ? "bg-maroon text-gold-soft border-maroon" : "bg-amber-50 text-amber-950 border-amber-300 hover:bg-amber-100"
                      }`}
                    >
                      {lang === "hi" ? "★ वर्तमान महादशा" : "★ Running Now"}
                    </button>
                    {report.vimshottari.periods.map((md) => (
                      <button
                        key={md.lord}
                        type="button"
                        onClick={() => setDashaFilter(md.lord)}
                        className={`rounded-full px-2.5 py-1 font-semibold border transition-colors ${
                          dashaFilter === md.lord
                            ? "bg-maroon text-gold-soft border-maroon"
                            : "bg-white text-maroon/80 border-gold/25 hover:border-gold"
                        }`}
                      >
                        {planetLabel(md.lord)}
                      </button>
                    ))}
                  </div>

                  {dashaView === "table" ? (
                    <div tabIndex={0} role="region" aria-label="Combined Mahadasha and Antardasha Table" className="overflow-x-auto rounded-2xl border border-gold/30 bg-white">
                      <table className="w-full min-w-[700px] text-left text-xs border-collapse">
                        <thead className="sticky top-0 z-10 bg-maroon text-ivory">
                          <tr>
                            <th className="py-2.5 px-3 font-bold uppercase tracking-wide">{lang === "hi" ? "महादशा (अवधि)" : "Mahadasha (Span)"}</th>
                            <th className="py-2.5 px-3 font-bold uppercase tracking-wide">{lang === "hi" ? "महादशा / अंतर्दशा" : "MD / Antardasha"}</th>
                            <th className="py-2.5 px-3 font-bold uppercase tracking-wide text-center">{lang === "hi" ? "अवधि" : "Period"}</th>
                            <th className="py-2.5 px-3 font-bold uppercase tracking-wide">{lang === "hi" ? "प्रारंभ तिथि" : "Start Date"}</th>
                            <th className="py-2.5 px-3 font-bold uppercase tracking-wide">{lang === "hi" ? "समाप्ति तिथि" : "End Date"}</th>
                            <th className="py-2.5 px-3 font-bold uppercase tracking-wide text-center">{lang === "hi" ? "आयु" : "Age"}</th>
                            <th className="py-2.5 px-3 font-bold uppercase tracking-wide text-right">{lang === "hi" ? "प्रत्यंतर / स्थिति" : "Drill-Down / Status"}</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gold/15 tabular-nums">
                          {visiblePeriods.flatMap((md) => {
                            const mdCol = getPlanetColor(md.lord);
                            return md.antardashas.flatMap((ad, idx) => {
                              const adCol = getPlanetColor(ad.lord);
                              const isActive = Boolean(ad.isCurrent);
                              const adKey = `${md.lord}-${ad.lord}-${idx}`;
                              const adOpen = openAdKey === adKey;
                              const pds = adOpen ? getPratyantarDashas(ad) : [];
                              const out = [
                                <tr
                                  key={adKey}
                                  className={isActive ? "bg-amber-100/90 font-bold" : idx === 0 ? "bg-ivory/75 border-t-2 border-gold/40" : "hover:bg-ivory/50"}
                                >
                                  <td className="py-2 px-3 align-top whitespace-nowrap" style={{ borderLeft: `4px solid ${mdCol.dot}` }}>
                                    {idx === 0 ? (
                                      <div>
                                        <span className="font-serif text-sm font-bold" style={{ color: mdCol.ink }}>
                                          {planetLabel(md.lord)}
                                        </span>
                                        <span className="ml-1.5 text-[11px] text-maroon/70">({formatDashaSpan(spanDays(md.startDate, md.endDate), lang)})</span>
                                        <div className="font-mono text-[10.5px] text-maroon/70">
                                          {md.startDate} – {md.endDate}
                                        </div>
                                      </div>
                                    ) : (
                                      <span className="text-[11px] font-semibold" style={{ color: mdCol.ink }}>
                                        {planetLabel(md.lord)}
                                      </span>
                                    )}
                                  </td>
                                  <td className="py-2 px-3 whitespace-nowrap">
                                    <span className="font-bold" style={{ color: mdCol.ink }}>{planetLabel(md.lord)}</span>
                                    <span className="text-maroon/50 mx-1">/</span>
                                    <span className="font-bold" style={{ color: adCol.ink }}>{planetLabel(ad.lord)}</span>
                                  </td>
                                  <td className="py-2 px-3 text-center font-semibold text-maroon whitespace-nowrap">
                                    {formatDashaSpan(spanDays(ad.startDate, ad.endDate), lang)}
                                  </td>
                                  <td className="py-2 px-3 font-mono text-[11.5px] text-maroon/90 whitespace-nowrap">{ad.startDate}</td>
                                  <td className="py-2 px-3 font-mono text-[11.5px] text-maroon/90 whitespace-nowrap">{ad.endDate}</td>
                                  <td className="py-2 px-3 text-center text-maroon/85">
                                    {ageYears(ad.startDate)}–{ageYears(ad.endDate)}
                                  </td>
                                  <td className="py-2 px-3 text-right whitespace-nowrap">
                                    <div className="inline-flex items-center gap-2">
                                      {isActive && (
                                        <span className="inline-flex items-center rounded-full bg-maroon px-2 py-0.5 text-[10px] font-bold uppercase text-gold-soft">
                                          {lang === "hi" ? "वर्तमान" : "Now"}
                                        </span>
                                      )}
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setOpenAdKey(adOpen ? null : adKey);
                                          setOpenPdKey(null);
                                          setOpenSdKey(null);
                                        }}
                                        aria-expanded={adOpen}
                                        className="inline-flex items-center gap-1 rounded-full border border-gold/40 bg-white px-2.5 py-0.5 text-[10.5px] font-bold text-maroon hover:bg-parchment"
                                      >
                                        {adOpen ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
                                        <span>{lang === "hi" ? "प्रत्यंतर" : "PD / SD / PrD"}</span>
                                      </button>
                                    </div>
                                  </td>
                                </tr>,
                              ];
                              if (adOpen) {
                                out.push(
                                  <tr key={`${adKey}-pd`} className="bg-ivory/80">
                                    <td colSpan={7} className="p-3 border-l-4 border-gold">
                                      <div className="text-[11px] font-bold uppercase tracking-wider text-maroon mb-2">
                                        {lang === "hi"
                                          ? `${planetLabel(md.lord)} / ${planetLabel(ad.lord)} — प्रत्यंतर दशा (सूक्ष्म देखने हेतु क्लिक करें)`
                                          : `${planetLabel(md.lord)} / ${planetLabel(ad.lord)} — Pratyantar Dashas (click any to view Sookshma)`}
                                      </div>
                                      <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                                        {pds.map((pd, pIdx) => {
                                          const pdKey = `${adKey}-${pd.lord}-${pIdx}`;
                                          const pdOpen = openPdKey === pdKey;
                                          const sds = pdOpen ? getSookshmaDashas(pd) : [];
                                          const pdCol = getPlanetColor(pd.lord);
                                          return (
                                            <div key={pdKey} className={`rounded-xl border p-2 bg-white space-y-1.5 ${pd.isCurrent ? "border-maroon ring-1 ring-gold" : "border-gold/25"} ${pdOpen ? "md:col-span-3" : ""}`}>
                                              <button
                                                type="button"
                                                onClick={() => {
                                                  setOpenPdKey(pdOpen ? null : pdKey);
                                                  setOpenSdKey(null);
                                                }}
                                                aria-expanded={pdOpen}
                                                className="w-full flex items-center justify-between gap-2 text-left"
                                              >
                                                <span className="font-bold" style={{ color: pdCol.ink }}>
                                                  {planetLabel(ad.lord)}/{planetLabel(pd.lord)}{pd.isCurrent ? " ★" : ""}
                                                </span>
                                                <span className="font-mono text-[10.5px] text-maroon/80">
                                                  {pd.startIst} – {pd.endIst} ({formatDashaSpan(pd.durationDays, lang)})
                                                </span>
                                              </button>
                                              {pdOpen && (
                                                <div className="pt-2 border-t border-gold/20 space-y-2">
                                                  <div className="text-[10.5px] font-bold uppercase tracking-wider text-maroon/75">
                                                    {lang === "hi" ? "सूक्ष्म दशा (प्राण देखने हेतु क्लिक करें)" : "Sookshma Dashas (IST · click any to view Praana)"}
                                                  </div>
                                                  <div className="grid grid-cols-1 md:grid-cols-3 gap-1.5">
                                                    {sds.map((sd, sIdx) => {
                                                      const sdKey = `${pdKey}-${sd.lord}-${sIdx}`;
                                                      const sdOpen = openSdKey === sdKey;
                                                      const prds = sdOpen ? getPraanaDashas(sd) : [];
                                                      return (
                                                        <div key={sdKey} className={`rounded-lg border p-2 bg-ivory/70 space-y-1.5 ${sd.isCurrent ? "border-maroon bg-amber-50" : "border-gold/20"} ${sdOpen ? "md:col-span-3" : ""}`}>
                                                          <button
                                                            type="button"
                                                            onClick={() => setOpenSdKey(sdOpen ? null : sdKey)}
                                                            aria-expanded={sdOpen}
                                                            className="w-full flex items-center justify-between gap-2 text-left"
                                                          >
                                                            <span className="font-bold text-[11px]" style={{ color: getPlanetColor(sd.lord).ink }}>
                                                              {planetLabel(pd.lord)}/{planetLabel(sd.lord)}{sd.isCurrent ? " ★" : ""}
                                                            </span>
                                                            <span className="font-mono text-[10px] text-maroon/80">
                                                              {sd.startIst} – {sd.endIst} ({formatDashaSpan(sd.durationDays, lang)})
                                                            </span>
                                                          </button>
                                                          {sdOpen && (
                                                            <div className="pt-2 border-t border-gold/20">
                                                              <div className="text-[10px] font-bold uppercase tracking-wider text-maroon/75 mb-1.5">
                                                                {lang === "hi" ? "प्राण दशा (सटीक IST समय)" : "Praana Dashas (exact IST clock times)"}
                                                              </div>
                                                              <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
                                                                {prds.map((prd, rIdx) => (
                                                                  <div
                                                                    key={`${sdKey}-${prd.lord}-${rIdx}`}
                                                                    className={`rounded border px-2 py-1 text-[10px] flex items-center justify-between gap-1 ${
                                                                      prd.isCurrent ? "border-maroon bg-maroon text-gold-soft font-bold" : "border-gold/20 bg-white text-maroon/85"
                                                                    }`}
                                                                  >
                                                                    <span>{planetLabel(sd.lord)}/{planetLabel(prd.lord)}</span>
                                                                    <span className="font-mono tabular-nums">{prd.startIst} ({formatDashaSpan(prd.durationDays, lang)})</span>
                                                                  </div>
                                                                ))}
                                                              </div>
                                                            </div>
                                                          )}
                                                        </div>
                                                      );
                                                    })}
                                                  </div>
                                                </div>
                                              )}
                                            </div>
                                          );
                                        })}
                                      </div>
                                    </td>
                                  </tr>
                                );
                              }
                              return out;
                            });
                          })}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {visiblePeriods.map((md) => (
                        <details
                          key={md.lord}
                          open={md.isCurrent || dashaFilter !== "all"}
                          className={`rounded-2xl border transition-colors ${
                            md.isCurrent ? "border-maroon bg-ivory/90" : "border-gold/20 bg-ivory/40"
                          }`}
                        >
                          <summary className="cursor-pointer list-none px-4 py-3 flex flex-wrap items-center justify-between gap-3">
                            <div className="flex items-center gap-3">
                              <span className="font-serif text-base font-bold text-maroon">{planetLabel(md.lord)}</span>
                              <span className="text-xs text-maroon/70 tabular-nums">({formatDashaSpan(spanDays(md.startDate, md.endDate), lang)})</span>
                              {md.isCurrent && (
                                <span className="rounded-full bg-maroon px-2 py-0.5 text-[10px] font-bold text-gold-soft uppercase">
                                  {lang === "hi" ? "वर्तमान" : "Running"}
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
                                className={`rounded-xl border px-3 py-2 flex items-center justify-between gap-2 ${
                                  ad.isCurrent ? "border-maroon bg-maroon text-gold-soft font-semibold" : "border-gold/20 bg-cream text-maroon/80"
                                }`}
                              >
                                <span>{planetLabel(md.lord)} / {planetLabel(ad.lord)}</span>
                                <span className="font-mono text-[10px] tabular-nums text-right">
                                  {ad.startDate} – {ad.endDate} ({formatDashaSpan(spanDays(ad.startDate, ad.endDate), lang)})
                                </span>
                              </div>
                            ))}
                          </div>
                        </details>
                      ))}
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pt-2 border-t border-gold/20">
                  <div className="rounded-2xl border border-gold/25 bg-white/80 p-4 space-y-3">
                    <h3 className="font-serif text-lg font-bold text-maroon">
                      {lang === "hi" ? "2. योगिनी दशा (36 वर्ष)" : "2. Yogini Dasha (36-Year Cycle)"}
                    </h3>
                    <div className="space-y-1.5 text-xs">
                      {report.yogini.periods.slice(0, 8).map((y, idx) => (
                        <div key={idx} className={`flex items-center justify-between gap-2 rounded-xl px-3 py-2 border ${y.isCurrent ? "border-maroon bg-ivory font-bold text-maroon" : "border-gold/15 text-maroon/80"}`}>
                          <span>{y.yogini} ({planetLabel(y.lord)}, {formatDashaSpan(spanDays(y.startDate, y.endDate), lang)})</span>
                          <span className="font-mono tabular-nums whitespace-nowrap">{y.startDate} – {y.endDate}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="rounded-2xl border border-gold/25 bg-white/80 p-4 space-y-3">
                    <h3 className="font-serif text-lg font-bold text-maroon">
                      {lang === "hi" ? "3. जैमिनी चर दशा" : "3. Jaimini Chara Dasha"}
                    </h3>
                    <p className="text-[11px] text-maroon/70">{lang === "hi" ? report.charaDasha.directionHi : report.charaDasha.directionEn}</p>
                    <div className="space-y-1.5 text-xs">
                      {report.charaDasha.periods.map((c, idx) => (
                        <div key={idx} className={`flex items-center justify-between gap-2 rounded-xl px-3 py-2 border ${c.isCurrent ? "border-maroon bg-ivory font-bold text-maroon" : "border-gold/15 text-maroon/80"}`}>
                          <span>{lang === "hi" ? c.signHi : c.signEn} ({planetLabel(c.lord)}, {formatDashaSpan(spanDays(c.startDate, c.endDate), lang)})</span>
                          <span className="font-mono tabular-nums whitespace-nowrap">{c.startDate} – {c.endDate}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            );
          })()}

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

      {/* Printed Janam Patrika: 40 A4 pages in large type */}
      {printedReport && (
        <FreeKundliPrintBooklet
          report={printedReport}
          lang={lang}
          gender={gender}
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
          title={lang === "hi" ? "जन्म पत्रिका पूर्वावलोकन" : "Janam Patrika Preview"}
          subtitle={`${report.name} · ${full ? `${report.dob} · ${report.place}` : report.avakahada.rashiEn}`}
          rootRef={rootRef}
          filenameBase={`JustShadi-Kundli-${report.name || "Member"}`}
          lang={lang}
          onLangChange={setLang}
          borderStyle={borderStyle}
          onBorderStyleChange={setBorderStyle}
          sections={full ? KUNDLI_FULL_SECTIONS : KUNDLI_SHORT_SECTIONS}
          presets={full ? KUNDLI_FULL_PRESETS : []}
          onShare={() => void handleShare()}
          snapshotKey={`${lang}|${borderStyle}|${report.name}|${report.dob}|${report.time}|${report.place}|${ayanamsa}|${rahuMode}|${report.mode}|${embedded ? JSON.stringify(printMeta) : ""}`}
        />
      )}
    </div>
  );
}
