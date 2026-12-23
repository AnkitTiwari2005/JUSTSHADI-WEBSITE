"use client";

import React, { useRef, useState } from "react";
import { AlertTriangle, ArrowDownRight, Check, CheckCircle2, Copy, KeyRound, Trash2 } from "lucide-react";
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
  const bodyRef = useRef<HTMLDivElement>(null);

  const autoSet = new Set(tab.autoFilledKeys);
  const checkSet = new Set(tab.checkKeys);
  const missingReasons = getTabMissingReasons(tab);

  const mobileClean = tab.coreForm.mobile.replace(/\D/g, "").slice(-10);
  const hasValidMobile = /^[6-9]\d{9}$/.test(mobileClean);
  const hasValidDob = /^\d{4}-\d{2}-\d{2}$/.test(tab.coreForm.dob);
  const hasName = tab.coreForm.firstName.trim().length > 0;

  function focusFieldByName(fieldKey: string) {
    const target = bodyRef.current?.querySelector<HTMLElement>(`[data-field-key="${fieldKey}"]`);
    if (target) {
      target.scrollIntoView({ behavior: "smooth", block: "center" });
      setTimeout(() => target.focus(), 140);
    }
  }

  function jumpToNextCheck() {
    if (!hasName) return focusFieldByName("firstName");
    if (!hasValidMobile) return focusFieldByName("mobile");
    if (!hasValidDob) return focusFieldByName("dob");
    if (checkSet.has("gender")) return focusFieldByName("gender");
    const firstWarningField = tab.checkKeys.find((k) =>
      bodyRef.current?.querySelector(`[data-field-key="${k}"]`)
    );
    if (firstWarningField) focusFieldByName(firstWarningField);
  }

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
        <span className="ml-1.5 px-1.5 py-0.5 rounded bg-gold-soft/55 text-maroon-deep text-[9px] font-bold uppercase tracking-wider">
          Auto
        </span>
      );
    }
    return null;
  }

  function inputBoxClass(field: string, isMissing = false) {
    const base =
      "w-full px-3 py-2 rounded-xl border text-[13px] text-ink focus:outline-none focus:border-maroon transition-colors";
    if (isMissing) return `${base} border-red-400 bg-red-50/45 ring-1 ring-red-200`;
    if (checkSet.has(field)) return `${base} border-amber-400 bg-amber-50/45`;
    if (autoSet.has(field)) return `${base} border-gold/55 bg-[#FDF8EC]`;
    return `${base} border-maroon/20 bg-ivory focus:bg-cream`;
  }

  const checkableCount =
    missingReasons.length +
    (checkSet.has("gender") ? 1 : 0) +
    (checkSet.has("dob") && hasValidDob ? 1 : 0);

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSubmitSingle();
      }}
      className="bg-cream border border-maroon/15 rounded-2xl overflow-hidden flex flex-col lg:flex-1 lg:min-h-0"
    >
      {/* Top Legend, Score & Next Check Stepper */}
      <div className="px-3.5 py-2.5 bg-ivory/80 border-b border-maroon/10 space-y-1.5 shrink-0">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <div className="flex flex-wrap items-center gap-3 text-[#4E3B41]">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded border border-gold/70 bg-[#FDF8EC]" aria-hidden="true" />
              AUTO = extracted
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded border border-amber-400 bg-amber-100" aria-hidden="true" />
              CHECK = verify
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            {checkableCount > 0 && (
              <button
                type="button"
                onClick={jumpToNextCheck}
                className="px-2 py-0.5 rounded-full bg-amber-100 hover:bg-amber-200 border border-amber-300 text-amber-950 font-bold text-[10px] inline-flex items-center gap-1 transition-colors"
              >
                <ArrowDownRight className="w-3 h-3" aria-hidden="true" />
                Jump to check ({checkableCount})
              </button>
            )}
            {tab.parsed && (
              <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-950 font-bold text-[10px] tabular-nums">
                {tab.parsed.confidence.overall}% parsed ({tab.parsed.confidence.parsedFieldCount})
              </span>
            )}
          </div>
        </div>

        {(missingReasons.length > 0 || (tab.parsed?.confidence.warnings.length ?? 0) > 0) && (
          <div className="flex flex-wrap gap-1.5">
            {missingReasons.map((r) => {
              const targetKey = r.includes("mobile")
                ? "mobile"
                : r.includes("Date")
                  ? "dob"
                  : r.includes("First")
                    ? "firstName"
                    : "gender";
              return (
                <button
                  key={r}
                  type="button"
                  onClick={() => focusFieldByName(targetKey)}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-red-50 hover:bg-red-100 border border-red-200 text-red-900 text-[11px] font-semibold transition-colors"
                >
                  <AlertTriangle className="w-3 h-3 shrink-0" aria-hidden="true" /> {r}
                </button>
              );
            })}
            {tab.parsed?.confidence.warnings.map((w, i) => (
              <button
                key={i}
                type="button"
                onClick={() => focusFieldByName("gender")}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-950 text-[11px] font-medium transition-colors"
              >
                {w}
              </button>
            ))}
          </div>
        )}

        {tab.createdLink && (
          <div className="p-2 rounded-xl bg-emerald-50 border border-emerald-300 flex flex-wrap items-center justify-between gap-2 text-xs text-emerald-950">
            <div className="flex items-center gap-1.5 font-semibold">
              <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" aria-hidden="true" />
              Created {tab.createdLink.memberCode}
              {tab.createdLink.uploadedPhotos ? ` · ${tab.createdLink.uploadedPhotos} photo(s)` : ""}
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

      {/* Independent Scrollable Fields Body */}
      <div ref={bodyRef} className="p-3.5 sm:p-4 space-y-4 lg:flex-1 lg:min-h-0 lg:overflow-y-auto">
        <div>
          <h4 className="font-serif text-sm font-bold text-maroon-deep mb-2.5">Basic details</h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <label className="space-y-1 block">
              <span className="font-semibold text-maroon-deep inline-flex items-center">
                First Name * <ProvenanceBadge field="firstName" />
              </span>
              <input
                required
                data-field-key="firstName"
                placeholder="e.g. Ananya"
                value={tab.coreForm.firstName}
                onChange={(e) => onPatchCore("firstName", e.target.value)}
                className={inputBoxClass("firstName", !hasName)}
              />
            </label>

            <label className="space-y-1 block">
              <span className="font-semibold text-maroon-deep inline-flex items-center">
                Last Name <ProvenanceBadge field="lastName" />
              </span>
              <input
                data-field-key="lastName"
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
                data-field-key="gender"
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
                data-field-key="dob"
                value={tab.coreForm.dob}
                onChange={(e) => onPatchCore("dob", e.target.value)}
                className={`${inputBoxClass("dob", !hasValidDob)} tabular-nums`}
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

            <label className="space-y-1 block sm:col-span-2">
              <span className="font-semibold text-maroon-deep inline-flex items-center">
                Diet Preference <ProvenanceBadge field="diet" />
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

            <label className="space-y-1 block sm:col-span-2">
              <span className="font-semibold text-maroon-deep inline-flex items-center">
                Education <ProvenanceBadge field="educationDetail" />
              </span>
              <textarea
                rows={tab.coreForm.educationDetail.length > 48 ? 2 : 1}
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
              <textarea
                rows={tab.coreForm.occupationTitle.length > 48 ? 2 : 1}
                placeholder="e.g. Senior Manager"
                value={tab.coreForm.occupationTitle}
                onChange={(e) => onPatchCore("occupationTitle", e.target.value)}
                className={inputBoxClass("occupationTitle")}
              />
            </label>
          </div>
        </div>

        {/* Staff-only Contact & Internal Notes Card */}
        <div className="rounded-2xl border border-gold/40 bg-parchment/45 p-3.5 space-y-3">
          <div className="flex items-center gap-1.5 text-xs font-bold text-maroon-deep">
            <KeyRound className="w-3.5 h-3.5 text-gold-dark" aria-hidden="true" />
            Staff only — Contact &amp; Family Verification
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <label className="space-y-1 block">
              <span className="font-semibold text-maroon-deep inline-flex items-center">
                10-Digit Mobile * <ProvenanceBadge field="mobile" />
              </span>
              <input
                required
                data-field-key="mobile"
                placeholder="e.g. 9811200011"
                value={tab.coreForm.mobile}
                onChange={(e) => onPatchCore("mobile", e.target.value)}
                className={`${inputBoxClass("mobile", !hasValidMobile)} tabular-nums`}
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

          <label className="block text-[11px] font-semibold text-maroon-deep">
            Notes for Rohini desk / Unmapped biodata lines
            <textarea
              rows={3}
              value={tab.staffNotes}
              onChange={(e) => onChangeStaffNotes(e.target.value)}
              placeholder="Anything to note about this family or leftover lines..."
              className="mt-1 w-full p-2.5 rounded-xl border border-maroon/20 bg-cream text-xs text-ink focus:outline-none focus:border-maroon"
            />
          </label>
        </div>

        {/* Full Family, Career & Kundli Details */}
        <ExtendedIntakeFields
          open={extendedOpen}
          onToggle={() => setExtendedOpen((v) => !v)}
          value={tab.extendedForm}
          onChange={onSetExtended}
          queuedPhotos={tab.photos as ExtractedImageCandidate[]}
          onRemovePhoto={onRemovePhoto}
          onAddPhotoFiles={onAddPhotoFiles}
          showPhotoSection={false}
          autoFilledKeys={tab.autoFilledKeys}
          checkKeys={tab.checkKeys}
          splitMode={true}
        />
      </div>

      {/* Pinned Sticky Verification Dock */}
      <div className="px-3.5 py-2.5 bg-ivory border-t border-maroon/15 flex flex-wrap items-center justify-between gap-2 shrink-0">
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
            className="min-h-[38px] px-4 rounded-xl bg-maroon-deep text-ivory hover:bg-maroon text-xs font-bold transition-colors inline-flex items-center gap-1.5 disabled:opacity-55"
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
