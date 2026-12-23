"use client";

import React from "react";
import { ChevronDown, ChevronUp, ImagePlus, X } from "lucide-react";
import type { ExtractedImageCandidate } from "@/lib/biodata-extract/types";

export interface ExtendedIntakeFormState {
  subCaste: string;
  religion: string;
  maritalStatus: string;
  maternalGotra: string;
  grandmotherGotra: string;
  complexion: string;
  bloodGroup: string;
  motherTongue: string;
  stateSlug: string;
  nativeCity: string;
  countryCode: string;
  nriResidencyStatus: string;
  ownHouse: boolean;
  educationTier: string;
  college: string;
  professionSector: string;
  employerName: string;
  incomeBracketPersonal: string;
  birthTime: string;
  birthTimeUnknown: boolean;
  birthPlace: string;
  rashi: string;
  nakshatra: string;
  manglikStatus: string;
  familyType: string;
  fatherOccupation: string;
  motherOccupation: string;
  siblingsSummary: string;
  hobbiesText: string;
  bioShort: string;
}

export const INITIAL_EXTENDED_FORM: ExtendedIntakeFormState = {
  subCaste: "",
  religion: "hindu",
  maritalStatus: "never_married",
  maternalGotra: "",
  grandmotherGotra: "",
  complexion: "",
  bloodGroup: "",
  motherTongue: "hindi",
  stateSlug: "",
  nativeCity: "",
  countryCode: "IN",
  nriResidencyStatus: "",
  ownHouse: false,
  educationTier: "",
  college: "",
  professionSector: "",
  employerName: "",
  incomeBracketPersonal: "",
  birthTime: "",
  birthTimeUnknown: true,
  birthPlace: "",
  rashi: "",
  nakshatra: "",
  manglikStatus: "dont_know",
  familyType: "",
  fatherOccupation: "",
  motherOccupation: "",
  siblingsSummary: "",
  hobbiesText: "",
  bioShort: "",
};

interface ExtendedIntakeFieldsProps {
  open: boolean;
  onToggle: () => void;
  value: ExtendedIntakeFormState;
  onChange: React.Dispatch<React.SetStateAction<ExtendedIntakeFormState>>;
  queuedPhotos: ExtractedImageCandidate[];
  onRemovePhoto: (id: string) => void;
  onAddPhotoFiles: (files: FileList) => void;
}

