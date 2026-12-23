"use client";

import React, { useState } from "react";
import { Crop, Crown, ImagePlus, Maximize2, Plus, X } from "lucide-react";
import type { ExtractedImageCandidate } from "@/lib/biodata-extract/types";

interface BiodataPhotosCardProps {
  photos: ExtractedImageCandidate[];
  maxPhotos?: number;
  canCropFromDoc?: boolean;
  onEnlarge: (index: number) => void;
  onMakeMain: (id: string) => void;
  onRemove: (id: string) => void;
  onAddFiles: (files: FileList | File[]) => void;
  onTriggerCrop?: () => void;
}

export function BiodataPhotosCard({
  photos,
  maxPhotos = 12,
  canCropFromDoc = false,
  onEnlarge,
  onMakeMain,
  onRemove,
  onAddFiles,
  onTriggerCrop,
}: BiodataPhotosCardProps) {
  const [draggingOver, setDraggingOver] = useState(false);

  return (
    <section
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
      className={`bg-cream border rounded-2xl p-3 transition-colors ${
        draggingOver ? "border-maroon bg-maroon/5" : "border-maroon/15"
      }`}
    >
      {/* Compact Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
        <div className="flex flex-wrap items-baseline gap-2">
          <h4 className="font-serif text-sm font-bold text-maroon-deep">Photos</h4>
          <span className="text-[11px] text-[#59464B]">
            {photos.length > 0
              ? "Click any portrait to enlarge · #1 is Main"
              : "Attach portraits or crop straight from document"}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-[11px] font-bold text-maroon tabular-nums">
            {photos.length}/{maxPhotos} attached
          </span>
          {photos.length === 0 && canCropFromDoc && onTriggerCrop && (
            <button
              type="button"
              onClick={onTriggerCrop}
              className="min-h-[30px] px-2.5 rounded-lg border border-maroon/20 bg-ivory hover:bg-parchment text-[11px] font-semibold text-maroon-deep inline-flex items-center gap-1 transition-colors"
            >
              <Crop className="w-3 h-3" aria-hidden="true" /> Crop from doc
            </button>
          )}
        </div>
      </div>

      {/* Compact Empty Inline Drop Strip (saves vertical space above Name/Mobile) */}
      {photos.length === 0 ? (
        <label className="cursor-pointer rounded-xl border border-dashed border-maroon/25 bg-ivory/65 hover:border-maroon/45 hover:bg-ivory px-3.5 py-2.5 flex items-center justify-between gap-3 transition-colors">
          <span className="flex items-center gap-2 text-xs font-semibold text-maroon-deep">
            <ImagePlus className="w-4 h-4 text-maroon shrink-0" aria-hidden="true" />
            <span>Drop portrait photo(s) here or browse</span>
          </span>
          <span className="px-2.5 py-1 rounded-lg bg-cream border border-maroon/20 text-[11px] font-bold text-maroon-deep shrink-0">
            + Add photos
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
      ) : (
        /* Sleek Horizontal Portrait Filmstrip */
        <div className="flex items-stretch gap-2.5 overflow-x-auto pb-1">
          {photos.map((photo, idx) => {
            const isMain = idx === 0;
            return (
              <div
                key={photo.id}
                className={`w-[92px] shrink-0 rounded-xl border bg-ivory overflow-hidden flex flex-col transition-shadow ${
                  isMain
                    ? "border-maroon-deep ring-2 ring-gold-soft/75 shadow-sm"
                    : "border-maroon/15 hover:border-maroon/35"
                }`}
              >
                {/* Unobstructed portrait thumbnail -> click enlarges in Cinema Lightbox */}
                <button
                  type="button"
                  aria-label={`Enlarge photo ${idx + 1} (${photo.sourceLabel})`}
                  onClick={() => onEnlarge(idx)}
                  className="group relative h-[106px] w-full bg-parchment/60 overflow-hidden cursor-zoom-in block text-left"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={photo.dataUrl}
                    alt={`Portrait ${idx + 1}`}
                    className="w-full h-full object-cover object-top transition-transform duration-200 group-hover:scale-[1.04]"
                  />
                  <span className="sr-only">Enlarge</span>
                  <span
                    aria-hidden="true"
                    className="opacity-0 group-hover:opacity-100 transition-opacity absolute bottom-1 right-1 px-1.5 py-0.5 rounded-full bg-maroon-deep/85 text-ivory text-[9px] font-semibold inline-flex items-center gap-0.5"
                  >
                    <Maximize2 className="w-2.5 h-2.5" />
                  </span>
                </button>

                {/* Compact Non-Overlapping Footer Controls */}
                <div className="p-1.5 bg-cream border-t border-maroon/10 space-y-1">
                  <div className="flex items-center justify-between gap-1 text-[9px] text-[#59464B] px-0.5">
                    <span className="truncate font-medium" title={photo.sourceLabel}>
                      {photo.sourceLabel.startsWith("PDF") || photo.sourceLabel.startsWith(".docx")
                        ? "Biodata"
                        : photo.sourceLabel}
                    </span>
                    <span className="shrink-0 tabular-nums">{Math.round(photo.sizeBytes / 1024)}K</span>
                  </div>

                  <div className="flex items-center gap-1">
                    {isMain ? (
                      <span className="flex-1 min-h-[24px] px-1 rounded-md bg-maroon-deep text-ivory text-[9px] font-bold inline-flex items-center justify-center gap-0.5 whitespace-nowrap">
                        <Crown className="w-2.5 h-2.5 text-gold-soft shrink-0" aria-hidden="true" /> Main
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onMakeMain(photo.id)}
                        className="flex-1 min-h-[24px] px-1 rounded-md border border-maroon/20 bg-ivory hover:bg-parchment text-maroon-deep text-[9px] font-semibold whitespace-nowrap transition-colors"
                      >
                        Set main
                      </button>
                    )}

                    <button
                      type="button"
                      aria-label={`Remove photo ${idx + 1}`}
                      onClick={() => onRemove(photo.id)}
                      className="min-h-[24px] min-w-[24px] rounded-md border border-maroon/15 hover:border-red-400 hover:bg-red-50 text-maroon hover:text-red-800 flex items-center justify-center transition-colors"
                    >
                      <X className="w-3 h-3" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}

          {photos.length < maxPhotos && (
            <label className="cursor-pointer w-[84px] shrink-0 rounded-xl border-2 border-dashed border-maroon/20 bg-ivory/60 hover:border-maroon/45 hover:bg-ivory flex flex-col items-center justify-center gap-1 p-2 text-center transition-colors">
              <Plus className="w-4 h-4 text-maroon-deep" aria-hidden="true" />
              <span className="text-[11px] font-bold text-maroon-deep leading-tight">Add</span>
              <span className="text-[9px] text-[#59464B] tabular-nums">
                {photos.length}/{maxPhotos}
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
      )}
    </section>
  );
}
