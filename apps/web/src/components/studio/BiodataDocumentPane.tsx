"use client";

import React, { useEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Crop,
  ExternalLink,
  FileText,
  Loader2,
  Minus,
  Plus,
  RotateCcw,
  X,
} from "lucide-react";
import type { ExtractedImageCandidate, OcrLanguageMode } from "@/lib/biodata-extract/types";
import { preparePortraitFileCandidate } from "@/lib/biodata-extract/index";
import type { BiodataWorkspaceTab } from "./biodataWorkspaceTypes";

interface BiodataDocumentPaneProps {
  tab: BiodataWorkspaceTab;
  onChangeRawText: (text: string) => void;
  onChangeOcrLanguage: (lang: OcrLanguageMode) => void;
  onReRead: () => void;
  onAddCroppedPhoto: (candidate: ExtractedImageCandidate) => void;
  onErrorToast: (msg: string) => void;
}

interface CropRect {
  startX: number;
  startY: number;
  curX: number;
  curY: number;
}

export function BiodataDocumentPane({
  tab,
  onChangeRawText,
  onChangeOcrLanguage,
  onReRead,
  onAddCroppedPhoto,
  onErrorToast,
}: BiodataDocumentPaneProps) {
  const [viewMode, setViewMode] = useState<"document" | "text">("document");
  const [zoom, setZoom] = useState(1);
  const [pageNum, setPageNum] = useState(1);
  const [renderingPdf, setRenderingPdf] = useState(false);

  const [cropMode, setCropMode] = useState(false);
  const [isDrawingCrop, setIsDrawingCrop] = useState(false);
  const [cropRect, setCropRect] = useState<CropRect | null>(null);
  const [savingCrop, setSavingCrop] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);
  const surfaceRef = useRef<HTMLDivElement>(null);
  const scrollWrapRef = useRef<HTMLDivElement>(null);

  // Reset page & crop when switching active tabs
  useEffect(() => {
    setPageNum(1);
    setCropMode(false);
    setCropRect(null);
    if (!tab.pdfBytes && !tab.imagePreviewUrl && !tab.rawText) {
      setViewMode("text");
    } else {
      setViewMode("document");
    }
  }, [tab.id, tab.pdfBytes, tab.imagePreviewUrl, tab.rawText]);

  // Render active PDF page onto canvas whenever tab/page/zoom changes while in Document mode
  useEffect(() => {
    if (viewMode !== "document" || !tab.pdfBytes) return;
    let cancelled = false;
    let renderTask: { cancel?: () => void; promise: Promise<unknown> } | null = null;
    let loadingTaskRef: { destroy?: () => Promise<void> } | null = null;

    const bytes = tab.pdfBytes;
    const targetPage = Math.max(1, Math.min(pageNum, Math.max(1, tab.pageCount || 1)));

    (async () => {
      setRenderingPdf(true);
      try {
        const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
        if (typeof window !== "undefined") {
          pdfjs.GlobalWorkerOptions.workerSrc = `${window.location.origin}/workers/pdf.worker.min.mjs`;
        }
        const origin = typeof window !== "undefined" ? window.location.origin : "";
        const loadingTask = pdfjs.getDocument({
          // Clone slice so PDF.js worker transfer doesn't detach tab.pdfBytes!
          data: new Uint8Array(bytes),
          verbosity: 0,
          ...(origin
            ? {
                cMapUrl: `${origin}/workers/pdfjs-cmaps/`,
                cMapPacked: true,
              }
            : {}),
        });
        loadingTaskRef = loadingTask;
        const doc = await loadingTask.promise;
        if (cancelled) return;

        const page = await doc.getPage(Math.min(targetPage, doc.numPages));
        if (cancelled) return;

        const canvas = canvasRef.current;
        if (!canvas) return;
        const dpr = typeof window !== "undefined" ? Math.min(2, window.devicePixelRatio || 1) : 1;
        const baseViewport = page.getViewport({ scale: 1 });
        const availW = scrollWrapRef.current ? Math.max(320, scrollWrapRef.current.clientWidth - 28) : 520;
        const fitScale = availW / Math.max(1, baseViewport.width);
        const viewport = page.getViewport({ scale: fitScale * zoom * dpr });
        canvas.width = Math.max(1, Math.round(viewport.width));
        canvas.height = Math.max(1, Math.round(viewport.height));
        canvas.style.width = `${Math.round(viewport.width / dpr)}px`;
        canvas.style.height = `${Math.round(viewport.height / dpr)}px`;

        const ctx = canvas.getContext("2d");
        if (!ctx) return;
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        renderTask = page.render({ canvas, canvasContext: ctx, viewport });
        await renderTask.promise;
        await doc.cleanup().catch(() => {});
      } catch {
        // ignore cancellation / transient render interruption
      } finally {
        if (!cancelled) setRenderingPdf(false);
        loadingTaskRef?.destroy?.().catch(() => {});
      }
    })();

    return () => {
      cancelled = true;
      renderTask?.cancel?.();
    };
  }, [viewMode, tab.id, tab.pdfBytes, tab.pageCount, pageNum, zoom]);

  const canVisualCrop = viewMode === "document" && Boolean(tab.pdfBytes || tab.imagePreviewUrl);

  function handleOpenOriginal() {
    if (!tab.sourceFile) {
      setViewMode("text");
      return;
    }
    const blobUrl = URL.createObjectURL(tab.sourceFile);
    window.open(blobUrl, "_blank", "noopener,noreferrer");
    setTimeout(() => URL.revokeObjectURL(blobUrl), 60_000);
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
    const targetEl = tab.pdfBytes ? canvasRef.current : imageRef.current;
    if (!sel || !targetEl) {
      onErrorToast("Drag a rectangle over the face/photo first.");
      return;
    }

    const rect = targetEl.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const srcWidth = tab.pdfBytes
      ? (targetEl as HTMLCanvasElement).width
      : (targetEl as HTMLImageElement).naturalWidth;
    const srcHeight = tab.pdfBytes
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
  const formattedLines = tab.rawText
    ? tab.rawText.split("\n").map((line, idx) => {
        const parts = line.includes("\t") ? line.split(/\t+/) : null;
        return { idx, line, parts };
      })
    : [];

  return (
    <section className="bg-cream border border-maroon/15 rounded-2xl overflow-hidden flex flex-col">
      {/* Toolbar */}
      <div className="px-3.5 py-2.5 bg-ivory/80 border-b border-maroon/12 flex flex-wrap items-center justify-between gap-2">
        {/* Document | Text read segmented switch */}
        <div
          role="tablist"
          aria-label="Document view mode"
          className="inline-flex items-center p-0.5 rounded-xl bg-parchment border border-maroon/15"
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
                className={`relative px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                  active ? "text-maroon-deep" : "text-[#59464B] hover:text-maroon-deep"
                }`}
              >
                {active && (
                  <motion.span
                    layoutId={`doc-view-pill-${tab.id}`}
                    transition={{ type: "spring", stiffness: 380, damping: 32 }}
                    className="absolute inset-0 bg-cream rounded-lg border border-maroon/15 shadow-sm"
                  />
                )}
                <span className="relative z-10">{mode.label}</span>
              </button>
            );
          })}
        </div>

        {/* Zoom + Page + Open + Crop + Re-read */}
        <div className="flex flex-wrap items-center gap-1.5">
          {viewMode === "document" && (
            <div className="inline-flex items-center rounded-xl border border-maroon/15 bg-cream overflow-hidden">
              <button
                type="button"
                aria-label="Zoom out document"
                onClick={() => setZoom((z) => Math.max(0.75, Number((z - 0.15).toFixed(2))))}
                className="min-h-[34px] px-2 hover:bg-ivory text-maroon-deep"
              >
                <Minus className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
              <span className="px-2 text-[11px] font-bold text-maroon-deep tabular-nums">
                {Math.round(zoom * 100)}%
              </span>
              <button
                type="button"
                aria-label="Zoom in document"
                onClick={() => setZoom((z) => Math.min(2.25, Number((z + 0.15).toFixed(2))))}
                className="min-h-[34px] px-2 hover:bg-ivory text-maroon-deep"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          )}

          {viewMode === "document" && tab.pdfBytes && tab.pageCount > 1 && (
            <div className="inline-flex items-center rounded-xl border border-maroon/15 bg-cream overflow-hidden">
              <button
                type="button"
                aria-label="Previous PDF page"
                disabled={pageNum <= 1}
                onClick={() => {
                  setPageNum((p) => Math.max(1, p - 1));
                  setCropRect(null);
                }}
                className="min-h-[34px] px-2 hover:bg-ivory text-maroon-deep disabled:opacity-40"
              >
                <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
              <span className="px-2 text-[11px] font-bold text-maroon-deep tabular-nums">
                Page {pageNum}/{tab.pageCount}
              </span>
              <button
                type="button"
                aria-label="Next PDF page"
                disabled={pageNum >= tab.pageCount}
                onClick={() => {
                  setPageNum((p) => Math.min(tab.pageCount, p + 1));
                  setCropRect(null);
                }}
                className="min-h-[34px] px-2 hover:bg-ivory text-maroon-deep disabled:opacity-40"
              >
                <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          )}

          {tab.sourceFile && (
            <button
              type="button"
              onClick={handleOpenOriginal}
              className="min-h-[34px] px-2.5 rounded-xl border border-maroon/15 bg-cream hover:bg-ivory text-xs font-semibold text-maroon-deep inline-flex items-center gap-1"
            >
              <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" /> Open
            </button>
          )}

          {canVisualCrop && (
            <button
              type="button"
              onClick={() => {
                setCropMode((c) => !c);
                setCropRect(null);
              }}
              className={`min-h-[34px] px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${
                cropMode
                  ? "bg-gold text-maroon-deep font-bold"
                  : "bg-maroon-deep text-ivory hover:bg-maroon"
              }`}
            >
              <Crop className="w-3.5 h-3.5" aria-hidden="true" />
              {cropMode ? "Exit Crop" : "Crop photo"}
            </button>
          )}

          <select
            aria-label="OCR language for active document"
            value={tab.ocrLanguage}
            onChange={(e) => onChangeOcrLanguage(e.target.value as OcrLanguageMode)}
            className="min-h-[34px] px-2 rounded-xl border border-maroon/15 bg-cream text-[11px] font-semibold text-maroon-deep"
          >
            <option value="eng">ENG</option>
            <option value="eng+hin">ENG+HIN</option>
          </select>

          <button
            type="button"
            disabled={tab.loading}
            onClick={onReRead}
            className="min-h-[34px] px-2.5 rounded-xl border border-maroon/15 bg-cream hover:bg-ivory text-xs font-semibold text-maroon-deep inline-flex items-center gap-1 disabled:opacity-50"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" /> Re-read
          </button>
        </div>
      </div>

      {/* Crop Helper Banner */}
      {cropMode && (
        <div className="px-3.5 py-2 bg-gold-soft/40 border-b border-gold/40 flex flex-wrap items-center justify-between gap-2 text-xs text-maroon-deep">
          <span className="font-semibold">
            Drag directly on the document below to select the face or portrait you want to extract.
          </span>
          <div className="flex items-center gap-2">
            {selBox && (
              <button
                type="button"
                disabled={savingCrop}
                onClick={() => void applyCropSelection()}
                className="min-h-[32px] px-3 rounded-lg bg-maroon-deep text-ivory font-bold inline-flex items-center gap-1"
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
              className="min-h-[32px] px-2.5 rounded-lg border border-maroon/20 bg-cream font-semibold inline-flex items-center gap-1"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" /> Cancel
            </button>
          </div>
        </div>
      )}

      {/* Body Area */}
      <div
        ref={scrollWrapRef}
        className="relative bg-parchment/70 min-h-[460px] max-h-[680px] overflow-auto p-3 sm:p-4 flex justify-center items-start"
      >
        {tab.loading && (
          <div className="my-auto text-center space-y-2 p-6">
            <Loader2 className="w-6 h-6 animate-spin text-maroon mx-auto" aria-hidden="true" />
            <p className="text-xs font-semibold text-maroon-deep">{tab.loadingMessage || "Reading biodata..."}</p>
          </div>
        )}

        {!tab.loading && viewMode === "text" && (
          <div className="w-full space-y-3">
            <textarea
              aria-label="Extracted raw biodata text"
              rows={20}
              value={tab.rawText}
              onChange={(e) => onChangeRawText(e.target.value)}
              placeholder="Paste WhatsApp / JustShadi / biodata text here and click Re-read to auto-fill all fields..."
              className="w-full p-3.5 rounded-xl border border-maroon/20 bg-cream text-xs font-mono leading-relaxed text-ink"
            />
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#59464B]">
              <span>Edit noisy OCR text above, then click Re-read to refresh fields without removing photos.</span>
              <button
                type="button"
                onClick={onReRead}
                className="min-h-[36px] px-3.5 rounded-xl bg-maroon-deep text-ivory font-semibold hover:bg-maroon inline-flex items-center gap-1.5"
              >
                <FileText className="w-3.5 h-3.5" aria-hidden="true" /> Re-parse Edited Text
              </button>
            </div>
          </div>
        )}

        {!tab.loading && viewMode === "document" && (tab.pdfBytes || tab.imagePreviewUrl) && (
          <div
            ref={surfaceRef}
            onPointerDown={(e) => {
              if (!cropMode) return;
              const targetEl = tab.pdfBytes ? canvasRef.current : imageRef.current;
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
              const targetEl = tab.pdfBytes ? canvasRef.current : imageRef.current;
              if (!targetEl) return;
              const rect = targetEl.getBoundingClientRect();
              const x = Math.max(0, Math.min(rect.width, e.clientX - rect.left));
              const y = Math.max(0, Math.min(rect.height, e.clientY - rect.top));
              setCropRect((prev) => (prev ? { ...prev, curX: x, curY: y } : null));
            }}
            onPointerUp={() => setIsDrawingCrop(false)}
            onPointerCancel={() => setIsDrawingCrop(false)}
            className={`relative bg-white shadow-card border border-maroon/20 rounded-xl overflow-hidden select-none ${
              cropMode ? "cursor-crosshair" : ""
            }`}
          >
            {tab.pdfBytes ? (
              <canvas ref={canvasRef} className="block max-w-none" />
            ) : (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                ref={imageRef}
                src={tab.imagePreviewUrl!}
                alt={`Original biodata ${tab.title}`}
                style={{ width: `${Math.round(520 * zoom)}px` }}
                className="block max-w-none"
                draggable={false}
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

        {!tab.loading && viewMode === "document" && !tab.pdfBytes && !tab.imagePreviewUrl && (
          <div
            style={{ width: `${Math.round(100 * zoom)}%` }}
            className="max-w-full bg-cream border border-maroon/15 rounded-xl shadow-card p-5 sm:p-6 space-y-2 origin-top"
          >
            {formattedLines.length > 0 ? (
              formattedLines.map((row) =>
                row.parts && row.parts.length >= 2 ? (
                  <div
                    key={row.idx}
                    className="grid grid-cols-12 gap-2 py-1 border-b border-maroon/8 text-xs leading-relaxed"
                  >
                    <span className="col-span-5 font-semibold text-maroon-deep">{row.parts[0]}</span>
                    <span className="col-span-7 text-ink">{row.parts.slice(1).join(" · ")}</span>
                  </div>
                ) : (
                  <p key={row.idx} className="text-xs leading-relaxed text-ink whitespace-pre-wrap">
                    {row.line}
                  </p>
                )
              )
            ) : (
              <p className="text-xs text-[#59464B]">
                Walk-in blank sheet — switch to Text read to paste WhatsApp biodata text, or fill in the form beside this panel.
              </p>
            )}
          </div>
        )}
      </div>

      {/* Footer note */}
      <div className="px-3.5 py-2 bg-ivory/60 border-t border-maroon/10 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#59464B]">
        <span>
          Read from {tab.format || "Document"}
          {tab.pageCount > 0 ? ` · ${tab.pageCount} page${tab.pageCount === 1 ? "" : "s"}` : ""}
          {tab.usedOcr ? " · Local OCR" : ""}
        </span>
        {tab.confidenceNote && <span className="text-amber-900 font-medium">{tab.confidenceNote}</span>}
      </div>
    </section>
  );
}
