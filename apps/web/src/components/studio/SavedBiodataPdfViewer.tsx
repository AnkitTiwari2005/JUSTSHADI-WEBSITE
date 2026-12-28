"use client";

import React, { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Download, FileText, Loader2, Maximize2, Minus, Plus, RotateCw } from "lucide-react";
import { ensurePdfjsPolyfills } from "@/lib/pdfjs-polyfills";
import { formatIstDateTime } from "./studioTypes";

interface SavedBiodataPdfViewerProps {
  url: string;
  label: string;
  createdAt: string;
  onEnlarge: (dataUrl: string) => void;
}

export function SavedBiodataPdfViewer({ url, label, createdAt, onEnlarge }: SavedBiodataPdfViewerProps) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const [pdfBytes, setPdfBytes] = useState<Uint8Array | null>(null);
  const [pageCount, setPageCount] = useState(0);
  const [pageNum, setPageNum] = useState(1);
  const [zoom, setZoom] = useState(1);
  const [containerW, setContainerW] = useState(640);
  const [loading, setLoading] = useState(true);
  const [rendering, setRendering] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [retryKey, setRetryKey] = useState(0);

  // Fetch saved PDF bytes directly inside the modal (authenticated via staff session cookie).
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);
    setPdfBytes(null);
    setPageCount(0);
    setPageNum(1);

    (async () => {
      try {
        const res = await fetch(url, { credentials: "same-origin", signal: controller.signal });
        if (!res.ok) throw new Error(`Could not load saved PDF (HTTP ${res.status}).`);
        const buf = await res.arrayBuffer();
        if (controller.signal.aborted) return;
        const bytes = new Uint8Array(buf);
        if (bytes.length < 16) throw new Error("Saved PDF file appears empty.");
        setPdfBytes(bytes);
      } catch (err) {
        if (controller.signal.aborted) return;
        setError(err instanceof Error ? err.message : "Could not load saved PDF.");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    })();

    return () => controller.abort();
  }, [url, retryKey]);

  // Track available viewer width with >=16px threshold to avoid older-Chrome ResizeObserver cancel loops.
  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const measure = () => {
      const next = Math.max(260, Math.round(el.clientWidth));
      setContainerW((prev) => (Math.abs(prev - next) >= 16 ? next : prev));
    };
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Render active page directly onto canvas via PDF.js (+ safe-mode fallback for older office Chrome).
  useEffect(() => {
    if (!pdfBytes) return;
    let cancelled = false;
    let renderTask: { cancel?: () => void; promise: Promise<unknown> } | null = null;
    const activeTasks: Array<{ destroy?: () => Promise<void> }> = [];

    (async () => {
      setRendering(true);
      setError(null);
      try {
        ensurePdfjsPolyfills();
        const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
        const origin = typeof window !== "undefined" ? window.location.origin : "";
        if (origin) {
          pdfjs.GlobalWorkerOptions.workerSrc = `${origin}/workers/pdf.worker.min.mjs`;
        }

        const renderWithOptions = async (safeMode: boolean) => {
          const loadingTask = pdfjs.getDocument({
            data: new Uint8Array(pdfBytes),
            verbosity: 0,
            ...(safeMode ? { disableFontFace: true, useSystemFonts: true, disableAutoFetch: true } : {}),
            ...(origin ? { cMapUrl: `${origin}/workers/pdfjs-cmaps/`, cMapPacked: true } : {}),
          });
          activeTasks.push(loadingTask);
          const doc = await loadingTask.promise;
          if (cancelled) return;
          setPageCount(doc.numPages);

          const clamped = Math.max(1, Math.min(pageNum, doc.numPages));
          if (clamped !== pageNum) setPageNum(clamped);

          const page = await doc.getPage(clamped);
          if (cancelled) return;

          const canvas = canvasRef.current;
          if (!canvas) return;
          const dpr = typeof window !== "undefined" ? Math.min(safeMode ? 1 : 2, window.devicePixelRatio || 1) : 1;
          const availW = Math.max(240, containerW - 24);
          const baseVp = page.getViewport({ scale: 1 });
          const fitScale = availW / Math.max(1, baseVp.width);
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
          activeTasks.pop()?.destroy?.().catch(() => {});
          await renderWithOptions(true);
        }
      } catch (err) {
        if (cancelled) return;
        if (err instanceof Error && err.name === "RenderingCancelledException") return;
        setError(err instanceof Error ? err.message : "Could not render PDF preview in this browser.");
      } finally {
        if (!cancelled) setRendering(false);
        while (activeTasks.length > 0) {
          activeTasks.pop()?.destroy?.().catch(() => {});
        }
      }
    })();

    return () => {
      cancelled = true;
      renderTask?.cancel?.();
    };
  }, [pdfBytes, pageNum, zoom, containerW]);

  const handleEnlarge = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    try {
      onEnlarge(canvas.toDataURL("image/png"));
    } catch {
      // ignore if canvas export fails
    }
  };

  return (
    <div className="rounded-xl border border-maroon/20 bg-ivory overflow-hidden">
      {/* Compact inline toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 bg-parchment/60 border-b border-maroon/10">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-maroon/10 text-maroon-deep flex items-center justify-center shrink-0">
            <FileText className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-bold text-maroon-deep truncate">{label}</div>
            <div className="text-[10.5px] text-[#5A444B]">Uploaded {formatIstDateTime(createdAt)}</div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {pageCount > 1 && (
            <div className="inline-flex items-center rounded-lg border border-maroon/15 bg-white text-[11px] font-semibold text-maroon-deep">
              <button
                type="button"
                aria-label="Previous PDF page"
                disabled={pageNum <= 1}
                onClick={() => setPageNum((p) => Math.max(1, p - 1))}
                className="p-1.5 hover:bg-cream disabled:opacity-35 rounded-l-lg"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <span className="px-2 tabular-nums">
                {pageNum} / {pageCount}
              </span>
              <button
                type="button"
                aria-label="Next PDF page"
                disabled={pageNum >= pageCount}
                onClick={() => setPageNum((p) => Math.min(pageCount, p + 1))}
                className="p-1.5 hover:bg-cream disabled:opacity-35 rounded-r-lg"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          <div className="inline-flex items-center rounded-lg border border-maroon/15 bg-white text-[11px] font-semibold text-maroon-deep">
            <button
              type="button"
              aria-label="Zoom out PDF"
              onClick={() => setZoom((z) => Math.max(0.6, Number((z - 0.15).toFixed(2))))}
              className="p-1.5 hover:bg-cream rounded-l-lg"
            >
              <Minus className="w-3 h-3" />
            </button>
            <span className="px-1.5 tabular-nums">{Math.round(zoom * 100)}%</span>
            <button
              type="button"
              aria-label="Zoom in PDF"
              onClick={() => setZoom((z) => Math.min(1.8, Number((z + 0.15).toFixed(2))))}
              className="p-1.5 hover:bg-cream rounded-r-lg"
            >
              <Plus className="w-3 h-3" />
            </button>
          </div>

          <button
            type="button"
            onClick={handleEnlarge}
            disabled={!pdfBytes || Boolean(error)}
            aria-label="Enlarge saved biodata page"
            className="min-h-[30px] px-2.5 rounded-lg border border-maroon/20 bg-white text-maroon-deep text-[11px] font-semibold inline-flex items-center gap-1 hover:bg-cream disabled:opacity-40"
          >
            <Maximize2 className="w-3 h-3" /> Enlarge
          </button>

          <a
            href={url}
            download
            className="min-h-[30px] px-2.5 rounded-lg bg-maroon-deep text-ivory text-[11px] font-bold inline-flex items-center gap-1 hover:bg-maroon"
          >
            <Download className="w-3 h-3" /> Download
          </a>
        </div>
      </div>

      {/* Inline PDF canvas stage */}
      <div ref={wrapRef} className="relative bg-[#F3ECE0] p-3 overflow-auto max-h-[640px] flex flex-col items-center">
        {(loading || rendering) && !error && (
          <div className="flex items-center gap-2 py-8 text-xs font-semibold text-maroon-deep">
            <Loader2 className="w-4 h-4 animate-spin text-[#9A6E1C]" />
            <span>{loading ? "Loading saved biodata PDF..." : "Rendering page preview..."}</span>
          </div>
        )}

        {error && (
          <div className="w-full max-w-md rounded-xl border border-amber-300 bg-amber-50 p-4 text-center space-y-2.5 my-4">
            <p className="text-xs font-semibold text-amber-950">{error}</p>
            <div className="flex items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => setRetryKey((k) => k + 1)}
                className="min-h-[32px] px-3 rounded-lg border border-amber-400 bg-white text-amber-950 text-[11px] font-bold inline-flex items-center gap-1 hover:bg-amber-100"
              >
                <RotateCw className="w-3 h-3" /> Retry Preview
              </button>
              <a
                href={url}
                download
                className="min-h-[32px] px-3 rounded-lg bg-maroon-deep text-ivory text-[11px] font-bold inline-flex items-center gap-1 hover:bg-maroon"
              >
                <Download className="w-3 h-3" /> Download PDF
              </a>
            </div>
          </div>
        )}

        <canvas
          ref={canvasRef}
          onClick={handleEnlarge}
          title="Click to enlarge"
          className={`bg-white rounded-md shadow-md border border-maroon/10 cursor-zoom-in ${
            error || loading ? "hidden" : "block"
          }`}
        />
      </div>
    </div>
  );
}
