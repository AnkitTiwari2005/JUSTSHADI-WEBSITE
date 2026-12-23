"use client";

import React from "react";
import { ChevronDown, ChevronUp, ImagePlus, X } from "lucide-react";
import type { ExtractedImageCandidate } from "@/lib/biodata-extract/types";
import { INITIAL_EXTENDED_FORM, type ExtendedIntakeFormState } from "./biodataWorkspaceTypes";

export { INITIAL_EXTENDED_FORM, type ExtendedIntakeFormState };

interface ExtendedIntakeFieldsProps {
  open: boolean;
  onToggle: () => void;
  value: ExtendedIntakeFormState;
  onChange: React.Dispatch<React.SetStateAction<ExtendedIntakeFormState>>;
  queuedPhotos: ExtractedImageCandidate[];
  onRemovePhoto: (id: string) => void;
  onAddPhotoFiles: (files: FileList) => void;
  showPhotoSection?: boolean;
  autoFilledKeys?: string[];
  checkKeys?: string[];
  splitMode?: boolean;
  onFieldTouched?: (key: string) => void;
}

export function ExtendedIntakeFields({
  open,
  onToggle,
  value,
  onChange,
  queuedPhotos,
  onRemovePhoto,
  onAddPhotoFiles,
  showPhotoSection = true,
  autoFilledKeys = [],
  checkKeys = [],
  splitMode = false,
  onFieldTouched,
}: ExtendedIntakeFieldsProps) {
  const autoSet = new Set(autoFilledKeys);
  const checkSet = new Set(checkKeys);

  const filledCount = [
    value.maternalGotra,
    value.maritalStatus !== "never_married" ? value.maritalStatus : "",
    value.incomeBracketPersonal,
    value.employerName,
    value.birthTime,
    value.birthPlace,
    value.fatherOccupation,
    value.motherOccupation,
    value.nativeCity,
    value.bioShort,
  ].filter(Boolean).length;

  function patch(key: keyof ExtendedIntakeFormState, val: string | boolean) {
    onChange((prev) => ({ ...prev, [key]: val }));
    onFieldTouched?.(key);
  }

  function badge(field: string) {
    if (checkSet.has(field)) {
      return (
        <span className="ml-1.5 px-1.5 py-0.5 rounded bg-amber-100 text-amber-950 text-[9px] font-bold uppercase tracking-wider">
          Check
        </span>
      );
    }
    if (autoSet.has(field)) {
      return (
        <span className="ml-1.5 px-1.5 py-0.5 rounded bg-gold-soft/55 text-maroon-deep text-[9px] font-bold uppercase tracking-wider">
          Auto
        </span>
      );
    }
    return null;
  }

  function fieldClass(field: string) {
    const base =
      "mt-1 w-full min-h-[40px] px-3 py-2 rounded-xl border text-[13px] text-ink focus:outline-none focus:border-maroon transition-colors";
    if (checkSet.has(field)) return `${base} border-amber-400 bg-amber-50/45`;
    if (autoSet.has(field)) return `${base} border-gold/55 bg-[#FDF8EC]`;
    return `${base} border-maroon/20 bg-ivory focus:bg-cream`;
  }

  const twoColGrid = splitMode ? "grid grid-cols-1 sm:grid-cols-2 gap-3.5" : "grid grid-cols-2 sm:grid-cols-4 gap-3";

  return (
    <div className="rounded-2xl border border-maroon/15 bg-ivory/40">
      <button
        type="button"
        onClick={onToggle}
        className="w-full px-4 py-3 flex items-center justify-between text-xs font-bold text-maroon-deep hover:bg-ivory/75 rounded-2xl transition-colors"
      >
        <span>
          {showPhotoSection
            ? "Full Biodata Details, Kundli & Portraits"
            : "Full Family, Kundli & Career Details"}{" "}
          <span className="font-semibold text-[#59464B]">
            ({filledCount} extended filled
            {showPhotoSection && queuedPhotos.length > 0 ? ` · ${queuedPhotos.length} photo(s)` : ""})
          </span>
        </span>
        {open ? (
          <ChevronUp className="w-4 h-4 shrink-0" aria-hidden="true" />
        ) : (
          <ChevronDown className="w-4 h-4 shrink-0" aria-hidden="true" />
        )}
      </button>

      {open && (
        <div className="p-4 pt-3 border-t border-maroon/10 space-y-5">
          {/* Cultural & Marital */}
          <div className="space-y-2.5">
            <div className="text-[10px] font-bold uppercase tracking-[0.12em] text-[#7A5612]">
              Cultural &amp; Gotra Exclusion
            </div>
            <div className={twoColGrid}>
              <label className="block text-xs font-semibold text-maroon-deep">
                <span className="inline-flex items-center">
                  Marital Status {badge("maritalStatus")}
                </span>
                <select
                  value={value.maritalStatus}
                  onChange={(e) => patch("maritalStatus", e.target.value)}
                  className={fieldClass("maritalStatus")}
                >
                  <option value="never_married">Never Married</option>
                  <option value="divorced">Divorced</option>
                  <option value="awaiting_divorce">Awaiting Divorce</option>
                  <option value="widow_widower">Widow / Widower</option>
                  <option value="annulled">Annulled</option>
                </select>
              </label>

              <label className="block text-xs font-semibold text-maroon-deep">
                <span className="inline-flex items-center">
                  Maternal (Mama) Gotra {badge("maternalGotra")}
                </span>
                <input
                  value={value.maternalGotra}
                  onChange={(e) => patch("maternalGotra", e.target.value)}
                  placeholder="e.g. Bansal"
                  className={fieldClass("maternalGotra")}
                />
              </label>

              <label className="block text-xs font-semibold text-maroon-deep">
                <span className="inline-flex items-center">
                  Religion {badge("religion")}
                </span>
                <input
                  value={value.religion}
                  onChange={(e) => patch("religion", e.target.value)}
                  placeholder="Hindu / Jain / Sikh"
                  className={fieldClass("religion")}
                />
              </label>

              <label className="block text-xs font-semibold text-maroon-deep">
                <span className="inline-flex items-center">
                  Sub-Caste / Sect {badge("subCaste")}
                </span>
                <input
                  value={value.subCaste}
                  onChange={(e) => patch("subCaste", e.target.value)}
                  placeholder="e.g. Bisa Agarwal"
                  className={fieldClass("subCaste")}
                />
              </label>
            </div>
          </div>

          {/* Career & Education Tiers */}
          <div className="space-y-2.5 pt-3 border-t border-maroon/10">
            <div className="text-[10px] font-bold uppercase tracking-[0.12em] text-[#7A5612]">
              Education Tiers, Firm &amp; Income
            </div>
            <div className={twoColGrid}>
              <label className="block text-xs font-semibold text-maroon-deep">
                <span className="inline-flex items-center">
                  Education Tier {badge("educationTier")}
                </span>
                <select
                  value={value.educationTier}
                  onChange={(e) => patch("educationTier", e.target.value)}
                  className={fieldClass("educationTier")}
                >
                  <option value="">Auto / Unspecified</option>
                  <option value="iit_iim">IIT / IIM / Premier</option>
                  <option value="md_ms">Doctor (MBBS / MD / MS)</option>
                  <option value="ca_cs_cma">CA / CS / CMA</option>
                  <option value="doctorate">PhD / Doctorate</option>
                  <option value="masters">Master&apos;s / MBA / LL.M.</option>
                  <option value="bachelors">Bachelor&apos;s / Graduate</option>
                  <option value="diploma">Diploma</option>
                </select>
              </label>

              <label className="block text-xs font-semibold text-maroon-deep">
                <span className="inline-flex items-center">
                  Profession Sector {badge("professionSector")}
                </span>
                <select
                  value={value.professionSector}
                  onChange={(e) => patch("professionSector", e.target.value)}
                  className={fieldClass("professionSector")}
                >
                  <option value="">Auto / Unspecified</option>
                  <option value="business">Business / Enterprise</option>
                  <option value="it-software">IT &amp; Software</option>
                  <option value="ca-finance">CA / Finance</option>
                  <option value="doctors">Doctors / Medical</option>
                  <option value="lawyers">Lawyers / Legal</option>
                  <option value="mba">Management / MBA</option>
                  <option value="government">Govt / PSU</option>
                  <option value="civil-services">Civil Services (IAS/IPS)</option>
                  <option value="teachers">Teachers / Education</option>
                  <option value="engineers">Engineers</option>
                  <option value="defence">Defence</option>
                </select>
              </label>

              <label className="block text-xs font-semibold text-maroon-deep">
                <span className="inline-flex items-center">
                  Employer / Firm {badge("employerName")}
                </span>
                <input
                  value={value.employerName}
                  onChange={(e) => patch("employerName", e.target.value)}
                  placeholder="Company or Family Firm"
                  className={fieldClass("employerName")}
                />
              </label>

              <label className="block text-xs font-semibold text-maroon-deep">
                <span className="inline-flex items-center">
                  Annual Income {badge("incomeBracketPersonal")}
                </span>
                <input
                  value={value.incomeBracketPersonal}
                  onChange={(e) => patch("incomeBracketPersonal", e.target.value)}
                  placeholder="e.g. 25-35 LPA"
                  className={fieldClass("incomeBracketPersonal")}
                />
              </label>
            </div>
          </div>

          {/* Kundli & Origin */}
          <div className="space-y-2.5 pt-3 border-t border-maroon/10">
            <div className="text-[10px] font-bold uppercase tracking-[0.12em] text-[#7A5612]">
              Janam Kundli &amp; Hometown
            </div>
            <div className={twoColGrid}>
              <label className="block text-xs font-semibold text-maroon-deep">
                <span className="inline-flex items-center">
                  Birth Time (24h HH:MM) {badge("birthTime")}
                </span>
                <input
                  value={value.birthTime}
                  onChange={(e) => {
                    const val = e.target.value;
                    onChange((prev) => ({
                      ...prev,
                      birthTime: val,
                      birthTimeUnknown: !val.trim(),
                    }));
                    onFieldTouched?.("birthTime");
                  }}
                  placeholder="e.g. 10:22"
                  className={`${fieldClass("birthTime")} tabular-nums`}
                />
              </label>

              <label className="block text-xs font-semibold text-maroon-deep">
                <span className="inline-flex items-center">
                  Birth Place {badge("birthPlace")}
                </span>
                <input
                  value={value.birthPlace}
                  onChange={(e) => patch("birthPlace", e.target.value)}
                  placeholder="e.g. New Delhi"
                  className={fieldClass("birthPlace")}
                />
              </label>

              <label className="block text-xs font-semibold text-maroon-deep">
                <span className="inline-flex items-center">
                  Manglik Status {badge("manglikStatus")}
                </span>
                <select
                  value={value.manglikStatus}
                  onChange={(e) => patch("manglikStatus", e.target.value)}
                  className={fieldClass("manglikStatus")}
                >
                  <option value="dont_know">Unknown / Calculate Later</option>
                  <option value="non_manglik">Non-Manglik</option>
                  <option value="manglik">Manglik</option>
                  <option value="anshik_manglik">Anshik (Partial) Manglik</option>
                </select>
              </label>

              <label className="block text-xs font-semibold text-maroon-deep">
                <span className="inline-flex items-center">
                  Native Place / Origin {badge("nativeCity")}
                </span>
                <input
                  value={value.nativeCity}
                  onChange={(e) => patch("nativeCity", e.target.value)}
                  placeholder="e.g. Ballabhgarh"
                  className={fieldClass("nativeCity")}
                />
              </label>

              <label className="block text-xs font-semibold text-maroon-deep">
                <span className="inline-flex items-center">
                  Rashi / Nakshatra {badge("rashi")}
                </span>
                <input
                  value={[value.rashi, value.nakshatra].filter(Boolean).join(" / ")}
                  onChange={(e) => {
                    const [r, n] = e.target.value.split("/").map((s) => s.trim());
                    onChange((prev) => ({ ...prev, rashi: r ?? "", nakshatra: n ?? "" }));
                    onFieldTouched?.("rashi");
                  }}
                  placeholder="e.g. Mesha / Ashwini"
                  className={fieldClass("rashi")}
                />
              </label>

              <label className="block text-xs font-semibold text-maroon-deep">
                <span className="inline-flex items-center">
                  Complexion / Blood {badge("complexion")}
                </span>
                <input
                  value={value.complexion}
                  onChange={(e) => patch("complexion", e.target.value)}
                  placeholder="e.g. Fair"
                  className={fieldClass("complexion")}
                />
              </label>

              <label className="block text-xs font-semibold text-maroon-deep">
                <span className="inline-flex items-center">
                  State / NRI Country {badge("stateSlug")}
                </span>
                <input
                  value={value.nriResidencyStatus || value.stateSlug}
                  onChange={(e) => patch("stateSlug", e.target.value)}
                  placeholder="e.g. Delhi / Haryana"
                  className={fieldClass("stateSlug")}
                />
              </label>

              <label className="flex items-center gap-2.5 min-h-[40px] pt-5 text-xs font-semibold text-maroon-deep cursor-pointer">
                <input
                  type="checkbox"
                  checked={value.ownHouse}
                  onChange={(e) => patch("ownHouse", e.target.checked)}
                  className="w-4 h-4 accent-maroon"
                />
                Own Residential House
              </label>
            </div>
          </div>

          {/* Family & Bio */}
          <div className="space-y-2.5 pt-3 border-t border-maroon/10">
            <div className="text-[10px] font-bold uppercase tracking-[0.12em] text-[#7A5612]">
              Family Details &amp; Summary
            </div>
            <div className={twoColGrid}>
              <label className="block text-xs font-semibold text-maroon-deep">
                <span className="inline-flex items-center">
                  Father&apos;s Name &amp; Occupation {badge("fatherOccupation")}
                </span>
                <input
                  value={value.fatherOccupation}
                  onChange={(e) => patch("fatherOccupation", e.target.value)}
                  placeholder="Business / Designation"
                  className={fieldClass("fatherOccupation")}
                />
              </label>

              <label className="block text-xs font-semibold text-maroon-deep">
                <span className="inline-flex items-center">
                  Mother&apos;s Name &amp; Occupation {badge("motherOccupation")}
                </span>
                <input
                  value={value.motherOccupation}
                  onChange={(e) => patch("motherOccupation", e.target.value)}
                  placeholder="Homemaker / Teacher"
                  className={fieldClass("motherOccupation")}
                />
              </label>

              <label className="block text-xs font-semibold text-maroon-deep sm:col-span-2">
                <span className="inline-flex items-center">
                  Siblings Summary {badge("siblingsSummary")}
                </span>
                <input
                  value={value.siblingsSummary}
                  onChange={(e) => patch("siblingsSummary", e.target.value)}
                  placeholder="e.g. 1 Elder Brother (Married), 1 Sister"
                  className={fieldClass("siblingsSummary")}
                />
              </label>
            </div>

            <label className="block text-xs font-semibold text-maroon-deep">
              <span className="inline-flex items-center">
                About / Family Notes &amp; Address {badge("bioShort")}
              </span>
              <textarea
                rows={3}
                value={value.bioShort}
                onChange={(e) => patch("bioShort", e.target.value)}
                placeholder="Summary of family background, expectations, or address..."
                className={fieldClass("bioShort")}
              />
            </label>
          </div>

          {showPhotoSection && (
            <div className="pt-2 border-t border-maroon/10">
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="text-[11px] font-bold text-maroon-deep">
                  Portrait Photos Attached ({queuedPhotos.length})
                </span>
                <label className="cursor-pointer inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-cream border border-maroon/20 text-[11px] font-semibold text-maroon-deep hover:bg-ivory">
                  <ImagePlus className="w-3 h-3" aria-hidden="true" /> Attach Photo(s)
                  <input
                    type="file"
                    multiple
                    accept="image/*"
                    aria-label="Attach portrait photo to entry"
                    onChange={(e) => {
                      if (e.target.files?.length) onAddPhotoFiles(e.target.files);
                      e.target.value = "";
                    }}
                    className="sr-only"
                  />
                </label>
              </div>
              {queuedPhotos.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {queuedPhotos.map((p, idx) => (
                    <div
                      key={p.id}
                      className="relative w-14 h-16 rounded-xl overflow-hidden border border-maroon/20 bg-cream"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={p.dataUrl} alt={`Queued portrait ${idx + 1}`} className="w-full h-16 object-cover object-top" />
                      <button
                        type="button"
                        aria-label={`Remove queued portrait ${idx + 1}`}
                        onClick={() => onRemovePhoto(p.id)}
                        className="absolute top-0.5 right-0.5 w-4 h-4 rounded-full bg-maroon-deep text-ivory flex items-center justify-center"
                      >
                        <X className="w-2.5 h-2.5" aria-hidden="true" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
