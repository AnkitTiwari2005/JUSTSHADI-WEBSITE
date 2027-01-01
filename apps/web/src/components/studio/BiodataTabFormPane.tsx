"use client";

import React, { useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowDownRight,
  BookmarkPlus,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  KeyRound,
  MessageCircle,
  Send,
  Trash2,
  X,
  XCircle,
} from "lucide-react";
import { ALL_GOTRAS, COMMUNITY_OPTIONS } from "@justshadi/shared";
import type { ExtractedImageCandidate } from "@/lib/biodata-extract/types";
import {
  getTabMissingReasons,
  type BiodataWorkspaceTab,
  type CoreIntakeFormState,
} from "./biodataWorkspaceTypes";
import { ExtendedIntakeFields, type ExtendedIntakeFormState } from "./ExtendedIntakeFields";
import type { StaffRole } from "./studioTypes";

interface BiodataTabFormPaneProps {
  tab: BiodataWorkspaceTab;
  staffRole?: StaffRole;
  staffUserId?: string;
  secondCheckEnabled?: boolean;
  savingDraft?: boolean;
  onPatchCore: <K extends keyof CoreIntakeFormState>(key: K, val: CoreIntakeFormState[K]) => void;
  onSetExtended: React.Dispatch<React.SetStateAction<ExtendedIntakeFormState>>;
  onMarkFieldVerified: (key: string) => void;
  onChangeStaffNotes: (notes: string) => void;
  onToggleChecked: () => void;
  onSubmitSingle: () => void;
  onSubmitSecondCheck?: () => void;
  onSaveDraftToQueue?: () => void;
  onRejectTab?: () => void;
  onDiscardTab: () => void;
  onAddPhotoFiles: (files: FileList) => void;
  onRemovePhoto: (id: string) => void;
  onCopyText: (text: string, label: string) => void;
  onOpenMember?: (userId: string) => void;
  onDismissError?: () => void;
  onHindiKeyboardWarning: () => void;
}

const HEIGHT_OPTIONS: { cm: string; label: string }[] = Array.from({ length: 31 }, (_, i) => {
  const inches = 54 + i; // 4'6" (137 cm) to 7'0" (213 cm)
  const cm = String(Math.round(inches * 2.54));
  const feet = Math.floor(inches / 12);
  const rem = inches % 12;
  return { cm, label: `${feet}′ ${rem}″ (${cm} cm)` };
});

function computeAgeYears(dob: string): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dob)) return null;
  const [y, m, d] = dob.split("-").map(Number);
  const born = new Date(y!, m! - 1, d!);
  if (Number.isNaN(born.getTime())) return null;
  const today = new Date();
  let age = today.getFullYear() - born.getFullYear();
  if (today < new Date(today.getFullYear(), born.getMonth(), born.getDate())) age -= 1;
  return age >= 0 && age <= 110 ? age : null;
}

function cleanPastedLine(txt: string): string {
  return txt
    .replace(/[¥©®€£¢¦§¬«»™°•·¤¶†‡|]+/g, " ")
    .replace(/\s*\r?\n\s*/g, ", ")
    .replace(/[ \t]{2,}/g, " ")
    .trim();
}

