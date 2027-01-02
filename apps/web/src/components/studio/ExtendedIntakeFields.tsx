"use client";

import React, { useId } from "react";
import { ChevronDown, ChevronUp, ImagePlus, X } from "lucide-react";
import type { ExtractedImageCandidate } from "@/lib/biodata-extract/types";
import { INITIAL_EXTENDED_FORM, type ExtendedIntakeFormState } from "./biodataWorkspaceTypes";
import { FieldInfoBadge, IntakeFieldLabel } from "./IntakeFieldHelp";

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
  const fieldPrefix = useId();
  const autoSet = new Set(autoFilledKeys);
  const checkSet = new Set(checkKeys);

  const filledCount = [
    value.maternalGotra,
    value.maritalStatus,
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
      "w-full min-h-[40px] px-3 py-2 rounded-xl border text-sm text-ink focus:outline-none focus:border-maroon transition-colors";
    if (checkSet.has(field)) return `${base} border-amber-400 bg-amber-50/45`;
    if (autoSet.has(field)) return `${base} border-gold/55 bg-[#FDF8EC]`;
    return `${base} border-maroon/20 bg-ivory focus:bg-cream`;
  }

  const twoColGrid = splitMode ? "grid grid-cols-1 sm:grid-cols-2 gap-4" : "grid grid-cols-2 sm:grid-cols-4 gap-3.5";

  return (
    <div className="rounded-2xl border border-maroon/15 bg-ivory/40">
      <button
        type="button"
        onClick={onToggle}
        className="w-full px-4 py-3 flex items-center justify-between text-[13.5px] font-bold text-maroon-deep hover:bg-ivory/75 rounded-2xl transition-colors"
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
          <div className="space-y-3">
            <div className="text-xs font-bold uppercase tracking-[0.11em] text-[#875000]">
              Cultural &amp; Gotra Exclusion
            </div>
            <div className={twoColGrid}>
              <div className="space-y-1.5">
                <IntakeFieldLabel
                  htmlFor={`${fieldPrefix}-maritalStatus`}
                  label="Marital Status"
                  tip="Select marital history if mentioned on the biodata (Never Married, Divorced, Awaiting Divorce, etc.)."
                  badge={badge("maritalStatus")}
                />
                <select
                  id={`${fieldPrefix}-maritalStatus`}
                  aria-label="Marital Status"
                  value={value.maritalStatus}
                  onChange={(e) => patch("maritalStatus", e.target.value)}
                  className={fieldClass("maritalStatus")}
                >
                  <option value="">Not stated</option>
                  <option value="never_married">Never Married</option>
                  <option value="divorced">Divorced</option>
                  <option value="awaiting_divorce">Awaiting Divorce</option>
                  <option value="widow_widower">Widow / Widower</option>
                  <option value="annulled">Annulled</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <IntakeFieldLabel
                  htmlFor={`${fieldPrefix}-maternalGotra`}
                  label="Maternal (Mama) Gotra"
                  tip="Mother's / Mama family gotra used for Mama-side gotra exclusion (like Bansal, Singhal, Goyal)."
                  tipAlign="right"
                  badge={badge("maternalGotra")}
                />
                <input
                  id={`${fieldPrefix}-maternalGotra`}
                  aria-label="Maternal (Mama) Gotra"
                  value={value.maternalGotra}
                  onChange={(e) => patch("maternalGotra", e.target.value)}
                  placeholder="Enter maternal gotra"
                  className={fieldClass("maternalGotra")}
                />
              </div>

              <div className="space-y-1.5">
                <IntakeFieldLabel
                  htmlFor={`${fieldPrefix}-religion`}
                  label="Religion"
                  tip="Family faith as stated in the biodata (Hindu, Jain, Sikh, Arya Samaj, etc.)."
                  badge={badge("religion")}
                />
                <input
                  id={`${fieldPrefix}-religion`}
                  aria-label="Religion"
                  value={value.religion}
                  onChange={(e) => patch("religion", e.target.value)}
                  placeholder="Enter religion"
                  className={fieldClass("religion")}
                />
              </div>

              <div className="space-y-1.5">
                <IntakeFieldLabel
                  htmlFor={`${fieldPrefix}-subCaste`}
                  label="Sub-Caste / Sect"
                  tip="Specific sub-sect or regional community branch if mentioned (like Bisa Agarwal, Digambar Jain, Saraswat)."
                  tipAlign="right"
                  badge={badge("subCaste")}
                />
                <input
                  id={`${fieldPrefix}-subCaste`}
                  aria-label="Sub-Caste / Sect"
                  value={value.subCaste}
                  onChange={(e) => patch("subCaste", e.target.value)}
                  placeholder="Enter sub-caste or sect"
                  className={fieldClass("subCaste")}
                />
              </div>
            </div>
          </div>

          {/* Career & Education Tiers */}
          <div className="space-y-3 pt-3 border-t border-maroon/10">
            <div className="text-xs font-bold uppercase tracking-[0.11em] text-[#875000]">
              Education Tiers, Firm &amp; Income
            </div>
            <div className={twoColGrid}>
              <div className="space-y-1.5">
                <IntakeFieldLabel
                  htmlFor={`${fieldPrefix}-educationTier`}
                  label="Education Tier"
                  tip="Broad qualification group used for quick filtering. Leave Auto / Unspecified if unsure."
                  badge={badge("educationTier")}
                />
                <select
                  id={`${fieldPrefix}-educationTier`}
                  aria-label="Education Tier"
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
              </div>

              <div className="space-y-1.5">
                <IntakeFieldLabel
                  htmlFor={`${fieldPrefix}-professionSector`}
                  label="Profession Sector"
                  tip="Broad industry category for partner search filters. Leave Auto / Unspecified if already in Occupation."
                  tipAlign="right"
                  badge={badge("professionSector")}
                />
                <select
                  id={`${fieldPrefix}-professionSector`}
                  aria-label="Profession Sector"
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
              </div>

              <div className="space-y-1.5">
                <IntakeFieldLabel
                  htmlFor={`${fieldPrefix}-employerName`}
                  label="Employer / Firm"
                  tip="Company name, clinic, organization, or family firm name (respects privacy toggle on member card)."
                  badge={badge("employerName")}
                />
                <input
                  id={`${fieldPrefix}-employerName`}
                  aria-label="Employer or Firm"
                  value={value.employerName}
                  onChange={(e) => patch("employerName", e.target.value)}
                  placeholder="Enter company or family firm"
                  className={fieldClass("employerName")}
                />
              </div>

              <div className="space-y-1.5">
                <IntakeFieldLabel
                  htmlFor={`${fieldPrefix}-income`}
                  label="Annual Income"
                  tip="Personal annual income package or range (like 20-30 LPA, 50+ LPA)."
                  tipAlign="right"
                  badge={badge("incomeBracketPersonal")}
                />
                <input
                  id={`${fieldPrefix}-income`}
                  aria-label="Annual Income"
                  value={value.incomeBracketPersonal}
                  onChange={(e) => patch("incomeBracketPersonal", e.target.value)}
                  placeholder="Enter annual package"
                  className={fieldClass("incomeBracketPersonal")}
                />
              </div>
            </div>
          </div>

          {/* Kundli & Origin */}
          <div className="space-y-3 pt-3 border-t border-maroon/10">
            <div className="text-xs font-bold uppercase tracking-[0.11em] text-[#875000]">
              Janam Kundli &amp; Hometown
            </div>
            <div className={twoColGrid}>
              <div className="space-y-1.5">
                <IntakeFieldLabel
                  htmlFor={`${fieldPrefix}-manglikStatus`}
                  label="Manglik Status"
                  tip="Select Non-Manglik, Manglik, or Anshik if mentioned; leave Unknown / Calculate Later otherwise."
                  badge={badge("manglikStatus")}
                />
                <select
                  id={`${fieldPrefix}-manglikStatus`}
                  aria-label="Manglik Status"
                  value={value.manglikStatus}
                  onChange={(e) => patch("manglikStatus", e.target.value)}
                  className={fieldClass("manglikStatus")}
                >
                  <option value="dont_know">Unknown / Calculate Later</option>
                  <option value="non_manglik">Non-Manglik</option>
                  <option value="manglik">Manglik</option>
                  <option value="anshik_manglik">Anshik (Partial) Manglik</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <IntakeFieldLabel
                  htmlFor={`${fieldPrefix}-nativeCity`}
                  label="Native Place / Origin"
                  tip="Ancestral hometown or origin city written in the family section (like Ballabhgarh, Rohtak, Meerut)."
                  tipAlign="right"
                  badge={badge("nativeCity")}
                />
                <input
                  id={`${fieldPrefix}-nativeCity`}
                  aria-label="Native Place or Origin"
                  value={value.nativeCity}
                  onChange={(e) => patch("nativeCity", e.target.value)}
                  placeholder="Enter native hometown"
                  className={fieldClass("nativeCity")}
                />
              </div>

              <div className="space-y-1.5">
                <IntakeFieldLabel
                  htmlFor={`${fieldPrefix}-rashi`}
                  label="Rashi / Nakshatra"
                  tip="Moon sign (Rashi) and birth star (Nakshatra) separated by a slash if written, like Mesha / Ashwini."
                  badge={badge("rashi")}
                />
                <input
                  id={`${fieldPrefix}-rashi`}
                  aria-label="Rashi and Nakshatra"
                  value={[value.rashi, value.nakshatra].filter(Boolean).join(" / ")}
                  onChange={(e) => {
                    const [r, n] = e.target.value.split("/").map((s) => s.trim());
                    onChange((prev) => ({ ...prev, rashi: r ?? "", nakshatra: n ?? "" }));
                    onFieldTouched?.("rashi");
                  }}
                  placeholder="Enter Rashi / Nakshatra"
                  className={fieldClass("rashi")}
                />
              </div>

              <div className="space-y-1.5">
                <IntakeFieldLabel
                  htmlFor={`${fieldPrefix}-complexion`}
                  label="Complexion / Blood"
                  tip="Complexion or blood group note only when explicitly stated in the source biodata."
                  tipAlign="right"
                  badge={badge("complexion")}
                />
                <input
                  id={`${fieldPrefix}-complexion`}
                  aria-label="Complexion or Blood Group"
                  value={value.complexion}
                  onChange={(e) => patch("complexion", e.target.value)}
                  placeholder="Enter complexion or blood group"
                  className={fieldClass("complexion")}
                />
              </div>

              <div className="space-y-1.5">
                <IntakeFieldLabel
                  htmlFor={`${fieldPrefix}-stateSlug`}
                  label="State / NRI Country"
                  tip="Indian state or country of residence for NRI profiles (like Delhi, Haryana, UK, USA)."
                  badge={badge("stateSlug")}
                />
                <input
                  id={`${fieldPrefix}-stateSlug`}
                  aria-label="State or NRI Country"
                  value={value.nriResidencyStatus || value.stateSlug}
                  onChange={(e) => patch("stateSlug", e.target.value)}
                  placeholder="Enter state or NRI country"
                  className={fieldClass("stateSlug")}
                />
              </div>

              <div className="flex items-center gap-2 min-h-[40px] pt-6">
                <label className="inline-flex items-center gap-2.5 text-[13.5px] font-semibold text-maroon-deep cursor-pointer">
                  <input
                    type="checkbox"
                    checked={value.ownHouse}
                    onChange={(e) => patch("ownHouse", e.target.checked)}
                    className="w-4 h-4 accent-maroon"
                  />
                  <span>Own Residential House</span>
                </label>
                <FieldInfoBadge
                  tip="Tick only when the biodata states that the family owns a residential home."
                  fieldLabel="Own Residential House"
                  align="right"
                />
              </div>
            </div>
          </div>

          {/* Family & Bio */}
          <div className="space-y-3 pt-3 border-t border-maroon/10">
            <div className="text-xs font-bold uppercase tracking-[0.11em] text-[#875000]">
              Family Details &amp; Summary
            </div>
            <div className={twoColGrid}>
              <div className="space-y-1.5">
                <IntakeFieldLabel
                  htmlFor={`${fieldPrefix}-father`}
                  label="Father's Name & Occupation"
                  tip="Father's name along with business, service, or retired status as written."
                  badge={badge("fatherOccupation")}
                />
                <input
                  id={`${fieldPrefix}-father`}
                  aria-label="Father's Name and Occupation"
                  value={value.fatherOccupation}
                  onChange={(e) => patch("fatherOccupation", e.target.value)}
                  placeholder="Enter father's name & work"
                  className={fieldClass("fatherOccupation")}
                />
              </div>

              <div className="space-y-1.5">
                <IntakeFieldLabel
                  htmlFor={`${fieldPrefix}-mother`}
                  label="Mother's Name & Occupation"
                  tip="Mother's name and whether homemaker, educator, professional, or business partner."
                  tipAlign="right"
                  badge={badge("motherOccupation")}
                />
                <input
                  id={`${fieldPrefix}-mother`}
                  aria-label="Mother's Name and Occupation"
                  value={value.motherOccupation}
                  onChange={(e) => patch("motherOccupation", e.target.value)}
                  placeholder="Enter mother's name & work"
                  className={fieldClass("motherOccupation")}
                />
              </div>

              <div className="space-y-1.5 sm:col-span-2">
                <IntakeFieldLabel
                  htmlFor={`${fieldPrefix}-siblings`}
                  label="Siblings Summary"
                  tip="Count and marital status of brothers and sisters (like 1 Elder Brother Married, 1 Younger Sister)."
                  badge={badge("siblingsSummary")}
                />
                <input
                  id={`${fieldPrefix}-siblings`}
                  aria-label="Siblings Summary"
                  value={value.siblingsSummary}
                  onChange={(e) => patch("siblingsSummary", e.target.value)}
                  placeholder="Enter brothers & sisters details"
                  className={fieldClass("siblingsSummary")}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <IntakeFieldLabel
                htmlFor={`${fieldPrefix}-bioShort`}
                label="About / Family Notes & Address"
                tip="Brief summary of family values, partner preferences, or residential address."
                badge={badge("bioShort")}
              />
              <textarea
                id={`${fieldPrefix}-bioShort`}
                aria-label="About, Family Notes and Address"
                rows={3}
                value={value.bioShort}
                onChange={(e) => patch("bioShort", e.target.value)}
                placeholder="Enter family background, expectations, or address..."
                className={fieldClass("bioShort")}
              />
            </div>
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
