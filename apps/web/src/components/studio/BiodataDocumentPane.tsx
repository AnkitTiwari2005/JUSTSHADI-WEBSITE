"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { motion } from "motion/react";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Crop,
  Download,
  ExternalLink,
  FileText,
  Loader2,
  Minus,
  Plus,
  RotateCcw,
  Upload,
  Wand2,
  X,
} from "lucide-react";
import type { ExtractedImageCandidate, OcrLanguageMode } from "@/lib/biodata-extract/types";
import { ensurePdfjsPolyfills } from "@/lib/pdfjs-polyfills";
import { isLegacyPdfBrowser, MAX_POST_PDF_PREVIEW_BYTES } from "@/lib/browser-pdf-compat";
import { preparePortraitFileCandidate } from "@/lib/biodata-extract/index";
import { downloadFile, openViewableInNewTab, viewableCopy } from "@/lib/safe-file";
import type { BiodataWorkspaceTab } from "./biodataWorkspaceTypes";

interface BiodataDocumentPaneProps {
  tab: BiodataWorkspaceTab;
  cropSignal?: number;
  onChangeRawText: (text: string) => void;
  onChangeOcrLanguage: (lang: OcrLanguageMode) => void;
  onReRead: (overrideRawText?: string) => void;
  onAddCroppedPhoto: (candidate: ExtractedImageCandidate) => void;
  onBrowseFiles?: () => void;
  onOpenQueueModal?: () => void;
  onErrorToast: (msg: string) => void;
}

interface CropRect {
  startX: number;
  startY: number;
  curX: number;
  curY: number;
}

type StructuredRow =
  | { kind: "section"; text: string }
  | { kind: "pair"; label: string; value: string }
  | { kind: "line"; text: string };

const SAMPLE_WHATSAPP_BIODATA = `BIODATA
Name: Riya Agarwal
DOB: 14-08-1998
Birth Time: 08:45 AM
Birth Place: New Delhi
Height: 5'4"
Education: MBA (Finance), Delhi University
Occupation: Senior Financial Analyst, Gurgaon
Income: 18 LPA
Own Gotra: Garg
Maternal Gotra: Singhal
Diet: Pure Veg
Father: Shri Rajesh Garg (Textiles Business, Rohini)
Mother: Smt. Sunita Garg (Homemaker)
Residence: Sector 15, Rohini, New Delhi
Contact: 9811223344`;

