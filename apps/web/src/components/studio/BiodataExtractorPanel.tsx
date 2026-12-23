"use client";

import React, { useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  Check,
  FileText,
  ImagePlus,
  Loader2,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";
import { useToast } from "@/components/ToastProvider";
import {
  extractBiodataFromFile,
  preparePortraitFileCandidate,
  type ExtractedImageCandidate,
  type ExtractionProgress,
  type OcrLanguageMode,
} from "@/lib/biodata-extract/index";
import { parseBiodataText, type ParsedBiodata } from "@/lib/biodata-parser";

export interface BiodataExtractorDraftPayload {
  parsed: ParsedBiodata;
  selectedMobile: string;
  images: ExtractedImageCandidate[];
  rawText: string;
  format: string;
}

interface BiodataExtractorPanelProps {
  onSendToForm: (payload: BiodataExtractorDraftPayload) => void;
}

const ACCEPTED_EXTENSIONS =
  ".pdf,.docx,.doc,.rtf,.odt,.txt,.csv,.html,.htm,image/*";

export function BiodataExtractorPanel({ onSendToForm }: BiodataExtractorPanelProps) {
  const { toast } = useToast();
  const dropZoneRef = useRef<HTMLDivElement>(null);

  const [rawText, setRawText] = useState("");
  const [filenameHint, setFilenameHint] = useState("");
  const [formatLabel, setFormatLabel] = useState("");
  const [confidenceNote, setConfidenceNote] = useState("");
  const [usedOcr, setUsedOcr] = useState(false);
  const [ocrLanguage, setOcrLanguage] = useState<OcrLanguageMode>("eng");
  const [dragging, setDragging] = useState(false);
  const [progress, setProgress] = useState<ExtractionProgress | null>(null);

  const [parsed, setParsed] = useState<ParsedBiodata | null>(null);
  const [selectedMobile, setSelectedMobile] = useState("");
  const [images, setImages] = useState<ExtractedImageCandidate[]>([]);
  const [showRawEditor, setShowRawEditor] = useState(true);

  const selectedImages = useMemo(
    () => images.filter((img) => img.autoSelected),
    [images]
  );

  function applyParsedResult(text: string, hint: string, format: string, note = "", ocr = false) {
    const result = parseBiodataText(text, { filenameHint: hint || undefined });
    setParsed(result);
    setSelectedMobile(result.mobile || result.additionalMobiles[0]?.mobile || "");
    setFormatLabel(format);
    setConfidenceNote(note);
    setUsedOcr(ocr);
    return result;
  }

  async function processFiles(fileList: FileList | File[]) {
    const files = Array.from(fileList);
    if (files.length === 0) return;

    const imageOnlyFiles = files.filter((f) => {
      const ext = f.name.split(".").pop()?.toLowerCase() ?? "";
      return f.type.startsWith("image/") || ["jpg", "jpeg", "png", "webp", "heic", "heif"].includes(ext);
    });
    const docFiles = files.filter((f) => !imageOnlyFiles.includes(f));

    try {
      let nextText = rawText;
      let nextHint = filenameHint;
      let nextFormat = formatLabel || "Text";
      let nextNote = "";
      let nextOcr = false;
      const collectedImages: ExtractedImageCandidate[] = [];

      // Case 1: Document file uploaded (.pdf / .docx / .doc / .odt / .rtf / .html / .txt / .csv)
      if (docFiles.length > 0) {
        const primaryDoc = docFiles[0]!;
        nextHint = primaryDoc.name;
        const extracted = await extractBiodataFromFile(primaryDoc, {
          ocrLanguage,
          onProgress: (p) => setProgress(p),
        });
        nextText = extracted.text;
        nextFormat = extracted.format;
        nextNote = extracted.confidenceNote ?? "";
        nextOcr = extracted.usedOcr;
        collectedImages.push(...extracted.images);
      }

      // Case 2: Extra image files dropped alongside document OR standalone scanned biodata photo
      for (const imgFile of imageOnlyFiles) {
        if (docFiles.length === 0 && imageOnlyFiles.length === 1) {
          // Single uploaded image: run full OCR + offer image thumbnail
          nextHint = imgFile.name;
          const extracted = await extractBiodataFromFile(imgFile, {
            ocrLanguage,
            onProgress: (p) => setProgress(p),
          });
          nextText = extracted.text;
          nextFormat = extracted.format;
          nextNote = extracted.confidenceNote ?? "";
          nextOcr = extracted.usedOcr;
          collectedImages.push(...extracted.images);
        } else {
          // Multiple photos dropped alongside a PDF/DOCX -> treat directly as portraits
          const cand = await preparePortraitFileCandidate(imgFile, {
            sourceLabel: imgFile.name,
            autoSelected: true,
            score: 85,
          });
          collectedImages.push(cand);
        }
      }

      setProgress(null);
      setFilenameHint(nextHint);
      setRawText(nextText);
      if (collectedImages.length > 0) {
        setImages((prev) => (docFiles.length > 0 ? collectedImages : [...prev, ...collectedImages]).slice(0, 8));
      } else if (docFiles.length > 0) {
        setImages([]);
      }

      if (!nextText.trim()) {
        toast.info(
          docFiles[0]
            ? `No selectable text found inside ${docFiles[0].name}. If it is scanned Hindi text, switch OCR mode to Hindi + English and retry.`
            : "Could not read text from this file."
        );
        return;
      }

      const res = applyParsedResult(nextText, nextHint, nextFormat, nextNote, nextOcr);
      toast.success(
        `Extracted ${res.confidence.parsedFieldCount} fields${
          collectedImages.length > 0 ? ` + ${collectedImages.length} photo(s)` : ""
        } from ${nextFormat}.`
      );
    } catch (err) {
      setProgress(null);
      toast.error(err instanceof Error ? err.message : "Failed to extract biodata file.");
    }
  }

  async function handleManualPhotoAdd(e: React.ChangeEvent<HTMLInputElement>) {
    const picked = Array.from(e.target.files ?? []);
    e.target.value = "";
    if (picked.length === 0) return;

    const added: ExtractedImageCandidate[] = [];
    for (const f of picked.slice(0, 6)) {
      try {
        const cand = await preparePortraitFileCandidate(f, {
          sourceLabel: f.name,
          autoSelected: true,
          score: 90,
        });
        added.push(cand);
      } catch (err) {
        toast.error(err instanceof Error ? err.message : `Skipped ${f.name}`);
      }
    }
    if (added.length > 0) {
      setImages((prev) => [...prev, ...added].slice(0, 8));
      toast.success(`Added ${added.length} portrait photo(s).`);
    }
  }

  function toggleImageSelection(id: string) {
    setImages((prev) =>
      prev.map((img) => (img.id === id ? { ...img, autoSelected: !img.autoSelected } : img))
    );
  }

  function handleExtractFromText() {
    if (!rawText.trim()) {
      toast.error("Paste biodata text or upload a file first.");
      return;
    }
    const res = applyParsedResult(rawText, filenameHint, formatLabel || "Pasted Text", confidenceNote, usedOcr);
    toast.success(`Parsed ${res.confidence.parsedFieldCount} fields from text.`);
  }

  function handleSend() {
    if (!parsed) return;
    onSendToForm({
      parsed,
      selectedMobile: selectedMobile || parsed.mobile,
      images: selectedImages,
      rawText,
      format: formatLabel || "Biodata",
    });
  }

  return (
    <div className="bg-white rounded-3xl border border-maroon/12 p-5 sm:p-6 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#7A5612]">
            Browser Intake Assistant
          </p>
          <h2 className="font-serif text-lg sm:text-xl font-bold text-maroon-deep">
            Universal Biodata Extractor (PDF · Word · Scanned Image · Hindi/English)
          </h2>
          <p className="text-xs text-ink-muted mt-0.5">
            Processes multi-page PDFs, Word .docx/.doc/.odt, .rtf, .html, WhatsApp text, and scanned
            JPG/PDFs directly inside your browser — zero server size limits, zero external AI upload.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="OCR language mode"
            value={ocrLanguage}
            onChange={(e) => setOcrLanguage(e.target.value as OcrLanguageMode)}
            className="min-h-[38px] px-2.5 rounded-xl border border-maroon/20 bg-ivory text-xs font-semibold text-maroon-deep"
          >
            <option value="eng">OCR: English (Fast)</option>
            <option value="eng+hin">OCR: Hindi + English</option>
          </select>

          <label className="cursor-pointer inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-maroon-deep text-ivory text-xs font-semibold hover:bg-maroon transition-colors">
            <Upload className="w-3.5 h-3.5" aria-hidden="true" /> Upload Biodata File
            <input
              type="file"
              multiple
              accept={ACCEPTED_EXTENSIONS}
              aria-label="Upload Biodata File"
              onChange={(e) => {
                const fl = e.target.files;
                if (fl && fl.length > 0) void processFiles(fl);
                e.target.value = "";
              }}
              className="sr-only"
            />
          </label>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Left: Dropzone + Raw Text Editor */}
        <div className="space-y-3">
          <div
            ref={dropZoneRef}
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              if (e.dataTransfer.files?.length) void processFiles(e.dataTransfer.files);
            }}
            className={`rounded-2xl border-2 border-dashed p-3.5 transition-colors ${
              dragging
                ? "border-maroon bg-maroon/5"
                : "border-maroon/20 bg-ivory/40 hover:border-maroon/35"
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 text-[#4E3B41]">
                <FileText className="w-4 h-4 text-gold-dark shrink-0" aria-hidden="true" />
                <span>
                  {filenameHint
                    ? `Loaded: ${filenameHint} (${formatLabel || "Document"})`
                    : "Drag & drop .pdf, .docx, .doc, .odt, .rtf, .html, .txt, .csv, or photo(s)"}
                </span>
              </div>
              {rawText && (
                <button
                  type="button"
                  onClick={() => setShowRawEditor((v) => !v)}
                  className="text-[11px] font-bold text-maroon-deep hover:underline"
                >
                  {showRawEditor ? "Hide Raw Text" : "View / Edit Raw Text"}
                </button>
              )}
            </div>

            {progress && (
              <div className="mt-2.5 space-y-1">
                <div className="flex items-center justify-between text-[11px] font-semibold text-maroon-deep">
                  <span className="inline-flex items-center gap-1.5">
                    <Loader2 className="w-3 h-3 animate-spin" aria-hidden="true" />
                    {progress.message}
                  </span>
                  {typeof progress.percent === "number" && <span>{progress.percent}%</span>}
                </div>
                <div className="w-full h-1.5 rounded-full bg-maroon/10 overflow-hidden">
                  <div
                    className="h-full bg-maroon-deep transition-all duration-200"
                    style={{ width: `${Math.max(8, progress.percent ?? 15)}%` }}
                  />
                </div>
              </div>
            )}
          </div>

          {showRawEditor && (
            <textarea
              aria-label="Paste WhatsApp or raw biodata text"
              rows={6}
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
              placeholder={`Paste WhatsApp / JustShadi / Jeevansathi biodata text...\nName: Aarav Goyal\nDOB: 14-05-1996\nMobile: 9811223344\nGotra: Goyal\nCity: Rohini`}
              className="w-full p-3 rounded-2xl border border-maroon/20 bg-ivory/40 text-xs font-mono leading-relaxed"
            />
          )}

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleExtractFromText}
                className="px-3.5 py-2 rounded-xl border border-maroon/20 text-xs font-semibold text-maroon-deep hover:bg-ivory transition-colors inline-flex items-center gap-1.5"
              >
                <Sparkles className="w-3.5 h-3.5 text-gold-dark" aria-hidden="true" /> Extract Fields from Text
              </button>
              {parsed && (
                <button
                  type="button"
                  onClick={() => {
                    setRawText("");
                    setFilenameHint("");
                    setFormatLabel("");
                    setConfidenceNote("");
                    setUsedOcr(false);
                    setParsed(null);
                    setSelectedMobile("");
                    setImages([]);
                  }}
                  className="px-2.5 py-2 rounded-xl text-xs font-semibold text-ink-muted hover:text-maroon-deep inline-flex items-center gap-1"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" /> Reset
                </button>
              )}
            </div>

            {formatLabel && (
              <span className="text-[11px] font-semibold px-2.5 py-1 rounded-lg bg-ivory border border-maroon/12 text-[#4E3B41]">
                Format: {formatLabel}
              </span>
            )}
          </div>
        </div>

        {/* Right: Structured Preview + Multi-Phone Selector + Portrait Candidates */}
        <div className="rounded-2xl border border-maroon/15 bg-ivory/50 p-4 flex flex-col justify-between gap-3">
          {!parsed ? (
            <div className="text-xs text-ink-muted leading-relaxed">
              <p className="font-semibold text-maroon-deep mb-1.5">Preview Parsed Biodata</p>
              <p>
                Upload a .pdf (digital or scanned), .docx, .doc, .odt, .rtf, .html, .txt, WhatsApp
                summary, or photo screenshot. We preserve multi-column tables, fix common spelling
                variations, keep parent occupations separate from the candidate&apos;s, normalize height
                formats (like 5,4 or 5.8 Feet), and extract portrait photos ready to attach.
              </p>
            </div>
          ) : (
            <div className="space-y-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="font-serif text-base font-bold text-maroon-deep">
                    {[parsed.firstName, parsed.lastName].filter(Boolean).join(" ") || "Unnamed Candidate"}
                  </span>
                  <span className="ml-2 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-900">
                    {parsed.confidence.overall}% match confidence ({parsed.confidence.parsedFieldCount} fields)
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleSend}
                  className="px-3.5 py-2 rounded-xl bg-maroon-deep text-ivory text-xs font-semibold hover:bg-maroon transition-colors"
                >
                  Send to Single Biodata Form →
                </button>
              </div>

              {(parsed.confidence.warnings.length > 0 || confidenceNote || usedOcr) && (
                <div className="flex flex-wrap gap-1.5">
                  {usedOcr && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-indigo-50 border border-indigo-200 text-indigo-900 text-[11px] font-semibold">
                      OCR Mode — Check spellings
                    </span>
                  )}
                  {confidenceNote && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 text-[11px] font-semibold">
                      {confidenceNote}
                    </span>
                  )}
                  {parsed.confidence.warnings.map((w, idx) => (
                    <span
                      key={idx}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 text-[11px] font-medium"
                    >
                      <AlertTriangle className="w-3 h-3 shrink-0" aria-hidden="true" /> {w}
                    </span>
                  ))}
                </div>
              )}

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-3 gap-y-1.5 bg-white/80 rounded-xl p-2.5 border border-maroon/10">
                <div>
                  <span className="text-ink-muted block text-[10px] uppercase">Gender / Marital</span>
                  <span className="font-semibold text-maroon-deep capitalize">
                    {parsed.gender} · {parsed.maritalStatus.replace(/_/g, " ")}
                  </span>
                </div>
                <div>
                  <span className="text-ink-muted block text-[10px] uppercase">DOB</span>
                  <span className="font-semibold">{parsed.dob || "—"}</span>
                </div>
                <div>
                  <span className="text-ink-muted block text-[10px] uppercase">Height / Weight</span>
                  <span className="font-semibold">
                    {parsed.heightCm ? `${parsed.heightCm} cm` : "—"}
                    {parsed.weightKg ? ` · ${parsed.weightKg} kg` : ""}
                  </span>
                </div>
                <div>
                  <span className="text-ink-muted block text-[10px] uppercase">Community · Gotra</span>
                  <span className="font-semibold capitalize">
                    {parsed.communitySlug}
                    {parsed.ownGotra ? ` · ${parsed.ownGotra}` : ""}
                    {parsed.maternalGotra ? ` (M: ${parsed.maternalGotra})` : ""}
                  </span>
                </div>
                <div>
                  <span className="text-ink-muted block text-[10px] uppercase">City / Origin</span>
                  <span className="font-semibold">
                    {parsed.citySlug}
                    {parsed.nativeCity ? ` · ${parsed.nativeCity}` : ""}
                  </span>
                </div>
                <div>
                  <span className="text-ink-muted block text-[10px] uppercase">Birth / Manglik</span>
                  <span className="font-semibold">
                    {parsed.birthTime || "—"} {parsed.birthPlace ? `· ${parsed.birthPlace}` : ""} (
                    {parsed.manglikStatus.replace(/_/g, " ")})
                  </span>
                </div>
                <div className="col-span-2 sm:col-span-3">
                  <span className="text-ink-muted block text-[10px] uppercase">Education &amp; Career</span>
                  <span className="font-semibold">
                    {[parsed.education, parsed.occupation, parsed.incomeBracketPersonal]
                      .filter(Boolean)
                      .join(" · ") || "—"}
                  </span>
                </div>
                {(parsed.fatherOccupation || parsed.motherOccupation || parsed.siblingsSummary) && (
                  <div className="col-span-2 sm:col-span-3 text-[11px] text-[#4E3B41]">
                    {[
                      parsed.fatherOccupation ? `Father: ${parsed.fatherOccupation}` : "",
                      parsed.motherOccupation ? `Mother: ${parsed.motherOccupation}` : "",
                      parsed.siblingsSummary ? `Siblings: ${parsed.siblingsSummary}` : "",
                    ]
                      .filter(Boolean)
                      .join(" | ")}
                  </div>
                )}
              </div>

              {/* Clickable Mobile Number Selector */}
              {parsed.additionalMobiles.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] font-semibold text-ink-muted">Contact Number:</span>
                  {parsed.additionalMobiles.map((item) => {
                    const active = selectedMobile === item.mobile;
                    return (
                      <button
                        key={item.mobile}
                        type="button"
                        onClick={() => setSelectedMobile(item.mobile)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors ${
                          active
                            ? "bg-maroon-deep text-ivory border-maroon-deep"
                            : "bg-white text-maroon-deep border-maroon/20 hover:bg-ivory"
                        }`}
                      >
                        {item.mobile} ({item.label})
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Portrait Candidate Picker + Manual Photo Attach */}
              <div className="pt-1 border-t border-maroon/10">
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className="text-[11px] font-semibold text-maroon-deep">
                    Portrait Photos ({selectedImages.length} of {images.length} selected for auto-upload)
                  </span>
                  <label className="cursor-pointer inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white border border-maroon/20 text-[11px] font-semibold text-maroon-deep hover:bg-ivory">
                    <ImagePlus className="w-3 h-3" aria-hidden="true" /> Add Photo
                    <input
                      type="file"
                      multiple
                      accept="image/*"
                      aria-label="Add extra portrait photo"
                      onChange={handleManualPhotoAdd}
                      className="sr-only"
                    />
                  </label>
                </div>

                {images.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {images.map((img, idx) => (
                      <button
                        key={img.id}
                        type="button"
                        aria-label={`Toggle extracted portrait ${idx + 1}`}
                        onClick={() => toggleImageSelection(img.id)}
                        className={`relative w-16 h-20 rounded-xl overflow-hidden border-2 transition-all text-left ${
                          img.autoSelected
                            ? "border-maroon-deep ring-2 ring-gold-soft/60"
                            : "border-maroon/15 opacity-55 hover:opacity-85"
                        }`}
                        title={`${img.sourceLabel} · ${Math.round(img.sizeBytes / 1024)} KB`}
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={img.dataUrl} alt={`Portrait ${idx + 1}`} className="w-full h-full object-cover" />
                        <span
                          className={`absolute top-1 right-1 w-4 h-4 rounded-full flex items-center justify-center ${
                            img.autoSelected ? "bg-maroon-deep text-ivory" : "bg-white/80 text-maroon-deep"
                          }`}
                        >
                          {img.autoSelected && <Check className="w-2.5 h-2.5" aria-hidden="true" />}
                        </span>
                        <span className="absolute bottom-0 inset-x-0 bg-black/60 text-white text-[9px] px-1 py-0.5 truncate">
                          {Math.round(img.sizeBytes / 1024)} KB
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
