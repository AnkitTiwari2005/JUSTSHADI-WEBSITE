"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Check, Copy, Download, ExternalLink, FileText, Maximize2, Minus, Plus } from "lucide-react";
import { formatIstDateTime, type StudioMemberDetailResponse } from "./studioTypes";
import { SavedBiodataPdfViewer } from "./SavedBiodataPdfViewer";

interface SourceBiodataSidePaneProps {
  bioDocs: StudioMemberDetailResponse["media"];
  queueDocs: NonNullable<StudioMemberDetailResponse["sourceBiodatas"]>;
  textNotes: StudioMemberDetailResponse["notes"];
  onEnlarge: (url: string) => void;
  className?: string;
}

export function SourceBiodataSidePane({
  bioDocs,
  queueDocs,
  textNotes,
  onEnlarge,
  className = "",
}: SourceBiodataSidePaneProps) {
  const hasVisualDocs = bioDocs.length > 0;
  const textBlocks = useMemo(() => {
    const blocks: Array<{ id: string; title: string; meta: string; text: string }> = [];
    for (const qd of queueDocs) {
      const hasBody = Boolean(qd.rawText?.trim());
      if (!hasBody && !qd.filename) continue;
      blocks.push({
        id: `q-${qd.id}`,
        title: qd.filename || `Queue #${qd.queueNumber}`,
        meta: `${qd.sourceFormat.toUpperCase()} · ${formatIstDateTime(qd.approvedAt ?? qd.createdAt)}`,
        text: hasBody
          ? qd.rawText
          : `Queue #${qd.queueNumber} (${qd.sourceFormat}) — uploaded file attached without extracted raw text.`,
      });
    }
    for (const tn of textNotes) {
      if (!tn.note?.trim()) continue;
      blocks.push({
        id: `n-${tn.id}`,
        title: "Saved Original Biodata Text",
        meta: formatIstDateTime(tn.createdAt),
        text: tn.note,
      });
    }
    return blocks;
  }, [queueDocs, textNotes]);

  const [viewMode, setViewMode] = useState<"document" | "text">(hasVisualDocs ? "document" : "text");
  const [activeDocIdx, setActiveDocIdx] = useState(0);
  const [imgZoom, setImgZoom] = useState(1);
  const [textScale, setTextScale] = useState(1);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const docResetKey = `${bioDocs.map((d) => d.id).join(",")}::${textBlocks.map((b) => b.id).join(",")}`;
  useEffect(() => {
    setActiveDocIdx(0);
    setImgZoom(1);
    setTextScale(1);
    setViewMode(hasVisualDocs ? "document" : "text");
  }, [docResetKey, hasVisualDocs]);

  const safeIdx = Math.min(activeDocIdx, Math.max(0, bioDocs.length - 1));
  const activeDoc = bioDocs[safeIdx] ?? null;
  const isImageDoc = Boolean(activeDoc?.mimeType?.startsWith("image/"));

  const copyText = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId((cur) => (cur === id ? null : cur)), 1800);
    } catch {
      // ignore clipboard restrictions
    }
  };

  const segmentedHeader = (
    <div className="flex flex-wrap items-center gap-2 min-w-0">
      <div
        role="tablist"
        aria-label="Source biodata view mode"
        className="inline-flex items-center p-0.5 rounded-xl bg-[#EFE5D5] border border-maroon/15 shrink-0"
      >
        {hasVisualDocs && (
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === "document"}
            onClick={() => setViewMode("document")}
            className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-all whitespace-nowrap ${
              viewMode === "document"
                ? "bg-cream text-maroon-deep shadow-xs border border-maroon/15"
                : "text-[#542C3D] hover:text-maroon-deep"
            }`}
          >
            Document
          </button>
        )}
        <button
          type="button"
          role="tab"
          aria-selected={viewMode === "text"}
          onClick={() => setViewMode("text")}
          className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-all whitespace-nowrap ${
            viewMode === "text"
              ? "bg-cream text-maroon-deep shadow-xs border border-maroon/15"
              : "text-[#542C3D] hover:text-maroon-deep"
          }`}
        >
          Text read
        </button>
      </div>

      {viewMode === "document" && bioDocs.length > 1 && (
        <div className="inline-flex items-center gap-1" role="group" aria-label="Uploaded biodata files">
          {bioDocs.map((doc, idx) => (
            <button
              key={doc.id}
              type="button"
              onClick={() => {
                setActiveDocIdx(idx);
                setImgZoom(1);
              }}
              className={`min-h-[26px] px-2 rounded-lg text-[11px] font-bold border transition-colors ${
                idx === safeIdx
                  ? "bg-maroon-deep text-ivory border-maroon-deep"
                  : "bg-white text-maroon-deep border-maroon/20 hover:bg-ivory"
              }`}
            >
              Doc {idx + 1}
            </button>
          ))}
        </div>
      )}
    </div>
  );

  const footerMeta =
    viewMode === "text"
      ? `${textBlocks.length} ${textBlocks.length === 1 ? "text record" : "text records"}`
      : activeDoc
        ? `${isImageDoc ? "Uploaded Biodata Image" : "Uploaded Biodata PDF"} · ${formatIstDateTime(activeDoc.createdAt)}`
        : "Original Biodata";

  return (
    <aside
      aria-label="Uploaded source biodata panel"
      className={`flex flex-col min-h-0 bg-[#EDE4D5] ${className}`}
    >
      {viewMode === "document" && activeDoc && !isImageDoc ? (
        <SavedBiodataPdfViewer
          key={activeDoc.id}
          url={activeDoc.previewUrl}
          label={`Saved Biodata PDF (${activeDoc.id.slice(0, 8)})`}
          createdAt={activeDoc.createdAt}
          onEnlarge={onEnlarge}
          embedded
          headerExtra={segmentedHeader}
        />
      ) : (
        <>
          <div className="px-3 py-2 bg-[#FCE9E3] border-b border-maroon/12 flex flex-wrap items-center justify-between gap-2 shrink-0">
            {segmentedHeader}

            {viewMode === "document" && activeDoc && isImageDoc && (
              <div className="flex flex-wrap items-center gap-1.5">
                <div className="inline-flex items-center rounded-lg border border-maroon/15 bg-white text-[11px] font-semibold text-maroon-deep">
                  <button
                    type="button"
                    aria-label="Zoom out biodata image"
                    onClick={() => setImgZoom((z) => Math.max(0.6, Number((z - 0.15).toFixed(2))))}
                    className="p-1.5 hover:bg-cream rounded-l-lg"
                  >
                    <Minus className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setImgZoom(1)}
                    title="Reset zoom to 100%"
                    className="px-1.5 tabular-nums hover:bg-cream"
                  >
                    {Math.round(imgZoom * 100)}%
                  </button>
                  <button
                    type="button"
                    aria-label="Zoom in biodata image"
                    onClick={() => setImgZoom((z) => Math.min(2.2, Number((z + 0.15).toFixed(2))))}
                    className="p-1.5 hover:bg-cream rounded-r-lg"
                  >
                    <Plus className="w-3 h-3" />
                  </button>
                </div>

                <a
                  href={activeDoc.previewUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[28px] px-2.5 rounded-lg border border-maroon/20 bg-white text-maroon-deep text-[11px] font-semibold inline-flex items-center gap-1 hover:bg-cream"
                >
                  <ExternalLink className="w-3 h-3" /> Open
                </a>

                <button
                  type="button"
                  onClick={() => onEnlarge(activeDoc.previewUrl)}
                  className="min-h-[28px] px-2.5 rounded-lg border border-maroon/20 bg-white text-maroon-deep text-[11px] font-semibold inline-flex items-center gap-1 hover:bg-cream"
                >
                  <Maximize2 className="w-3 h-3" /> Enlarge
                </button>

                <a
                  href={activeDoc.previewUrl}
                  download
                  className="min-h-[28px] px-2.5 rounded-lg bg-maroon-deep text-ivory text-[11px] font-bold inline-flex items-center gap-1 hover:bg-maroon"
                >
                  <Download className="w-3 h-3" /> Save
                </a>
              </div>
            )}

            {viewMode === "text" && (
              <div className="flex flex-wrap items-center gap-1.5">
                <div className="inline-flex items-center rounded-lg border border-maroon/15 bg-white text-[11px] font-semibold text-maroon-deep">
                  <button
                    type="button"
                    aria-label="Decrease text size"
                    onClick={() => setTextScale((s) => Math.max(0.85, Number((s - 0.1).toFixed(2))))}
                    className="p-1.5 hover:bg-cream rounded-l-lg"
                  >
                    <Minus className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setTextScale(1)}
                    className="px-1.5 tabular-nums hover:bg-cream"
                  >
                    {Math.round(textScale * 100)}%
                  </button>
                  <button
                    type="button"
                    aria-label="Increase text size"
                    onClick={() => setTextScale((s) => Math.min(1.5, Number((s + 0.1).toFixed(2))))}
                    className="p-1.5 hover:bg-cream rounded-r-lg"
                  >
                    <Plus className="w-3 h-3" />
                  </button>
                </div>

                {textBlocks.length > 0 && (
                  <button
                    type="button"
                    onClick={() => void copyText("all", textBlocks.map((b) => b.text).join("\n\n---\n\n"))}
                    className="min-h-[28px] px-2.5 rounded-lg bg-maroon-deep text-ivory text-[11px] font-bold inline-flex items-center gap-1 hover:bg-maroon"
                  >
                    {copiedId === "all" ? <Check className="w-3 h-3 text-emerald-300" /> : <Copy className="w-3 h-3" />}
                    <span>{copiedId === "all" ? "Copied" : "Copy All"}</span>
                  </button>
                )}
              </div>
            )}
          </div>

          <div className="flex-1 min-h-0 overflow-auto p-3">
            {viewMode === "document" && activeDoc && isImageDoc ? (
              <div className="min-h-full w-full">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={activeDoc.previewUrl}
                  alt="Uploaded source biodata"
                  onClick={() => onEnlarge(activeDoc.previewUrl)}
                  title="Click to enlarge"
                  style={{ width: `${Math.round(imgZoom * 100)}%` }}
                  className="mx-auto block max-w-none bg-white rounded-xl shadow-md border border-maroon/15 cursor-zoom-in"
                />
              </div>
            ) : textBlocks.length > 0 ? (
              <div className="w-full space-y-3">
                {textBlocks.map((block) => (
                  <div
                    key={block.id}
                    className="rounded-xl border border-maroon/15 bg-[#FFFDFC] overflow-hidden shadow-xs"
                  >
                    <div className="px-3.5 py-2 bg-[#FBF4E7] border-b border-maroon/10 flex flex-wrap items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-maroon-deep truncate">{block.title}</div>
                        <div className="text-[10.5px] text-[#542C3D]">{block.meta}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => void copyText(block.id, block.text)}
                        className="min-h-[26px] px-2 rounded-lg border border-maroon/15 bg-white text-[11px] font-semibold text-maroon-deep inline-flex items-center gap-1 hover:bg-cream"
                      >
                        {copiedId === block.id ? <Check className="w-3 h-3 text-emerald-700" /> : <Copy className="w-3 h-3" />}
                        <span>{copiedId === block.id ? "Copied" : "Copy"}</span>
                      </button>
                    </div>
                    <pre
                      style={{ fontSize: `${Math.round(12 * textScale)}px` }}
                      className="p-3.5 font-mono leading-relaxed whitespace-pre-wrap break-words text-[#2F1F24] select-text"
                    >
                      {block.text}
                    </pre>
                  </div>
                ))}
              </div>
            ) : (
              <div className="min-h-full flex items-center justify-center p-4">
                <div className="max-w-xs rounded-2xl border border-gold/35 bg-[#FFFDFC] p-5 text-center space-y-2 shadow-xs">
                  <FileText className="w-6 h-6 text-[#875000] mx-auto" />
                  <p className="text-xs font-bold text-maroon-deep">No extracted text stored</p>
                  <p className="text-[11px] text-[#542C3D] leading-relaxed">
                    Only the original uploaded file was attached to this profile. Switch back to Document view to inspect it.
                  </p>
                </div>
              </div>
            )}
          </div>
        </>
      )}

      <div className="px-3.5 py-1.5 bg-[#FCE9E3] border-t border-maroon/10 text-[10.5px] text-[#542C3D] flex flex-wrap items-center justify-between gap-2 shrink-0">
        <span className="truncate font-medium">{footerMeta}</span>
        <span className="font-semibold shrink-0">Staff-only · saved permanently</span>
      </div>
    </aside>
  );
}