function parseStructuredSheetRows(rawText: string): StructuredRow[] {
  const lines = rawText.split(/\r?\n/);
  const rows: StructuredRow[] = [];
  for (const raw of lines) {
    const line = raw.trim();
    if (!line) continue;

    if (line.includes("\t")) {
      const parts = line
        .split(/\t+/)
        .map((p) => p.trim())
        .filter(Boolean);
      if (parts.length >= 2) {
        rows.push({ kind: "pair", label: parts[0]!.replace(/[:\-_]+$/, "").trim(), value: parts.slice(1).join(" · ") });
        continue;
      }
    }

    if (
      /^(?:personal|family|educational?|profession|career|contact|horoscope|kundli|about|partner)\b.*$/i.test(line) &&
      line.length <= 36 &&
      !/[:_]| :- /.test(line)
    ) {
      rows.push({ kind: "section", text: line });
      continue;
    }

    const kv = line.match(/^([A-Za-z][A-Za-z0-9\s./()'&]{1,34}?)\s*(?::-|[:—–]| _ |_-|-_| - )\s*(.+)$/);
    if (kv) {
      rows.push({ kind: "pair", label: kv[1]!.trim(), value: kv[2]!.trim() });
      continue;
    }

    const underscoreKv = line.match(/^([A-Za-z][A-Za-z0-9\s./]{1,28}?)_([A-Za-z0-9].+)$/);
    if (underscoreKv) {
      rows.push({ kind: "pair", label: underscoreKv[1]!.trim(), value: underscoreKv[2]!.trim() });
      continue;
    }

    rows.push({ kind: "line", text: line });
  }
  return rows;
}

export function BiodataDocumentPane({
  tab,
  cropSignal = 0,
  onChangeRawText,
  onChangeOcrLanguage,
  onReRead,
  onAddCroppedPhoto,
  onBrowseFiles,
  onOpenQueueModal,
  onErrorToast,
}: BiodataDocumentPaneProps) {
  const [viewMode, setViewMode] = useState<"document" | "text">("document");
  const [zoom, setZoom] = useState(1);
  const [pageNum, setPageNum] = useState(1);
  const [renderingPdf, setRenderingPdf] = useState(false);
  const [pdfRenderError, setPdfRenderError] = useState<string | null>(null);
  const [imgRenderError, setImgRenderError] = useState(false);
  const [renderRetryKey, setRenderRetryKey] = useState(0);
  // Automatically use crisp server-rendered JPEG <img> pages on Windows 7 / 8 / old Chrome (<120) / old Firefox / old Safari.
  const [preferImagePreview, setPreferImagePreview] = useState(false);
  const [serverImageUrl, setServerImageUrl] = useState<string | null>(null);
  const [serverPageCount, setServerPageCount] = useState<number>(0);
  const [serverImageError, setServerImageError] = useState<string | null>(null);
  const [detectedLegacy, setDetectedLegacy] = useState(false);
  const serverCacheRef = useRef<Map<string, { url: string; pageCount: number }>>(new Map());

  useEffect(() => {
    const legacy = isLegacyPdfBrowser();
    setDetectedLegacy(legacy);
    if (legacy) setPreferImagePreview(true);
  }, []);

  useEffect(() => {
    const cache = serverCacheRef.current;
    return () => {
      for (const entry of cache.values()) {
        URL.revokeObjectURL(entry.url);
      }
      cache.clear();
    };
  }, []);

  const canUseServerPreview = Boolean(tab.pdfBytes && tab.pdfBytes.byteLength <= MAX_POST_PDF_PREVIEW_BYTES);
  const usingServerImg = Boolean(tab.pdfBytes && preferImagePreview && canUseServerPreview);
  const effectivePageCount = serverPageCount > 0 ? serverPageCount : tab.pageCount;

  const [cropMode, setCropMode] = useState(false);
  const [isDrawingCrop, setIsDrawingCrop] = useState(false);
  const [cropRect, setCropRect] = useState<CropRect | null>(null);
  const [savingCrop, setSavingCrop] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);
  const surfaceRef = useRef<HTMLDivElement>(null);
  const scrollWrapRef = useRef<HTMLDivElement>(null);
  const [containerWidth, setContainerWidth] = useState(0);

  useEffect(() => {
    const el = scrollWrapRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    let raf = 0;
    const ro = new ResizeObserver((entries) => {
      const w = Math.round(entries[0]?.contentRect.width ?? 0);
      if (w > 0) {
        cancelAnimationFrame(raf);
        raf = requestAnimationFrame(() =>
          setContainerWidth((prev) => (prev === 0 || Math.abs(w - prev) >= 16 ? w : prev))
        );
      }
    });
    ro.observe(el);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, []);

  useEffect(() => {
    setPageNum(1);
    setCropMode(false);
    setCropRect(null);
    setPdfRenderError(null);
    setImgRenderError(false);
    setServerImageError(null);
    setServerImageUrl(null);
    setServerPageCount(0);
    // Keep server image mode enabled on legacy browsers; allow modern browsers to stay in instant canvas mode per tab.
    setPreferImagePreview(detectedLegacy);
    if (!tab.pdfBytes && !tab.imagePreviewUrl && !tab.rawText.trim()) {
      setViewMode("document");
    } else if (!tab.pdfBytes && !tab.imagePreviewUrl && tab.rawText.trim()) {
      setViewMode("document");
    } else {
      setViewMode("document");
    }
  }, [tab.id, tab.pdfBytes, tab.imagePreviewUrl, tab.rawText, detectedLegacy]);

  useEffect(() => {
    if (cropSignal > 0 && (tab.pdfBytes || tab.imagePreviewUrl)) {
      setViewMode("document");
      setCropMode(true);
      setCropRect(null);
    }
  }, [cropSignal, tab.pdfBytes, tab.imagePreviewUrl]);

  // Universal server-side PDF -> JPEG rendering (100% immune to Chrome 109 / Win 7 FontFace & Canvas2D bugs).
  useEffect(() => {
    if (viewMode !== "document" || !tab.pdfBytes || !usingServerImg) return;
    const bytes = tab.pdfBytes;
    const targetPage = Math.max(1, Math.min(pageNum, Math.max(1, effectivePageCount || 1)));
    const cacheKey = `${tab.id}:${bytes.byteLength}:p${targetPage}`;
    const cached = serverCacheRef.current.get(cacheKey);
    if (cached && renderRetryKey === 0) {
      setServerImageUrl(cached.url);
      setServerPageCount(cached.pageCount);
      setServerImageError(null);
      setRenderingPdf(false);
      return;
    }

    const controller = new AbortController();
    let active = true;
    (async () => {
      setRenderingPdf(true);
      setServerImageError(null);
      setPdfRenderError(null);
      try {
        const res = await fetch(`/api/studio/pdf-preview?page=${targetPage}&width=1100`, {
          method: "POST",
          credentials: "same-origin",
          headers: { "Content-Type": "application/pdf" },
          body: new Uint8Array(bytes.slice(0)),
          signal: controller.signal,
        });
        if (!res.ok) {
          let errText = `Server preview failed (HTTP ${res.status})`;
          try {
            const j = (await res.json()) as { error?: string };
            if (j?.error) errText = j.error;
          } catch {
            // keep default status text
          }
          throw new Error(errText);
        }
        const total = Number(res.headers.get("X-PDF-Page-Count") || 0) || tab.pageCount || 1;
        const blob = await res.blob();
        if (!active || controller.signal.aborted) return;
        const objUrl = URL.createObjectURL(blob);
        const prev = serverCacheRef.current.get(cacheKey);
        if (prev) URL.revokeObjectURL(prev.url);
        serverCacheRef.current.set(cacheKey, { url: objUrl, pageCount: total });
        setServerPageCount(total);
        setServerImageUrl(objUrl);
      } catch (err) {
        if (!active || controller.signal.aborted) return;
        const msg = err instanceof Error ? err.message : "Could not render PDF image preview.";
        setServerImageError(msg);
      } finally {
        if (active && !controller.signal.aborted) setRenderingPdf(false);
      }
    })();

    return () => {
      active = false;
      controller.abort();
    };
  }, [viewMode, tab.id, tab.pdfBytes, tab.pageCount, effectivePageCount, pageNum, usingServerImg, renderRetryKey]);

  // Render active PDF page onto canvas whenever tab/page/zoom/width changes (modern browser fast path)
  useEffect(() => {
    if (viewMode !== "document" || !tab.pdfBytes || usingServerImg) return;
    let cancelled = false;
    let renderTask: { cancel?: () => void; promise: Promise<unknown> } | null = null;
    const activeTasks: Array<{ destroy?: () => Promise<void> }> = [];

    const bytes = tab.pdfBytes;
    const targetPage = Math.max(1, Math.min(pageNum, Math.max(1, tab.pageCount || 1)));

    (async () => {
      setRenderingPdf(true);
      setPdfRenderError(null);
      try {
        ensurePdfjsPolyfills();
        const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
        if (typeof window !== "undefined") {
          pdfjs.GlobalWorkerOptions.workerSrc = `${window.location.origin}/workers/pdf.worker.min.mjs`;
        }
        const origin = typeof window !== "undefined" ? window.location.origin : "";
        const renderWithOptions = async (safeMode: boolean) => {
          const loadingTask = pdfjs.getDocument({
            data: bytes.slice(0),
            verbosity: 0,
            ...(safeMode
              ? {
                  disableFontFace: true,
                  useSystemFonts: false,
                  disableAutoFetch: true,
                  isOffscreenCanvasSupported: false,
                  isImageDecoderSupported: false,
                  useWasm: false,
                }
              : {}),
            ...(origin
              ? {
                  cMapUrl: `${origin}/workers/pdfjs-cmaps/`,
                  cMapPacked: true,
                  standardFontDataUrl: `${origin}/workers/pdfjs-standard-fonts/`,
                  wasmUrl: `${origin}/workers/pdfjs-wasm/`,
                  iccUrl: `${origin}/workers/pdfjs-iccs/`,
                }
              : {}),
          });
          activeTasks.push(loadingTask);
          const doc = await loadingTask.promise;
          if (cancelled) return;

          const page = await doc.getPage(Math.min(targetPage, doc.numPages));
          if (cancelled) return;

          const canvas = canvasRef.current;
          if (!canvas) return;
          const dpr = typeof window !== "undefined" ? Math.min(safeMode ? 1 : 2, window.devicePixelRatio || 1) : 1;
          const baseViewport = page.getViewport({ scale: 1 });
          const availW = scrollWrapRef.current
            ? Math.max(240, scrollWrapRef.current.clientWidth - 24)
            : containerWidth > 0
              ? Math.max(240, containerWidth - 24)
              : 460;
          const fitScale = availW / Math.max(1, baseViewport.width);
          const viewport = page.getViewport({ scale: fitScale * zoom * dpr });
          canvas.width = Math.max(1, Math.round(viewport.width));
          canvas.height = Math.max(1, Math.round(viewport.height));
          canvas.style.width = `${Math.round(viewport.width / dpr)}px`;
          canvas.style.height = `${Math.round(viewport.height / dpr)}px`;

          const ctx = canvas.getContext("2d");
          if (!ctx) throw new Error("Canvas 2D context unavailable.");
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(0, 0, canvas.width, canvas.height);

          renderTask = page.render({
            canvas,
            canvasContext: ctx,
            viewport,
            ...(safeMode ? { intent: "print" } : {}),
          });
          await renderTask.promise;
          await doc.cleanup().catch(() => {});
        };

        try {
          await renderWithOptions(false);
        } catch (firstErr) {
          if (cancelled || (firstErr instanceof Error && firstErr.name === "RenderingCancelledException")) return;
          const prevTask = activeTasks.pop();
          prevTask?.destroy?.().catch(() => {});
          // Safe fallback for older office Chrome builds where custom font-face/DPR rendering fails
          await renderWithOptions(true);
        }
      } catch (err) {
        if (cancelled) return;
        const msg = err instanceof Error ? err.message : "PDF canvas preview failed in this browser.";
        if (err instanceof Error && err.name === "RenderingCancelledException") return;
        // Auto-promote to universal server JPEG image mode whenever client PDF.js fails.
        if (canUseServerPreview) {
          setPreferImagePreview(true);
        } else {
          setPdfRenderError(msg);
        }
      } finally {
        if (!cancelled) setRenderingPdf(false);
        while (activeTasks.length > 0) {
          activeTasks.pop()?.destroy?.().catch(() => {});
        }
      }
    })();

    return () => {
      cancelled = true;
      renderTask?.cancel?.();
    };
  }, [viewMode, tab.id, tab.pdfBytes, tab.pageCount, pageNum, zoom, containerWidth, renderRetryKey, usingServerImg, canUseServerPreview]);

  const hasVisualCanvas = Boolean(tab.pdfBytes || tab.imagePreviewUrl);
  const canVisualCrop = viewMode === "document" && hasVisualCanvas;

  // Worked out ahead of the click: a browser only allows a new tab straight from the click itself.
  const [viewable, setViewable] = useState<{ file: File; blob: Blob | null } | null>(null);
  useEffect(() => {
    const file = tab.sourceFile;
    if (!file) return;
    let live = true;
    void viewableCopy(file).then((blob) => live && setViewable({ file, blob }));
    return () => {
      live = false;
    };
  }, [tab.sourceFile]);
  const originalView = viewable && viewable.file === tab.sourceFile ? viewable.blob : null;

  function handleOpenOriginal() {
    if (!tab.sourceFile) {
      setViewMode("text");
      return;
    }
    // Never render an HTML, Word or unknown file here: it would run as this site, signed in as staff.
    if (originalView) openViewableInNewTab(originalView);
    else downloadFile(tab.sourceFile);
  }

  function normalizedSelection() {
    if (!cropRect) return null;
    const x = Math.min(cropRect.startX, cropRect.curX);
    const y = Math.min(cropRect.startY, cropRect.curY);
    const w = Math.abs(cropRect.curX - cropRect.startX);
    const h = Math.abs(cropRect.curY - cropRect.startY);
    return w >= 18 && h >= 18 ? { x, y, w, h } : null;
  }

  async function applyCropSelection() {
    const sel = normalizedSelection();
    const targetEl = tab.pdfBytes && !usingServerImg ? canvasRef.current : imageRef.current;
    if (!sel || !targetEl) {
      onErrorToast("Drag a rectangle over the face/photo first.");
      return;
    }

    const rect = targetEl.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const srcWidth =
      tab.pdfBytes && !usingServerImg
        ? (targetEl as HTMLCanvasElement).width
        : (targetEl as HTMLImageElement).naturalWidth;
    const srcHeight =
      tab.pdfBytes && !usingServerImg
        ? (targetEl as HTMLCanvasElement).height
        : (targetEl as HTMLImageElement).naturalHeight;

    const scaleX = srcWidth / rect.width;
    const scaleY = srcHeight / rect.height;
    const sx = Math.max(0, Math.round(sel.x * scaleX));
    const sy = Math.max(0, Math.round(sel.y * scaleY));
    const sw = Math.max(24, Math.min(srcWidth - sx, Math.round(sel.w * scaleX)));
    const sh = Math.max(24, Math.min(srcHeight - sy, Math.round(sel.h * scaleY)));

    setSavingCrop(true);
    try {
      const cropCanvas = document.createElement("canvas");
      cropCanvas.width = sw;
      cropCanvas.height = sh;
      const ctx = cropCanvas.getContext("2d");
      if (!ctx) throw new Error("Canvas context unavailable.");
      ctx.drawImage(targetEl, sx, sy, sw, sh, 0, 0, sw, sh);

      const blob = await new Promise<Blob | null>((resolve) => cropCanvas.toBlob(resolve, "image/jpeg", 0.92));
      if (!blob) throw new Error("Could not encode cropped photo.");

      const cropFile = new File([blob], `cropped-p${pageNum}.jpg`, { type: "image/jpeg" });
      const candidate = await preparePortraitFileCandidate(cropFile, {
        sourceLabel: `Cropped · Page ${pageNum}`,
        autoSelected: true,
        score: 98,
      });
      onAddCroppedPhoto(candidate);
      setCropMode(false);
      setCropRect(null);
    } catch (err) {
      onErrorToast(err instanceof Error ? err.message : "Unable to crop selection.");
    } finally {
      setSavingCrop(false);
    }
  }

  const selBox = normalizedSelection();
  const structuredRows = useMemo(
    () => (!hasVisualCanvas && tab.rawText ? parseStructuredSheetRows(tab.rawText) : []),
    [hasVisualCanvas, tab.rawText]
  );

  return (
    <section className="bg-cream border border-maroon/15 rounded-2xl overflow-hidden flex flex-col lg:h-full">
      {/* Clean Wrappable Studio Document Toolbar — Re-read NEVER crops at 90% zoom or narrow sidebars */}
      <div className="px-3 py-2 bg-ivory/85 border-b border-maroon/12 flex flex-wrap items-center justify-between gap-2 shrink-0">
        {/* Document | Text read segmented pill */}
        <div
          role="tablist"
          aria-label="Document view mode"
          className="inline-flex items-center p-0.5 rounded-xl bg-parchment border border-maroon/15 shrink-0"
        >
          {(
            [
              { id: "document", label: "Document" },
              { id: "text", label: "Text read" },
            ] as const
          ).map((mode) => {
            const active = viewMode === mode.id;
            return (
              <button
                key={mode.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setViewMode(mode.id);
                  setCropMode(false);
                  setCropRect(null);
                }}
                className={`relative px-2.5 py-1 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                  active ? "text-maroon-deep" : "text-[#59464B] hover:text-maroon-deep"
                }`}
              >
                {active && (
                  <motion.span
                    layoutId={`doc-view-pill-${tab.id}`}
                    transition={{ type: "spring", stiffness: 420, damping: 34 }}
                    className="absolute inset-0 bg-cream rounded-lg border border-maroon/15 shadow-sm"
                  />
                )}
                <span className="relative z-10">{mode.label}</span>
              </button>
            );
          })}
        </div>

        {/* Clean Action Controls (wraps gracefully on small screens, zero clipping) */}
        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          {(hasVisualCanvas || tab.rawText.trim().length > 0) && viewMode === "document" && (
            <div className="inline-flex items-center rounded-lg border border-maroon/15 bg-cream overflow-hidden">
              <button
                type="button"
                aria-label="Zoom out document"
                onClick={() => setZoom((z) => Math.max(0.75, Number((z - 0.15).toFixed(2))))}
                className="min-h-[30px] px-2 hover:bg-ivory text-maroon-deep"
              >
                <Minus className="w-3 h-3" aria-hidden="true" />
              </button>
              <span className="px-1.5 text-[11px] font-bold text-maroon-deep tabular-nums">
                {Math.round(zoom * 100)}%
              </span>
              <button
                type="button"
                aria-label="Zoom in document"
                onClick={() => setZoom((z) => Math.min(2.25, Number((z + 0.15).toFixed(2))))}
                className="min-h-[30px] px-2 hover:bg-ivory text-maroon-deep"
              >
                <Plus className="w-3 h-3" aria-hidden="true" />
              </button>
            </div>
          )}

          {viewMode === "document" && tab.pdfBytes && effectivePageCount > 1 && (
            <div className="inline-flex items-center rounded-lg border border-maroon/15 bg-cream overflow-hidden">
              <button
                type="button"
                aria-label="Previous PDF page"
                disabled={pageNum <= 1}
                onClick={() => {
                  setPageNum((p) => Math.max(1, p - 1));
                  setCropRect(null);
                }}
                className="min-h-[30px] px-1.5 hover:bg-ivory text-maroon-deep disabled:opacity-40"
              >
                <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
              <span className="px-1.5 text-[11px] font-bold text-maroon-deep tabular-nums whitespace-nowrap">
                {pageNum}/{effectivePageCount}
              </span>
              <button
                type="button"
                aria-label="Next PDF page"
                disabled={pageNum >= effectivePageCount}
                onClick={() => {
                  setPageNum((p) => Math.min(effectivePageCount, p + 1));
                  setCropRect(null);
                }}
                className="min-h-[30px] px-1.5 hover:bg-ivory text-maroon-deep disabled:opacity-40"
              >
                <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          )}

          {viewMode === "document" && canUseServerPreview && (
            <button
              type="button"
              onClick={() => {
                setPreferImagePreview((v) => !v);
                setPdfRenderError(null);
                setServerImageError(null);
                setCropRect(null);
              }}
              title={
                usingServerImg
                  ? "Showing universal HD image preview (compatible with Windows 7 / older Chrome). Click to try live canvas."
                  : "Switch to universal HD image preview if fonts, logos or text look blank on this PC."
              }
              aria-label={usingServerImg ? "Switch to live PDF canvas" : "Switch to compatibility image view"}
              className={`min-h-[30px] px-2 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1 whitespace-nowrap transition-colors ${
                usingServerImg
                  ? "border-emerald-300 bg-emerald-50 text-emerald-900"
                  : "border-maroon/15 bg-cream hover:bg-ivory text-maroon-deep"
              }`}
            >
              <span>{usingServerImg ? "Compat HD" : "Fix View"}</span>
            </button>
          )}

          {tab.sourceFile && (
            <button
              type="button"
              onClick={handleOpenOriginal}
              title={originalView ? "Open original file in new tab" : "Download original file"}
              aria-label={originalView ? "Open original file" : "Download original file"}
              className="min-h-[30px] px-2.5 rounded-lg border border-maroon/15 bg-cream hover:bg-ivory text-xs font-semibold text-maroon-deep inline-flex items-center gap-1 whitespace-nowrap"
            >
              {originalView ? (
                <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span>{originalView ? "Open" : "Save"}</span>
            </button>
          )}

          {canVisualCrop && (
            <button
              type="button"
              aria-label={cropMode ? "Exit photo crop mode" : "Crop photo from document"}
              onClick={() => {
                setCropMode((c) => !c);
                setCropRect(null);
              }}
              className={`min-h-[30px] px-2.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap transition-colors ${
                cropMode
                  ? "bg-gold text-maroon-deep font-bold"
                  : "bg-maroon-deep text-ivory hover:bg-maroon"
              }`}
            >
              <Crop className="w-3.5 h-3.5" aria-hidden="true" />
              {cropMode ? "Exit Crop" : "Crop"}
            </button>
          )}

          {(hasVisualCanvas || tab.rawText.trim().length > 0) && (
            <button
              type="button"
              disabled={tab.loading}
              onClick={() => onReRead()}
              title="Re-parse fields from document"
              aria-label="Re-read document"
              className="min-h-[30px] px-2.5 rounded-lg border border-maroon/15 bg-cream hover:bg-ivory text-xs font-semibold text-maroon-deep inline-flex items-center gap-1 whitespace-nowrap disabled:opacity-50"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Re-read</span>
            </button>
          )}
        </div>
      </div>

      {/* Crop Helper Banner */}
      {cropMode && (
        <div className="px-3.5 py-2 bg-gold-soft/45 border-b border-gold/45 flex flex-wrap items-center justify-between gap-2 text-xs text-maroon-deep shrink-0">
          <span className="font-semibold">
            Drag a box over the portrait on the document to extract it directly.
          </span>
          <div className="flex items-center gap-2">
            {selBox && (
              <button
                type="button"
                disabled={savingCrop}
                onClick={() => void applyCropSelection()}
                className="min-h-[30px] px-3 rounded-lg bg-maroon-deep text-ivory font-bold inline-flex items-center gap-1"
              >
                <Check className="w-3.5 h-3.5" aria-hidden="true" />
                {savingCrop ? "Cropping..." : "Add Cropped Portrait"}
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setCropMode(false);
                setCropRect(null);
              }}
              className="min-h-[30px] px-2.5 rounded-lg border border-maroon/20 bg-cream font-semibold inline-flex items-center gap-1"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" /> Cancel
            </button>
          </div>
        </div>
      )}

      {/* Scrollable Document Stage */}
      <div
        ref={scrollWrapRef}
        className="relative bg-parchment/70 flex-1 min-h-[380px] lg:min-h-0 overflow-auto p-3"
      >
        {tab.loading && (
          <div className="h-full flex flex-col items-center justify-center text-center space-y-2 p-6">
            <Loader2 className="w-6 h-6 animate-spin text-maroon mx-auto" aria-hidden="true" />
            <p className="text-xs font-semibold text-maroon-deep">{tab.loadingMessage || "Reading biodata..."}</p>
          </div>
        )}

        {!tab.loading && viewMode === "text" && (
          <div className="w-full space-y-2.5 h-full flex flex-col">
            <textarea
              aria-label="Extracted raw biodata text"
              rows={18}
              value={tab.rawText}
              onChange={(e) => onChangeRawText(e.target.value)}
              placeholder="Paste WhatsApp, email, or typed biodata lines here and click Re-parse Text to auto-fill all matching fields..."
              className="w-full flex-1 min-h-[300px] p-3.5 rounded-xl border border-maroon/20 bg-cream text-xs font-mono leading-relaxed text-ink focus:outline-none focus:border-maroon"
            />
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#59464B]">
              <span>Edit noisy lines or paste WhatsApp biodata, then click Re-parse.</span>
              <div className="flex flex-wrap items-center gap-2">
                {!tab.rawText.trim() && (
                  <button
                    type="button"
                    onClick={() => {
                      onChangeRawText(SAMPLE_WHATSAPP_BIODATA);
                      onReRead(SAMPLE_WHATSAPP_BIODATA);
                    }}
                    className="min-h-[34px] px-3 rounded-xl border border-maroon/20 bg-ivory hover:bg-parchment text-maroon-deep font-semibold inline-flex items-center gap-1.5"
                  >
                    <Wand2 className="w-3.5 h-3.5" aria-hidden="true" /> Load Sample WhatsApp
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onReRead()}
                  className="min-h-[34px] px-3.5 rounded-xl bg-maroon-deep text-ivory font-semibold hover:bg-maroon inline-flex items-center gap-1.5"
                >
                  <FileText className="w-3.5 h-3.5" aria-hidden="true" /> Re-parse Text
                </button>
              </div>
            </div>
          </div>
        )}

        {!tab.loading && viewMode === "document" && hasVisualCanvas && (
          <div
            ref={surfaceRef}
            onPointerDown={(e) => {
              if (!cropMode) return;
              const targetEl = tab.pdfBytes && !usingServerImg ? canvasRef.current : imageRef.current;
              if (!targetEl) return;
              try {
                e.currentTarget.setPointerCapture(e.pointerId);
              } catch {
                // ignore if pointer capture unsupported
              }
              const rect = targetEl.getBoundingClientRect();
              const x = Math.max(0, Math.min(rect.width, e.clientX - rect.left));
              const y = Math.max(0, Math.min(rect.height, e.clientY - rect.top));
              setIsDrawingCrop(true);
              setCropRect({ startX: x, startY: y, curX: x, curY: y });
            }}
            onPointerMove={(e) => {
              if (!cropMode || !isDrawingCrop || !cropRect) return;
              const targetEl = tab.pdfBytes && !usingServerImg ? canvasRef.current : imageRef.current;
              if (!targetEl) return;
              const rect = targetEl.getBoundingClientRect();
              const x = Math.max(0, Math.min(rect.width, e.clientX - rect.left));
              const y = Math.max(0, Math.min(rect.height, e.clientY - rect.top));
              setCropRect((prev) => (prev ? { ...prev, curX: x, curY: y } : null));
            }}
            onPointerUp={() => setIsDrawingCrop(false)}
            onPointerCancel={() => setIsDrawingCrop(false)}
            className={`relative mx-auto w-fit bg-white shadow-card border border-maroon/20 rounded-xl overflow-hidden select-none ${
              cropMode ? "cursor-crosshair" : ""
            }`}
          >
            {tab.pdfBytes ? (
              usingServerImg ? (
                serverImageError ? (
                  <div className="w-[min(460px,90vw)] p-6 text-center space-y-3 bg-cream">
                    <div className="w-10 h-10 rounded-xl bg-amber-100 border border-amber-300 text-amber-900 flex items-center justify-center mx-auto">
                      <FileText className="w-5 h-5" aria-hidden="true" />
                    </div>
                    <h3 className="font-serif text-base font-bold text-maroon-deep">
                      Compatibility preview could not load
                    </h3>
                    <p className="text-xs text-[#59464B] leading-relaxed">{serverImageError.slice(0, 140)}</p>
                    <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => setRenderRetryKey((k) => k + 1)}
                        className="min-h-[36px] px-3 rounded-xl bg-maroon-deep text-ivory text-xs font-bold"
                      >
                        Retry HD Image
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setPreferImagePreview(false);
                          setServerImageError(null);
                        }}
                        className="min-h-[36px] px-3 rounded-xl border border-maroon/20 bg-white text-xs font-semibold text-maroon-deep"
                      >
                        Try Live Canvas
                      </button>
                      {originalView && (
                        <button
                          type="button"
                          onClick={handleOpenOriginal}
                          className="min-h-[36px] px-3 rounded-xl border border-maroon/20 bg-ivory text-xs font-semibold text-maroon-deep"
                        >
                          Open PDF
                        </button>
                      )}
                    </div>
                  </div>
                ) : serverImageUrl ? (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    ref={imageRef}
                    src={serverImageUrl}
                    alt={`Biodata ${tab.title} page ${pageNum}`}
                    style={{
                      width: `${Math.round(Math.max(280, (containerWidth > 0 ? containerWidth - 28 : 500)) * zoom)}px`,
                    }}
                    className="block max-w-none bg-white"
                    draggable={false}
                  />
                ) : (
                  <div className="w-[min(460px,90vw)] min-h-[360px] bg-white" />
                )
              ) : pdfRenderError ? (
                <div className="w-[min(460px,90vw)] p-6 text-center space-y-3 bg-cream">
                  <div className="w-10 h-10 rounded-xl bg-amber-100 border border-amber-300 text-amber-900 flex items-center justify-center mx-auto">
                    <FileText className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <h3 className="font-serif text-base font-bold text-maroon-deep">
                    Inline PDF preview unavailable in this browser
                  </h3>
                  <p className="text-xs text-[#59464B] leading-relaxed">
                    Your file is still loaded and read cleanly ({pdfRenderError.slice(0, 120)}). Open it in a new tab or switch to Text read.
                  </p>
                  <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                    {originalView && (
                      <button
                        type="button"
                        onClick={handleOpenOriginal}
                        className="min-h-[36px] px-3.5 rounded-xl bg-maroon-deep text-ivory text-xs font-bold inline-flex items-center gap-1.5"
                      >
                        <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" /> Open PDF
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setViewMode("text")}
                      className="min-h-[36px] px-3.5 rounded-xl border border-maroon/20 bg-white text-xs font-semibold text-maroon-deep"
                    >
                      View Text Read
                    </button>
                    <button
                      type="button"
                      onClick={() => setRenderRetryKey((k) => k + 1)}
                      className="min-h-[36px] px-3 rounded-xl border border-maroon/20 bg-ivory text-xs font-semibold text-maroon-deep"
                    >
                      Retry Preview
                    </button>
                  </div>
                </div>
              ) : (
                <canvas ref={canvasRef} className="block max-w-none" />
              )
            ) : imgRenderError ? (
              <div className="w-[min(460px,90vw)] p-6 text-center space-y-3 bg-cream">
                <p className="text-xs font-semibold text-maroon-deep">Image preview could not be rendered in this browser.</p>
                <div className="flex justify-center gap-2">
                  {originalView && (
                    <button type="button" onClick={handleOpenOriginal} className="min-h-[34px] px-3 rounded-xl bg-maroon-deep text-ivory text-xs font-bold">
                      Open Image
                    </button>
                  )}
                  <button type="button" onClick={() => setViewMode("text")} className="min-h-[34px] px-3 rounded-xl border border-maroon/20 bg-white text-xs font-semibold text-maroon-deep">
                    View Text Read
                  </button>
                </div>
              </div>
            ) : (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                ref={imageRef}
                src={tab.imagePreviewUrl!}
                alt={`Original biodata ${tab.title}`}
                style={{ width: `${Math.round(500 * zoom)}px` }}
                className="block max-w-none"
                draggable={false}
                onError={() => setImgRenderError(true)}
              />
            )}

            {renderingPdf && (
              <div className="absolute inset-0 bg-cream/70 flex items-center justify-center">
                <Loader2 className="w-5 h-5 animate-spin text-maroon" aria-hidden="true" />
              </div>
            )}

            {cropMode && selBox && (
              <div
                style={{
                  left: `${selBox.x}px`,
                  top: `${selBox.y}px`,
                  width: `${selBox.w}px`,
                  height: `${selBox.h}px`,
                }}
                className="absolute border-2 border-maroon-deep bg-gold/25 ring-2 ring-white/80 pointer-events-none"
              />
            )}
          </div>
        )}

        {!tab.loading && viewMode === "document" && !hasVisualCanvas && (
          <div
            style={{ width: `${Math.round(100 * zoom)}%` }}
            className="max-w-full mx-auto bg-cream border border-maroon/15 rounded-xl shadow-card overflow-hidden origin-top"
          >
            {structuredRows.length > 0 ? (
              <div className="divide-y divide-maroon/8">
                {structuredRows.map((row, idx) =>
                  row.kind === "section" ? (
                    <div
                      key={idx}
                      className="px-4 py-2 bg-parchment/70 text-[11px] font-bold uppercase tracking-[0.12em] text-maroon-deep"
                    >
                      {row.text}
                    </div>
                  ) : row.kind === "pair" ? (
                    <div
                      key={idx}
                      className="px-4 py-2 grid grid-cols-12 gap-3 text-xs leading-relaxed items-baseline hover:bg-ivory/60 transition-colors"
                    >
                      <span className="col-span-5 sm:col-span-4 font-semibold text-maroon-deep">
                        {row.label}
                      </span>
                      <span className="col-span-7 sm:col-span-8 text-ink break-words">{row.value}</span>
                    </div>
                  ) : (
                    <p key={idx} className="px-4 py-2 text-xs leading-relaxed text-ink whitespace-pre-wrap">
                      {row.text}
                    </p>
                  )
                )}
              </div>
            ) : (
              /* Friendly Quick-Start Onboarding Canvas when blank */
              <div className="p-6 sm:p-8 text-center space-y-4">
                <div className="w-11 h-11 rounded-2xl bg-parchment border border-gold/40 text-maroon-deep flex items-center justify-center mx-auto">
                  <Upload className="w-5 h-5" aria-hidden="true" />
                </div>
                <div className="space-y-1">
                  <h3 className="font-serif text-lg font-bold text-maroon-deep">Drop or Upload Biodata Files</h3>
                  <p className="text-xs text-[#59464B] max-w-sm mx-auto leading-relaxed">
                    Select up to 25 PDFs, Word files (.docx/.doc), RTF, or photos at once. Each opens in its own tab beside the form.
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                  {onBrowseFiles && (
                    <button
                      type="button"
                      onClick={onBrowseFiles}
                      className="min-h-[38px] px-4 rounded-xl bg-maroon-deep text-ivory hover:bg-maroon text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
                    >
                      <Upload className="w-3.5 h-3.5" aria-hidden="true" /> Choose Files
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setViewMode("text")}
                    className="min-h-[38px] px-3.5 rounded-xl border border-maroon/20 bg-ivory hover:bg-parchment text-xs font-semibold text-maroon-deep inline-flex items-center gap-1.5"
                  >
                    <FileText className="w-3.5 h-3.5" aria-hidden="true" /> Paste WhatsApp Text
                  </button>
                  {onOpenQueueModal && (
                    <button
                      type="button"
                      onClick={onOpenQueueModal}
                      className="min-h-[38px] px-3.5 rounded-xl border border-maroon/20 bg-ivory hover:bg-parchment text-xs font-semibold text-maroon-deep"
                    >
                      Add from Leads Queue
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Document Footer Status + Secondary OCR Language Picker (keeps top bar uncluttered!) */}
      <div className="px-3 py-2 bg-ivory/75 border-t border-maroon/10 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#59464B] shrink-0">
        <span>
          Source: <strong className="text-maroon-deep">{tab.format || "Manual"}</strong>
          {tab.pageCount > 0 ? ` · ${tab.pageCount} page${tab.pageCount === 1 ? "" : "s"}` : ""}
          {tab.usedOcr ? " · Local OCR" : ""}
        </span>

        <div className="flex flex-wrap items-center gap-2">
          {tab.confidenceNote && <span className="text-amber-900 font-medium">{tab.confidenceNote}</span>}
          {hasVisualCanvas && (
            <label className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#59464B]">
              <span>OCR:</span>
              <select
                aria-label="OCR language for active document"
                value={tab.ocrLanguage}
                onChange={(e) => onChangeOcrLanguage(e.target.value as OcrLanguageMode)}
                className="px-1.5 py-0.5 rounded-lg border border-maroon/20 bg-cream text-[11px] font-semibold text-maroon-deep"
              >
                <option value="eng">English</option>
                <option value="eng+hin">Hindi + English</option>
              </select>
            </label>
          )}
        </div>
      </div>
    </section>
  );
}
