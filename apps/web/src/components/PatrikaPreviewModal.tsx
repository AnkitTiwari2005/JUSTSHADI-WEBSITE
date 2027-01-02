"use client";

import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  Download,
  FileText,
  Layers,
  Loader2,
  Minus,
  Plus,
  Printer,
  Share2,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { downloadPatrikaPdf, preloadDirectPdf, type DirectPdfInk } from "@/lib/direct-pdf";
import { printBlackAndWhiteThen, printThenRelease } from "@/lib/print-ink";
import {
  buildSectionsFromTitles,
  estimatePatrikaExport,
  formatPageRanges,
  type PatrikaPresetDef,
  type PatrikaSectionDef,
} from "@/lib/kundli-sections";
import { useToast } from "@/components/ToastProvider";

const A4_PX_W = 748; // 198mm at 96dpi
const A4_PX_H = 1073; // 284mm at 96dpi

interface SheetClone {
  html: string;
  title: string;
}

function PatrikaSheetFrame({
  html,
  scale,
  ink,
  pageNumber,
  totalPages,
  selected,
}: {
  html: string;
  scale: number;
  ink: DirectPdfInk;
  pageNumber: number;
  totalPages: number;
  selected: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (ref.current) ref.current.innerHTML = html;
  }, [html]);

  const w = Math.round(A4_PX_W * scale);
  const h = Math.round(A4_PX_H * scale);

  return (
    <div
      className={`relative shrink-0 rounded-sm transition-shadow ${
        selected ? "ring-2 ring-gold/70 shadow-2xl" : "ring-1 ring-white/20 opacity-80"
      }`}
      style={{ width: w, height: h }}
      aria-label={`Page ${pageNumber} of ${totalPages}${selected ? " (selected for download)" : " (excluded)"}`}
    >
      <div
        className="js-preview-stage origin-top-left"
        data-pdf-ink={ink === "bw" ? "bw" : undefined}
        style={{
          width: A4_PX_W,
          height: A4_PX_H,
          transform: `scale(${scale})`,
          pointerEvents: "none",
        }}
        ref={ref}
      />
      {!selected && (
        <div className="pointer-events-none absolute inset-0 flex items-start justify-end p-2.5 bg-black/15 rounded-sm">
          <span className="rounded-full bg-maroon-deep/90 border border-gold/40 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-gold-soft shadow">
            Excluded
          </span>
        </div>
      )}
    </div>
  );
}

export interface PatrikaPreviewModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  rootRef: React.RefObject<HTMLElement | null>;
  filenameBase: string;
  lang: "en" | "hi";
  onLangChange?: (next: "en" | "hi") => void;
  borderStyle?: "classic" | "swastik";
  onBorderStyleChange?: (next: "classic" | "swastik") => void;
  sections?: PatrikaSectionDef[];
  presets?: PatrikaPresetDef[];
  onShare?: () => void;
  /** Re-snapshots pages when booklet inputs change while modal stays open. */
  snapshotKey?: string;
}

