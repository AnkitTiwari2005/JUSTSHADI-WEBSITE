"use client";

import React, { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Crown, RotateCw, Trash2, X, ZoomIn, ZoomOut } from "lucide-react";
import type { ExtractedImageCandidate } from "@/lib/biodata-extract/types";

interface PhotoLightboxModalProps {
  photos: ExtractedImageCandidate[];
  activeIndex: number | null;
  onClose: () => void;
  onChangeIndex: (index: number) => void;
  onMakeMain?: (id: string) => void;
  onRotateRight?: (id: string) => void;
  onRemove?: (id: string) => void;
}

export function PhotoLightboxModal({
  photos,
  activeIndex,
  onClose,
  onChangeIndex,
  onMakeMain,
  onRotateRight,
  onRemove,
}: PhotoLightboxModalProps) {
  const [zoomed, setZoomed] = useState(false);

  const isOpen = activeIndex !== null && photos.length > 0 && photos[activeIndex] !== undefined;
  const current = isOpen && activeIndex !== null ? photos[activeIndex]! : null;

  useEffect(() => {
    setZoomed(false);
  }, [activeIndex]);

  useEffect(() => {
    if (!isOpen || activeIndex === null) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      } else if (e.key === "ArrowRight" && photos.length > 1) {
        e.preventDefault();
        onChangeIndex((activeIndex! + 1) % photos.length);
      } else if (e.key === "ArrowLeft" && photos.length > 1) {
        e.preventDefault();
        onChangeIndex((activeIndex! - 1 + photos.length) % photos.length);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, activeIndex, photos.length, onClose, onChangeIndex]);

  if (!isOpen || !current || activeIndex === null) return null;

  const isMain = activeIndex === 0;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Enlarged biodata photo viewer"
      className="fixed inset-0 z-[70] bg-[#1A0409]/92 backdrop-blur-sm flex flex-col justify-between p-3 sm:p-6"
      onClick={onClose}
    >
      {/* Top Toolbar */}
      <div
        className="flex flex-wrap items-center justify-between gap-2 text-ivory"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="px-2.5 py-1 rounded-full bg-cream/15 font-bold tabular-nums">
            Photo {activeIndex + 1} of {photos.length}
          </span>
          {isMain && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-gold text-maroon-deep font-bold">
              <Crown className="w-3 h-3" aria-hidden="true" /> Main Photo
            </span>
          )}
          <span className="text-ivory/80 hidden sm:inline">
            {current.sourceLabel} · {current.width}×{current.height} · {Math.round(current.sizeBytes / 1024)} KB
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setZoomed((z) => !z)}
            className="min-h-[40px] px-3 rounded-full bg-cream/15 hover:bg-cream/25 text-ivory text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
          >
            {zoomed ? <ZoomOut className="w-3.5 h-3.5" aria-hidden="true" /> : <ZoomIn className="w-3.5 h-3.5" aria-hidden="true" />}
            {zoomed ? "Fit View" : "Zoom 2×"}
          </button>

          {onRotateRight && (
            <button
              type="button"
              onClick={() => onRotateRight(current.id)}
              className="min-h-[40px] px-3 rounded-full bg-cream/15 hover:bg-cream/25 text-ivory text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
            >
              <RotateCw className="w-3.5 h-3.5" aria-hidden="true" /> Rotate 90°
            </button>
          )}

          {!isMain && onMakeMain && (
            <button
              type="button"
              onClick={() => {
                onMakeMain(current.id);
                onChangeIndex(0);
              }}
              className="min-h-[40px] px-3 rounded-full bg-gold text-maroon-deep hover:bg-gold-soft text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
            >
              <Crown className="w-3.5 h-3.5" aria-hidden="true" /> Make Main
            </button>
          )}

          {onRemove && (
            <button
              type="button"
              onClick={() => {
                const nextLen = photos.length - 1;
                onRemove(current.id);
                if (nextLen <= 0) onClose();
                else if (activeIndex >= nextLen) onChangeIndex(nextLen - 1);
              }}
              className="min-h-[40px] px-3 rounded-full bg-red-900/70 hover:bg-red-800 text-ivory text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" /> Remove
            </button>
          )}

          <button
            type="button"
            aria-label="Close enlarged photo"
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] rounded-full bg-cream text-maroon-deep hover:bg-ivory flex items-center justify-center font-bold transition-colors"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Main Stage */}
      <div
        className="flex-1 flex items-center justify-center relative overflow-auto py-3"
        onClick={(e) => e.stopPropagation()}
      >
        {photos.length > 1 && (
          <button
            type="button"
            aria-label="Previous photo"
            onClick={() => onChangeIndex((activeIndex - 1 + photos.length) % photos.length)}
            className="absolute left-2 sm:left-4 z-10 min-h-[44px] min-w-[44px] rounded-full bg-maroon-deep/80 border border-ivory/25 text-ivory hover:bg-maroon flex items-center justify-center transition-colors"
          >
            <ChevronLeft className="w-5 h-5" aria-hidden="true" />
          </button>
        )}

        <div
          onClick={() => setZoomed((z) => !z)}
          className="cursor-zoom-in flex items-center justify-center max-h-[78vh] max-w-[90vw]"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={current.dataUrl}
            alt={`Enlarged view of ${current.sourceLabel}`}
            className={`rounded-2xl shadow-lift border border-ivory/20 transition-transform duration-200 ${
              zoomed ? "max-h-none max-w-none scale-150 sm:scale-[1.75] cursor-zoom-out" : "max-h-[76vh] max-w-[84vw] object-contain"
            }`}
          />
        </div>

        {photos.length > 1 && (
          <button
            type="button"
            aria-label="Next photo"
            onClick={() => onChangeIndex((activeIndex + 1) % photos.length)}
            className="absolute right-2 sm:right-4 z-10 min-h-[44px] min-w-[44px] rounded-full bg-maroon-deep/80 border border-ivory/25 text-ivory hover:bg-maroon flex items-center justify-center transition-colors"
          >
            <ChevronRight className="w-5 h-5" aria-hidden="true" />
          </button>
        )}
      </div>

      {/* Bottom Thumbnail Strip */}
      {photos.length > 1 && (
        <div
          className="flex items-center justify-center gap-2 overflow-x-auto pb-1"
          onClick={(e) => e.stopPropagation()}
        >
          {photos.map((p, i) => (
            <button
              key={p.id}
              type="button"
              aria-label={`View thumbnail ${i + 1}`}
              onClick={() => onChangeIndex(i)}
              className={`w-14 h-16 rounded-xl overflow-hidden border-2 shrink-0 transition-all ${
                i === activeIndex ? "border-gold scale-105" : "border-ivory/25 opacity-60 hover:opacity-100"
              }`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p.dataUrl} alt="" className="w-full h-full object-cover object-top" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
