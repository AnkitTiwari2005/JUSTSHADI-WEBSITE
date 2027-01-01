"use client";

import React, { useRef, useState } from "react";
import { Download, Loader2, Printer, RotateCcw, Share2 } from "lucide-react";
import { shareFormattedSummary } from "@/lib/share-summary";
import { useToast } from "@/components/ToastProvider";
import { KundliPrintShell } from "@/components/KundliPrintLetterhead";
import { downloadElementPdf, preloadDirectPdf } from "@/lib/direct-pdf";
import { printBlackAndWhite } from "@/lib/print-ink";
import { ToolsQuickSwitch } from "@/components/ToolsQuickSwitch";
import { useLanguage } from "@/components/LanguageContext";
import { EXTRA_UI_DICT } from "@/lib/i18n-extended";

interface BudgetCategory {
  id: string;
  label: string;
  weight: number;
  defaultSide: "shared" | "bride" | "groom";
}

const CATEGORIES: BudgetCategory[] = [
  { id: "venue", label: "Venue, Mandap & Stay", weight: 24, defaultSide: "shared" },
  { id: "food", label: "Catering & Hospitality", weight: 22, defaultSide: "shared" },
  { id: "decor", label: "Decor, Lighting & Flowers", weight: 10, defaultSide: "shared" },
  { id: "photo", label: "Photography & Cinema", weight: 7, defaultSide: "shared" },
  { id: "bride", label: "Bride Attire & Bridal Makeup", weight: 8, defaultSide: "bride" },
  { id: "groom", label: "Groom Attire, Ghodi & Barat", weight: 6, defaultSide: "groom" },
  { id: "jewel", label: "Jewellery & Gifts", weight: 10, defaultSide: "shared" },
  { id: "music", label: "Sangeet, DJ & Folk Artists", weight: 4, defaultSide: "shared" },
  { id: "invite", label: "Invitations, Shagun & Rituals", weight: 4, defaultSide: "shared" },
  { id: "honey", label: "Honeymoon & Contingency", weight: 5, defaultSide: "shared" },
];

const DEFAULT_WEIGHTS: Record<string, number> = Object.fromEntries(
  CATEGORIES.map((c) => [c.id, c.weight])
);

