"use client";

import React, { useEffect, useState } from "react";
import { CheckCircle2, Copy, Download } from "lucide-react";
import { useToast } from "@/components/ToastProvider";
import { preparePortraitFileCandidate } from "@/lib/biodata-extract/index";
import type { ExtractedImageCandidate } from "@/lib/biodata-extract/types";
import {
  BiodataExtractorPanel,
  type BiodataExtractorDraftPayload,
} from "./BiodataExtractorPanel";
import {
  ExtendedIntakeFields,
  INITIAL_EXTENDED_FORM,
  type ExtendedIntakeFormState,
} from "./ExtendedIntakeFields";
import type { IntakeDraftPrefill } from "./studioTypes";

interface CreatedLink {
  userId?: string;
  firstName: string;
  mobile: string;
  memberCode: string;
  activationUrl: string;
}

export function StudioIntakeTab({ prefill }: { prefill?: IntakeDraftPrefill | null }) {
  const { toast } = useToast();
  const [singleForm, setSingleForm] = useState({
    firstName: "",
    lastName: "",
    gender: "bride" as "bride" | "groom",
    dob: "1998-06-15",
    mobile: "",
    communitySlug: "agarwal",
    ownGotra: "",
    citySlug: "new-delhi",
    heightCm: "",
    weightKg: "",
    educationDetail: "",
    occupationTitle: "",
    diet: "pure_veg",
  });
  const [extendedForm, setExtendedForm] = useState<ExtendedIntakeFormState>(INITIAL_EXTENDED_FORM);
  const [extendedOpen, setExtendedOpen] = useState(false);
  const [queuedPhotos, setQueuedPhotos] = useState<ExtractedImageCandidate[]>([]);

  const [csvText, setCsvText] = useState(
    "first_name,last_name,gender,dob,mobile,community_slug,own_gotra,city_slug,height_cm,education,occupation,diet\n"
  );
  const [duplicateNote, setDuplicateNote] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [createdLinks, setCreatedLinks] = useState<CreatedLink[]>([]);
  const [skippedRows, setSkippedRows] = useState<string[]>([]);

  useEffect(() => {
    if (!prefill) return;
    setSingleForm((prev) => ({
      ...prev,
      firstName: prefill.firstName ?? prev.firstName,
      lastName: prefill.lastName ?? prev.lastName,
      mobile: prefill.mobile ?? prev.mobile,
      citySlug: prefill.citySlug ? prefill.citySlug.toLowerCase().replace(/[^a-z0-9]+/g, "-") : prev.citySlug,
    }));
  }, [prefill]);

  const checkMobileDuplicate = async (mob: string) => {
    const digits = mob.replace(/\D/g, "").slice(-10);
    if (digits.length !== 10) {
      setDuplicateNote(null);
      return;
    }
    try {
      const res = await fetch(`/api/studio/members?q=${encodeURIComponent(digits)}&limit=5`, { cache: "no-store" });
      if (!res.ok) return;
      const j = (await res.json().catch(() => ({}))) as {
        members?: { firstName: string; lastName: string; memberCode: string }[];
      };
      const hit = j.members?.[0];
      if (hit) setDuplicateNote(`Duplicate Warning: ${hit.firstName} ${hit.lastName} (${hit.memberCode}) already uses this mobile.`);
      else setDuplicateNote("Mobile clear — no existing account found.");
    } catch {
      // ignore check error
    }
  };

  const handleExtractorPrefill = ({ parsed, selectedMobile, images, rawText, format }: BiodataExtractorDraftPayload) => {
    if (format === "CSV" && rawText.includes(",")) {
      setCsvText(rawText);
      toast.info("Loaded CSV file into bulk importer.");
      return;
    }

    const mobileToUse = selectedMobile || parsed.mobile;
    setSingleForm((prev) => ({
      ...prev,
      firstName: parsed.firstName || prev.firstName,
      lastName: parsed.lastName || prev.lastName,
      gender: parsed.gender,
      dob: parsed.dob || prev.dob,
      mobile: mobileToUse || prev.mobile,
      communitySlug: parsed.communitySlug || prev.communitySlug,
      ownGotra: parsed.ownGotra || prev.ownGotra,
      citySlug: parsed.citySlug || prev.citySlug,
      heightCm: parsed.heightCm || prev.heightCm,
      weightKg: parsed.weightKg || prev.weightKg,
      educationDetail: parsed.education || prev.educationDetail,
      occupationTitle: parsed.occupation || prev.occupationTitle,
      diet: parsed.diet || prev.diet,
    }));

    setExtendedForm({
      subCaste: parsed.subCaste,
      religion: parsed.religion || "hindu",
      maritalStatus: parsed.maritalStatus || "never_married",
      maternalGotra: parsed.maternalGotra,
      grandmotherGotra: parsed.grandmotherGotra,
      complexion: parsed.complexion,
      bloodGroup: parsed.bloodGroup,
      motherTongue: parsed.motherTongue || "hindi",
      stateSlug: parsed.stateSlug,
      nativeCity: parsed.nativeCity,
      countryCode: parsed.countryCode || "IN",
      nriResidencyStatus: parsed.nriResidencyStatus,
      ownHouse: Boolean(parsed.ownHouse),
      educationTier: parsed.educationTier,
      college: parsed.college,
      professionSector: parsed.professionSector,
      employerName: parsed.employerName,
      incomeBracketPersonal: parsed.incomeBracketPersonal,
      birthTime: parsed.birthTime,
      birthTimeUnknown: parsed.birthTimeUnknown,
      birthPlace: parsed.birthPlace,
      rashi: parsed.rashi,
      nakshatra: parsed.nakshatra,
      manglikStatus: parsed.manglikStatus || "dont_know",
      familyType: parsed.familyType,
      fatherOccupation: parsed.fatherOccupation,
      motherOccupation: parsed.motherOccupation,
      siblingsSummary: parsed.siblingsSummary,
      hobbiesText: parsed.hobbies.join(", "),
      bioShort: parsed.bioShort,
    });

    setQueuedPhotos(images);
    if (
      images.length > 0 ||
      parsed.maternalGotra ||
      parsed.maritalStatus !== "never_married" ||
      parsed.fatherOccupation ||
      parsed.birthTime ||
      parsed.incomeBracketPersonal
    ) {
      setExtendedOpen(true);
    }
    if (mobileToUse) void checkMobileDuplicate(mobileToUse);
    toast.success(`Loaded ${parsed.confidence.parsedFieldCount} fields${images.length ? ` + ${images.length} photo(s)` : ""} into Single Entry form.`);
  };

  const handleAddQueuedPhotos = async (files: FileList) => {
    const added: ExtractedImageCandidate[] = [];
    for (const file of Array.from(files).slice(0, 6)) {
      try {
        const cand = await preparePortraitFileCandidate(file, {
          sourceLabel: file.name,
          autoSelected: true,
          score: 90,
        });
        added.push(cand);
      } catch (err) {
        toast.error(err instanceof Error ? err.message : `Skipped ${file.name}`);
      }
    }
    if (added.length > 0) setQueuedPhotos((prev) => [...prev, ...added].slice(0, 8));
  };

  const handleSingleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch("/api/studio/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "single",
          row: {
            ...singleForm,
            heightCm: singleForm.heightCm ? Number(singleForm.heightCm) : undefined,
            weightKg: singleForm.weightKg ? Number(singleForm.weightKg) : undefined,
            subCaste: extendedForm.subCaste || undefined,
            religion: extendedForm.religion || undefined,
            maritalStatus: extendedForm.maritalStatus || undefined,
            maternalGotra: extendedForm.maternalGotra || undefined,
            grandmotherGotra: extendedForm.grandmotherGotra || undefined,
            complexion: extendedForm.complexion || undefined,
            bloodGroup: extendedForm.bloodGroup || undefined,
            motherTongue: extendedForm.motherTongue || undefined,
            stateSlug: extendedForm.stateSlug || undefined,
            nativeCity: extendedForm.nativeCity || undefined,
            countryCode: extendedForm.countryCode || undefined,
            nriResidencyStatus: extendedForm.nriResidencyStatus || undefined,
            ownHouse: extendedForm.ownHouse,
            educationTier: extendedForm.educationTier || undefined,
            college: extendedForm.college || undefined,
            professionSector: extendedForm.professionSector || undefined,
            employerName: extendedForm.employerName || undefined,
            incomeBracketPersonal: extendedForm.incomeBracketPersonal || undefined,
            birthTime: extendedForm.birthTime || undefined,
            birthTimeUnknown: extendedForm.birthTimeUnknown,
            birthPlace: extendedForm.birthPlace || undefined,
            rashi: extendedForm.rashi || undefined,
            nakshatra: extendedForm.nakshatra || undefined,
            manglikStatus: extendedForm.manglikStatus || undefined,
            familyType: extendedForm.familyType || undefined,
            fatherOccupation: extendedForm.fatherOccupation || undefined,
            motherOccupation: extendedForm.motherOccupation || undefined,
            siblingsSummary: extendedForm.siblingsSummary || undefined,
            hobbies: extendedForm.hobbiesText
              .split(/[,/]+/)
              .map((s) => s.trim())
              .filter((s) => s.length >= 2)
              .slice(0, 8),
            bioShort: extendedForm.bioShort || undefined,
          },
        }),
      });
      const j = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        importedCount?: number;
        createdLinks?: CreatedLink[];
        skipped?: string[];
        error?: string;
      };
      if (!res.ok) {
        if (j.skipped?.length) setSkippedRows(j.skipped);
        toast.error(j.error ?? "Failed to create office biodata.");
        return;
      }

      if (j.createdLinks?.length) {
        const created = j.createdLinks[0]!;
        let uploadedPhotos = 0;
        let photoErrors = 0;

        if (created.userId && queuedPhotos.length > 0) {
          for (let i = 0; i < queuedPhotos.length; i++) {
            const p = queuedPhotos[i]!;
            const fd = new FormData();
            fd.append("file", p.file);
            fd.append("visibility", "ALL_SIGNED_IN");
            fd.append("setPrimary", i === 0 ? "true" : "false");
            const photoRes = await fetch(`/api/studio/members/${created.userId}`, {
              method: "POST",
              body: fd,
            }).catch(() => null);
            if (photoRes?.ok) uploadedPhotos++;
            else photoErrors++;
          }
        }

        setCreatedLinks((prev) => [...j.createdLinks!, ...prev]);
        toast.success(
          `Created ${j.importedCount} Rohini biodata account${
            uploadedPhotos > 0 ? ` + uploaded ${uploadedPhotos} photo(s)` : ""
          } with 48h activation link.`
        );
        if (photoErrors > 0) {
          toast.error(`${photoErrors} photo(s) failed to upload — you can attach them via Member Inspector.`);
        }

        setSingleForm((prev) => ({
          ...prev,
          firstName: "",
          lastName: "",
          mobile: "",
          ownGotra: "",
          heightCm: "",
          weightKg: "",
          educationDetail: "",
          occupationTitle: "",
        }));
        setExtendedForm(INITIAL_EXTENDED_FORM);
        setQueuedPhotos([]);
        setDuplicateNote(null);
      } else if (j.skipped?.length) {
        setSkippedRows(j.skipped);
        toast.error(j.skipped[0] ?? "Row skipped.");
      }
    } catch {
      toast.error("Network error creating biodata.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleCsvImport = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch("/api/studio/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "csv", csvText }),
      });
      const j = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        importedCount?: number;
        createdLinks?: CreatedLink[];
        skipped?: string[];
        error?: string;
      };
      if (!res.ok) {
        if (j.skipped?.length) setSkippedRows(j.skipped);
        toast.error(j.error ?? "CSV import failed.");
        return;
      }
      setCreatedLinks((prev) => [...(j.createdLinks ?? []), ...prev]);
      setSkippedRows(j.skipped ?? []);
      toast.success(`Imported ${j.importedCount ?? 0} profiles (${j.skipped?.length ?? 0} skipped).`);
    } catch {
      toast.error("Network error running CSV import.");
    } finally {
      setSubmitting(false);
    }
  };

  const downloadCsvSample = () => {
    const sample =
      "first_name,last_name,gender,dob,mobile,community_slug,own_gotra,maternal_gotra,marital_status,city_slug,height_cm,education,occupation,income,diet\n" +
      "Ananya,Singhal,bride,1998-08-19,9811200011,agarwal,Singhal,Bansal,never_married,rohini,163,MBA IIM,Finance Manager,22 LPA,pure_veg\n";
    const blob = new Blob([sample], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "justshadi-biodata-template.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <BiodataExtractorPanel onSendToForm={handleExtractorPrefill} />

      <div className="grid lg:grid-cols-2 gap-6">
        {/* Single Office Biodata Form */}
        <form onSubmit={handleSingleCreate} className="bg-cream border border-maroon/15 rounded-2xl p-5 space-y-3 text-xs">
          <h3 className="font-serif text-lg font-bold text-maroon-deep">Single Rohini Office Entry</h3>
          {duplicateNote && (
            <div
              className={`p-2.5 rounded-xl border text-xs font-semibold ${
                duplicateNote.startsWith("Duplicate")
                  ? "bg-red-50 border-red-300 text-red-900"
                  : "bg-emerald-50 border-emerald-300 text-emerald-900"
              }`}
            >
              {duplicateNote}
            </div>
          )}

          <div className="grid sm:grid-cols-2 gap-3">
            <label className="space-y-1">
              <span className="font-semibold text-maroon-deep">First Name *</span>
              <input
                required
                placeholder="e.g. Ananya"
                value={singleForm.firstName}
                onChange={(e) => setSingleForm({ ...singleForm, firstName: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-maroon/20 bg-ivory text-base sm:text-sm"
              />
            </label>
            <label className="space-y-1">
              <span className="font-semibold text-maroon-deep">Last Name</span>
              <input
                placeholder="e.g. Singhal"
                value={singleForm.lastName}
                onChange={(e) => setSingleForm({ ...singleForm, lastName: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-maroon/20 bg-ivory text-base sm:text-sm"
              />
            </label>
            <label className="space-y-1">
              <span className="font-semibold text-maroon-deep">Gender *</span>
              <select
                aria-label="Gender"
                value={singleForm.gender}
                onChange={(e) => setSingleForm({ ...singleForm, gender: e.target.value as "bride" | "groom" })}
                className="w-full px-3 py-2 rounded-xl border border-maroon/20 bg-ivory text-base sm:text-sm"
              >
                <option value="bride">Bride (18+)</option>
                <option value="groom">Groom (21+)</option>
              </select>
            </label>
            <label className="space-y-1">
              <span className="font-semibold text-maroon-deep">Date of Birth *</span>
              <input
                required
                type="date"
                aria-label="Date of birth"
                value={singleForm.dob}
                onChange={(e) => setSingleForm({ ...singleForm, dob: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-maroon/20 bg-ivory text-base sm:text-sm tabular-nums"
              />
            </label>
            <label className="space-y-1">
              <span className="font-semibold text-maroon-deep">10-Digit Mobile *</span>
              <input
                required
                placeholder="e.g. 9811200011"
                value={singleForm.mobile}
                onChange={(e) => setSingleForm({ ...singleForm, mobile: e.target.value })}
                onBlur={(e) => void checkMobileDuplicate(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-maroon/20 bg-ivory text-base sm:text-sm tabular-nums"
              />
            </label>
            <label className="space-y-1">
              <span className="font-semibold text-maroon-deep">Community Slug</span>
              <input
                placeholder="e.g. agarwal"
                value={singleForm.communitySlug}
                onChange={(e) => setSingleForm({ ...singleForm, communitySlug: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-maroon/20 bg-ivory text-base sm:text-sm"
              />
            </label>
            <label className="space-y-1">
              <span className="font-semibold text-maroon-deep">Own Gotra</span>
              <input
                placeholder="e.g. Garg"
                value={singleForm.ownGotra}
                onChange={(e) => setSingleForm({ ...singleForm, ownGotra: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-maroon/20 bg-ivory text-base sm:text-sm"
              />
            </label>
            <label className="space-y-1">
              <span className="font-semibold text-maroon-deep">City Slug</span>
              <input
                placeholder="e.g. rohini"
                value={singleForm.citySlug}
                onChange={(e) => setSingleForm({ ...singleForm, citySlug: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-maroon/20 bg-ivory text-base sm:text-sm"
              />
            </label>
            <label className="space-y-1">
              <span className="font-semibold text-maroon-deep">Height (cm)</span>
              <input
                type="number"
                min={120}
                max={225}
                placeholder="e.g. 165"
                value={singleForm.heightCm}
                onChange={(e) => setSingleForm({ ...singleForm, heightCm: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-maroon/20 bg-ivory text-base sm:text-sm tabular-nums"
              />
            </label>
            <label className="space-y-1">
              <span className="font-semibold text-maroon-deep">Diet</span>
              <select
                aria-label="Diet"
                value={singleForm.diet}
                onChange={(e) => setSingleForm({ ...singleForm, diet: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-maroon/20 bg-ivory text-base sm:text-sm"
              >
                <option value="pure_veg">Pure Veg</option>
                <option value="jain">Jain</option>
                <option value="no_onion_garlic">No Onion / Garlic</option>
                <option value="eggetarian">Eggetarian</option>
                <option value="non_veg">Non-Veg</option>
              </select>
            </label>
            <label className="space-y-1">
              <span className="font-semibold text-maroon-deep">Education</span>
              <input
                placeholder="e.g. CA / B.Tech DTU"
                value={singleForm.educationDetail}
                onChange={(e) => setSingleForm({ ...singleForm, educationDetail: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-maroon/20 bg-ivory text-base sm:text-sm"
              />
            </label>
            <label className="space-y-1">
              <span className="font-semibold text-maroon-deep">Occupation</span>
              <input
                placeholder="e.g. Senior Manager"
                value={singleForm.occupationTitle}
                onChange={(e) => setSingleForm({ ...singleForm, occupationTitle: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-maroon/20 bg-ivory text-base sm:text-sm"
              />
            </label>
          </div>

          <ExtendedIntakeFields
            open={extendedOpen}
            onToggle={() => setExtendedOpen((v) => !v)}
            value={extendedForm}
            onChange={setExtendedForm}
            queuedPhotos={queuedPhotos}
            onRemovePhoto={(id) => setQueuedPhotos((prev) => prev.filter((p) => p.id !== id))}
            onAddPhotoFiles={(files) => void handleAddQueuedPhotos(files)}
          />

          <button
            type="submit"
            disabled={submitting}
            className="w-full min-h-[44px] rounded-full bg-maroon-deep text-ivory font-semibold text-xs hover:bg-maroon-deep/90 disabled:opacity-60"
          >
            {submitting ? "Creating..." : "Create Office Biodata & Generate 48h Activation Link"}
          </button>
        </form>

        {/* CSV Bulk Importer */}
        <form onSubmit={handleCsvImport} className="bg-cream border border-maroon/15 rounded-2xl p-5 space-y-3 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-serif text-lg font-bold text-maroon-deep">CSV Bulk Biodata Import (Up to 250 Rows)</h3>
            <button
              type="button"
              onClick={downloadCsvSample}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full border border-maroon/20 bg-ivory font-semibold text-maroon-deep"
            >
              <Download className="w-3.5 h-3.5" /> CSV Template
            </button>
          </div>
          <textarea
            rows={11}
            value={csvText}
            onChange={(e) => setCsvText(e.target.value)}
            aria-label="CSV biodata rows"
            className="w-full p-3 rounded-xl border border-maroon/20 bg-ivory font-mono text-xs"
          />
          <button
            type="submit"
            disabled={submitting}
            className="w-full min-h-[44px] rounded-full bg-maroon-deep text-ivory font-semibold text-xs hover:bg-maroon-deep/90 disabled:opacity-60"
          >
            {submitting ? "Importing..." : "Validate & Bulk Import CSV"}
          </button>
        </form>
      </div>

      {/* Created Activation Links */}
      {createdLinks.length > 0 && (
        <section className="bg-emerald-50 border border-emerald-300 rounded-2xl p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-serif text-base font-bold text-emerald-950 flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4" /> Generated 48-Hour Family Activation Links ({createdLinks.length})
            </h3>
            <button
              type="button"
              onClick={() => {
                const text = createdLinks.map((c) => `${c.firstName} (${c.memberCode}): ${c.activationUrl}`).join("\n");
                void navigator.clipboard.writeText(text).catch(() => {});
                toast.info("All activation links copied.");
              }}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-emerald-800 text-white text-xs font-semibold"
            >
              <Copy className="w-3.5 h-3.5" /> Copy All Links
            </button>
          </div>
          <div className="space-y-2 text-xs">
            {createdLinks.map((c, idx) => (
              <div key={`${c.memberCode}-${idx}`} className="p-2.5 rounded-xl bg-white border border-emerald-200 flex flex-wrap justify-between gap-2">
                <span className="font-semibold text-emerald-950">
                  {c.firstName} ({c.memberCode}) · {c.mobile}
                </span>
                <span className="font-mono text-[11px] break-all text-emerald-800 select-all">{c.activationUrl}</span>
              </div>
            ))}
          </div>
        </section>
      )}

      {skippedRows.length > 0 && (
        <div className="bg-amber-50 border border-amber-300 rounded-2xl p-4 text-xs text-amber-950 space-y-1">
          <div className="font-bold">Skipped Rows ({skippedRows.length})</div>
          {skippedRows.map((s, i) => (
            <div key={i}>• {s}</div>
          ))}
        </div>
      )}
    </div>
  );
}