export function BiodataTabFormPane({
  tab,
  staffRole = "RM",
  staffUserId,
  secondCheckEnabled = false,
  savingDraft = false,
  onPatchCore,
  onSetExtended,
  onMarkFieldVerified,
  onChangeStaffNotes,
  onToggleChecked,
  onSubmitSingle,
  onSubmitSecondCheck,
  onSaveDraftToQueue,
  onRejectTab,
  onDiscardTab,
  onAddPhotoFiles,
  onRemovePhoto,
  onCopyText,
  onOpenMember,
  onDismissError,
  onHindiKeyboardWarning,
}: BiodataTabFormPaneProps) {
  const [extendedOpen, setExtendedOpen] = useState(true);
  const formRef = useRef<HTMLFormElement>(null);

  const autoSet = new Set(tab.autoFilledKeys);
  const checkSet = new Set(tab.checkKeys);
  const missingReasons = getTabMissingReasons(tab);

  const mobileClean = tab.coreForm.mobile.replace(/\D/g, "").slice(-10);
  const hasValidMobile = /^[6-9]\d{9}$/.test(mobileClean);
  const hasValidDob = /^\d{4}-\d{2}-\d{2}$/.test(tab.coreForm.dob);
  const hasName = tab.coreForm.firstName.trim().length > 0;
  const liveAge = useMemo(() => computeAgeYears(tab.coreForm.dob), [tab.coreForm.dob]);
  const underageWarning =
    liveAge !== null && ((tab.coreForm.gender === "bride" && liveAge < 18) || (tab.coreForm.gender === "groom" && liveAge < 21));

  // Find closest height dropdown option within ±1 cm so extracted values pre-select accurately
  const matchedHeightCm = useMemo(() => {
    const raw = Number(tab.coreForm.heightCm);
    if (!raw || Number.isNaN(raw)) return "";
    const exact = HEIGHT_OPTIONS.find((o) => o.cm === tab.coreForm.heightCm);
    if (exact) return exact.cm;
    const near = HEIGHT_OPTIONS.find((o) => Math.abs(Number(o.cm) - raw) <= 1);
    return near ? near.cm : tab.coreForm.heightCm;
  }, [tab.coreForm.heightCm]);

  function focusFieldByName(fieldKey: string) {
    const target = formRef.current?.querySelector<HTMLElement>(`[data-field-key="${fieldKey}"]`);
    if (target) {
      target.scrollIntoView({ behavior: "smooth", block: "center" });
      setTimeout(() => target.focus(), 140);
    }
  }

  function jumpToNextCheck() {
    if (!hasName) return focusFieldByName("firstName");
    if (!hasValidMobile) return focusFieldByName("mobile");
    if (!hasValidDob || underageWarning) return focusFieldByName("dob");
    if (checkSet.has("gender")) return focusFieldByName("gender");
    const firstWarningField = tab.checkKeys.find((k) =>
      formRef.current?.querySelector(`[data-field-key="${k}"]`)
    );
    if (firstWarningField) focusFieldByName(firstWarningField);
  }

  function handleCoreChange<K extends keyof CoreIntakeFormState>(key: K, val: CoreIntakeFormState[K]) {
    onPatchCore(key, val);
    onMarkFieldVerified(key);
  }

  function handleInputPaste(
    e: React.ClipboardEvent<HTMLInputElement>,
    applyClean: (cleaned: string) => void
  ) {
    const raw = e.clipboardData?.getData("text");
    if (!raw) return;
    const cleaned = cleanPastedLine(raw);
    if (cleaned === raw) return;
    e.preventDefault();
    applyClean(cleaned);
  }

  function checkDevanagariAccident(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key && e.key.length === 1 && /[\u0900-\u097F]/.test(e.key)) {
      onHindiKeyboardWarning();
    }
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
      "w-full min-h-[40px] px-3 py-2 rounded-xl border text-sm text-ink focus:outline-none focus:border-maroon transition-colors";
    if (isMissing) return `${base} border-red-400 bg-red-50/45 ring-1 ring-red-200`;
    if (checkSet.has(field)) return `${base} border-amber-400 bg-amber-50/45`;
    if (autoSet.has(field)) return `${base} border-gold/55 bg-[#FDF8EC]`;
    return `${base} border-maroon/20 bg-ivory focus:bg-cream`;
  }

  const checkableCount =
    missingReasons.length +
    (checkSet.has("gender") ? 1 : 0) +
    (checkSet.has("dob") && hasValidDob ? 1 : 0) +
    (underageWarning ? 1 : 0);

  const whatsappWelcomeText = tab.createdLink
    ? `Namaste! ${tab.createdLink.firstName} ji ka JustShadi Verified Office Profile (${tab.createdLink.memberCode}) taiyar hai.\n\nApni profile aur password set karne ke liye 48 ghante ke andar yeh link kholen:\n${tab.createdLink.activationUrl}\n\n— JustShadi Rohini Desk`
    : "";

  return (
    <form
      ref={formRef}
      onSubmit={(e) => {
        e.preventDefault();
        onSubmitSingle();
      }}
      className="space-y-4"
    >
      {/* Shared Datalists for Instant Community, Gotra & City Suggestions */}
      <datalist id={`js-community-list-${tab.id}`}>
        {COMMUNITY_OPTIONS.map((c) => (
          <option key={c.slug} value={c.slug}>{c.label}</option>
        ))}
      </datalist>

      <datalist id={`js-gotra-list-${tab.id}`}>
        {ALL_GOTRAS.map((g) => (
          <option key={g} value={g} />
        ))}
      </datalist>

      <datalist id={`js-city-list-${tab.id}`}>
        <option value="new-delhi">New Delhi</option>
        <option value="rohini">Rohini, Delhi</option>
        <option value="pitampura">Pitampura, Delhi</option>
        <option value="north-delhi">North Delhi</option>
        <option value="south-delhi">South Delhi</option>
        <option value="gurgaon">Gurgaon</option>
        <option value="noida">Noida</option>
        <option value="faridabad">Faridabad</option>
        <option value="chandigarh">Chandigarh</option>
        <option value="jaipur">Jaipur</option>
        <option value="mumbai">Mumbai</option>
        <option value="bengaluru">Bengaluru</option>
      </datalist>

      {/* Main Generous Natural-Height Form Card (NO cramped inner scrollbox!) */}
      <div className="bg-cream border border-maroon/15 rounded-2xl overflow-hidden">
        {/* Readiness & Guidance Header */}
        <div className="px-4 py-3 bg-ivory/85 border-b border-maroon/10 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-3 text-[#542C3D]">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded border border-gold/70 bg-[#FDF8EC]" aria-hidden="true" />
                AUTO = filled from biodata
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded border border-amber-400 bg-amber-100" aria-hidden="true" />
                CHECK = please confirm
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {tab.queueNumber && (
                <span className="px-2 py-0.5 rounded-full bg-cream border border-maroon/20 text-[11px] font-mono font-bold text-maroon-deep">
                  Queue #{tab.queueNumber}
                </span>
              )}
              {tab.leadId && (
                <span className="px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-[11px] font-semibold text-emerald-900">
                  Linked Lead
                </span>
              )}
              {checkableCount > 0 ? (
                <button
                  type="button"
                  onClick={jumpToNextCheck}
                  className="px-2.5 py-1 rounded-full bg-amber-100 hover:bg-amber-200 border border-amber-300 text-amber-950 font-bold text-[11px] inline-flex items-center gap-1 transition-colors"
                >
                  <ArrowDownRight className="w-3.5 h-3.5" aria-hidden="true" />
                  Jump to check ({checkableCount})
                </button>
              ) : (
                <span className="px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-900 font-bold text-[11px] inline-flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" /> Ready to check
                </span>
              )}
              {tab.parsed && (
                <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-950 font-bold text-[11px] tabular-nums">
                  {tab.parsed.confidence.overall}% parsed ({tab.parsed.confidence.parsedFieldCount} signals)
                </span>
              )}
              {!tab.createdLink && (
                <button
                  type="button"
                  onClick={onToggleChecked}
                  className={`px-2.5 py-1 rounded-full border text-[11px] font-bold inline-flex items-center gap-1 transition-colors ${
                    tab.checked
                      ? "bg-emerald-700 border-emerald-700 text-white"
                      : "bg-cream border-maroon/25 text-maroon-deep hover:bg-parchment"
                  }`}
                >
                  <Check className="w-3 h-3" aria-hidden="true" />
                  {tab.checked ? "Checked ✓" : "Mark Checked"}
                </button>
              )}
            </div>
          </div>

          {(missingReasons.length > 0 || (tab.parsed?.confidence.warnings.length ?? 0) > 0 || underageWarning) && (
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
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-red-50 hover:bg-red-100 border border-red-200 text-red-900 text-xs font-semibold transition-colors"
                  >
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" /> {r}
                  </button>
                );
              })}
              {underageWarning && (
                <button
                  type="button"
                  onClick={() => focusFieldByName("dob")}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-red-50 border border-red-200 text-red-900 text-xs font-semibold"
                >
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" /> Check legal minimum age (
                  {liveAge} yrs)
                </button>
              )}
              {tab.parsed?.confidence.warnings.map((w, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => focusFieldByName("gender")}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-950 text-xs font-medium transition-colors"
                >
                  {w}
                </button>
              ))}
            </div>
          )}

          {/* Post-Submission Emerald Action Banner (Open Member + WhatsApp Greeting + 48h Link) */}
          {tab.createdLink && (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-300 flex flex-wrap items-center justify-between gap-2 text-xs text-emerald-950">
              <div className="flex items-center gap-2 font-bold">
                <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" aria-hidden="true" />
                <span>
                  Profile Created · {tab.createdLink.memberCode}
                  {tab.createdLink.uploadedPhotos ? ` · ${tab.createdLink.uploadedPhotos} photo(s) uploaded` : ""}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {tab.createdLink.userId && onOpenMember && (
                  <button
                    type="button"
                    onClick={() => onOpenMember(tab.createdLink!.userId!)}
                    className="px-2.5 py-1 rounded-lg bg-cream border border-emerald-400 text-emerald-950 text-[11px] font-bold inline-flex items-center gap-1 hover:bg-white"
                  >
                    <ExternalLink className="w-3 h-3" aria-hidden="true" /> Inspect Profile
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onCopyText(tab.createdLink!.activationUrl, "48h activation link")}
                  className="px-2.5 py-1 rounded-lg bg-emerald-800 text-white text-[11px] font-semibold inline-flex items-center gap-1 hover:bg-emerald-900"
                >
                  <Copy className="w-3 h-3" aria-hidden="true" /> Copy 48h Link
                </button>
                <button
                  type="button"
                  onClick={() => onCopyText(whatsappWelcomeText, "WhatsApp welcome message")}
                  className="px-2.5 py-1 rounded-lg bg-emerald-700 text-white text-[11px] font-semibold inline-flex items-center gap-1 hover:bg-emerald-800"
                >
                  <MessageCircle className="w-3 h-3" aria-hidden="true" /> WhatsApp Welcome
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Full Spacious Fields Body */}
        <div className="p-4 sm:p-5 space-y-5">
          <div>
            <h4 className="font-serif text-base font-bold text-maroon-deep mb-3">Basic details</h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs">
              <label className="space-y-1 block">
                <span className="font-semibold text-maroon-deep inline-flex items-center">
                  First Name * <ProvenanceBadge field="firstName" />
                </span>
                <input
                  required
                  data-field-key="firstName"
                  placeholder="e.g. Ananya"
                  value={tab.coreForm.firstName}
                  onKeyDown={checkDevanagariAccident}
                  onPaste={(e) => handleInputPaste(e, (val) => handleCoreChange("firstName", val))}
                  onChange={(e) => handleCoreChange("firstName", e.target.value)}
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
                  onKeyDown={checkDevanagariAccident}
                  onPaste={(e) => handleInputPaste(e, (val) => handleCoreChange("lastName", val))}
                  onChange={(e) => handleCoreChange("lastName", e.target.value)}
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
                  onChange={(e) => handleCoreChange("gender", e.target.value as "bride" | "groom")}
                  className={inputBoxClass("gender")}
                >
                  <option value="bride">Bride (18+)</option>
                  <option value="groom">Groom (21+)</option>
                </select>
              </label>

              <label className="space-y-1 block">
                <span className="font-semibold text-maroon-deep flex items-center justify-between gap-2">
                  <span className="inline-flex items-center">
                    Date of Birth * <ProvenanceBadge field="dob" />
                  </span>
                  {liveAge !== null && (
                    <span
                      className={`px-2 py-0.5 rounded-full text-[11px] font-bold tabular-nums ${
                        underageWarning ? "bg-red-100 text-red-900" : "bg-parchment text-maroon-deep"
                      }`}
                    >
                      {liveAge} yrs
                    </span>
                  )}
                </span>
                <input
                  required
                  type="date"
                  aria-label="Date of birth"
                  data-field-key="dob"
                  value={tab.coreForm.dob}
                  onChange={(e) => handleCoreChange("dob", e.target.value)}
                  className={`${inputBoxClass("dob", !hasValidDob || underageWarning)} tabular-nums`}
                />
              </label>

              <label className="space-y-1 block">
                <span className="font-semibold text-maroon-deep inline-flex items-center">
                  Community / Caste <ProvenanceBadge field="communitySlug" />
                </span>
                <input
                  list={`js-community-list-${tab.id}`}
                  placeholder="e.g. agarwal / jain"
                  value={tab.coreForm.communitySlug}
                  onKeyDown={checkDevanagariAccident}
                  onChange={(e) => handleCoreChange("communitySlug", e.target.value)}
                  className={inputBoxClass("communitySlug")}
                />
                {!tab.coreForm.communitySlug && tab.coreForm.communitySuggestion && (
                  <button
                    type="button"
                    onClick={() => handleCoreChange("communitySlug", tab.coreForm.communitySuggestion!)}
                    className="text-[11px] font-semibold text-maroon underline underline-offset-2"
                  >
                    Not written. Use “{tab.coreForm.communitySuggestion}” (guessed from surname or gotra)
                  </button>
                )}
              </label>

              <label className="space-y-1 block">
                <span className="font-semibold text-maroon-deep inline-flex items-center">
                  Own Gotra <ProvenanceBadge field="ownGotra" />
                </span>
                <input
                  list={`js-gotra-list-${tab.id}`}
                  placeholder="e.g. Garg / Oswal / Bhardwaj"
                  value={tab.coreForm.ownGotra}
                  onKeyDown={checkDevanagariAccident}
                  onChange={(e) => handleCoreChange("ownGotra", e.target.value)}
                  className={inputBoxClass("ownGotra")}
                />
              </label>

              <label className="space-y-1 block">
                <span className="font-semibold text-maroon-deep inline-flex items-center">
                  Birth Time (24h HH:MM) <ProvenanceBadge field="birthTime" />
                </span>
                <input
                  data-field-key="birthTime"
                  placeholder="e.g. 10:22"
                  value={tab.extendedForm.birthTime}
                  onChange={(e) => {
                    const val = e.target.value;
                    onSetExtended((prev) => ({
                      ...prev,
                      birthTime: val,
                      birthTimeUnknown: !val.trim(),
                    }));
                    onMarkFieldVerified("birthTime");
                  }}
                  className={`${inputBoxClass("birthTime")} tabular-nums`}
                />
              </label>

              <label className="space-y-1 block">
                <span className="font-semibold text-maroon-deep inline-flex items-center">
                  Birth Place <ProvenanceBadge field="birthPlace" />
                </span>
                <input
                  data-field-key="birthPlace"
                  placeholder="e.g. New Delhi"
                  value={tab.extendedForm.birthPlace}
                  onKeyDown={checkDevanagariAccident}
                  onChange={(e) => {
                    const val = e.target.value;
                    onSetExtended((prev) => ({ ...prev, birthPlace: val }));
                    onMarkFieldVerified("birthPlace");
                  }}
                  className={inputBoxClass("birthPlace")}
                />
              </label>

              <label className="space-y-1 block">
                <span className="font-semibold text-maroon-deep inline-flex items-center">
                  Living City <ProvenanceBadge field="citySlug" />
                </span>
                <input
                  list={`js-city-list-${tab.id}`}
                  placeholder="e.g. rohini / new-delhi"
                  value={tab.coreForm.citySlug}
                  onKeyDown={checkDevanagariAccident}
                  onChange={(e) => handleCoreChange("citySlug", e.target.value)}
                  className={inputBoxClass("citySlug")}
                />
              </label>

              <div className="grid grid-cols-2 gap-2.5">
                <label className="space-y-1 block">
                  <span className="font-semibold text-maroon-deep inline-flex items-center">
                    Height <ProvenanceBadge field="heightCm" />
                  </span>
                  <select
                    aria-label="Height"
                    value={matchedHeightCm}
                    onChange={(e) => handleCoreChange("heightCm", e.target.value)}
                    className={`${inputBoxClass("heightCm")} tabular-nums`}
                  >
                    <option value="">Select</option>
                    {HEIGHT_OPTIONS.map((o) => (
                      <option key={o.cm} value={o.cm}>
                        {o.label}
                      </option>
                    ))}
                    {matchedHeightCm && !HEIGHT_OPTIONS.some((o) => o.cm === matchedHeightCm) && (
                      <option value={matchedHeightCm}>{matchedHeightCm} cm</option>
                    )}
                  </select>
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
                    onChange={(e) => handleCoreChange("weightKg", e.target.value)}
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
                  onChange={(e) => handleCoreChange("diet", e.target.value)}
                  className={inputBoxClass("diet")}
                >
                  <option value="">Not stated</option>
                  <option value="pure_veg">Pure Veg</option>
                  <option value="jain">Jain</option>
                  <option value="no_onion_garlic">No Onion / Garlic</option>
                  <option value="eggetarian">Eggetarian</option>
                  <option value="non_veg">Non-Veg</option>
                </select>
              </label>

              <label className="space-y-1 block sm:col-span-2">
                <span className="font-semibold text-maroon-deep flex items-center justify-between gap-2">
                  <span className="inline-flex items-center">
                    Education <ProvenanceBadge field="educationDetail" />
                  </span>
                  {tab.coreForm.educationDetail.length >= 100 && (
                    <span className="text-[10px] font-mono text-[#59464B] tabular-nums">
                      {tab.coreForm.educationDetail.length}/140
                    </span>
                  )}
                </span>
                <textarea
                  maxLength={140}
                  rows={tab.coreForm.educationDetail.length > 52 ? 2 : 1}
                  placeholder="e.g. CA / B.Tech DTU"
                  value={tab.coreForm.educationDetail}
                  onChange={(e) => handleCoreChange("educationDetail", e.target.value)}
                  className={inputBoxClass("educationDetail")}
                />
              </label>

              <label className="space-y-1 block sm:col-span-2">
                <span className="font-semibold text-maroon-deep flex items-center justify-between gap-2">
                  <span className="inline-flex items-center">
                    Occupation &amp; Role <ProvenanceBadge field="occupationTitle" />
                  </span>
                  {tab.coreForm.occupationTitle.length >= 90 && (
                    <span className="text-[10px] font-mono text-[#59464B] tabular-nums">
                      {tab.coreForm.occupationTitle.length}/120
                    </span>
                  )}
                </span>
                <textarea
                  maxLength={120}
                  rows={tab.coreForm.occupationTitle.length > 52 ? 2 : 1}
                  placeholder="e.g. Senior Manager"
                  value={tab.coreForm.occupationTitle}
                  onChange={(e) => handleCoreChange("occupationTitle", e.target.value)}
                  className={inputBoxClass("occupationTitle")}
                />
              </label>
            </div>
          </div>

          {/* Staff-only Contact & Internal Notes Card */}
          <div className="rounded-2xl border border-gold/45 bg-parchment/45 p-4 space-y-3">
            <div className="flex items-center gap-1.5 text-xs font-bold text-maroon-deep">
              <KeyRound className="w-3.5 h-3.5 text-gold-dark" aria-hidden="true" />
              Staff only — Contact &amp; Family Verification (never shown on website)
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs">
              <label className="space-y-1 block">
                <span className="font-semibold text-maroon-deep inline-flex items-center">
                  10-Digit Mobile * <ProvenanceBadge field="mobile" />
                </span>
                <input
                  required
                  data-field-key="mobile"
                  placeholder="e.g. 9811200011"
                  value={tab.coreForm.mobile}
                  onKeyDown={checkDevanagariAccident}
                  onPaste={(e) => handleInputPaste(e, (val) => handleCoreChange("mobile", val))}
                  onChange={(e) => handleCoreChange("mobile", e.target.value)}
                  className={`${inputBoxClass("mobile", !hasValidMobile)} tabular-nums`}
                />
              </label>

              {tab.additionalMobiles.length > 0 && (
                <div className="space-y-1">
                  <span className="font-semibold text-maroon-deep block">Extracted Contact Numbers</span>
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {tab.additionalMobiles.map((m) => {
                      const active = tab.coreForm.mobile.replace(/\D/g, "").endsWith(m.mobile);
                      return (
                        <button
                          key={m.mobile}
                          type="button"
                          onClick={() => handleCoreChange("mobile", m.mobile)}
                          className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border transition-colors ${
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

            <label className="block text-xs font-semibold text-maroon-deep">
              Notes for Rohini desk / Unmapped biodata lines
              <textarea
                rows={3}
                value={tab.staffNotes}
                onChange={(e) => onChangeStaffNotes(e.target.value)}
                placeholder="Anything to note about this family or leftover lines..."
                className="mt-1 w-full p-3 rounded-xl border border-maroon/20 bg-cream text-xs text-ink focus:outline-none focus:border-maroon"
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
            onFieldTouched={onMarkFieldVerified}
          />
        </div>

        {tab.error && (
          <div
            role="alert"
            className="mx-4 sm:mx-5 mb-3 p-3 rounded-xl bg-red-50 border border-red-300 text-red-950 text-xs flex items-start justify-between gap-2"
          >
            <div className="flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" aria-hidden="true" />
              <span>
                <strong className="font-bold">Unable to save:</strong> {tab.error}
              </span>
            </div>
            {onDismissError && (
              <button
                type="button"
                onClick={onDismissError}
                aria-label="Dismiss save error"
                className="shrink-0 p-1 rounded-md hover:bg-red-100 text-red-800"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
        )}

        {/* Dedicated Non-Overlapping Card Verification Footer (ZERO covered fields on laptops/mobile!) */}
        <div className="px-4 sm:px-5 py-3.5 bg-ivory border-t border-maroon/15 flex flex-wrap items-center justify-between gap-2.5">
          <label className="inline-flex items-center gap-2.5 cursor-pointer text-xs sm:text-[13px] font-semibold text-maroon-deep">
            <input
              type="checkbox"
              checked={tab.checked}
              onChange={onToggleChecked}
              className="w-4 h-4 accent-maroon"
            />
            <span>I cross-checked every field with the biodata</span>
          </label>

          <div className="flex flex-wrap items-center gap-2">
            {onSaveDraftToQueue && !tab.createdLink && (
              <button
                type="button"
                disabled={savingDraft || tab.saving}
                onClick={onSaveDraftToQueue}
                className="min-h-[40px] px-3 rounded-xl border border-maroon/20 bg-cream hover:bg-parchment/70 text-xs font-semibold text-maroon-deep transition-colors inline-flex items-center gap-1.5 disabled:opacity-55"
              >
                <BookmarkPlus className="w-3.5 h-3.5" aria-hidden="true" />
                {savingDraft ? "Saving..." : tab.queueNumber ? "Save Queue Draft" : "Save to Queue"}
              </button>
            )}

            {onRejectTab && !tab.createdLink && (
              <button
                type="button"
                onClick={onRejectTab}
                className="min-h-[40px] px-3 rounded-xl border border-red-200 bg-red-50 hover:bg-red-100 text-xs font-semibold text-red-900 transition-colors inline-flex items-center gap-1.5"
              >
                <XCircle className="w-3.5 h-3.5" aria-hidden="true" /> Reject
              </button>
            )}

            <button
              type="button"
              onClick={onDiscardTab}
              className="min-h-[40px] px-3.5 rounded-xl border border-maroon/20 bg-cream hover:bg-red-50 hover:text-red-900 hover:border-red-300 text-xs font-semibold text-maroon transition-colors inline-flex items-center gap-1.5"
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" /> Close Tab
            </button>

            {secondCheckEnabled &&
              !tab.createdLink &&
              staffRole !== "SUPER_ADMIN" &&
              tab.queueStatus !== "SECOND_CHECK" &&
              onSubmitSecondCheck ? (
              <button
                type="button"
                disabled={tab.saving || savingDraft}
                onClick={onSubmitSecondCheck}
                className="min-h-[40px] px-4 rounded-xl bg-maroon-deep text-ivory hover:bg-maroon text-xs font-bold transition-colors inline-flex items-center gap-1.5 disabled:opacity-55"
              >
                <Send className="w-3.5 h-3.5" aria-hidden="true" />
                Submit for 2nd Check
              </button>
            ) : secondCheckEnabled &&
              !tab.createdLink &&
              staffRole !== "SUPER_ADMIN" &&
              tab.queueStatus === "SECOND_CHECK" &&
              Boolean(staffUserId) &&
              tab.firstCheckedById === staffUserId ? (
              <button
                type="button"
                disabled
                title="Another staff operator or Super Admin must complete the 2nd check"
                className="min-h-[40px] px-4 rounded-xl bg-parchment border border-maroon/20 text-[#59464B] text-xs font-bold inline-flex items-center gap-1.5 opacity-75 cursor-not-allowed"
              >
                Awaiting 2nd Reviewer
              </button>
            ) : (
              <button
                type="submit"
                disabled={tab.saving || Boolean(tab.createdLink)}
                className="min-h-[40px] px-4 rounded-xl bg-maroon-deep text-ivory hover:bg-maroon text-xs font-bold transition-colors inline-flex items-center gap-1.5 disabled:opacity-55"
              >
                <Check className="w-4 h-4" aria-hidden="true" />
                {tab.saving
                  ? "Creating..."
                  : tab.createdLink
                    ? "Profile Created"
                    : tab.queueStatus === "SECOND_CHECK"
                      ? "Final Approve & Create"
                      : "Create Office Biodata & Link"}
              </button>
            )}
          </div>
        </div>
      </div>
    </form>
  );
}