export function WeddingBudgetClient() {
  const { toast } = useToast();
  const { lang } = useLanguage();
  const bt = EXTRA_UI_DICT[lang].budget;
  const [totalBudget, setTotalBudget] = useState(2500000);
  const [guests, setGuests] = useState(300);
  const [weights, setWeights] = useState<Record<string, number>>(DEFAULT_WEIGHTS);
  const [brideSharedSharePct, setBrideSharedSharePct] = useState(50);
  const [downloadingPdf, setDownloadingPdf] = useState<false | "colour" | "bw">(false);
  const exportSheetRef = useRef<HTMLDivElement>(null);

  const totalWeight = Math.max(1, CATEGORIES.reduce((sum, c) => sum + (weights[c.id] ?? 0), 0));

  const computedRows = CATEGORIES.map((c) => {
    const w = weights[c.id] ?? 0;
    const pct = Math.round((w / totalWeight) * 1000) / 10;
    const amount = Math.round((totalBudget * w) / totalWeight);
    return { ...c, w, pct, amount };
  });

  const brideTotal = computedRows.reduce((sum, row) => {
    if (row.defaultSide === "bride") return sum + row.amount;
    if (row.defaultSide === "groom") return sum;
    return sum + Math.round((row.amount * brideSharedSharePct) / 100);
  }, 0);
  const groomTotal = totalBudget - brideTotal;

  function resetDefaults() {
    setTotalBudget(2500000);
    setGuests(300);
    setWeights(DEFAULT_WEIGHTS);
    setBrideSharedSharePct(50);
    toast.success(bt.resetToast);
  }

  return (
    <div className="py-10 sm:py-12 print:py-0 bg-ivory print:bg-white min-h-[82vh] print:min-h-0">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 print:px-0 space-y-8 print:space-y-4">
        <div className="no-print">
          <ToolsQuickSwitch currentPath="/wedding-budget" />
        </div>

        <KundliPrintShell
          reportTitle={`Wedding Budget & Family Allocation Ledger (${guests} Guests)`}
          subtitle={`Total Target: ₹${totalBudget.toLocaleString("en-IN")} · Bride ${brideSharedSharePct}% / Groom ${100 - brideSharedSharePct}% Shared Split`}
          advisoryText="Est. 2005 · Indian Wedding Studio"
          footerRightText="justshadi.in/wedding-budget · Family Budget Planning Sheet"
        >
          <div className="space-y-8 print:space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 no-print">
          <div>
            <span className="text-xs font-bold uppercase tracking-widest text-gold-dark">
              {bt.kicker}
            </span>
            <h1 className="font-serif text-3xl sm:text-5xl font-bold text-maroon-deep mt-1">
              {bt.title}
            </h1>
            <p className="text-sm text-ink-muted mt-1">
              {bt.subtitle}
            </p>
          </div>
          <button
            type="button"
            onClick={resetDefaults}
            className="min-h-[40px] px-4 py-2 rounded-full border border-maroon/20 bg-cream text-xs font-semibold text-maroon inline-flex items-center gap-1.5 self-start"
          >
            <RotateCcw className="w-3.5 h-3.5" /> {bt.resetBtn}
          </button>
        </div>

        {/* Summary Split Strip (Light-Ink A4 Safe on Print) */}
        <div className="rounded-3xl print:rounded-xl bg-maroon-deep bg-gradient-to-br from-maroon-deep via-maroon-mid to-maroon print:bg-[#FAF6EF] print:bg-none text-ivory print:text-[#2D0812] p-5 sm:p-6 print:p-4 shadow-lift border border-gold/35 print:border-2 print:border-[#C8963E] flex flex-col lg:flex-row lg:items-center justify-between gap-5 print:grid print:grid-cols-3 print:gap-3 print-avoid">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-6 flex-1">
            <div>
              <p className="text-[11px] uppercase tracking-wider text-gold-soft print:text-[#8C5E14] font-semibold">{bt.totalBudgetPrefix} ({guests} {bt.guestsSuffix})</p>
              <p className="mt-1 font-serif text-2xl sm:text-3xl print:text-xl font-bold text-white print:text-[#2D0812] tabular-nums">
                ₹{totalBudget.toLocaleString("en-IN")}
              </p>
              <p className="text-xs text-ivory/80 print:text-[#5C3A21] mt-0.5 tabular-nums">
                ₹{Math.round(totalBudget / Math.max(1, guests)).toLocaleString("en-IN")} {bt.perGuest}
              </p>
            </div>
            <div>
              <p className="text-[11px] uppercase tracking-wider text-gold-soft print:text-[#8C5E14] font-semibold">{bt.brideShare}</p>
              <p className="mt-1 font-serif text-2xl sm:text-3xl print:text-xl font-bold text-gold-soft print:text-[#2D0812] tabular-nums">
                ₹{brideTotal.toLocaleString("en-IN")}
              </p>
              <p className="text-xs text-ivory/80 print:text-[#5C3A21] mt-0.5 tabular-nums">
                {Math.round((brideTotal / Math.max(1, totalBudget)) * 100)}% {bt.ofTotal}
              </p>
            </div>
            <div>
              <p className="text-[11px] uppercase tracking-wider text-gold-soft print:text-[#8C5E14] font-semibold">{bt.groomShare}</p>
              <p className="mt-1 font-serif text-2xl sm:text-3xl print:text-xl font-bold text-gold-soft print:text-[#2D0812] tabular-nums">
                ₹{groomTotal.toLocaleString("en-IN")}
              </p>
              <p className="text-xs text-ivory/80 print:text-[#5C3A21] mt-0.5 tabular-nums">
                {Math.round((groomTotal / Math.max(1, totalBudget)) * 100)}% {bt.ofTotal}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap lg:justify-end gap-2 lg:max-w-[360px] shrink-0 no-print">
            <button
              type="button"
              disabled={Boolean(downloadingPdf)}
              onPointerEnter={preloadDirectPdf}
              onFocus={preloadDirectPdf}
              onClick={async () => {
                if (!exportSheetRef.current || downloadingPdf) return;
                setDownloadingPdf("colour");
                try {
                  const filename = `JustShadi-Wedding-Budget-${guests}-Guests.pdf`;
                  await downloadElementPdf({
                    element: exportSheetRef.current,
                    filename,
                    backgroundColor: "#ffffff",
                    revealOffscreen: true,
                  });
                  toast.success("Wedding budget PDF downloaded directly!");
                } catch {
                  toast.error("Could not generate PDF directly. Try Print instead.");
                } finally {
                  setDownloadingPdf(false);
                }
              }}
              className="flex-1 sm:flex-initial min-h-[40px] px-4 py-2 rounded-full bg-gold-soft text-maroon-deep font-bold text-xs inline-flex items-center justify-center gap-1.5 hover:bg-gold transition-colors disabled:opacity-60"
            >
              {downloadingPdf === "colour" ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
              <span>{downloadingPdf === "colour" ? bt.building : bt.downloadPdf}</span>
            </button>
            <button
              type="button"
              disabled={Boolean(downloadingPdf)}
              onPointerEnter={preloadDirectPdf}
              onFocus={preloadDirectPdf}
              onClick={async () => {
                if (!exportSheetRef.current || downloadingPdf) return;
                setDownloadingPdf("bw");
                try {
                  const filename = `JustShadi-Wedding-Budget-${guests}-Guests-BW.pdf`;
                  await downloadElementPdf({
                    element: exportSheetRef.current,
                    filename,
                    ink: "bw",
                    backgroundColor: "#ffffff",
                    revealOffscreen: true,
                  });
                  toast.success("Wedding budget PDF downloaded directly!");
                } catch {
                  toast.error("Could not generate PDF directly. Try Print instead.");
                } finally {
                  setDownloadingPdf(false);
                }
              }}
              className="min-h-[40px] px-3.5 py-2 rounded-full border border-gold-soft/50 bg-white/10 text-gold-soft font-bold text-xs inline-flex items-center justify-center gap-1.5 hover:bg-white/20 transition-colors disabled:opacity-60"
            >
              {downloadingPdf === "bw" ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
              <span>{downloadingPdf === "bw" ? bt.building : bt.bwPdf}</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="min-h-[40px] px-3.5 py-2 rounded-full border border-gold-soft/45 bg-white/10 text-gold-soft font-bold text-xs inline-flex items-center justify-center gap-1.5 hover:bg-white/20 transition-colors"
            >
              <Printer className="w-3.5 h-3.5" /> {bt.print}
            </button>
            <button
              type="button"
              onClick={printBlackAndWhite}
              className="min-h-[40px] px-3.5 py-2 rounded-full border border-gold-soft/45 bg-white/10 text-gold-soft font-bold text-xs inline-flex items-center justify-center gap-1.5 hover:bg-white/20 transition-colors"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>{bt.bwPrint}</span>
            </button>
            <button
              type="button"
              onClick={async () => {
                const text = [
                  `*JustShadi Wedding Budget Plan*`,
                  `• *Total Budget:* ₹${totalBudget.toLocaleString("en-IN")}`,
                  `• *Guests:* ${guests}`,
                  `• *Bride Family Share:* ₹${brideTotal.toLocaleString("en-IN")} (${Math.round((brideTotal / Math.max(1, totalBudget)) * 100)}%)`,
                  `• *Groom Family Share:* ₹${groomTotal.toLocaleString("en-IN")} (${Math.round((groomTotal / Math.max(1, totalBudget)) * 100)}%)`,
                  ``,
                  `Plan yours free: https://justshadi.in/wedding-budget`,
                ].join("\n");
                const outcome = await shareFormattedSummary({
                  title: "JustShadi Wedding Budget Plan",
                  text,
                  url: "https://justshadi.in/wedding-budget",
                });
                if (outcome === "copied") toast.success("Budget summary copied — ready to share!");
                else if (outcome === "failed") toast.error("Could not share summary.");
              }}
              className="min-h-[40px] px-3.5 py-2 rounded-full border border-gold/45 bg-white/10 text-gold-soft font-bold text-xs inline-flex items-center justify-center gap-1.5 hover:bg-white/20 transition-colors"
            >
              <Share2 className="w-3.5 h-3.5" /> {bt.share}
            </button>
          </div>
        </div>

        <div className="bg-cream border border-gold/40 rounded-3xl p-6 sm:p-8 space-y-6 shadow-card print:hidden">
          {/* Top Master Controls */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pb-5 border-b border-maroon/10 no-print">
            <div>
              <label htmlFor="wb-budget" className="block text-xs font-bold uppercase mb-2 text-maroon-deep tabular-nums">
                {bt.targetBudget}: ₹{totalBudget.toLocaleString("en-IN")}
              </label>
              <input
                id="wb-budget"
                type="range"
                min={500000}
                max={15000000}
                step={100000}
                value={totalBudget}
                onChange={(e) => setTotalBudget(Number(e.target.value))}
                className="w-full accent-maroon"
              />
            </div>
            <div>
              <label htmlFor="wb-guests" className="block text-xs font-bold uppercase mb-2 text-maroon-deep tabular-nums">
                {bt.guestCount}: {guests} {bt.guestsLower}
              </label>
              <input
                id="wb-guests"
                type="range"
                min={50}
                max={1200}
                step={25}
                value={guests}
                onChange={(e) => setGuests(Number(e.target.value))}
                className="w-full accent-maroon"
              />
            </div>
            <div>
              <label htmlFor="wb-split" className="block text-xs font-bold uppercase mb-2 text-maroon-deep tabular-nums">
                {bt.sharedHostSplit} ({bt.brideShort} {brideSharedSharePct}% / {bt.groomShort} {100 - brideSharedSharePct}%)
              </label>
              <input
                id="wb-split"
                type="range"
                min={20}
                max={80}
                step={5}
                value={brideSharedSharePct}
                onChange={(e) => setBrideSharedSharePct(Number(e.target.value))}
                className="w-full accent-maroon"
              />
            </div>
          </div>

          {/* 10 Category Sliders */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {computedRows.map((row) => (
              <div key={row.id} className="p-4 rounded-2xl bg-white border border-maroon/10 space-y-2">
                <div className="flex items-center justify-between gap-2 text-xs sm:text-sm">
                  <span className="font-semibold text-maroon-deep">
                    {bt.categories[row.id] ?? row.label}
                    {row.defaultSide !== "shared" && (
                      <span className="ml-1.5 rounded bg-ivory-deep px-1.5 py-0.5 text-[10px] font-bold uppercase text-maroon">
                        {row.defaultSide === "bride" ? bt.brideShort : bt.groomShort}
                      </span>
                    )}
                  </span>
                  <span className="font-bold text-maroon-deep tabular-nums">
                    ₹{row.amount.toLocaleString("en-IN")} · {row.pct}%
                  </span>
                </div>
                <input
                  type="range"
                  aria-label={row.label}
                  min={0}
                  max={50}
                  step={1}
                  value={row.w}
                  onChange={(e) =>
                    setWeights((prev) => ({ ...prev, [row.id]: Number(e.target.value) }))
                  }
                  className="w-full accent-maroon no-print"
                />
              </div>
            ))}
          </div>
        </div>

        {/* Dedicated Print-Only & Direct-PDF Formal 10-Row Accounting Table */}
        <div
          ref={exportSheetRef}
          className="hidden print:block js-pdf-classic-theme rounded-xl border border-[#C8963E]/60 overflow-hidden bg-white print-avoid p-5"
        >
          <div className="pb-3 mb-3 border-b-2 border-[#C8963E] flex items-end justify-between gap-4">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#8B1D24]">
                JustShadi · Bhagyodya Matrimonial &amp; Wedding Studio
              </p>
              <h2 className="font-serif text-xl font-bold leading-snug text-[#2D0812]">
                Wedding Budget &amp; Family Allocation ({guests} Guests)
              </h2>
              <p className="text-xs text-[#5C3A21] mt-0.5">
                Total: ₹{totalBudget.toLocaleString("en-IN")} · Bride Family: ₹{brideTotal.toLocaleString("en-IN")} ({Math.round((brideTotal / Math.max(1, totalBudget)) * 100)}%) · Groom Family: ₹{groomTotal.toLocaleString("en-IN")} ({Math.round((groomTotal / Math.max(1, totalBudget)) * 100)}%)
              </p>
            </div>
            <p className="text-xs text-[#5C3A21] shrink-0">justshadi.in</p>
          </div>
          <table className="w-full border-collapse text-[15px] text-left">
            <thead>
              <tr className="bg-[#FAF6EF] text-[#2D0812] border-b border-[#C8963E]">
                <th className="px-3 py-2.5 font-bold">#</th>
                <th className="px-3 py-2.5 font-bold">Wedding Category</th>
                <th className="px-3 py-2.5 font-bold">Cost Responsibility</th>
                <th className="px-3 py-2.5 font-bold text-right">Share %</th>
                <th className="px-3 py-2.5 font-bold text-right">Per Guest (₹)</th>
                <th className="px-3 py-2.5 font-bold text-right">Budget Allocation (₹)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5D8C0]">
              {computedRows.map((row, idx) => (
                <tr key={row.id}>
                  <td className="px-3 py-2 text-[#5C3A21] tabular-nums">{idx + 1}</td>
                  <td className="px-3 py-2 font-semibold text-[#2D0812]">{row.label}</td>
                  <td className="px-3 py-2 text-[#5C3A21] capitalize">
                    {row.defaultSide === "shared"
                      ? `Shared (${brideSharedSharePct}% Bride / ${100 - brideSharedSharePct}% Groom)`
                      : `${row.defaultSide} Family`}
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums text-[#2D0812]">{row.pct}%</td>
                  <td className="px-3 py-2 text-right tabular-nums text-[#5C3A21]">
                    ₹{Math.round(row.amount / Math.max(1, guests)).toLocaleString("en-IN")}
                  </td>
                  <td className="px-3 py-2 text-right font-bold tabular-nums text-[#2D0812]">
                    ₹{row.amount.toLocaleString("en-IN")}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="bg-[#FAF6EF] border-t-2 border-[#C8963E] font-bold text-[#2D0812]">
                <td colSpan={3} className="px-3 py-2.5">Grand Total Celebration Allocation ({guests} Guests)</td>
                <td className="px-3 py-2.5 text-right tabular-nums">100%</td>
                <td className="px-3 py-2.5 text-right tabular-nums">
                  ₹{Math.round(totalBudget / Math.max(1, guests)).toLocaleString("en-IN")}
                </td>
                <td className="px-3 py-2.5 text-right text-[17px] tabular-nums">
                  ₹{totalBudget.toLocaleString("en-IN")}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
          </div>
        </KundliPrintShell>
      </div>
    </div>
  );
}