export function PatrikaPreviewModal({
  open,
  onClose,
  title,
  subtitle,
  rootRef,
  filenameBase,
  lang,
  onLangChange,
  borderStyle,
  onBorderStyleChange,
  sections: customSections,
  presets = [],
  onShare,
  snapshotKey,
}: PatrikaPreviewModalProps) {
  const { toast } = useToast();
  const titleId = useId();
  const hi = lang === "hi";
  const t = (en: string, hindi: string) => (hi ? hindi : en);

  const [mounted, setMounted] = useState(false);
  const [sheets, setSheets] = useState<SheetClone[]>([]);
  const [activePage, setActivePage] = useState(0);
  const [ink, setInk] = useState<DirectPdfInk>("colour");
  const [spread, setSpread] = useState(false);
  const [zoomMode, setZoomMode] = useState<"fit" | number>("fit");
  const [selectedSet, setSelectedSet] = useState<Set<number>>(() => new Set());
  const [mobilePanelOpen, setMobilePanelOpen] = useState(false);
  const [stageSize, setStageSize] = useState({ w: 800, h: 680 });
  const [pdfProgress, setPdfProgress] = useState<string | null>(null);
  const [sidebarTab, setSidebarTab] = useState<"parts" | "pages">("parts");

  const stageRef = useRef<HTMLDivElement>(null);
  const openerRef = useRef<Element | null>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  // Capture live HTML clones of `.js-page` nodes from `.js-patrika-host` whenever opened or language/data changes.
  useEffect(() => {
    if (!open) return;
    preloadDirectPdf();
    openerRef.current = document.activeElement;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const readPages = () => {
      const scope = rootRef.current ?? document;
      const host = scope.querySelector<HTMLElement>(".js-patrika-host");
      if (!host) return false;
      const pageEls = Array.from(host.querySelectorAll<HTMLElement>(".js-page"));
      if (pageEls.length === 0) return false;
      const next: SheetClone[] = pageEls.map((el, idx) => {
        const heading =
          el.querySelector(".js-page-title")?.textContent?.trim() ||
          el.querySelector("[data-ink='pill']")?.textContent?.trim() ||
          `Page ${idx + 1}`;
        return {
          html: el.outerHTML,
          title: heading,
        };
      });
      setSheets(next);
      setActivePage((prev) => (prev < next.length ? prev : 0));
      setSelectedSet((prev) => {
        if (prev.size > 0 && Array.from(prev).every((i) => i < next.length)) return prev;
        return new Set(Array.from({ length: next.length }, (_, i) => i));
      });
      return true;
    };

    if (!readPages()) {
      const timer = window.setTimeout(readPages, 180);
      return () => {
        window.clearTimeout(timer);
        document.body.style.overflow = prevOverflow;
        if (openerRef.current instanceof HTMLElement) openerRef.current.focus();
      };
    }

    return () => {
      document.body.style.overflow = prevOverflow;
      if (openerRef.current instanceof HTMLElement) openerRef.current.focus();
    };
  }, [open, rootRef, snapshotKey, lang]);

  // Track stage size for auto-Fit zoom.
  useEffect(() => {
    if (!open) return;
    const el = stageRef.current;
    if (!el) return;
    const update = () => setStageSize({ w: el.clientWidth, h: el.clientHeight });
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [open, mobilePanelOpen]);

  const totalPages = sheets.length;
  const sections = useMemo<PatrikaSectionDef[]>(() => {
    if (customSections && customSections.every((s) => s.pages.every((p) => p < totalPages)) && totalPages > 0) {
      return customSections;
    }
    return buildSectionsFromTitles(sheets.map((s) => s.title));
  }, [customSections, sheets, totalPages]);

  const selectedIndexes = useMemo(
    () => Array.from(selectedSet).filter((i) => i >= 0 && i < totalPages).sort((a, b) => a - b),
    [selectedSet, totalPages]
  );

  const exportMeta = useMemo(() => estimatePatrikaExport(selectedIndexes.length), [selectedIndexes.length]);
  const isPartial = totalPages > 0 && selectedIndexes.length < totalPages;
  const effectiveSpread = spread && stageSize.w >= 860 && totalPages > 1;

  const fitScale = useMemo(() => {
    const availW = Math.max(240, stageSize.w - (effectiveSpread ? 56 : 36));
    const availH = Math.max(300, stageSize.h - 40);
    const neededW = effectiveSpread ? A4_PX_W * 2 + 20 : A4_PX_W;
    return Math.max(0.28, Math.min(1.15, Math.min(availW / neededW, availH / A4_PX_H)));
  }, [stageSize.w, stageSize.h, effectiveSpread]);

  const renderScale = zoomMode === "fit" ? fitScale : zoomMode;

  const goPrev = useCallback(() => {
    setActivePage((p) => Math.max(0, p - (effectiveSpread ? 2 : 1)));
  }, [effectiveSpread]);

  const goNext = useCallback(() => {
    setActivePage((p) => Math.min(Math.max(0, totalPages - 1), p + (effectiveSpread ? 2 : 1)));
  }, [effectiveSpread, totalPages]);

  // Keyboard navigation inside modal.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement) {
        return;
      }
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        goPrev();
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        goNext();
      } else if (e.key === "+" || e.key === "=") {
        setZoomMode((z) => Math.min(1.4, Number(((z === "fit" ? fitScale : z) + 0.15).toFixed(2))));
      } else if (e.key === "-") {
        setZoomMode((z) => Math.max(0.35, Number(((z === "fit" ? fitScale : z) - 0.15).toFixed(2))));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose, goPrev, goNext, fitScale]);

  const toggleSection = (sec: PatrikaSectionDef) => {
    setSelectedSet((prev) => {
      const next = new Set(prev);
      const allIn = sec.pages.every((p) => next.has(p));
      for (const p of sec.pages) {
        if (allIn) next.delete(p);
        else next.add(p);
      }
      return next;
    });
  };

  const togglePage = (idx: number) => {
    setSelectedSet((prev) => {
      const next = new Set(prev);
      if (next.has(idx)) next.delete(idx);
      else next.add(idx);
      return next;
    });
  };

  const applyPreset = (preset: PatrikaPresetDef) => {
    const pages = new Set<number>();
    for (const sid of preset.sectionIds) {
      const found = sections.find((s) => s.id === sid);
      found?.pages.forEach((p) => pages.add(p));
    }
    setSelectedSet(pages);
    const first = Array.from(pages).sort((a, b) => a - b)[0];
    if (first !== undefined) setActivePage(first);
  };

  const handleDownloadSelected = async () => {
    if (selectedIndexes.length === 0 || pdfProgress) return;
    setPdfProgress(t("Preparing...", "तैयारी..."));
    try {
      const suffix = `${isPartial ? `-${selectedIndexes.length}p` : ""}${ink === "bw" ? "-BW" : ""}`;
      const filename = `${filenameBase}${suffix}.pdf`;
      const count = await downloadPatrikaPdf({
        root: rootRef.current,
        filename,
        ink,
        pageIndexes: isPartial ? selectedIndexes : undefined,
        onProgress: (cur, total) => setPdfProgress(`${cur}/${total}`),
      });
      toast.success(
        hi
          ? `${count} पृष्ठ की PDF सीधे डाउनलोड हो गई!`
          : `Downloaded ${count}-page${isPartial ? " selected" : ""} PDF directly!`
      );
    } catch {
      toast.error(
        hi
          ? "PDF बनाने में समस्या आई — प्रिंट विकल्प आज़माएं।"
          : "Could not download PDF directly. Try Print Selected instead."
      );
    } finally {
      setPdfProgress(null);
    }
  };

  const handlePrintSelected = () => {
    if (selectedIndexes.length === 0) return;
    const scope = rootRef.current ?? document;
    const host = scope.querySelector<HTMLElement>(".js-patrika-host");
    if (!host) return;
    const pageEls = Array.from(host.querySelectorAll<HTMLElement>(".js-page"));
    const keep = new Set(selectedIndexes);
    const hidden: HTMLElement[] = [];
    pageEls.forEach((el, idx) => {
      if (!keep.has(idx)) {
        el.setAttribute("data-print-hide", "1");
        hidden.push(el);
      }
    });
    const restore = () => {
      hidden.forEach((el) => el.removeAttribute("data-print-hide"));
    };
    if (ink === "bw") printBlackAndWhiteThen(restore);
    else printThenRelease(restore);
  };

  if (!mounted) return null;

  const leftSheet = sheets[activePage];
  const rightSheet = effectiveSpread && activePage + 1 < totalPages ? sheets[activePage + 1] : undefined;

  const sidebarContent = (
    <div className="flex flex-col h-full min-h-0">
      {/* Sidebar Tabs: Sections vs Individual Pages */}
      <div className="flex border-b border-gold/20 px-3 pt-2.5 gap-1 shrink-0">
        {(["parts", "pages"] as const).map((id) => (
          <button
            key={id}
            type="button"
            onClick={() => setSidebarTab(id)}
            className={`flex-1 pb-2 text-[11px] font-bold uppercase tracking-wider border-b-2 transition-colors ${
              sidebarTab === id
                ? "border-gold-soft text-gold-soft"
                : "border-transparent text-ivory/60 hover:text-ivory"
            }`}
          >
            {id === "parts" ? t("Sections", "भाग चुनें") : t(`Pages (${totalPages})`, `पृष्ठ (${totalPages})`)}
          </button>
        ))}
      </div>

      {presets.length > 0 && sidebarTab === "parts" && (
        <div className="p-3 border-b border-gold/15 space-y-2 shrink-0">
          <p className="text-[10px] font-bold uppercase tracking-widest text-gold-soft/80">
            {t("Quick Packs", "त्वरित चयन")}
          </p>
          <div className="flex flex-wrap gap-1.5">
            {presets.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => applyPreset(preset)}
                className="rounded-full border border-gold/30 bg-white/5 px-2.5 py-1 text-[11px] font-semibold text-ivory hover:bg-gold-soft hover:text-maroon-deep transition-colors"
              >
                {hi ? preset.labelHi : preset.labelEn}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Quick Select All / Clear */}
      <div className="px-3 py-2 flex items-center justify-between text-[11px] border-b border-white/10 shrink-0">
        <span className="text-ivory/80 tabular-nums font-semibold">
          {hi ? `${selectedIndexes.length} / ${totalPages} पृष्ठ चुने` : `${selectedIndexes.length} of ${totalPages} selected`}
        </span>
        <div className="flex gap-2.5">
          <button
            type="button"
            onClick={() => setSelectedSet(new Set(Array.from({ length: totalPages }, (_, i) => i)))}
            className="text-gold-soft hover:underline font-semibold"
          >
            {t("All", "सभी")}
          </button>
          <button
            type="button"
            onClick={() => setSelectedSet(new Set())}
            className="text-ivory/80 hover:text-ivory hover:underline"
          >
            {t("Clear", "हटाएं")}
          </button>
        </div>
      </div>

      {/* Scrollable List */}
      <div className="flex-1 overflow-y-auto editorial-scroll p-2.5 space-y-1.5 min-h-0">
        {sidebarTab === "parts"
          ? sections.map((sec) => {
              const checkedCount = sec.pages.filter((p) => selectedSet.has(p)).length;
              const allChecked = sec.pages.length > 0 && checkedCount === sec.pages.length;
              const someChecked = checkedCount > 0 && !allChecked;
              const activeInSec = sec.pages.includes(activePage);
              return (
                <div
                  key={sec.id}
                  className={`rounded-xl border p-2.5 transition-colors ${
                    activeInSec
                      ? "border-gold/70 bg-white/10"
                      : allChecked
                        ? "border-white/15 bg-white/5 hover:bg-white/10"
                        : "border-white/10 bg-transparent hover:bg-white/5"
                  }`}
                >
                  <div className="flex items-start gap-2.5">
                    <button
                      type="button"
                      role="checkbox"
                      aria-checked={allChecked ? true : someChecked ? "mixed" : false}
                      aria-label={`${allChecked ? "Exclude" : "Include"} ${hi ? sec.labelHi : sec.labelEn}`}
                      onClick={() => toggleSection(sec)}
                      className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-colors ${
                        allChecked
                          ? "bg-gold-soft border-gold-soft text-maroon-deep"
                          : someChecked
                            ? "bg-gold/40 border-gold-soft text-ivory"
                            : "border-ivory/40 bg-transparent"
                      }`}
                    >
                      {(allChecked || someChecked) && <Check className="h-3 w-3 stroke-[3]" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setActivePage(sec.pages[0] ?? 0);
                        setMobilePanelOpen(false);
                      }}
                      className="flex-1 min-w-0 text-left"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-ivory truncate">{hi ? sec.labelHi : sec.labelEn}</span>
                        <span className="shrink-0 rounded bg-black/30 px-1.5 py-0.5 text-[10px] font-mono text-gold-soft tabular-nums">
                          p.{formatPageRanges(sec.pages)}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[10.5px] text-ivory/80 line-clamp-1">
                        {hi ? sec.descriptionHi : sec.descriptionEn}
                      </p>
                    </button>
                  </div>
                </div>
              );
            })
          : sheets.map((s, idx) => {
              const checked = selectedSet.has(idx);
              const isCurrent = idx === activePage || (effectiveSpread && idx === activePage + 1);
              return (
                <div
                  key={idx}
                  className={`flex items-center gap-2 rounded-xl border px-2.5 py-2 transition-colors ${
                    isCurrent ? "border-gold/70 bg-white/10" : "border-white/10 bg-white/5 hover:bg-white/10"
                  }`}
                >
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={checked}
                    aria-label={`${checked ? "Exclude" : "Include"} page ${idx + 1}`}
                    onClick={() => togglePage(idx)}
                    className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                      checked ? "bg-gold-soft border-gold-soft text-maroon-deep" : "border-ivory/40"
                    }`}
                  >
                    {checked && <Check className="h-3 w-3 stroke-[3]" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setActivePage(idx);
                      setMobilePanelOpen(false);
                    }}
                    className="flex-1 min-w-0 text-left flex items-center justify-between gap-2"
                  >
                    <span className="text-xs text-ivory truncate">{s.title}</span>
                    <span className="text-[10px] font-mono text-gold-soft tabular-nums shrink-0">{idx + 1}</span>
                  </button>
                </div>
              );
            })}
      </div>
    </div>
  );

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          className="fixed inset-0 z-[130] flex flex-col bg-[#1A050B]/95 backdrop-blur-md text-ivory no-print"
        >
          {/* Top Studio Toolbar */}
          <header className="shrink-0 flex flex-wrap items-center justify-between gap-2.5 px-3 sm:px-5 py-2.5 border-b border-gold/25 bg-[#23070F]">
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                type="button"
                onClick={() => setMobilePanelOpen((v) => !v)}
                aria-label={t("Toggle sections and pages", "भाग व पृष्ठ सूची खोलें")}
                className="lg:hidden inline-flex items-center gap-1.5 min-h-[36px] rounded-xl border border-gold/30 bg-white/5 px-2.5 text-xs font-semibold text-gold-soft"
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{t("Parts", "भाग")}</span>
              </button>
              <div className="hidden sm:flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-gold/35 bg-maroon text-gold-soft">
                <FileText className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <h2 id={titleId} className="font-serif text-base sm:text-lg font-bold text-ivory truncate leading-tight">
                  {title}
                </h2>
                {subtitle && <p className="text-[11px] text-gold-soft/85 truncate">{subtitle}</p>}
              </div>
            </div>

            {/* Center View Controls */}
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
              {/* Ink Toggle */}
              <div className="inline-flex rounded-xl border border-gold/25 bg-black/25 p-0.5 text-[11px] font-bold">
                <button
                  type="button"
                  onClick={() => setInk("colour")}
                  className={`px-2.5 py-1 rounded-lg transition-colors ${
                    ink === "colour" ? "bg-gold-soft text-maroon-deep" : "text-ivory/75 hover:text-ivory"
                  }`}
                >
                  {t("Colour", "रंगीन")}
                </button>
                <button
                  type="button"
                  onClick={() => setInk("bw")}
                  className={`px-2.5 py-1 rounded-lg transition-colors ${
                    ink === "bw" ? "bg-white text-black" : "text-ivory/75 hover:text-ivory"
                  }`}
                >
                  {t("B&W", "श्याम-श्वेत")}
                </button>
              </div>

              {/* Spread Toggle (desktop) */}
              {totalPages > 1 && (
                <div className="hidden xl:inline-flex rounded-xl border border-gold/25 bg-black/25 p-0.5 text-[11px] font-bold">
                  <button
                    type="button"
                    onClick={() => setSpread(false)}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg ${
                      !spread ? "bg-white/15 text-ivory" : "text-ivory/80 hover:text-ivory"
                    }`}
                    title="Single page"
                  >
                    <Layers className="h-3.5 w-3.5" /> 1p
                  </button>
                  <button
                    type="button"
                    onClick={() => setSpread(true)}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg ${
                      spread ? "bg-white/15 text-ivory" : "text-ivory/80 hover:text-ivory"
                    }`}
                    title="Two-page booklet spread"
                  >
                    <BookOpen className="h-3.5 w-3.5" /> 2p
                  </button>
                </div>
              )}

              {/* Zoom Controls */}
              <div className="hidden sm:inline-flex items-center gap-0.5 rounded-xl border border-gold/25 bg-black/25 px-1 py-0.5 text-[11px]">
                <button
                  type="button"
                  aria-label="Zoom out"
                  onClick={() => setZoomMode((z) => Math.max(0.35, Number(((z === "fit" ? fitScale : z) - 0.15).toFixed(2))))}
                  className="p-1.5 rounded-lg text-ivory/80 hover:bg-white/10"
                >
                  <Minus className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setZoomMode("fit")}
                  className="min-w-[46px] px-1.5 py-1 rounded-lg font-mono font-semibold text-gold-soft hover:bg-white/10 tabular-nums"
                  title="Reset zoom to fit"
                >
                  {zoomMode === "fit" ? "Fit" : `${Math.round(renderScale * 100)}%`}
                </button>
                <button
                  type="button"
                  aria-label="Zoom in"
                  onClick={() => setZoomMode((z) => Math.min(1.4, Number(((z === "fit" ? fitScale : z) + 0.15).toFixed(2))))}
                  className="p-1.5 rounded-lg text-ivory/80 hover:bg-white/10"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>

              {/* Border Style Switch (Classic Toran | Swastik) */}
              {borderStyle && onBorderStyleChange && (
                <div className="hidden md:inline-flex items-center gap-1 rounded-xl border border-gold/25 bg-black/25 p-0.5 text-[11px] font-bold" role="group" aria-label={t("PDF Border Style", "बॉर्डर शैली")}>
                  <button
                    type="button"
                    aria-pressed={borderStyle === "classic"}
                    onClick={() => onBorderStyleChange("classic")}
                    className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-lg transition-colors ${
                      borderStyle === "classic" ? "bg-gold-soft text-maroon-deep" : "text-ivory/75 hover:text-ivory"
                    }`}
                  >
                    <span className="js-border-thumb js-border-thumb-classic w-[14px] h-[18px] shrink-0" aria-hidden="true" />
                    <span>{t("Classic", "पारंपरिक")}</span>
                  </button>
                  <button
                    type="button"
                    aria-pressed={borderStyle === "swastik"}
                    onClick={() => onBorderStyleChange("swastik")}
                    className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-lg transition-colors ${
                      borderStyle === "swastik" ? "bg-gold-soft text-maroon-deep" : "text-ivory/75 hover:text-ivory"
                    }`}
                  >
                    <span className="js-border-thumb js-border-thumb-swastik js-border-thumb-swastik-xs w-[14px] h-[18px] shrink-0" aria-hidden="true" />
                    <span>{t("Swastik", "स्वस्तिक")}</span>
                  </button>
                </div>
              )}

              {/* Language Switch */}
              {onLangChange && (
                <div className="hidden md:inline-flex rounded-xl border border-gold/25 bg-black/25 p-0.5 text-[11px] font-bold">
                  {(["en", "hi"] as const).map((code) => (
                    <button
                      key={code}
                      type="button"
                      onClick={() => onLangChange(code)}
                      className={`px-2 py-1 rounded-lg ${
                        lang === code ? "bg-maroon text-gold-soft" : "text-ivory/80 hover:text-ivory"
                      }`}
                    >
                      {code === "en" ? "EN" : "हिं"}
                    </button>
                  ))}
                </div>
              )}

              <button
                type="button"
                aria-label="Close PDF preview"
                onClick={onClose}
                className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-gold/30 bg-white/5 text-ivory hover:bg-white/15"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </header>

          {/* Body: Sidebar + Reading Stage */}
          <div className="flex-1 flex min-h-0 relative overflow-hidden">
            {/* Desktop Sidebar */}
            <aside className="hidden lg:flex w-72 xl:w-80 shrink-0 flex-col border-r border-gold/20 bg-[#22070E]">
              {sidebarContent}
            </aside>

            {/* Mobile Slide-Over Sidebar */}
            {mobilePanelOpen && (
              <div className="lg:hidden absolute inset-0 z-20 flex">
                <div className="w-[min(86vw,320px)] h-full bg-[#22070E] border-r border-gold/30 shadow-2xl flex flex-col">
                  {sidebarContent}
                </div>
                <button
                  type="button"
                  aria-label="Close parts drawer"
                  onClick={() => setMobilePanelOpen(false)}
                  className="flex-1 bg-black/50"
                />
              </div>
            )}

            {/* Main A4 Folio Stage */}
            <div
              ref={stageRef}
              className="flex-1 overflow-auto min-w-0 flex flex-col items-center justify-center p-3 sm:p-5 relative"
              style={{
                background:
                  "radial-gradient(ellipse 80% 70% at 50% 45%, rgba(200,150,62,0.12), transparent 68%), #1F080F",
              }}
            >
              {totalPages === 0 ? (
                <div className="flex items-center gap-2 text-sm text-gold-soft">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>{t("Preparing preview...", "पूर्वावलोकन तैयार हो रहा है...")}</span>
                </div>
              ) : (
                <div className="flex items-start justify-center gap-5 my-auto">
                  {leftSheet && (
                    <PatrikaSheetFrame
                      html={leftSheet.html}
                      scale={renderScale}
                      ink={ink}
                      pageNumber={activePage + 1}
                      totalPages={totalPages}
                      selected={selectedSet.has(activePage)}
                    />
                  )}
                  {rightSheet && (
                    <PatrikaSheetFrame
                      html={rightSheet.html}
                      scale={renderScale}
                      ink={ink}
                      pageNumber={activePage + 2}
                      totalPages={totalPages}
                      selected={selectedSet.has(activePage + 1)}
                    />
                  )}
                </div>
              )}

              {/* Floating Prev / Next Controls */}
              {totalPages > 1 && (
                <>
                    <button
                    type="button"
                    aria-label="Previous page"
                    disabled={activePage === 0}
                    onClick={goPrev}
                    className="fixed left-3 lg:left-[calc(18rem+1rem)] xl:left-[calc(20rem+1rem)] top-1/2 -translate-y-1/2 h-12 w-12 rounded-full bg-gold-soft border-2 border-gold text-maroon-deep flex items-center justify-center shadow-[0_8px_24px_rgba(0,0,0,0.5)] hover:bg-cream hover:scale-105 active:scale-95 disabled:bg-white/15 disabled:border-gold/50 disabled:text-gold-soft/75 disabled:shadow-none disabled:cursor-not-allowed disabled:hover:scale-100 transition-all"
                  >
                    <ChevronLeft className="h-6 w-6 stroke-[2.5]" />
                  </button>
                  <button
                    type="button"
                    aria-label="Next page"
                    disabled={activePage >= totalPages - (effectiveSpread ? 2 : 1)}
                    onClick={goNext}
                    className="fixed right-3 top-1/2 -translate-y-1/2 h-12 w-12 rounded-full bg-gold-soft border-2 border-gold text-maroon-deep flex items-center justify-center shadow-[0_8px_24px_rgba(0,0,0,0.5)] hover:bg-cream hover:scale-105 active:scale-95 disabled:bg-white/15 disabled:border-gold/50 disabled:text-gold-soft/75 disabled:shadow-none disabled:cursor-not-allowed disabled:hover:scale-100 transition-all"
                  >
                    <ChevronRight className="h-6 w-6 stroke-[2.5]" />
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Bottom Export Action Bar */}
          <footer className="shrink-0 flex flex-wrap items-center justify-between gap-2.5 px-3 sm:px-5 py-3 border-t border-gold/25 bg-[#23070F]">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="rounded-full bg-black/30 border border-gold/25 px-3 py-1 font-mono font-bold text-gold-soft tabular-nums">
                {effectiveSpread && rightSheet
                  ? `${activePage + 1}–${activePage + 2} / ${totalPages}`
                  : `${activePage + 1} / ${totalPages}`}
              </span>
              <span className="text-ivory/80 tabular-nums">
                {selectedIndexes.length === 0
                  ? t("Select at least 1 page", "कम से कम 1 पृष्ठ चुनें")
                  : `${selectedIndexes.length}p selected (p.${formatPageRanges(selectedIndexes)}) · ${exportMeta.sizeLabel} · ${exportMeta.secondsLabel}`}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {onShare && (
                <button
                  type="button"
                  onClick={onShare}
                  className="inline-flex items-center gap-1.5 min-h-[40px] rounded-xl border border-gold/30 px-3.5 py-2 text-xs font-semibold text-gold-soft hover:bg-white/10"
                >
                  <Share2 className="h-3.5 w-3.5" />
                  <span>{t("Share", "साझा करें")}</span>
                </button>
              )}
              <button
                type="button"
                disabled={selectedIndexes.length === 0}
                onClick={handlePrintSelected}
                className="inline-flex items-center gap-1.5 min-h-[40px] rounded-xl border border-gold/35 bg-white/5 px-3.5 py-2 text-xs font-semibold text-ivory hover:bg-white/15 disabled:opacity-45"
              >
                <Printer className="h-3.5 w-3.5" />
                <span>
                  {isPartial
                    ? t(`Print ${selectedIndexes.length}p`, `${selectedIndexes.length} पृष्ठ प्रिंट`)
                    : ink === "bw"
                      ? t("Print B&W", "श्याम-श्वेत प्रिंट")
                      : t("Print All", "सभी प्रिंट")}
                </span>
              </button>
              <button
                type="button"
                disabled={selectedIndexes.length === 0 || Boolean(pdfProgress)}
                onClick={() => void handleDownloadSelected()}
                className="inline-flex items-center gap-2 min-h-[40px] rounded-xl bg-gold-soft px-4 py-2 text-xs font-bold text-maroon-deep hover:bg-gold transition-colors disabled:opacity-50"
              >
                {pdfProgress ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
                <span>
                  {pdfProgress
                    ? `PDF ${pdfProgress}`
                    : isPartial
                      ? t(`Download Selected (${selectedIndexes.length}p)`, `चुने हुए डाउनलोड (${selectedIndexes.length} पृष्ठ)`)
                      : t(`Download PDF (${totalPages}p)`, `PDF डाउनलोड (${totalPages} पृष्ठ)`)}
                </span>
              </button>
            </div>
          </footer>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
}
