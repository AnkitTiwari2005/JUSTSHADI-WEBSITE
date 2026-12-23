"use client";

import React, { useState } from "react";
import { AlertTriangle, Check, CheckCircle2, Copy, KeyRound, Trash2 } from "lucide-react";
import type { ExtractedImageCandidate } from "@/lib/biodata-extract/types";
import {
  getTabMissingReasons,
  type BiodataWorkspaceTab,
  type CoreIntakeFormState,
} from "./biodataWorkspaceTypes";
import { ExtendedIntakeFields, type ExtendedIntakeFormState } from "./ExtendedIntakeFields";

interface BiodataTabFormPaneProps {
  tab: BiodataWorkspaceTab;
  onPatchCore: <K extends keyof CoreIntakeFormState>(key: K, val: CoreIntakeFormState[K]) => void;
  onSetExtended: React.Dispatch<React.SetStateAction<ExtendedIntakeFormState>>;
  onChangeStaffNotes: (notes: string) => void;
  onToggleChecked: () => void;
  onSubmitSingle: () => void;
  onDiscardTab: () => void;
  onAddPhotoFiles: (files: FileList) => void;
  onRemovePhoto: (id: string) => void;
  onCopyActivationUrl: (url: string) => void;
}

export function BiodataTabFormPane({
  tab,
  onPatchCore,
  onSetExtended,
  onChangeStaffNotes,
  onToggleChecked,
  onSubmitSingle,
  onDiscardTab,
  onAddPhotoFiles,
  onRemovePhoto,
  onCopyActivationUrl,
}: BiodataTabFormPaneProps) {
  const [extendedOpen, setExtendedOpen] = useState(true);
  const autoSet = new Set(tab.autoFilledKeys);
  const checkSet = new Set(tab.checkKeys);
  const missingReasons = getTabMissingReasons(tab);

  function ProvenanceBadge({ field }: { field: string }) {
    if (checkSet.has(field)) {
      return (
        <span className="ml-1.5 px-1.5 py-0.5 rounded bg-amber-100 text-amber-950 text-[9px] font-bold uppercase tracking-wider">
          Check
        </span>
      );
    }
    if (autoSet.has(field)) {
      return (
        <span className="ml-1.5 px-1.5 py-0.5 rounded bg-gold-soft/50 text-maroon-deep text-[9px] font-bold uppercase tracking-wider">
          Auto
        </span>
      );
    }
    return null;
  }

  function inputBoxClass(field: string, isMissing = false) {
    if (isMissing) return "w-full px-3 py-2 rounded-xl border border-red-400 bg-red-50/40 text-sm text-ink";
    if (checkSet.has(field)) return "w-full px-3 py-2 rounded-xl border border-amber-400 bg-amber-50/40 text-sm text-ink";
    if (autoSet.has(field)) return "w-full px-3 py-2 rounded-xl border border-gold/50 bg-[#FDF8EC] text-sm text-ink";
    return "w-full px-3 py-2 rounded-xl border border-maroon/20 bg-ivory text-sm text-ink";
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSubmitSingle();
      }}
      className="bg-cream border border-maroon/15 rounded-2xl overflow-hidden flex flex-col"
    >
      {/* Legend & Readiness Strip */}
      <div className="px-4 py-3 bg-ivory/70 border-b border-maroon/10 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <div className="flex flex-wrap items-center gap-3 text-[#4E3B41]">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded border border-gold/70 bg-[#FDF8EC]" aria-hidden="true" />
              AUTO = filled from biodata
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded border border-amber-400 bg-amber-100" aria-hidden="true" />
              CHECK = inferred or missing
            </span>
          </div>
          {tab.parsed && (
            <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-950 font-bold text-[10px]">
              {tab.parsed.confidence.overall}% parsed ({tab.parsed.confidence.parsedFieldCount} signals)
            </span>
          )}
        </div>

        {(missingReasons.length > 0 || (tab.parsed?.confidence.warnings.length ?? 0) > 0) && (
          <div className="flex flex-wrap gap-1.5">
            {missingReasons.map((r) => (
              <span
                key={r}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-red-50 border border-red-200 text-red-900 text-[11px] font-semibold"
              >
                <AlertTriangle className="w-3 h-3 shrink-0" aria-hidden="true" /> {r}
              </span>
            ))}
            {tab.parsed?.confidence.warnings.map((w, i) => (
              <span
                key={i}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-950 text-[11px] font-medium"
              >
                {w}
              </span>
            ))}
          </div>
        )}

        {tab.createdLink && (
          <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-300 flex flex-wrap items-center justify-between gap-2 text-xs text-emerald-950">
            <div className="flex items-center gap-1.5 font-semibold">
              <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" aria-hidden="true" />
              Created {tab.createdLink.memberCode}
              {tab.createdLink.uploadedPhotos ? ` · ${tab.createdLink.uploadedPhotos} photo(s) uploaded` : ""}
            </div>
            <button
              type="button"
              onClick={() => onCopyActivationUrl(tab.createdLink!.activationUrl)}
              className="px-2.5 py-1 rounded-lg bg-emerald-800 text-white text-[11px] font-semibold inline-flex items-center gap-1"
            >
              <Copy className="w-3 h-3" aria-hidden="true" /> Copy 48h Link
            </button>
          </div>
        )}
      </div>

      {/* Scrollable Fields Body (with generous bottom clearance — never clipped) */}
      <div className="p-4 space-y-4">
        <div>
          <h4 className="font-serif text-sm font-bold text-maroon-deep mb-2.5">Basic details</h4>
          <div className="grid sm:grid-cols-2 gap-3 text-xs">
            <label className="space-y-1 block">
              <span className="font-semibold text-maroon-deep inline-flex items-center">
                First Name * <ProvenanceBadge field="firstName" />
              </span>
              <input
                required
                placeholder="e.g. Ananya"
                value={tab.coreForm.firstName}
                onChange={(e) => onPatchCore("firstName", e.target.value)}
                className={inputBoxClass("firstName", !tab.coreForm.firstName.trim())}
              />
            </label>

            <label className="space-y-1 block">
              <span className="font-semibold text-maroon-deep inline-flex items-center">
                Last Name <ProvenanceBadge field="lastName" />
              </span>
              <input
                placeholder="e.g. Singhal"
                value={tab.coreForm.lastName}
                onChange={(e) => onPatchCore("lastName", e.target.value)}
                className={inputBoxClass("lastName")}
              />
            </label>

            <label className="space-y-1 block">
              <span className="font-semibold text-maroon-deep inline-flex items-center">
                Gender * <ProvenanceBadge field="gender" />
              </span>
              <select
                aria-label="Gender"
                value={tab.coreForm.gender}
                onChange={(e) => onPatchCore("gender", e.target.value as "bride" | "groom")}
                className={inputBoxClass("gender")}
              >
                <option value="bride">Bride (18+)</option>
                <option value="groom">Groom (21+)</option>
              </select>
            </label>

            <label className="space-y-1 block">
              <span className="font-semibold text-maroon-deep inline-flex items-center">
                Date of Birth * <ProvenanceBadge field="dob" />
              </span>
              <input
                required
                type="date"
                aria-label="Date of birth"
                value={tab.coreForm.dob}
                onChange={(e) => onPatchCore("dob", e.target.value)}
                className={`${inputBoxClass("dob", !/^\d{4}-\d{2}-\d{2}$/.test(tab.coreForm.dob))} tabular-nums`}
              />
            </label>

            <label className="space-y-1 block">
              <span className="font-semibold text-maroon-deep inline-flex items-center">
                Community Slug <ProvenanceBadge field="communitySlug" />
              </span>
              <input
                placeholder="e.g. agarwal"
                value={tab.coreForm.communitySlug}
                onChange={(e) => onPatchCore("communitySlug", e.target.value)}
                className={inputBoxClass("communitySlug")}
              />
            </label>

            <label className="space-y-1 block">
              <span className="font-semibold text-maroon-deep inline-flex items-center">
                Own Gotra <ProvenanceBadge field="ownGotra" />
              </span>
              <input
                placeholder="e.g. Garg"
                value={tab.coreForm.ownGotra}
                onChange={(e) => onPatchCore("ownGotra", e.target.value)}
                className={inputBoxClass("ownGotra")}
              />
            </label>

            <label className="space-y-1 block">
              <span className="font-semibold text-maroon-deep inline-flex items-center">
                City Slug <ProvenanceBadge field="citySlug" />
              </span>
              <input
                placeholder="e.g. rohini"
                value={tab.coreForm.citySlug}
                onChange={(e) => onPatchCore("citySlug", e.target.value)}
                className={inputBoxClass("citySlug")}
              />
            </label>

            <div className="grid grid-cols-2 gap-2">
              <label className="space-y-1 block">
                <span className="font-semibold text-maroon-deep inline-flex items-center">
                  Height (cm) <ProvenanceBadge field="heightCm" />
                </span>
                <input
                  type="number"
                  min={120}
                  max={225}
                  placeholder="165"
                  value={tab.coreForm.heightCm}
                  onChange={(e) => onPatchCore("heightCm", e.target.value)}
                  className={`${inputBoxClass("heightCm")} tabular-nums`}
                />
              </label>

              <label className="space-y-1 block">
                <span className="font-semibold text-maroon-deep inline-flex items-center">
                  Weight (kg) <ProvenanceBadge field="weightKg" />
                </span>
                <input
                  type="number"
                  min={35}
                  max={160}
                  placeholder="62"
                  value={tab.coreForm.weightKg}
                  onChange={(e) => onPatchCore("weightKg", e.target.value)}
                  className={`${inputBoxClass("weightKg")} tabular-nums`}
                />
              </label>
            </div>

            <label className="space-y-1 block">
              <span className="font-semibold text-maroon-deep inline-flex items-center">
                Diet <ProvenanceBadge field="diet" />
              </span>
              <select
                aria-label="Diet"
                value={tab.coreForm.diet}
                onChange={(e) => onPatchCore("diet", e.target.value)}
                className={inputBoxClass("diet")}
              >
                <option value="pure_veg">Pure Veg</option>
                <option value="jain">Jain</option>
                <option value="no_onion_garlic">No Onion / Garlic</option>
                <option value="eggetarian">Eggetarian</option>
                <option value="non_veg">Non-Veg</option>
              </select>
            </label>

            <label className="space-y-1 block">
              <span className="font-semibold text-maroon-deep inline-flex items-center">
                Education <ProvenanceBadge field="educationDetail" />
              </span>
              <input
                placeholder="e.g. CA / B.Tech DTU"
                value={tab.coreForm.educationDetail}
                onChange={(e) => onPatchCore("educationDetail", e.target.value)}
                className={inputBoxClass("educationDetail")}
              />
            </label>

            <label className="space-y-1 block sm:col-span-2">
              <span className="font-semibold text-maroon-deep inline-flex items-center">
                Occupation <ProvenanceBadge field="occupationTitle" />
              </span>
              <input
                placeholder="e.g. Senior Manager"
                value={tab.coreForm.occupationTitle}
                onChange={(e) => onPatchCore("occupationTitle", e.target.value)}
                className={inputBoxClass("occupationTitle")}
              />
            </label>
          </div>
        </div>

        {/* Staff-only Contact & Internal Notes Card */}
        <div className="rounded-2xl border border-gold/40 bg-parchment/50 p-3.5 space-y-3">
          <div className="flex items-center gap-1.5 text-xs font-bold text-maroon-deep">
            <KeyRound className="w-3.5 h-3.5 text-gold-dark" aria-hidden="true" />
            Staff only — Contact &amp; Family Verification
          </div>

          <div className="grid sm:grid-cols-2 gap-3 text-xs">
            <label className="space-y-1 block">
              <span className="font-semibold text-maroon-deep inline-flex items-center">
                10-Digit Mobile * <ProvenanceBadge field="mobile" />
              </span>
              <input
                required
                placeholder="e.g. 9811200011"
                value={tab.coreForm.mobile}
                onChange={(e) => onPatchCore("mobile", e.target.value)}
                className={`${inputBoxClass(
                  "mobile",
                  !/^[6-9]\d{9}$/.test(tab.coreForm.mobile.replace(/\D/g, "").slice(-10))
                )} tabular-nums`}
              />
            </label>

            {tab.additionalMobiles.length > 0 && (
              <div className="space-y-1">
                <span className="font-semibold text-maroon-deep block">Extracted Contact Numbers</span>
                <div className="flex flex-wrap gap-1.5 pt-0.5">
                  {tab.additionalMobiles.map((m) => {
                    const active = tab.coreForm.mobile.replace(/\D/g, "").endsWith(m.mobile);
                    return (
                      <button
                        key={m.mobile}
                        type="button"
                        onClick={() => onPatchCore("mobile", m.mobile)}
                        className={`px-2 py-1 rounded-lg text-[11px] font-semibold border transition-colors ${
                          active
                            ? "bg-maroon-deep text-ivory border-maroon-deep"
                            : "bg-cream text-maroon-deep border-maroon/20 hover:bg-ivory"
                        }`}
                      >
                        {m.mobile} ({m.label})
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          <label className="block text-[11px] font-semibold text-[#4E3B41]">
            Notes for Rohini desk / Unmapped biodata lines
            <textarea
              rows={2}
              value={tab.staffNotes}
              onChange={(e) => onChangeStaffNotes(e.target.value)}
              placeholder="Anything to note about this family or leftover lines..."
              className="mt-1 w-full p-2.5 rounded-xl border border-maroon/20 bg-cream text-xs text-ink"
            />
          </label>
        </div>

        {/* Full Biodata Details & Kundli */}
        <ExtendedIntakeFields
          open={extendedOpen}
          onToggle={() => setExtendedOpen((v) => !v)}
          value={tab.extendedForm}
          onChange={onSetExtended}
          queuedPhotos={tab.photos as ExtractedImageCandidate[]}
          onRemovePhoto={onRemovePhoto}
          onAddPhotoFiles={onAddPhotoFiles}
          showPhotoSection={false}
        />
      </div>

      {/* Dedicated Non-Overlapping Action Footer */}
      <div className="px-4 py-3 bg-ivory border-t border-maroon/12 flex flex-wrap items-center justify-between gap-2.5">
        <label className="inline-flex items-center gap-2 cursor-pointer text-xs font-semibold text-maroon-deep">
          <input
            type="checkbox"
            checked={tab.checked}
            onChange={onToggleChecked}
            className="w-4 h-4 accent-maroon"
          />
          <span>I cross-checked every field with the biodata</span>
        </label>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onDiscardTab}
            className="min-h-[38px] px-3 rounded-xl border border-maroon/20 bg-cream hover:bg-red-50 hover:text-red-900 hover:border-red-300 text-xs font-semibold text-maroon transition-colors inline-flex items-center gap-1"
          >
            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" /> Discard
          </button>

          <button
            type="submit"
            disabled={tab.saving || Boolean(tab.createdLink)}
            className="min-h-[40px] px-4 rounded-xl bg-maroon-deep text-ivory hover:bg-maroon text-xs font-bold transition-colors inline-flex items-center gap-1.5 disabled:opacity-55"
          >
            <Check className="w-3.5 h-3.5" aria-hidden="true" />
            {tab.saving
              ? "Saving..."
              : tab.createdLink
                ? "Profile Created"
                : "Create Office Biodata & Link"}
          </button>
        </div>
      </div>
    </form>
  );
}
