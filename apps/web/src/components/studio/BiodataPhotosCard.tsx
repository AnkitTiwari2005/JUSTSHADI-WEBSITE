"use client";

import React, { useState } from "react";
import { Crown, Maximize2, Plus, X } from "lucide-react";
import type { ExtractedImageCandidate } from "@/lib/biodata-extract/types";

interface BiodataPhotosCardProps {
  photos: ExtractedImageCandidate[];
  maxPhotos?: number;
  onEnlarge: (index: number) => void;
  onMakeMain: (id: string) => void;
  onRemove: (id: string) => void;
  onAddFiles: (files: FileList | File[]) => void;
}

export function BiodataPhotosCard({
  photos,
  maxPhotos = 12,
  onEnlarge,
  onMakeMain,
  onRemove,
  onAddFiles,
}: BiodataPhotosCardProps) {
  const [draggingOver, setDraggingOver] = useState(false);

  return (
    <section className="bg-cream border border-maroon/15 rounded-2xl p-4 space-y-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div className="flex flex-wrap items-baseline gap-2">
          <h4 className="font-serif text-base font-bold text-maroon-deep">Photos</h4>
          <span className="text-[11px] text-[#59464B]">
            First photo is the main one. Click any photo to enlarge.
          </span>
        </div>
        <span className="text-[11px] font-semibold text-maroon tabular-nums">
          {photos.length}/{maxPhotos} attached
        </span>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
        {photos.map((photo, idx) => {
          const isMain = idx === 0;
          return (
            <div
              key={photo.id}
              className={`rounded-2xl border bg-ivory overflow-hidden flex flex-col transition-shadow ${
                isMain
                  ? "border-maroon-deep ring-2 ring-gold-soft/70 shadow-card"
                  : "border-maroon/15 hover:border-maroon/35"
              }`}
            >
              {/* Clean unobstructed face area: clicking enlarges in Lightbox */}
              <button
                type="button"
                aria-label={`Enlarge photo ${idx + 1} (${photo.sourceLabel})`}
                onClick={() => onEnlarge(idx)}
                className="group relative aspect-[3/4] w-full bg-parchment/60 overflow-hidden cursor-zoom-in block text-left"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={photo.dataUrl}
                  alt={`Portrait ${idx + 1}`}
                  className="w-full h-full object-cover object-top transition-transform duration-200 group-hover:scale-[1.03]"
                />
                <span className="sr-only">Enlarge</span>
                <span
                  aria-hidden="true"
                  className="opacity-0 group-hover:opacity-100 transition-opacity absolute bottom-1.5 right-1.5 px-2 py-0.5 rounded-full bg-maroon-deep/85 text-ivory text-[10px] font-semibold inline-flex items-center gap-1"
                >
                  <Maximize2 className="w-2.5 h-2.5" /> Zoom
                </span>
              </button>

              {/* Dedicated non-overlapping footer strip below portrait */}
              <div className="p-2 bg-cream border-t border-maroon/10 space-y-1.5">
                <div className="flex items-center justify-between gap-1 text-[10px] text-[#59464B]">
                  <span className="truncate font-medium" title={photo.sourceLabel}>
                    {photo.sourceLabel.startsWith("PDF") || photo.sourceLabel.startsWith(".docx")
                      ? "From biodata"
                      : photo.sourceLabel}
                  </span>
                  <span className="shrink-0 tabular-nums">{Math.round(photo.sizeBytes / 1024)} KB</span>
                </div>

                <div className="flex items-center gap-1">
                  {isMain ? (
                    <span className="flex-1 min-h-[28px] px-1.5 rounded-lg bg-maroon-deep text-ivory text-[10px] font-bold inline-flex items-center justify-center gap-1 whitespace-nowrap">
                      <Crown className="w-2.5 h-2.5 text-gold-soft shrink-0" aria-hidden="true" /> Main
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onMakeMain(photo.id)}
                      className="flex-1 min-h-[28px] px-1.5 rounded-lg border border-maroon/20 bg-ivory hover:bg-parchment text-maroon-deep text-[10px] font-semibold whitespace-nowrap transition-colors"
                    >
                      Set main
                    </button>
                  )}

                  <button
                    type="button"
                    aria-label={`Remove photo ${idx + 1}`}
                    onClick={() => onRemove(photo.id)}
                    className="min-h-[28px] min-w-[28px] rounded-lg border border-maroon/15 hover:border-red-400 hover:bg-red-50 text-maroon hover:text-red-800 flex items-center justify-center transition-colors"
                  >
                    <X className="w-3 h-3" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </div>
          );
        })}

        {/* Add photos drop tile */}
        {photos.length < maxPhotos && (
          <label
            onDragOver={(e) => {
              e.preventDefault();
              setDraggingOver(true);
            }}
            onDragLeave={() => setDraggingOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDraggingOver(false);
              if (e.dataTransfer.files?.length) onAddFiles(e.dataTransfer.files);
            }}
            className={`cursor-pointer aspect-[3/4] min-h-[156px] rounded-2xl border-2 border-dashed flex flex-col items-center justify-center gap-1.5 p-3 text-center transition-colors ${
              draggingOver
                ? "border-maroon bg-maroon/5"
                : "border-maroon/20 bg-ivory/60 hover:border-maroon/40 hover:bg-ivory"
            }`}
          >
            <Plus className="w-5 h-5 text-maroon-deep" aria-hidden="true" />
            <span className="text-xs font-bold text-maroon-deep">Add photos</span>
            <span className="text-[10px] text-[#59464B] tabular-nums">
              {photos.length}/{maxPhotos} · select or drop
            </span>
            <input
              type="file"
              multiple
              accept="image/*"
              aria-label="Add photos to biodata profile"
              onChange={(e) => {
                if (e.target.files?.length) onAddFiles(e.target.files);
                e.target.value = "";
              }}
              className="sr-only"
            />
          </label>
        )}
      </div>
    </section>
  );
}
