"use client";

import React, { useEffect, useId, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { motion } from "motion/react";
import { CheckCircle2, Download, Eye, Loader2, Printer, Share2, ShieldAlert, ShieldCheck } from "lucide-react";
import { shareFormattedSummary } from "@/lib/share-summary";
import { useToast } from "@/components/ToastProvider";
import { downloadPatrikaPdf, preloadDirectPdf } from "@/lib/direct-pdf";
import { MANGLIK_SECTIONS } from "@/lib/kundli-sections";
import { PatrikaPreviewModal } from "@/components/PatrikaPreviewModal";
import { printBlackAndWhite } from "@/lib/print-ink";
import {
  computeCompletePersonReport,
  type AyanamsaSystem,
  type FullPersonKundliReport,
  type RahuNodeMode,
} from "@justshadi/kundli";
import { KundliLocationField, type KundliGeoValue } from "@/components/KundliLocationField";
import dynamic from "next/dynamic";
import { useLanguage } from "@/components/LanguageContext";
import { SampleDataNotice } from "@/components/SampleDataNotice";
import { ToolsQuickSwitch } from "@/components/ToolsQuickSwitch";
import { VedicChartCard } from "@/components/VedicChartCard";
import type { KundliPersonPrefill } from "@/components/FreeKundliClient";

const loadBooklet = () => import("@/components/ManglikPrintBooklet");
const ManglikPrintBooklet = dynamic(() => loadBooklet().then((m) => m.ManglikPrintBooklet), { ssr: false });

/** Waits for the printed pages to be laid out before opening the print dialog. */
async function printBooklet(ink: "colour" | "bw" = "colour") {
  await loadBooklet();
  await document.fonts?.ready;
  requestAnimationFrame(() => requestAnimationFrame(() => (ink === "bw" ? printBlackAndWhite() : window.print())));
}

export function ManglikDoshaClient({
  embedded = false,
  defaultAyanamsa,
  prefill = null,
}: {
  embedded?: boolean;
  defaultAyanamsa?: AyanamsaSystem;
  prefill?: KundliPersonPrefill | null;
} = {}) {
  const langPillId = useId();
  const { toast } = useToast();
  const { lang, setLang } = useLanguage();
  const [name, setName] = useState("Sample Chart");
  const [dob, setDob] = useState("1995-05-15");
  const [time, setTime] = useState("10:30");
  const [timeUnknown, setTimeUnknown] = useState(false);
  const [geo, setGeo] = useState<KundliGeoValue>({
    place: "New Delhi, Delhi",
    lat: 28.6139,
    lng: 77.209,
    tzOffsetHours: 5.5,
  });
  const [ayanamsa, setAyanamsa] = useState<AyanamsaSystem>(defaultAyanamsa ?? "lahiri");
  const [rahuMode] = useState<RahuNodeMode>("true");
  const [pdfProgress, setPdfProgress] = useState<string | null>(null);
  // Which of the two download buttons shows the page counter.
  const [pdfInk, setPdfInk] = useState<"colour" | "bw">("colour");
  const [previewOpen, setPreviewOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  async function openPreviewModal() {
    if (!report) return;
    await loadBooklet();
    preloadDirectPdf();
    setPreviewOpen(true);
  }

  useEffect(() => {
    if (defaultAyanamsa) setAyanamsa(defaultAyanamsa);
  }, [defaultAyanamsa]);

  useEffect(() => {
    if (!prefill || !prefill.nonce) return;
    if (prefill.name) setName(prefill.name);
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

  const computed = useMemo<{ report: FullPersonKundliReport | null; error: string }>(() => {
    try {
      const rep = computeCompletePersonReport({
        name: name.trim() || "Member",
        mode: "birth",
        dob,
        time,
        timeUnknown,
        place: geo.place,
        lat: geo.lat,
        lng: geo.lng,
        tzOffsetHours: geo.tzOffsetHours,
        ayanamsa,
        rahuMode,
      });
      return { report: rep, error: "" };
    } catch (e) {
      return { report: null, error: e instanceof Error ? e.message : "Invalid birth details" };
    }
  }, [name, dob, time, timeUnknown, geo, ayanamsa, rahuMode]);

  const report = computed.report;
  const m = report?.manglik;
  const marsGochar = report?.personalGochar.rows[2];

  async function handleShare() {
    if (!report || !m) return;
    const summaryText =
      lang === "hi"
        ? [
            `॥ शुभ विवाह · *JustShadi मांगलिक दोष जांच* ॥`,
            "",
            `*नाम:* ${report.name} (${report.dob}${report.timeUnknown ? "" : ` · ${report.time}`})`,
            `• *स्थिति:* ${m.isManglik ? "मांगलिक" : "अमांगलिक"}${m.cancelled ? " (परिहार सहित)" : ""}`,
            `• *राशि:* ${report.avakahada.rashiHi} | *लग्न:* ${report.timeUnknown ? "—" : report.lagnaSignHi}`,
            "",
            `निःशुल्क विस्तृत जांच:`,
            `https://justshadi.in/manglik-dosha`,
          ].join("\n")
        : [
            `॥ शुभ विवाह · *JustShadi Manglik Dosha Check* ॥`,
            "",
            `*Name:* ${report.name} (${report.dob}${report.timeUnknown ? "" : ` · ${report.time}`})`,
            `• *Status:* ${m.isManglik ? "Manglik" : "Non-Manglik"}${m.cancelled ? " (Cancelled / Parihara)" : ""}`,
            `• *Moon Sign:* ${report.avakahada.rashiEn} | *Lagna:* ${report.timeUnknown ? "—" : report.lagnaSignEn}`,
            "",
            `Check full Lagna, Chandra & Shukra analysis:`,
            `https://justshadi.in/manglik-dosha`,
          ].join("\n");
    const outcome = await shareFormattedSummary({
      title: `JustShadi Manglik Check — ${report.name}`,
      text: summaryText,
      url: "https://justshadi.in/manglik-dosha",
    });
    if (outcome === "copied") {
      toast.success(lang === "hi" ? "मांगलिक सारांश कॉपी हो गया!" : "Manglik summary copied — ready to share!");
    } else if (outcome === "failed") {
      toast.error(lang === "hi" ? "साझा नहीं हो सका।" : "Could not share summary.");
    }
  }

  async function handleDownloadDirectPdf(ink: "colour" | "bw" = "colour") {
    if (!report || pdfProgress) return;
    setPdfInk(ink);
    setPdfProgress(lang === "hi" ? "तैयारी..." : "Preparing...");
    try {
      await loadBooklet();
      const filename = `JustShadi-Manglik-${report.name || "Member"}${ink === "bw" ? "-BW" : ""}.pdf`;
      const pages = await downloadPatrikaPdf({
        root: rootRef.current,
        filename,
        ink,
        onProgress: (cur, total) => setPdfProgress(`${cur}/${total}`),
      });
      toast.success(
        lang === "hi"
          ? `${pages} पृष्ठ की मांगलिक PDF डाउनलोड हो गई!`
          : `Downloaded ${pages}-page Manglik PDF directly!`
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
        <div className="no-print">
          <ToolsQuickSwitch currentPath="/manglik-dosha" />
        </div>
      )}

      {dob === "1995-05-15" && time === "10:30" && <SampleDataNotice lang={lang} />}

      {/* Editorial Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 no-print">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-gold-dark">
            {lang === "hi" ? "निःशुल्क कुज दोष व परिहार विश्लेषण" : "Lagna, Chandra & Shukra Kuja Review"}
          </p>
          {embedded ? (
            <h2 className="mt-1 font-serif text-2xl sm:text-3xl font-bold text-maroon-deep tracking-tight">
              {lang === "hi" ? "मांगलिक दोष व अपवाद (परिहार) जांच" : "Manglik Dosha & Cancellation Checker"}
            </h2>
          ) : (
            <h1 className="mt-1 font-serif text-3xl sm:text-4xl font-bold text-maroon-deep tracking-tight">
              {lang === "hi" ? "मांगलिक दोष व अपवाद (परिहार) जांच" : "Manglik Dosha & Cancellation Checker"}
            </h1>
          )}
          <p className="mt-2 max-w-2xl text-sm text-maroon-mid/85 leading-relaxed">
            {lang === "hi"
              ? "भाव 1, 2, 4, 7, 8 व 12 में मंगल की स्थिति, चंद्र व शुक्र कुंडली मिलान, गुरु दृष्टि, स्वराशि व 28+ आयु परिहार सहित।"
              : "Inspects Mars across houses 1, 2, 4, 7, 8 & 12 from Lagna, Moon, and Venus with classical Parashari cancellations and actionable guidance."}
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
                  active ? "text-gold-soft" : "text-maroon-mid/85 hover:text-maroon"
                }`}
              >
                {active && (
                  <motion.span
                    layoutId={`md-lang-${langPillId}`}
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

      {/* Inputs Form */}
      <div className="rounded-3xl border border-gold/25 bg-cream p-5 sm:p-6 shadow-sm space-y-4 no-print">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-maroon-mid/85 mb-1">
              {lang === "hi" ? "नाम" : "Full Name"}
            </label>
            <input aria-label={lang === "hi" ? "नाम" : "Full Name"}
              type="text"
              maxLength={80}
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full min-h-[44px] rounded-xl border border-gold/25 bg-ivory/70 px-3 py-2 text-sm text-maroon"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-maroon-mid/85 mb-1">
              {lang === "hi" ? "जन्म तिथि" : "Birth Date"}
            </label>
            <input aria-label={lang === "hi" ? "जन्म तिथि" : "Birth Date"}
              type="date"
              value={dob}
              min="1930-01-01"
              max="2025-12-31"
              onChange={(e) => setDob(e.target.value)}
              className="w-full min-h-[44px] rounded-xl border border-gold/25 bg-ivory/70 px-3 py-2 text-sm tabular-nums text-maroon"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-maroon-mid/85 mb-1">
              {lang === "hi" ? "जन्म समय" : "Birth Time"}
            </label>
            <input aria-label={lang === "hi" ? "जन्म समय" : "Birth Time"}
              type="time"
              disabled={timeUnknown}
              value={time}
              onChange={(e) => setTime(e.target.value)}
              className="w-full min-h-[44px] rounded-xl border border-gold/25 bg-ivory/70 px-3 py-2 text-sm tabular-nums text-maroon disabled:opacity-50"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-maroon-mid/85 mb-1">
              {lang === "hi" ? "अयनांश" : "Ayanamsa"}
            </label>
            <select aria-label={lang === "hi" ? "अयनांश" : "Ayanamsa"}
              value={ayanamsa}
              onChange={(e) => setAyanamsa(e.target.value as AyanamsaSystem)}
              className="w-full min-h-[44px] rounded-xl border border-gold/25 bg-ivory/70 px-3 py-2 text-sm text-maroon"
            >
              <option value="lahiri">N.C. Lahiri (Chitra)</option>
              <option value="raman">B.V. Raman</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-end">
          <KundliLocationField
            value={geo}
            dobForGhati={dob}
            lang={lang}
            enableBrowseMode
            compactBrowse={!embedded}
            showCoordSummary
            onChange={setGeo}
            onTimeConverted={(hhmm) => {
              setTime(hhmm);
              setTimeUnknown(false);
            }}
          />

          <div className="flex flex-wrap items-center justify-between gap-3 pb-1">
            <label className="inline-flex items-center gap-2 text-xs font-medium text-maroon/85 cursor-pointer">
              <input
                type="checkbox"
                checked={timeUnknown}
                onChange={(e) => setTimeUnknown(e.target.checked)}
                className="h-4 w-4 rounded accent-maroon"
              />
              <span>
                {lang === "hi" ? "सटीक जन्म समय ज्ञात नहीं" : "Don't know exact birth time (check Moon & Venus)"}
              </span>
            </label>

            <div className="flex flex-wrap items-center gap-2">
              {report && (
                <>
                  <button
                    type="button"
                    onPointerEnter={preloadDirectPdf}
                    onFocus={preloadDirectPdf}
                    onClick={() => void openPreviewModal()}
                    className="inline-flex items-center gap-1.5 min-h-[40px] rounded-xl border border-gold/40 bg-ivory px-3.5 py-2 text-xs font-bold text-maroon hover:bg-gold-soft/20"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    <span>{lang === "hi" ? "PDF देखें" : "Preview PDF"}</span>
                  </button>
                  <button
                    type="button"
                    disabled={Boolean(pdfProgress)}
                    onPointerEnter={preloadDirectPdf}
                    onFocus={preloadDirectPdf}
                    onClick={() => void handleDownloadDirectPdf("colour")}
                    className="inline-flex items-center gap-1.5 min-h-[40px] rounded-xl bg-maroon-deep text-ivory px-3.5 py-2 text-xs font-bold hover:bg-maroon transition-colors disabled:opacity-70"
                  >
                    {pdfProgress && pdfInk === "colour" ? <Loader2 className="h-3.5 w-3.5 animate-spin text-gold-soft" /> : <Download className="h-3.5 w-3.5 text-gold-soft" />}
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
                    className="inline-flex items-center gap-1.5 min-h-[40px] rounded-xl border border-gold/30 bg-ivory px-3.5 py-2 text-xs font-semibold text-maroon hover:bg-gold-soft/20 disabled:opacity-70"
                  >
                    {pdfProgress && pdfInk === "bw" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
                    <span>
                      {pdfProgress && pdfInk === "bw"
                        ? `PDF ${pdfProgress}`
                        : lang === "hi"
                          ? "B&W PDF डाउनलोड"
                          : "Download B&W PDF"}
                    </span>
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={() => void printBooklet()}
                className="inline-flex items-center gap-1.5 min-h-[40px] rounded-xl border border-gold/30 bg-ivory px-3.5 py-2 text-xs font-semibold text-maroon hover:bg-gold-soft/20"
              >
                <Printer className="h-3.5 w-3.5" />
                <span>{lang === "hi" ? "प्रिंट" : "Print"}</span>
              </button>
              <button
                type="button"
                onClick={() => void printBooklet("bw")}
                className="inline-flex items-center gap-1.5 min-h-[40px] rounded-xl border border-gold/30 bg-ivory px-3.5 py-2 text-xs font-semibold text-maroon hover:bg-gold-soft/20"
              >
                <Printer className="h-3.5 w-3.5" />
                <span>{lang === "hi" ? "ब्लैक एंड व्हाइट प्रिंट" : "Black & White Print"}</span>
              </button>
              {report && m && (
                <button
                  type="button"
                  onClick={() => void handleShare()}
                  className="inline-flex items-center gap-1.5 min-h-[40px] rounded-xl border border-gold/30 bg-ivory px-3.5 py-2 text-xs font-semibold text-maroon hover:bg-gold-soft/20"
                >
                  <Share2 className="h-3.5 w-3.5" />
                  <span>{lang === "hi" ? "साझा करें" : "Share"}</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {computed.error && <p className="text-xs font-semibold text-rose-700">{computed.error}</p>}
      </div>

      {/* Results Grid (Locks crisp 1-Page Side-by-Side A4 Print) */}
      {report && m && (
        <div className="grid grid-cols-1 lg:grid-cols-12 print:grid-cols-12 gap-6 print:gap-4 items-start print-avoid">
          <div className="lg:col-span-5 print:col-span-5">
            <VedicChartCard
              title={`${report.name} — ${lang === "hi" ? "मंगल (कुज) भाव चक्र" : "Kuja Placement Chart"}`}
              subtitle={lang === "hi" ? "गुलाबी चिन्हित भाव = 1, 2, 4, 7, 8, 12" : "Tinted zones highlight Kuja Bhavas (1, 2, 4, 7, 8, 12)"}
              lagnaIndex={report.lagnaSignIndex}
              planets={report.planets}
              highlightHouses={[1, 2, 4, 7, 8, 12]}
              highlightMars
              moonSignIndex={report.timeUnknown ? report.avakahada.rashiIndex : undefined}
              centerDateLabel={report.dob}
              lang={lang}
            />
          </div>

          <div className="lg:col-span-7 print:col-span-7 space-y-5 print:space-y-3">
            {/* Primary Status Card */}
            <div
              className={`rounded-3xl border p-6 space-y-4 ${
                !m.isManglik || m.cancelled
                  ? "border-emerald-200 bg-emerald-50/50"
                  : m.level === "high"
                  ? "border-rose-300 bg-rose-50/60"
                  : "border-amber-200 bg-amber-50/60"
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex items-center gap-2">
                  {!m.isManglik || m.cancelled ? (
                    <ShieldCheck className="h-6 w-6 text-emerald-700" />
                  ) : (
                    <ShieldAlert className="h-6 w-6 text-rose-700" />
                  )}
                  <h2 className="font-serif text-2xl font-bold text-maroon-deep">
                    {lang === "hi" ? m.labelHi : m.labelEn}
                  </h2>
                </div>
                {m.cancelled && (
                  <span className="rounded-full bg-emerald-100 border border-emerald-200 px-3 py-1 text-xs font-bold text-emerald-900">
                    {lang === "hi" ? "शास्त्रीय अपवाद से निरस्त" : "Cancelled via Exceptions"}
                  </span>
                )}
              </div>

              <p className="text-sm text-maroon/85 leading-relaxed">
                {lang === "hi" ? m.summaryHi : m.summaryEn}
              </p>

              {/* 3 Perspective Grid */}
              <div className="grid grid-cols-3 gap-3 pt-1">
                <div className="rounded-2xl bg-cream border border-gold/20 p-3 text-center">
                  <p className="text-[10px] uppercase font-semibold text-maroon-mid/85">{lang === "hi" ? "लग्न से मंगल" : "From Lagna"}</p>
                  <p className="mt-0.5 font-serif text-xl font-bold text-maroon-deep tabular-nums">
                    {report.timeUnknown ? "—" : `H-${m.marsHouseLagna}`}
                  </p>
                </div>
                <div className="rounded-2xl bg-cream border border-gold/20 p-3 text-center">
                  <p className="text-[10px] uppercase font-semibold text-maroon-mid/85">{lang === "hi" ? "चंद्र से मंगल" : "From Moon"}</p>
                  <p className="mt-0.5 font-serif text-xl font-bold text-maroon-deep tabular-nums">H-{m.marsHouseMoon}</p>
                </div>
                <div className="rounded-2xl bg-cream border border-gold/20 p-3 text-center">
                  <p className="text-[10px] uppercase font-semibold text-maroon-mid/85">{lang === "hi" ? "शुक्र से मंगल" : "From Venus"}</p>
                  <p className="mt-0.5 font-serif text-xl font-bold text-maroon-deep tabular-nums">H-{m.marsHouseVenus}</p>
                </div>
              </div>
            </div>

            {/* Cancellations / Parihara */}
            <div className="rounded-3xl border border-gold/25 bg-cream p-5 space-y-3">
              <h3 className="font-serif text-lg font-bold text-maroon-deep">
                {lang === "hi" ? "पराशरी अपवाद एवं परिहार विश्लेषण" : "Parashari Exceptions & Cancellation Factors"}
              </h3>
              {(lang === "hi" ? m.exceptionsHi : m.exceptionsEn).length > 0 ? (
                <ul className="space-y-2 text-xs text-emerald-950">
                  {(lang === "hi" ? m.exceptionsHi : m.exceptionsEn).map((ex, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700 mt-0.5" />
                      <span>{ex}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-maroon-mid/85">
                  {lang === "hi"
                    ? "इस कुंडली में स्वराशि/उच्च या आयु अपवाद लागू नहीं हो रहा है; दोनों पक्ष मांगलिक होने या सरल उपाय से संतुलन प्राप्त होता है।"
                    : "No automatic sign/age cancellation triggered — matching with a Manglik partner or simple Tuesday remedies balances Kuja cleanly."}
                </p>
              )}
            </div>

            {/* Mars Gochar + Remedies */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {marsGochar && (
                <div className="rounded-3xl border border-gold/25 bg-cream p-5 space-y-2">
                  <h3 className="font-serif text-base font-bold text-maroon-deep">
                    {lang === "hi" ? "वर्तमान मंगल गोचर" : "Current Mars Transit"}
                  </h3>
                  <p className="text-xs text-maroon-mid/85">
                    {lang === "hi" ? marsGochar.summaryHi : marsGochar.summaryEn}
                  </p>
                  {marsGochar.nextIngressDate && (
                    <p className="text-[11px] font-medium text-maroon-mid/85 tabular-nums">
                      {lang === "hi" ? "अगला परिवर्तन: " : "Next Sign Shift: "}
                      {marsGochar.nextIngressDate} → {lang === "hi" ? marsGochar.nextIngressSignHi : marsGochar.nextIngressSignEn}
                    </p>
                  )}
                </div>
              )}

              <div className="rounded-3xl border border-gold/25 bg-cream p-5 space-y-2">
                <h3 className="font-serif text-base font-bold text-maroon-deep">
                  {lang === "hi" ? "पारंपरिक उपाय व मिलान सलाह" : "Traditional Remedies & Next Steps"}
                </h3>
                <ul className="list-disc pl-4 space-y-1 text-xs text-maroon-mid/85">
                  {(lang === "hi" ? m.remediesHi : m.remediesEn).map((r, i) => (
                    <li key={i}>{r}</li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="flex flex-wrap gap-3 no-print">
              <Link
                href={`/kundli-matching?groomName=${encodeURIComponent(name)}&groomDob=${encodeURIComponent(dob)}&groomTime=${encodeURIComponent(time)}&groomPlace=${encodeURIComponent(geo.place)}&groomLat=${geo.lat}&groomLng=${geo.lng}&groomTz=${geo.tzOffsetHours}&groomTimeUnknown=${timeUnknown}`}
                className="rounded-xl bg-maroon px-5 py-2.5 text-xs font-semibold text-gold-soft hover:bg-maroon-deep transition-colors"
              >
                {lang === "hi" ? "36-गुण व मांगलिक जोड़ी मिलान करें →" : "Compare Couple in 36-Guna Match →"}
              </Link>
              <Link
                href="/pandit-ji"
                className="rounded-xl border border-gold/30 bg-cream px-5 py-2.5 text-xs font-semibold text-maroon hover:bg-ivory transition-colors"
              >
                {lang === "hi" ? "पं. संतोष कुमार शास्त्री से पूछें" : "Ask Pt. Santosh Kumar Shastri"}
              </Link>
            </div>
          </div>
        </div>
      )}
      </div>
      {report && <ManglikPrintBooklet report={report} lang={lang} />}
      {report && (
        <PatrikaPreviewModal
          open={previewOpen}
          onClose={() => setPreviewOpen(false)}
          title={lang === "hi" ? "मांगलिक दोष रिपोर्ट पूर्वावलोकन" : "Manglik Report Preview"}
          subtitle={`${report.name} · ${report.dob} · ${report.place}`}
          rootRef={rootRef}
          filenameBase={`JustShadi-Manglik-${report.name || "Member"}`}
          lang={lang}
          onLangChange={setLang}
          sections={MANGLIK_SECTIONS}
          onShare={() => void handleShare()}
          snapshotKey={`${lang}|${report.name}|${report.dob}|${report.time}|${report.place}|${ayanamsa}`}
        />
      )}
    </div>
  );
}