export function ExtendedIntakeFields({
  open,
  onToggle,
  value,
  onChange,
  queuedPhotos,
  onRemovePhoto,
  onAddPhotoFiles,
}: ExtendedIntakeFieldsProps) {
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
  }

  return (
    <div className="rounded-2xl border border-maroon/15 bg-ivory/40">
      <button
        type="button"
        onClick={onToggle}
        className="w-full px-3.5 py-2.5 flex items-center justify-between text-xs font-bold text-maroon-deep hover:bg-ivory/70 rounded-2xl transition-colors"
      >
        <span>
          Full Biodata Details, Kundli &amp; Portraits ({filledCount} extended fields
          {queuedPhotos.length > 0 ? ` · ${queuedPhotos.length} photo(s) queued` : ""})
        </span>
        {open ? (
          <ChevronUp className="w-4 h-4 shrink-0" aria-hidden="true" />
        ) : (
          <ChevronDown className="w-4 h-4 shrink-0" aria-hidden="true" />
        )}
      </button>

      {open && (
        <div className="p-3.5 pt-2 border-t border-maroon/10 space-y-3">
          {/* Cultural & Marital */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <label className="block text-[11px] font-semibold text-[#4E3B41]">
              Marital Status
              <select
                value={value.maritalStatus}
                onChange={(e) => patch("maritalStatus", e.target.value)}
                className="mt-1 w-full min-h-[38px] px-2.5 rounded-xl border border-maroon/20 bg-white text-xs text-ink"
              >
                <option value="never_married">Never Married</option>
                <option value="divorced">Divorced</option>
                <option value="awaiting_divorce">Awaiting Divorce</option>
                <option value="widow_widower">Widow / Widower</option>
                <option value="annulled">Annulled</option>
              </select>
            </label>

            <label className="block text-[11px] font-semibold text-[#4E3B41]">
              Maternal (Mama) Gotra
              <input
                value={value.maternalGotra}
                onChange={(e) => patch("maternalGotra", e.target.value)}
                placeholder="e.g. Bansal"
                className="mt-1 w-full min-h-[38px] px-2.5 rounded-xl border border-maroon/20 bg-white text-xs text-ink"
              />
            </label>

            <label className="block text-[11px] font-semibold text-[#4E3B41]">
              Religion
              <input
                value={value.religion}
                onChange={(e) => patch("religion", e.target.value)}
                placeholder="hindu"
                className="mt-1 w-full min-h-[38px] px-2.5 rounded-xl border border-maroon/20 bg-white text-xs text-ink"
              />
            </label>

            <label className="block text-[11px] font-semibold text-[#4E3B41]">
              Sub-Caste
              <input
                value={value.subCaste}
                onChange={(e) => patch("subCaste", e.target.value)}
                placeholder="e.g. Bisa Agarwal"
                className="mt-1 w-full min-h-[38px] px-2.5 rounded-xl border border-maroon/20 bg-white text-xs text-ink"
              />
            </label>
          </div>

          {/* Career & Education Tiers */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <label className="block text-[11px] font-semibold text-[#4E3B41]">
              Education Tier
              <select
                value={value.educationTier}
                onChange={(e) => patch("educationTier", e.target.value)}
                className="mt-1 w-full min-h-[38px] px-2.5 rounded-xl border border-maroon/20 bg-white text-xs text-ink"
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

            <label className="block text-[11px] font-semibold text-[#4E3B41]">
              Profession Sector
              <select
                value={value.professionSector}
                onChange={(e) => patch("professionSector", e.target.value)}
                className="mt-1 w-full min-h-[38px] px-2.5 rounded-xl border border-maroon/20 bg-white text-xs text-ink"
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

            <label className="block text-[11px] font-semibold text-[#4E3B41]">
              Employer / Firm
              <input
                value={value.employerName}
                onChange={(e) => patch("employerName", e.target.value)}
                placeholder="Company or Family Firm"
                className="mt-1 w-full min-h-[38px] px-2.5 rounded-xl border border-maroon/20 bg-white text-xs text-ink"
              />
            </label>

            <label className="block text-[11px] font-semibold text-[#4E3B41]">
              Annual Income
              <input
                value={value.incomeBracketPersonal}
                onChange={(e) => patch("incomeBracketPersonal", e.target.value)}
                placeholder="e.g. 25-35 LPA"
                className="mt-1 w-full min-h-[38px] px-2.5 rounded-xl border border-maroon/20 bg-white text-xs text-ink"
              />
            </label>
          </div>

          {/* Kundli & Origin */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <label className="block text-[11px] font-semibold text-[#4E3B41]">
              Birth Time (24h HH:MM)
              <input
                value={value.birthTime}
                onChange={(e) => {
                  const val = e.target.value;
                  onChange((prev) => ({
                    ...prev,
                    birthTime: val,
                    birthTimeUnknown: !val.trim(),
                  }));
                }}
                placeholder="e.g. 10:22"
                className="mt-1 w-full min-h-[38px] px-2.5 rounded-xl border border-maroon/20 bg-white text-xs text-ink"
              />
            </label>

            <label className="block text-[11px] font-semibold text-[#4E3B41]">
              Birth Place
              <input
                value={value.birthPlace}
                onChange={(e) => patch("birthPlace", e.target.value)}
                placeholder="e.g. New Delhi"
                className="mt-1 w-full min-h-[38px] px-2.5 rounded-xl border border-maroon/20 bg-white text-xs text-ink"
              />
            </label>

            <label className="block text-[11px] font-semibold text-[#4E3B41]">
              Manglik Status
              <select
                value={value.manglikStatus}
                onChange={(e) => patch("manglikStatus", e.target.value)}
                className="mt-1 w-full min-h-[38px] px-2.5 rounded-xl border border-maroon/20 bg-white text-xs text-ink"
              >
                <option value="dont_know">Unknown / Calculate Later</option>
                <option value="non_manglik">Non-Manglik</option>
                <option value="manglik">Manglik</option>
                <option value="anshik_manglik">Anshik (Partial) Manglik</option>
              </select>
            </label>

            <label className="block text-[11px] font-semibold text-[#4E3B41]">
              Native Place / Origin
              <input
                value={value.nativeCity}
                onChange={(e) => patch("nativeCity", e.target.value)}
                placeholder="e.g. Ballabhgarh"
                className="mt-1 w-full min-h-[38px] px-2.5 rounded-xl border border-maroon/20 bg-white text-xs text-ink"
              />
            </label>
          </div>

          {/* Family & Astro extras */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <label className="block text-[11px] font-semibold text-[#4E3B41]">
              Father&apos;s Name &amp; Occupation
              <input
                value={value.fatherOccupation}
                onChange={(e) => patch("fatherOccupation", e.target.value)}
                placeholder="Business / Designation"
                className="mt-1 w-full min-h-[38px] px-2.5 rounded-xl border border-maroon/20 bg-white text-xs text-ink"
              />
            </label>

            <label className="block text-[11px] font-semibold text-[#4E3B41]">
              Mother&apos;s Name &amp; Occupation
              <input
                value={value.motherOccupation}
                onChange={(e) => patch("motherOccupation", e.target.value)}
                placeholder="Homemaker / Teacher"
                className="mt-1 w-full min-h-[38px] px-2.5 rounded-xl border border-maroon/20 bg-white text-xs text-ink"
              />
            </label>

            <label className="block text-[11px] font-semibold text-[#4E3B41]">
              Siblings Summary
              <input
                value={value.siblingsSummary}
                onChange={(e) => patch("siblingsSummary", e.target.value)}
                placeholder="e.g. 1 Brother (Married)"
                className="mt-1 w-full min-h-[38px] px-2.5 rounded-xl border border-maroon/20 bg-white text-xs text-ink"
              />
            </label>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 items-end">
            <label className="block text-[11px] font-semibold text-[#4E3B41]">
              Rashi / Nakshatra
              <input
                value={[value.rashi, value.nakshatra].filter(Boolean).join(" / ")}
                onChange={(e) => {
                  const [r, n] = e.target.value.split("/").map((s) => s.trim());
                  onChange((prev) => ({ ...prev, rashi: r ?? "", nakshatra: n ?? "" }));
                }}
                placeholder="e.g. Mesha / Ashwini"
                className="mt-1 w-full min-h-[38px] px-2.5 rounded-xl border border-maroon/20 bg-white text-xs text-ink"
              />
            </label>

            <label className="block text-[11px] font-semibold text-[#4E3B41]">
              Complexion / Blood
              <input
                value={value.complexion}
                onChange={(e) => patch("complexion", e.target.value)}
                placeholder="e.g. Fair"
                className="mt-1 w-full min-h-[38px] px-2.5 rounded-xl border border-maroon/20 bg-white text-xs text-ink"
              />
            </label>

            <label className="block text-[11px] font-semibold text-[#4E3B41]">
              State / NRI Country
              <input
                value={value.nriResidencyStatus || value.stateSlug}
                onChange={(e) => patch("stateSlug", e.target.value)}
                placeholder="e.g. delhi / haryana"
                className="mt-1 w-full min-h-[38px] px-2.5 rounded-xl border border-maroon/20 bg-white text-xs text-ink"
              />
            </label>

            <label className="flex items-center gap-2 min-h-[38px] text-xs font-semibold text-maroon-deep">
              <input
                type="checkbox"
                checked={value.ownHouse}
                onChange={(e) => patch("ownHouse", e.target.checked)}
                className="accent-maroon"
              />
              Own Residential House
            </label>
          </div>

          <label className="block text-[11px] font-semibold text-[#4E3B41]">
            About / Family Notes &amp; Address
            <textarea
              rows={2}
              value={value.bioShort}
              onChange={(e) => patch("bioShort", e.target.value)}
              placeholder="Summary of family background, expectations, or address..."
              className="mt-1 w-full p-2.5 rounded-xl border border-maroon/20 bg-white text-xs text-ink"
            />
          </label>

          {/* Queued Portrait Photos */}
          <div className="pt-1 border-t border-maroon/10">
            <div className="flex items-center justify-between gap-2 mb-2">
              <span className="text-[11px] font-bold text-maroon-deep">
                Portrait Photos Attached ({queuedPhotos.length})
              </span>
              <label className="cursor-pointer inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-maroon/20 text-[11px] font-semibold text-maroon-deep hover:bg-ivory">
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
                  <div key={p.id} className="relative w-14 h-18 rounded-xl overflow-hidden border border-maroon/20 bg-white">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={p.dataUrl} alt={`Queued portrait ${idx + 1}`} className="w-full h-16 object-cover" />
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
        </div>
      )}
    </div>
  );
}
