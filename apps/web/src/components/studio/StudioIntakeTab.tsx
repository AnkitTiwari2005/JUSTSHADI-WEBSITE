"use client";

import React, { useEffect, useState } from "react";
import { CheckCircle2, Copy, Download, FileText, Upload } from "lucide-react";
import { useToast } from "@/components/ToastProvider";
import type { IntakeDraftPrefill } from "./studioTypes";

interface CreatedLink {
  firstName: string;
  mobile: string;
  memberCode: string;
  activationUrl: string;
}

interface ParsedCandidate {
  firstName: string;
  lastName: string;
  gender: "bride" | "groom";
  dob: string;
  mobile: string;
  communitySlug: string;
  ownGotra: string;
  citySlug: string;
  educationDetail: string;
  occupationTitle: string;
}

function parseBiodataBlock(raw: string): ParsedCandidate {
  const clean = raw.replace(/\r/g, "\n");
  const pick = (patterns: RegExp[]): string => {
    for (const p of patterns) {
      const m = clean.match(p);
      if (m?.[1]) return m[1].trim();
    }
    return "";
  };

  const fullName = pick([/(?:full\s*name|name|candidate)\s*[:\-–]\s*([^\n,;]+)/i]);
  const parts = fullName.replace(/^(mr\.|ms\.|mrs\.|shri|dr\.)\s+/i, "").trim().split(/\s+/);
  const firstName = parts[0] || "";
  const lastName = parts.slice(1).join(" ") || "Family";

  const mobRaw = pick([/(?:mobile|phone|contact|whatsapp)\s*[:\-–]?\s*([+\d\-\s]{10,16})/i]) ||
    (clean.match(/\b([6-9][0-9]{9})\b/)?.[1] ?? "");
  const mobile = mobRaw.replace(/\D/g, "").slice(-10);

  let dob = "";
  const isoMatch = clean.match(/\b(19[5-9]\d|200[0-8])[-/.](0?[1-9]|1[0-2])[-/.](0?[1-9]|[12]\d|3[01])\b/);
  const dmyMatch = clean.match(/\b(0?[1-9]|[12]\d|3[01])[-/.](0?[1-9]|1[0-2])[-/.](19[5-9]\d|200[0-8])\b/);
  if (isoMatch) {
    dob = `${isoMatch[1]}-${isoMatch[2]!.padStart(2, "0")}-${isoMatch[3]!.padStart(2, "0")}`;
  } else if (dmyMatch) {
    dob = `${dmyMatch[3]}-${dmyMatch[2]!.padStart(2, "0")}-${dmyMatch[1]!.padStart(2, "0")}`;
  }

  const gRaw = pick([/(?:gender|sex)\s*[:\-–]\s*([^\n,;]+)/i]).toLowerCase();
  const gender: "bride" | "groom" =
    /\b(male|groom|boy|son)\b/i.test(gRaw) || /\bboy biodata\b/i.test(clean) ? "groom" : "bride";

  const communitySlug = pick([/(?:community|caste|religion)\s*[:\-–]\s*([^\n,;]+)/i]).toLowerCase().split(/\s+/)[0] || "agarwal";
  const ownGotra = pick([/(?:gotra|gotr)\s*[:\-–]\s*([^\n,;]+)/i]);
  const cityRaw = pick([/(?:city|location|residence|address)\s*[:\-–]\s*([^\n,;]+)/i]).toLowerCase();
  const citySlug = cityRaw ? cityRaw.replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") : "new-delhi";
  const educationDetail = pick([/(?:education|qualification|degree)\s*[:\-–]\s*([^\n]+)/i]).slice(0, 120);
  const occupationTitle = pick([/(?:occupation|profession|work|job|company)\s*[:\-–]\s*([^\n]+)/i]).slice(0, 120);

  return { firstName, lastName, gender, dob, mobile, communitySlug, ownGotra, citySlug, educationDetail, occupationTitle };
}

