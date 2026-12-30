"use client";

import React, { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Download, ExternalLink, FileText, Loader2, Maximize2, Minus, Plus, RotateCw } from "lucide-react";
import { ensurePdfjsPolyfills } from "@/lib/pdfjs-polyfills";
import { isLegacyPdfBrowser } from "@/lib/browser-pdf-compat";
import { formatIstDateTime } from "./studioTypes";

interface SavedBiodataPdfViewerProps {
  url: string;
  label: string;
  createdAt: string;
  onEnlarge: (dataUrl: string) => void;
  embedded?: boolean;
  headerExtra?: React.ReactNode;
}

function appendRenderParams(baseUrl: string, page: number, width: number): string {
  const sep = baseUrl.includes("?") ? "&" : "?";
  return `${baseUrl}${sep}render=image&page=${page}&width=${width}`;
}

export function SavedBiodataPdfViewer({
  url,
  label,
  createdAt,
  onEnlarge,
  embedded = false,
  headerExtra,
}: SavedBiodataPdfViewerProps) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const imgRef = useRef<HTMLImageElement>(null);

  const [pdfBytes, setPdfBytes] = useState<Uint8Array | null>(null);
  const [pageCount, setPageCount] = useState(0);
  const [pageNum, setPageNum] = useState(1);
  const [zoom, setZoom] = useState(1);
  const [containerW, setContainerW] = useState(640);
  const [loading, setLoading] = useState(true);
  const [rendering, setRendering] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [retryKey, setRetryKey] = useState(0);

  // Automatically default to crisp server-rendered JPEG <img> pages on Windows 7 / 8 / old Chrome (<120) / old Firefox / old Safari.
  const [preferImagePreview, setPreferImagePreview] = useState(false);
  const [serverImgUrl, setServerImgUrl] = useState<string | null>(null);
  const [modeReady, setModeReady] = useState(false);
  const cacheRef = useRef<Map<string, { url: string; pageCount: number }>>(new Map());

  useEffect(() => {
    setPreferImagePreview(isLegacyPdfBrowser());
    setModeReady(true);
  }, []);

  useEffect(() => {
    const cache = cacheRef.current;
    return () => {
      for (const entry of cache.values()) URL.revokeObjectURL(entry.url);
      cache.clear();
    };
  }, []);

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

  // Universal Server Image Mode (bypasses Vercel's 4.5 MB POST cap because route reads PDF straight from DB).
  useEffect(() => {
    if (!modeReady || !preferImagePreview) return;
    const cacheKey = `${url}:p${pageNum}`;
    const cached = cacheRef.current.get(cacheKey);
    if (cached && retryKey === 0) {
      setServerImgUrl(cached.url);
      setPageCount(cached.pageCount);
      setLoading(false);
      setRendering(false);
      setError(null);
      return;
    }

    const controller = new AbortController();
    setLoading(true);
    setRendering(false);
    setError(null);

    (async () => {
      try {
        const res = await fetch(appendRenderParams(url, pageNum, 1100), {
          credentials: "same-origin",
          signal: controller.signal,
        });
        if (!res.ok) {
          throw new Error(`Could not load PDF preview (HTTP ${res.status}).`);
        }
        const total = Number(res.headers.get("X-PDF-Page-Count") || 0) || 1;
        const blob = await res.blob();
        if (controller.signal.aborted) return;
        const objUrl = URL.createObjectURL(blob);
        const prev = cacheRef.current.get(cacheKey);
        if (prev) URL.revokeObjectURL(prev.url);
        cacheRef.current.set(cacheKey, { url: objUrl, pageCount: total });
        setPageCount(total);
        setServerImgUrl(objUrl);
      } catch (err) {
        if (controller.signal.aborted) return;
        setError(err instanceof Error ? err.message : "Could not load saved PDF preview.");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    })();

    return () => controller.abort();
  }, [modeReady, preferImagePreview, url, pageNum, retryKey]);

  // Modern browser fast path: fetch PDF bytes once and render via PDF.js (+ safe-mode + auto image fallback).
  useEffect(() => {
    if (!modeReady || preferImagePreview) return;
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
  }, [modeReady, preferImagePreview, url, retryKey]);

  // Render active page onto canvas in modern mode.
  useEffect(() => {
    if (!modeReady || preferImagePreview || !pdfBytes) return;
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
            data: pdfBytes.slice(0),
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
        // Seamless auto-upgrade to universal server JPEG image preview on any client PDF.js failure.
        setPreferImagePreview(true);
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
  }, [modeReady, preferImagePreview, pdfBytes, pageNum, zoom, containerW]);

  const handleEnlarge = () => {
    if (preferImagePreview && serverImgUrl) {
      onEnlarge(serverImgUrl);
      return;
    }
    const canvas = canvasRef.current;
    if (!canvas) return;
    try {
      onEnlarge(canvas.toDataURL("image/png"));
    } catch {
      // ignore if canvas export fails
    }
  };

  const readyToEnlarge = preferImagePreview ? Boolean(serverImgUrl) : Boolean(pdfBytes);

  return (
    <div className={embedded ? "flex flex-col flex-1 min-h-0" : "rounded-xl border border-maroon/20 bg-ivory overflow-hidden"}>
      {/* Compact inline toolbar */}
      <div
        className={`flex flex-wrap items-center justify-between gap-2 border-b ${
          embedded
            ? "px-3 py-2 bg-[#FFF9F0] border-maroon/12 shrink-0"
            : "px-3.5 py-2.5 bg-parchment/60 border-maroon/10"
        }`}
      >
        {headerExtra ?? (
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-maroon/10 text-maroon-deep flex items-center justify-center shrink-0">
              <FileText className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-bold text-maroon-deep truncate">{label}</div>
              <div className="text-[10.5px] text-[#5A444B]">Uploaded {formatIstDateTime(createdAt)}</div>
            </div>
          </div>
        )}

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
            <button
              type="button"
              onClick={() => setZoom(1)}
              title="Reset zoom to 100%"
              className="px-1.5 tabular-nums hover:bg-cream"
            >
              {Math.round(zoom * 100)}%
            </button>
            <button
              type="button"
              aria-label="Zoom in PDF"
              onClick={() => setZoom((z) => Math.min(2, Number((z + 0.15).toFixed(2))))}
              className="p-1.5 hover:bg-cream rounded-r-lg"
            >
              <Plus className="w-3 h-3" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              setPreferImagePreview((v) => !v);
              setError(null);
            }}
            aria-label={preferImagePreview ? "Switch to live PDF canvas" : "Switch to compatibility image view"}
            className={`min-h-[28px] px-2 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1 ${
              preferImagePreview
                ? "border-emerald-300 bg-emerald-50 text-emerald-900"
                : "border-maroon/20 bg-white text-maroon-deep hover:bg-cream"
            }`}
          >
            {preferImagePreview ? "Compat HD" : "Fix View"}
          </button>

          <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[28px] px-2.5 rounded-lg border border-maroon/20 bg-white text-maroon-deep text-[11px] font-semibold inline-flex items-center gap-1 hover:bg-cream"
          >
            <ExternalLink className="w-3 h-3" /> Open
          </a>

          <button
            type="button"
            onClick={handleEnlarge}
            disabled={!readyToEnlarge || Boolean(error)}
            aria-label="Enlarge saved biodata page"
            className="min-h-[28px] px-2.5 rounded-lg border border-maroon/20 bg-white text-maroon-deep text-[11px] font-semibold inline-flex items-center gap-1 hover:bg-cream disabled:opacity-40"
          >
            <Maximize2 className="w-3 h-3" /> Enlarge
          </button>

          <a
            href={url}
            download
            className="min-h-[28px] px-2.5 rounded-lg bg-maroon-deep text-ivory text-[11px] font-bold inline-flex items-center gap-1 hover:bg-maroon"
          >
            <Download className="w-3 h-3" /> {embedded ? "Save" : "Download"}
          </a>
        </div>
      </div>

      {/* Inline PDF stage (server HD image on older Chrome / Win 7, or PDF.js canvas on modern browsers) */}
      <div
        ref={wrapRef}
        className={`relative bg-[#EDE4D5] p-3 overflow-auto ${
          embedded ? "flex-1 min-h-0" : "max-h-[640px]"
        }`}
      >
        {(loading || rendering) && !error && (
          <div className="flex items-center justify-center gap-2 py-8 text-xs font-semibold text-maroon-deep">
            <Loader2 className="w-4 h-4 animate-spin text-[#9A6E1C]" />
            <span>{loading ? "Loading saved biodata PDF..." : "Rendering page preview..."}</span>
          </div>
        )}

        {error && (
          <div className="mx-auto w-full max-w-md rounded-xl border border-amber-300 bg-amber-50 p-4 text-center space-y-2.5 my-4">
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

        {preferImagePreview ? (
          serverImgUrl && !error && !loading ? (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img
              ref={imgRef}
              src={serverImgUrl}
              alt={`${label} page ${pageNum}`}
              onClick={handleEnlarge}
              title="Click to enlarge"
              style={{ width: `${Math.round(Math.max(240, containerW - 24) * zoom)}px` }}
              className="mx-auto block max-w-none bg-white rounded-md shadow-md border border-maroon/10 cursor-zoom-in"
            />
          ) : null
        ) : (
          <canvas
            ref={canvasRef}
            onClick={handleEnlarge}
            title="Click to enlarge"
            className={`mx-auto bg-white rounded-md shadow-md border border-maroon/10 cursor-zoom-in ${
              error || loading ? "hidden" : "block"
            }`}
          />
        )}
      </div>
    </div>
  );
}