function extractReadableTextFromPdfBytes(buf: ArrayBuffer): string {
  const raw = new TextDecoder("latin1").decode(buf);
  const chunks: string[] = [];
  const tjMatches = raw.matchAll(/\(([^()\\]{2,180})\)\s*Tj/g);
  for (const m of tjMatches) chunks.push(m[1] ?? "");
  if (chunks.length > 3) return chunks.join("\n");
  return raw.replace(/[^\x20-\x7E\n]/g, " ").replace(/[ \t]{2,}/g, " ");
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
  const [csvText, setCsvText] = useState(
    "first_name,last_name,gender,dob,mobile,community_slug,own_gotra,city_slug,height_cm,education,occupation,diet\n"
  );
  const [smartRawText, setSmartRawText] = useState("");
  const [parsedDraft, setParsedDraft] = useState<ParsedCandidate | null>(null);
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
      const j = (await res.json().catch(() => ({}))) as { members?: { firstName: string; lastName: string; memberCode: string }[] };
      const hit = j.members?.[0];
      if (hit) setDuplicateNote(`Duplicate Warning: ${hit.firstName} ${hit.lastName} (${hit.memberCode}) already uses this mobile.`);
      else setDuplicateNote("Mobile clear — no existing account found.");
    } catch {
      // ignore check error
    }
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
        setCreatedLinks((prev) => [...j.createdLinks!, ...prev]);
        toast.success(`Created ${j.importedCount} Rohini biodata account with 48h activation link.`);
        setSingleForm((prev) => ({ ...prev, firstName: "", lastName: "", mobile: "", ownGotra: "", educationDetail: "", occupationTitle: "" }));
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

  const onSmartFileUpload = async (file: File) => {
    const ext = file.name.toLowerCase();
    if (ext.endsWith(".csv")) {
      const text = await file.text();
      setCsvText(text);
      toast.info("Loaded CSV file into bulk importer below.");
      return;
    }
    if (ext.endsWith(".txt")) {
      const text = await file.text();
      setSmartRawText(text);
      setParsedDraft(parseBiodataBlock(text));
      toast.info("Parsed TXT biodata fields — verify DOB and mobile before saving.");
      return;
    }
    if (ext.endsWith(".pdf")) {
      const buf = await file.arrayBuffer();
      const extracted = extractReadableTextFromPdfBytes(buf);
      setSmartRawText(extracted);
      setParsedDraft(parseBiodataBlock(extracted));
      toast.info("Extracted text from PDF — verify all fields carefully before importing.");
      return;
    }
    toast.error("Upload a .txt, .pdf, or .csv biodata file.");
  };

  const applyParsedToForm = () => {
    if (!parsedDraft) return;
    setSingleForm((prev) => ({
      ...prev,
      firstName: parsedDraft.firstName || prev.firstName,
      lastName: parsedDraft.lastName || prev.lastName,
      gender: parsedDraft.gender,
      dob: parsedDraft.dob || prev.dob,
      mobile: parsedDraft.mobile || prev.mobile,
      communitySlug: parsedDraft.communitySlug || prev.communitySlug,
      ownGotra: parsedDraft.ownGotra || prev.ownGotra,
      citySlug: parsedDraft.citySlug || prev.citySlug,
      educationDetail: parsedDraft.educationDetail || prev.educationDetail,
      occupationTitle: parsedDraft.occupationTitle || prev.occupationTitle,
    }));
    if (parsedDraft.mobile) void checkMobileDuplicate(parsedDraft.mobile);
    toast.success("Copied extracted biodata into Single Entry form.");
  };

  const downloadCsvSample = () => {
    const sample =
      "first_name,last_name,gender,dob,mobile,community_slug,own_gotra,city_slug,height_cm,education,occupation,diet\n" +
      "Ananya,Singhal,bride,1998-08-19,9811200011,agarwal,Singhal,rohini,163,MBA IIM,Finance Manager,pure_veg\n";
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
      {/* Smart WhatsApp / TXT / PDF Extractor */}
      <section className="bg-cream border border-maroon/15 rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#7A5612]">Browser Intake Assistant</p>
            <h2 className="font-serif text-lg sm:text-xl font-bold text-maroon-deep">
              Smart Biodata Extractor (.TXT / .PDF / WhatsApp Text)
            </h2>
          </div>
          <label className="inline-flex items-center gap-2 min-h-[40px] px-4 rounded-full bg-maroon-deep text-ivory text-xs font-semibold cursor-pointer">
            <Upload className="w-3.5 h-3.5" /> Upload Biodata File
            <input
              type="file"
              accept=".txt,.pdf,.csv"
              className="sr-only"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void onSmartFileUpload(f);
              }}
            />
          </label>
        </div>

        <div className="grid lg:grid-cols-2 gap-4 text-xs">
          <div className="space-y-2">
            <textarea aria-label={"Paste WhatsApp biodata text here...\nName: Aarav Goyal\nDOB: 14-05-1996\nMobile: 9811223344\nGotra: Goyal\nCity: Rohini\nEducation: B.Tech DTU"}
              rows={5}
              value={smartRawText}
              onChange={(e) => setSmartRawText(e.target.value)}
              placeholder={"Paste WhatsApp biodata text here...\nName: Aarav Goyal\nDOB: 14-05-1996\nMobile: 9811223344\nGotra: Goyal\nCity: Rohini\nEducation: B.Tech DTU"}
              className="w-full p-3 rounded-xl border border-maroon/20 bg-ivory text-base sm:text-xs font-mono"
            />
            <button
              type="button"
              onClick={() => setParsedDraft(parseBiodataBlock(smartRawText))}
              className="min-h-[38px] px-4 rounded-full bg-ivory border border-maroon/25 text-maroon-deep font-semibold hover:bg-parchment"
            >
              <FileText className="w-3.5 h-3.5 inline mr-1" /> Extract Fields from Text
            </button>
          </div>

          <div className="rounded-xl bg-ivory border border-maroon/12 p-4 space-y-2">
            <div className="font-bold text-maroon-deep">Preview Parsed Biodata</div>
            {parsedDraft ? (
              <>
                <div className="grid grid-cols-2 gap-2 text-[#4E3B41]">
                  <div>Name: <strong>{parsedDraft.firstName} {parsedDraft.lastName}</strong></div>
                  <div>Gender: <strong>{parsedDraft.gender}</strong></div>
                  <div>DOB: <strong>{parsedDraft.dob || "Verify"}</strong></div>
                  <div>Mobile: <strong>{parsedDraft.mobile || "Verify"}</strong></div>
                  <div>Gotra: <strong>{parsedDraft.ownGotra || "—"}</strong></div>
                  <div>City: <strong>{parsedDraft.citySlug}</strong></div>
                  <div className="col-span-2 truncate">Education: <strong>{parsedDraft.educationDetail || "—"}</strong></div>
                </div>
                <button
                  type="button"
                  onClick={applyParsedToForm}
                  className="mt-2 min-h-[38px] px-4 rounded-full bg-maroon-deep text-ivory font-semibold"
                >
                  Send to Single Biodata Form &rarr;
                </button>
              </>
            ) : (
              <p className="text-[#5A444B]">
                Paste text or upload a `.txt` / text `.pdf` biodata to extract candidate details cleanly before saving.
              </p>
            )}
          </div>
        </div>
      </section>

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
            rows={9}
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
