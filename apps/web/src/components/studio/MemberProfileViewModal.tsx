"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Briefcase,
  Check,
  Compass,
  Copy,
  Download,
  Edit3,
  FileText,
  Heart,
  ImagePlus,
  Loader2,
  Mail,
  MapPin,
  Phone,
  Printer,
  Save,
  Share2,
  ShieldCheck,
  Sparkles,
  Trash2,
  User,
  Users,
  X,
} from "lucide-react";
import { COMMUNITY_CANONICAL_MAP, COMMUNITY_OPTIONS as SHARED_COMMUNITY_OPTIONS, computeAgeFromDob } from "@justshadi/shared";
import { useToast } from "@/components/ToastProvider";
import { compressPhotoForUpload } from "@/lib/client-photo";
import { generateBiodataPdfBytes, getBiodataPdfFileName } from "@/lib/biodata-pdf";
import { shareFormattedSummary } from "@/lib/share-summary";
import { printBlackAndWhite } from "@/lib/print-ink";
import { formatIstDateTime, type StaffRole, type StudioMemberDetailResponse } from "./studioTypes";
import { SourceBiodataSidePane } from "./SourceBiodataSidePane";

interface MemberProfileViewModalProps {
  memberId: string | null;
  staffRole: StaffRole;
  onClose: () => void;
  onMemberChanged: () => void;
}

const COMMUNITY_OPTIONS = Array.from(
  new Set([...Object.values(COMMUNITY_CANONICAL_MAP), ...SHARED_COMMUNITY_OPTIONS.map((c) => c.slug)])
).sort();

function fmtHeight(cm: number | null | undefined): string {
  if (!cm || cm <= 0) return "—";
  const totalIn = Math.round(cm / 2.54);
  return `${Math.floor(totalIn / 12)}'${totalIn % 12}" (${cm} cm)`;
}

function fmtLabel(raw: string | null | undefined): string {
  if (!raw) return "—";
  return raw.replace(/[_-]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

function initialsOf(firstName: string, lastName: string): string {
  return `${firstName?.trim().charAt(0) ?? ""}${lastName?.trim().charAt(0) ?? ""}`.toUpperCase() || "JS";
}

function InfoRow({ label, value }: { label: string; value: string | null | undefined }) {
  const clean = value?.trim();
  return (
    <div className="flex items-start justify-between gap-4 py-1.5 border-b border-maroon/8 last:border-b-0 text-xs">
      <span className="text-[#542C3D] shrink-0">{label}</span>
      <span className="font-semibold text-maroon-deep text-right break-words">
        {clean && clean !== "—" ? clean : "—"}
      </span>
    </div>
  );
}

const EMPTY_FORM = {
  firstName: "",
  lastName: "",
  gender: "bride",
  dob: "",
  birthTime: "",
  birthPlace: "",
  communitySlug: "",
  subCaste: "",
  citySlug: "",
  ownGotra: "",
  maternalGotra: "",
  grandmotherGotra: "",
  heightCm: "",
  weightKg: "",
  educationDetail: "",
  college: "",
  occupationTitle: "",
  employerName: "",
  incomeBracketPersonal: "",
  diet: "",
  manglikStatus: "dont_know",
  maritalStatus: "",
  rashi: "",
  nakshatra: "",
  fatherOccupation: "",
  motherOccupation: "",
  siblingsSummary: "",
  bioShort: "",
  blueShieldVerified: false,
  officeBiodataVerified: false,
  isElite: false,
};

export function MemberProfileViewModal({
  memberId,
  staffRole,
  onClose,
  onMemberChanged,
}: MemberProfileViewModalProps) {
  const { toast } = useToast();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [loading, setLoading] = useState(false);
  const [detail, setDetail] = useState<StudioMemberDetailResponse | null>(null);
  const [activePhotoIdx, setActivePhotoIdx] = useState(0);
  const [brokenUrls, setBrokenUrls] = useState<Record<string, boolean>>({});
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [showSourcePane, setShowSourcePane] = useState(true);
  const [mobilePane, setMobilePane] = useState<"profile" | "source">("profile");

  const canManageSensitive = staffRole === "SUPER_ADMIN" || staffRole === "RM";

  const populateForm = (data: StudioMemberDetailResponse) => {
    const p = data.profile;
    if (!p) return;
    setForm({
      firstName: p.firstName ?? "",
      lastName: p.lastName ?? "",
      gender: p.gender ?? "bride",
      dob: p.dob ?? "",
      birthTime: p.birthTime ?? "",
      birthPlace: p.birthPlace ?? "",
      communitySlug: p.communitySlug ?? "",
      subCaste: p.subCaste ?? "",
      citySlug: p.citySlug ?? "",
      ownGotra: p.ownGotra ?? "",
      maternalGotra: p.maternalGotra ?? "",
      grandmotherGotra: p.grandmotherGotra ?? "",
      heightCm: p.heightCm ? String(p.heightCm) : "",
      weightKg: p.weightKg ? String(p.weightKg) : "",
      educationDetail: p.educationDetail ?? "",
      college: p.college ?? "",
      occupationTitle: p.occupationTitle ?? "",
      employerName: p.employerName ?? "",
      incomeBracketPersonal: p.incomeBracketPersonal ?? "",
      diet: p.diet ?? "",
      manglikStatus: p.manglikStatus ?? "dont_know",
      maritalStatus: p.maritalStatus ?? "",
      rashi: p.rashi ?? "",
      nakshatra: p.nakshatra ?? "",
      fatherOccupation: p.fatherOccupation ?? "",
      motherOccupation: p.motherOccupation ?? "",
      siblingsSummary: p.siblingsSummary ?? "",
      bioShort: p.bioShort ?? "",
      blueShieldVerified: Boolean(p.blueShieldVerified),
      officeBiodataVerified: Boolean(p.officeBiodataVerified),
      isElite: Boolean(p.isElite),
    });
  };

  const loadDetail = useCallback(async (id: string) => {
    setLoading(true);
    setActivePhotoIdx(0);
    setBrokenUrls({});
    setCopied(false);
    try {
      const res = await fetch(`/api/studio/members/${id}`, { cache: "no-store" });
      const data = (await res.json().catch(() => ({}))) as StudioMemberDetailResponse;
      if (!res.ok || !data.ok) {
        toast.error(data.error ?? "Unable to load member profile.");
        setDetail(null);
        return;
      }
      setDetail(data);
      populateForm(data);
    } catch {
      toast.error("Network error loading profile.");
      setDetail(null);
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    const el = dialogRef.current;
    if (!el) return;
    if (memberId) {
      setEditing(false);
      setShowSourcePane(true);
      setMobilePane("profile");
      if (!el.open && typeof el.showModal === "function") el.showModal();
      void loadDetail(memberId);
    } else {
      if (el.open) el.close();
      setDetail(null);
      setEditing(false);
      setLightboxUrl(null);
    }
  }, [memberId, loadDetail]);

  const photos = useMemo(
    () => (detail?.media ?? []).filter((m) => m.mediaType === "PHOTO"),
    [detail?.media]
  );
  const bioDocs = useMemo(
    () => (detail?.media ?? []).filter((m) => m.mediaType === "BIODATA_DOC"),
    [detail?.media]
  );
  const queueDocs = useMemo(
    () => (detail?.sourceBiodatas ?? []).filter((d) => d.rawText?.trim() || d.filename),
    [detail?.sourceBiodatas]
  );
  const textNotes = useMemo(
    () => (detail?.notes ?? []).filter((n) => n.category === "BIODATA_SOURCE" && n.note.trim()),
    [detail?.notes]
  );
  const hasSourceBiodata = bioDocs.length > 0 || queueDocs.length > 0 || textNotes.length > 0;
  const activePhoto = photos[activePhotoIdx] ?? photos[0] ?? null;
  const activePhotoOk = Boolean(activePhoto && !brokenUrls[activePhoto.previewUrl]);
  const p = detail?.profile ?? null;
  const splitActive = !loading && Boolean(detail && p) && hasSourceBiodata && showSourcePane;
  const age = p?.dob ? computeAgeFromDob(p.dob) : null;
  const fullName = p ? `${p.firstName} ${p.lastName}`.trim() : detail?.user.memberCode ?? "Member Profile";

  const buildWhatsAppSummary = () => {
    if (!detail || !p) return "";
    return [
      `*JustShadi Verified Profile · ${detail.user.memberCode}*`,
      `${p.gender === "bride" ? "Bride" : "Groom"}${age ? ` · ${age} yrs` : ""}${p.heightCm ? ` · ${fmtHeight(p.heightCm)}` : ""}`,
      `Community: ${fmtLabel(p.communitySlug)}${p.ownGotra ? ` (Gotra: ${p.ownGotra})` : ""}`,
      `City: ${fmtLabel(p.citySlug)}${p.nativeCity ? ` (Native: ${p.nativeCity})` : ""}`,
      p.educationDetail ? `Education: ${p.educationDetail}${p.college ? ` (${p.college})` : ""}` : "",
      p.occupationTitle ? `Career: ${p.occupationTitle}${p.incomeBracketPersonal ? ` · ${p.incomeBracketPersonal}` : ""}` : "",
      p.manglikStatus ? `Manglik: ${fmtLabel(p.manglikStatus)}` : "",
      p.diet ? `Diet: ${fmtLabel(p.diet)}` : "",
      `Contact via JustShadi Rohini Desk: 011-41424098`,
    ]
      .filter(Boolean)
      .join("\n");
  };

  const copyWhatsAppSummary = async () => {
    const text = buildWhatsAppSummary();
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      toast.success("Privacy-safe WhatsApp summary copied.");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Could not copy summary.");
    }
  };

  const uploadPhotos = async (files: FileList | File[]) => {
    if (!memberId || !canManageSensitive) return;
    const list = Array.from(files);
    if (list.length === 0) return;
    const room = Math.max(0, 8 - photos.length);
    if (room <= 0) {
      toast.info("Maximum 8 portraits already attached. Remove one first.");
      return;
    }
    setUploadingPhoto(true);
    let okCount = 0;
    let firstErr = "";
    try {
      for (let i = 0; i < Math.min(list.length, room); i++) {
        let uploadFile = list[i]!;
        try {
          const prepared = await compressPhotoForUpload(uploadFile, { maxSide: 1400, targetBytes: 2.2 * 1024 * 1024 });
          uploadFile = prepared.file;
        } catch {}
        const fd = new FormData();
        fd.append("file", uploadFile);
        fd.append("setPrimary", photos.length === 0 && i === 0 ? "true" : "false");
        const res = await fetch(`/api/studio/members/${memberId}`, { method: "POST", body: fd });
        const j = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
        if (res.ok) okCount++;
        else if (!firstErr) firstErr = j.error ?? "Photo upload failed.";
      }
      if (okCount > 0) {
        toast.success(okCount === 1 ? "Photo uploaded, watermarked & saved." : `${okCount} photos uploaded & saved.`);
        await loadDetail(memberId);
        onMemberChanged();
      }
      if (firstErr) toast.error(firstErr);
    } catch {
      toast.error("Network error uploading photo.");
    } finally {
      setUploadingPhoto(false);
    }
  };

  const setPrimaryPhoto = async (mediaId: string) => {
    if (!memberId) return;
    const res = await fetch(`/api/studio/members/${memberId}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "set_primary_photo", mediaId }),
    });
    if (res.ok) {
      toast.success("Primary portrait updated.");
      await loadDetail(memberId);
      onMemberChanged();
    } else {
      const j = (await res.json().catch(() => ({}))) as { error?: string };
      toast.error(j.error ?? "Could not set primary photo.");
    }
  };

  const removePhoto = async (mediaId: string) => {
    if (!memberId || !canManageSensitive) return;
    const res = await fetch(`/api/studio/members/${memberId}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "remove_member_photo", mediaId }),
    });
    if (res.ok) {
      toast.success("Portrait removed.");
      await loadDetail(memberId);
      onMemberChanged();
    } else {
      const j = (await res.json().catch(() => ({}))) as { error?: string };
      toast.error(j.error ?? "Could not remove photo.");
    }
  };

  const downloadPdf = async (ink: "colour" | "bw" = "colour") => {
    if (!detail || !p || downloading) return;
    setDownloading(true);
    try {
      const pdfBytes = await generateBiodataPdfBytes(
        detail,
        activePhotoOk && activePhoto ? activePhoto.previewUrl : null,
        { ink }
      );
      const copy = new Uint8Array(pdfBytes.byteLength);
      copy.set(pdfBytes);
      const blob = new Blob([copy], { type: "application/pdf" });
      const url = URL.createObjectURL(blob);
      const baseName = getBiodataPdfFileName(detail.user.memberCode, fullName);
      const fileName = ink === "bw" ? baseName.replace(/\.pdf$/, "-black-and-white.pdf") : baseName;
      const a = document.createElement("a");
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1500);
      toast.success(`Downloaded ${fileName}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not generate PDF.");
    } finally {
      setDownloading(false);
    }
  };

  const shareProfile = async () => {
    if (!detail || !p) return;
    const text = buildWhatsAppSummary();
    // Try sharing the actual formatted PDF file directly on supported browsers/phones (WhatsApp/Mail/etc.)
    if (typeof navigator !== "undefined" && typeof navigator.share === "function" && typeof navigator.canShare === "function") {
      try {
        const pdfBytes = await generateBiodataPdfBytes(
          detail,
          activePhotoOk && activePhoto ? activePhoto.previewUrl : null
        );
        const copy = new Uint8Array(pdfBytes.byteLength);
        copy.set(pdfBytes);
        const pdfFile = new File([copy], getBiodataPdfFileName(detail.user.memberCode, fullName), {
          type: "application/pdf",
        });
        if (navigator.canShare({ files: [pdfFile] })) {
          await navigator.share({
            title: `JustShadi Biodata — ${fullName}`,
            text,
            files: [pdfFile],
          });
          return;
        }
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") return;
      }
    }
    const outcome = await shareFormattedSummary({
      title: `JustShadi Profile — ${detail.user.memberCode}`,
      text,
    });
    if (outcome === "copied") {
      toast.success("Profile summary copied — ready to share!");
    } else if (outcome === "failed") {
      toast.error("Could not share profile.");
    }
  };

  const saveEdits = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!memberId || !detail || saving) return;
    setSaving(true);
    try {
      const payload: Record<string, unknown> = {
        firstName: form.firstName,
        lastName: form.lastName,
        birthTime: form.birthTime,
        birthPlace: form.birthPlace,
        communitySlug: form.communitySlug,
        subCaste: form.subCaste,
        citySlug: form.citySlug,
        ownGotra: form.ownGotra,
        maternalGotra: form.maternalGotra,
        grandmotherGotra: form.grandmotherGotra,
        heightCm: form.heightCm ? Number(form.heightCm) : undefined,
        weightKg: form.weightKg ? Number(form.weightKg) : undefined,
        educationDetail: form.educationDetail,
        college: form.college,
        occupationTitle: form.occupationTitle,
        employerName: form.employerName,
        incomeBracketPersonal: form.incomeBracketPersonal,
        diet: form.diet,
        manglikStatus: form.manglikStatus,
        maritalStatus: form.maritalStatus,
        rashi: form.rashi,
        nakshatra: form.nakshatra,
        fatherOccupation: form.fatherOccupation,
        motherOccupation: form.motherOccupation,
        siblingsSummary: form.siblingsSummary,
        bioShort: form.bioShort,
      };
      if (canManageSensitive) {
        payload.gender = form.gender;
        payload.dob = form.dob;
        payload.blueShieldVerified = form.blueShieldVerified;
        payload.officeBiodataVerified = form.officeBiodataVerified;
        payload.isElite = form.isElite;
      }

      const res = await fetch(`/api/studio/members/${memberId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const j = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!res.ok || !j.ok) {
        toast.error(j.error ?? "Could not save profile changes.");
        return;
      }
      toast.success("Profile updated successfully.");
      await loadDetail(memberId);
      setEditing(false);
      onMemberChanged();
    } catch {
      toast.error("Network error saving changes.");
    } finally {
      setSaving(false);
    }
  };

  if (!memberId) return null;

  const inputCls =
    "w-full min-h-[38px] px-3 py-1.5 rounded-xl border border-maroon/20 bg-ivory text-sm text-ink focus:outline-none focus:ring-2 focus:ring-gold/50";

  return (
    <>
      <dialog
        ref={dialogRef}
        aria-labelledby="view-profile-title"
        onCancel={(e) => {
          e.preventDefault();
          if (saving) return;
          if (editing) {
            if (detail) populateForm(detail);
            setEditing(false);
          } else {
            onClose();
          }
        }}
        onClick={(e) => {
          if (e.target === dialogRef.current && !saving) onClose();
        }}
        className={`js-profile-print m-auto max-h-[92vh] rounded-3xl border border-gold/45 bg-[#FFF9F6] p-0 text-ink shadow-2xl overflow-hidden backdrop:bg-[#1E050C]/70 backdrop:backdrop-blur-sm transition-[width] duration-200 print:w-full print:max-w-none print:max-h-none print:rounded-none print:border-0 print:shadow-none print:bg-white ${
          splitActive ? "w-[min(97vw,86rem)] lg:h-[92vh]" : "w-[min(96vw,58rem)]"
        }`}
      >
        <div className="flex flex-col max-h-[92vh] lg:h-full print:block print:h-auto print:max-h-none print:overflow-visible">
          {/* Top Action Bar */}
          <div className="relative shrink-0 z-20 px-5 sm:px-7 py-3 bg-[#480622] text-[#FFF9F6] border-b border-[#EE9D0C]/30 flex flex-wrap items-center justify-between gap-2 print:hidden">
            <div className="flex items-center gap-2 text-xs max-sm:pr-11">
              <span className="font-mono font-bold text-[#F5C672]">{detail?.user.memberCode ?? "Loading..."}</span>
              {editing ? (
                <span className="px-2 py-0.5 rounded-full bg-amber-400/20 text-amber-100 border border-amber-300/40 text-[10px] font-bold">
                  EDITING
                </span>
              ) : (
                <>
                  {detail?.user.accountStatus && (
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        detail.user.accountStatus === "ACTIVE"
                          ? "bg-emerald-500/20 text-emerald-100 border border-emerald-400/35"
                          : "bg-red-500/20 text-red-100 border border-red-400/35"
                      }`}
                    >
                      {detail.user.accountStatus}
                    </span>
                  )}
                  {detail?.subscriptions[0]?.planCode && (
                    <span className="px-2 py-0.5 rounded-full bg-[#EE9D0C]/20 text-[#F5C672] border border-[#EE9D0C]/35 text-[10px] font-bold">
                      {detail.subscriptions[0].planCode}
                    </span>
                  )}
                </>
              )}
            </div>

            {/* On phones the actions are one swipeable row, so they do not push the profile off the screen. */}
            <div className="flex flex-wrap items-center gap-2 max-sm:w-full max-sm:flex-nowrap max-sm:overflow-x-auto max-sm:pb-1 max-sm:[&>*]:shrink-0 max-sm:[&>*]:whitespace-nowrap">
              {!loading && p && hasSourceBiodata && (
                <button
                  type="button"
                  onClick={() => setShowSourcePane((v) => !v)}
                  aria-pressed={showSourcePane}
                  className={`inline-flex items-center gap-1.5 min-h-[34px] px-3 rounded-full text-[11px] font-semibold border transition-colors ${
                    showSourcePane
                      ? "bg-[#EE9D0C]/20 border-[#EE9D0C]/60 text-[#F5C672] hover:bg-[#EE9D0C]/30"
                      : "bg-white/10 border-white/15 text-[#FFF9F6] hover:bg-white/20"
                  }`}
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>{showSourcePane ? "Hide Biodata Doc" : "Show Biodata Doc"}</span>
                </button>
              )}
              {editing ? (
                <>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => {
                      if (detail) populateForm(detail);
                      setEditing(false);
                    }}
                    className="inline-flex items-center gap-1.5 min-h-[34px] px-3.5 rounded-full bg-white/10 hover:bg-white/20 text-[11px] font-semibold border border-white/15 disabled:opacity-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void saveEdits()}
                    className="inline-flex items-center gap-1.5 min-h-[34px] px-4 rounded-full bg-[#EE9D0C] hover:bg-[#D4A446] text-[#480622] text-[11px] font-bold disabled:opacity-50"
                  >
                    {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                    <span>{saving ? "Saving..." : "Save Changes"}</span>
                  </button>
                </>
              ) : (
                <>
                  {p && (
                    <>
                      <button
                        type="button"
                        onClick={() => void copyWhatsAppSummary()}
                        className="inline-flex items-center gap-1.5 min-h-[34px] px-3 rounded-full bg-white/10 hover:bg-white/20 text-[11px] font-semibold border border-white/15"
                      >
                        {copied ? <Check className="w-3.5 h-3.5 text-emerald-300" /> : <Copy className="w-3.5 h-3.5" />}
                        <span>{copied ? "Copied" : "Copy"}</span>
                      </button>
                      <button
                        type="button"
                        disabled={downloading}
                        onClick={() => void downloadPdf()}
                        className="inline-flex items-center gap-1.5 min-h-[34px] px-3 rounded-full bg-white/10 hover:bg-white/20 text-[11px] font-semibold border border-white/15 disabled:opacity-50"
                      >
                        {downloading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
                        <span>{downloading ? "Building PDF..." : "Download PDF"}</span>
                      </button>
                      <button
                        type="button"
                        disabled={downloading}
                        onClick={() => void downloadPdf("bw")}
                        className="inline-flex items-center gap-1.5 min-h-[34px] px-3 rounded-full bg-white/10 hover:bg-white/20 text-[11px] font-semibold border border-white/15 disabled:opacity-50"
                      >
                        <Download className="w-3.5 h-3.5" /> B&amp;W PDF
                      </button>
                      <button
                        type="button"
                        onClick={() => void shareProfile()}
                        className="inline-flex items-center gap-1.5 min-h-[34px] px-3 rounded-full bg-white/10 hover:bg-white/20 text-[11px] font-semibold border border-white/15"
                      >
                        <Share2 className="w-3.5 h-3.5" /> Share
                      </button>
                      <button
                        type="button"
                        onClick={() => window.print()}
                        className="inline-flex items-center gap-1.5 min-h-[34px] px-3 rounded-full bg-white/10 hover:bg-white/20 text-[11px] font-semibold border border-white/15"
                      >
                        <Printer className="w-3.5 h-3.5" /> Print
                      </button>
                      <button
                        type="button"
                        onClick={printBlackAndWhite}
                        className="inline-flex items-center gap-1.5 min-h-[34px] px-3 rounded-full bg-white/10 hover:bg-white/20 text-[11px] font-semibold border border-white/15"
                      >
                        <Printer className="w-3.5 h-3.5" /> B&amp;W Print
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      if (detail) populateForm(detail);
                      setEditing(true);
                    }}
                    className="inline-flex items-center gap-1.5 min-h-[34px] px-3.5 rounded-full bg-[#EE9D0C] hover:bg-[#D4A446] text-[#480622] text-[11px] font-bold"
                  >
                    <Edit3 className="w-3.5 h-3.5" /> Edit Profile
                  </button>
                </>
              )}
              <button
                type="button"
                disabled={saving}
                onClick={onClose}
                aria-label="Close profile preview"
                className="max-sm:absolute max-sm:right-3 max-sm:top-2 min-h-[34px] min-w-[34px] rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center disabled:opacity-50"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {splitActive && (
            <div className="lg:hidden px-4 py-2 bg-[#F3E9D8] border-b border-maroon/12 flex items-center gap-2 shrink-0 print:hidden">
              <button
                type="button"
                onClick={() => setMobilePane("profile")}
                className={`flex-1 min-h-[36px] rounded-xl text-xs font-bold transition-colors ${
                  mobilePane === "profile"
                    ? "bg-maroon-deep text-ivory shadow-xs"
                    : "bg-cream text-maroon-deep border border-maroon/15"
                }`}
              >
                {editing ? "Edit Profile" : "Profile Details"}
              </button>
              <button
                type="button"
                onClick={() => setMobilePane("source")}
                className={`flex-1 min-h-[36px] rounded-xl text-xs font-bold transition-colors ${
                  mobilePane === "source"
                    ? "bg-maroon-deep text-ivory shadow-xs"
                    : "bg-cream text-maroon-deep border border-maroon/15"
                }`}
              >
                Uploaded Biodata
              </button>
            </div>
          )}

          {loading ? (
            <div className="flex-1 min-h-0 overflow-y-auto p-8 space-y-4">
              <div className="h-44 rounded-2xl bg-maroon/8 animate-pulse" />
              <div className="grid sm:grid-cols-2 gap-4">
                <div className="h-40 rounded-2xl bg-maroon/8 animate-pulse" />
                <div className="h-40 rounded-2xl bg-maroon/8 animate-pulse" />
              </div>
            </div>
          ) : !detail || !p ? (
            <div className="flex-1 min-h-0 overflow-y-auto p-10 text-center text-sm text-[#542C3D]">
              Could not load this member&apos;s profile details.
            </div>
          ) : (
            <div
              className={
                splitActive
                  ? "flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-[minmax(380px,45%)_minmax(0,1fr)] overflow-hidden print:block print:overflow-visible"
                  : "flex-1 min-h-0 overflow-y-auto print:overflow-visible"
              }
            >
              {splitActive && (
                <SourceBiodataSidePane
                  bioDocs={bioDocs}
                  queueDocs={queueDocs}
                  textNotes={textNotes}
                  onEnlarge={(url) => setLightboxUrl(url)}
                  className={`${
                    mobilePane === "source" ? "flex" : "hidden lg:flex"
                  } min-h-0 h-full lg:border-r lg:border-maroon/15 print:hidden`}
                />
              )}

              <div
                className={
                  splitActive
                    ? `${
                        mobilePane === "profile" ? "block" : "hidden lg:block"
                      } min-h-0 h-full overflow-y-auto print:block print:h-auto print:overflow-visible`
                    : ""
                }
              >
                {editing ? (
            /* INLINE EDIT MODE RIGHT INSIDE THE SAME MODAL */
            <form onSubmit={saveEdits} className="p-5 sm:p-7 space-y-5 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-maroon/12">
                <div>
                  <h2 id="view-profile-title" className="font-serif text-2xl font-bold text-maroon-deep">
                    Edit Profile · {fullName}
                  </h2>
                  <p className="text-xs text-[#542C3D]">
                    All edits save straight to {detail.user.memberCode} and reflect immediately across the directory.
                  </p>
                </div>
              </div>

              <div className="bg-cream border border-maroon/15 rounded-2xl p-4 sm:p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-serif text-base font-bold text-maroon-deep">Member Portraits ({photos.length} / 8)</h3>
                    <p className="text-[11px] text-[#542C3D]">Add gallery portraits, switch primary cover, or remove old photos.</p>
                  </div>
                  {canManageSensitive && photos.length < 8 && (
                    <label className="inline-flex items-center gap-1.5 min-h-[36px] px-3.5 rounded-full bg-maroon-deep text-ivory text-[11px] font-semibold cursor-pointer hover:bg-maroon transition-colors">
                      {uploadingPhoto ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ImagePlus className="w-3.5 h-3.5" />}
                      <span>{uploadingPhoto ? "Uploading..." : "Add Photo(s)"}</span>
                      <input
                        type="file"
                        multiple
                        accept="image/jpeg,image/png,image/webp"
                        disabled={uploadingPhoto}
                        className="sr-only"
                        onChange={(e) => {
                          const picked = e.target.files ? Array.from(e.target.files) : [];
                          e.target.value = "";
                          if (picked.length > 0) void uploadPhotos(picked);
                        }}
                      />
                    </label>
                  )}
                </div>
                {photos.length > 0 && (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    {photos.map((ph) => (
                      <div key={ph.id} className="rounded-xl border border-maroon/15 bg-ivory overflow-hidden flex flex-col">
                        <img src={ph.previewUrl} alt={fullName} className="aspect-[4/3] w-full object-cover object-top" />
                        <div className="p-2 flex flex-wrap items-center justify-between gap-1 text-[10.5px]">
                          {ph.isPrimary ? (
                            <span className="font-bold text-maroon">Primary</span>
                          ) : (
                            <button type="button" onClick={() => void setPrimaryPhoto(ph.id)} className="font-semibold text-maroon-deep underline">
                              Make Primary
                            </button>
                          )}
                          {canManageSensitive && (
                            <button type="button" onClick={() => void removePhoto(ph.id)} className="text-rose-700 hover:text-rose-900 font-semibold inline-flex items-center gap-0.5">
                              <Trash2 className="w-3 h-3" /> Del
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="bg-cream border border-maroon/15 rounded-2xl p-4 sm:p-5 space-y-4">
                <h3 className="font-serif text-base font-bold text-maroon-deep">Identity &amp; Birth Details</h3>
                <div className="grid sm:grid-cols-2 gap-3">
                  <label className="space-y-1">
                    <span className="font-semibold text-maroon-deep">First Name</span>
                    <input value={form.firstName} onChange={(e) => setForm({ ...form, firstName: e.target.value })} className={inputCls} />
                  </label>
                  <label className="space-y-1">
                    <span className="font-semibold text-maroon-deep">Last Name</span>
                    <input value={form.lastName} onChange={(e) => setForm({ ...form, lastName: e.target.value })} className={inputCls} />
                  </label>
                  <label className="space-y-1">
                    <span className="font-semibold text-maroon-deep">Gender</span>
                    <select
                      disabled={!canManageSensitive}
                      value={form.gender}
                      onChange={(e) => setForm({ ...form, gender: e.target.value })}
                      className={`${inputCls} disabled:opacity-60`}
                    >
                      <option value="bride">Bride</option>
                      <option value="groom">Groom</option>
                    </select>
                  </label>
                  <label className="space-y-1">
                    <span className="font-semibold text-maroon-deep">Date of Birth</span>
                    <input
                      type="date"
                      disabled={!canManageSensitive}
                      value={form.dob}
                      onChange={(e) => setForm({ ...form, dob: e.target.value })}
                      className={`${inputCls} tabular-nums disabled:opacity-60`}
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="font-semibold text-maroon-deep">Birth Time (HH:MM)</span>
                    <input
                      value={form.birthTime}
                      placeholder="e.g. 10:22"
                      onChange={(e) => setForm({ ...form, birthTime: e.target.value })}
                      className={`${inputCls} tabular-nums`}
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="font-semibold text-maroon-deep">Birth Place</span>
                    <input
                      value={form.birthPlace}
                      placeholder="e.g. New Delhi"
                      onChange={(e) => setForm({ ...form, birthPlace: e.target.value })}
                      className={inputCls}
                    />
                  </label>
                </div>
              </div>

              <div className="bg-cream border border-maroon/15 rounded-2xl p-4 sm:p-5 space-y-4">
                <h3 className="font-serif text-base font-bold text-maroon-deep">Community, Gotra &amp; Kundli</h3>
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  <label className="space-y-1">
                    <span className="font-semibold text-maroon-deep">Community</span>
                    <input
                      list="vp-communities"
                      value={form.communitySlug}
                      onChange={(e) => setForm({ ...form, communitySlug: e.target.value })}
                      className={inputCls}
                    />
                    <datalist id="vp-communities">
                      {COMMUNITY_OPTIONS.map((c) => (
                        <option key={c} value={c} />
                      ))}
                    </datalist>
                  </label>
                  <label className="space-y-1">
                    <span className="font-semibold text-maroon-deep">Sub-Caste</span>
                    <input value={form.subCaste} onChange={(e) => setForm({ ...form, subCaste: e.target.value })} className={inputCls} />
                  </label>
                  <label className="space-y-1">
                    <span className="font-semibold text-maroon-deep">Living City</span>
                    <input value={form.citySlug} onChange={(e) => setForm({ ...form, citySlug: e.target.value })} className={inputCls} />
                  </label>
                  <label className="space-y-1">
                    <span className="font-semibold text-maroon-deep">Own Gotra</span>
                    <input value={form.ownGotra} onChange={(e) => setForm({ ...form, ownGotra: e.target.value })} className={inputCls} />
                  </label>
                  <label className="space-y-1">
                    <span className="font-semibold text-maroon-deep">Maternal Gotra</span>
                    <input value={form.maternalGotra} onChange={(e) => setForm({ ...form, maternalGotra: e.target.value })} className={inputCls} />
                  </label>
                  <label className="space-y-1">
                    <span className="font-semibold text-maroon-deep">Grandmother Gotra</span>
                    <input value={form.grandmotherGotra} onChange={(e) => setForm({ ...form, grandmotherGotra: e.target.value })} className={inputCls} />
                  </label>
                  <label className="space-y-1">
                    <span className="font-semibold text-maroon-deep">Rashi</span>
                    <input value={form.rashi} onChange={(e) => setForm({ ...form, rashi: e.target.value })} className={inputCls} />
                  </label>
                  <label className="space-y-1">
                    <span className="font-semibold text-maroon-deep">Nakshatra</span>
                    <input value={form.nakshatra} onChange={(e) => setForm({ ...form, nakshatra: e.target.value })} className={inputCls} />
                  </label>
                  <label className="space-y-1">
                    <span className="font-semibold text-maroon-deep">Manglik Status</span>
                    <select value={form.manglikStatus} onChange={(e) => setForm({ ...form, manglikStatus: e.target.value })} className={inputCls}>
                      <option value="dont_know">Don&apos;t Know</option>
                      <option value="non_manglik">Non-Manglik</option>
                      <option value="manglik">Manglik</option>
                      <option value="anshik_manglik">Anshik Manglik</option>
                    </select>
                  </label>
                </div>
              </div>

              <div className="bg-cream border border-maroon/15 rounded-2xl p-4 sm:p-5 space-y-4">
                <h3 className="font-serif text-base font-bold text-maroon-deep">Physical, Lifestyle &amp; Career</h3>
                <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <label className="space-y-1">
                    <span className="font-semibold text-maroon-deep">Height (cm)</span>
                    <input type="number" min={120} max={225} value={form.heightCm} onChange={(e) => setForm({ ...form, heightCm: e.target.value })} className={`${inputCls} tabular-nums`} />
                  </label>
                  <label className="space-y-1">
                    <span className="font-semibold text-maroon-deep">Weight (kg)</span>
                    <input type="number" min={35} max={160} value={form.weightKg} onChange={(e) => setForm({ ...form, weightKg: e.target.value })} className={`${inputCls} tabular-nums`} />
                  </label>
                  <label className="space-y-1">
                    <span className="font-semibold text-maroon-deep">Diet</span>
                    <select value={form.diet} onChange={(e) => setForm({ ...form, diet: e.target.value })} className={inputCls}>
                      <option value="">Not stated</option>
                      <option value="pure_veg">Pure Veg</option>
                      <option value="no_onion_garlic">No Onion / Garlic</option>
                      <option value="jain">Jain</option>
                      <option value="eggetarian">Eggetarian</option>
                      <option value="non_veg">Non-Veg</option>
                    </select>
                  </label>
                  <label className="space-y-1">
                    <span className="font-semibold text-maroon-deep">Marital Status</span>
                    <select value={form.maritalStatus} onChange={(e) => setForm({ ...form, maritalStatus: e.target.value })} className={inputCls}>
                      <option value="">Not stated</option>
                      <option value="never_married">Never Married</option>
                      <option value="divorced">Divorced</option>
                      <option value="awaiting_divorce">Awaiting Divorce</option>
                      <option value="widow_widower">Widow / Widower</option>
                      <option value="annulled">Annulled</option>
                    </select>
                  </label>
                  <label className="space-y-1 sm:col-span-2">
                    <span className="font-semibold text-maroon-deep">Education</span>
                    <input value={form.educationDetail} onChange={(e) => setForm({ ...form, educationDetail: e.target.value })} className={inputCls} />
                  </label>
                  <label className="space-y-1 sm:col-span-2">
                    <span className="font-semibold text-maroon-deep">College / University</span>
                    <input value={form.college} onChange={(e) => setForm({ ...form, college: e.target.value })} className={inputCls} />
                  </label>
                  <label className="space-y-1 sm:col-span-2">
                    <span className="font-semibold text-maroon-deep">Occupation / Role</span>
                    <input value={form.occupationTitle} onChange={(e) => setForm({ ...form, occupationTitle: e.target.value })} className={inputCls} />
                  </label>
                  <label className="space-y-1">
                    <span className="font-semibold text-maroon-deep">Employer</span>
                    <input value={form.employerName} onChange={(e) => setForm({ ...form, employerName: e.target.value })} className={inputCls} />
                  </label>
                  <label className="space-y-1">
                    <span className="font-semibold text-maroon-deep">Income</span>
                    <input value={form.incomeBracketPersonal} onChange={(e) => setForm({ ...form, incomeBracketPersonal: e.target.value })} className={inputCls} />
                  </label>
                </div>
              </div>

              <div className="bg-cream border border-maroon/15 rounded-2xl p-4 sm:p-5 space-y-4">
                <h3 className="font-serif text-base font-bold text-maroon-deep">Family &amp; About</h3>
                <div className="grid sm:grid-cols-2 gap-3">
                  <label className="space-y-1">
                    <span className="font-semibold text-maroon-deep">Father&apos;s Occupation</span>
                    <input value={form.fatherOccupation} onChange={(e) => setForm({ ...form, fatherOccupation: e.target.value })} className={inputCls} />
                  </label>
                  <label className="space-y-1">
                    <span className="font-semibold text-maroon-deep">Mother&apos;s Occupation</span>
                    <input value={form.motherOccupation} onChange={(e) => setForm({ ...form, motherOccupation: e.target.value })} className={inputCls} />
                  </label>
                  <label className="space-y-1 sm:col-span-2">
                    <span className="font-semibold text-maroon-deep">Siblings Summary</span>
                    <input value={form.siblingsSummary} onChange={(e) => setForm({ ...form, siblingsSummary: e.target.value })} className={inputCls} />
                  </label>
                  <label className="space-y-1 sm:col-span-2">
                    <span className="font-semibold text-maroon-deep">About / Family Note &amp; Address</span>
                    <textarea
                      rows={3}
                      value={form.bioShort}
                      onChange={(e) => setForm({ ...form, bioShort: e.target.value })}
                      className={inputCls}
                    />
                  </label>
                </div>

                {canManageSensitive && (
                  <div className="flex flex-wrap gap-4 pt-2 border-t border-maroon/10">
                    <label className="inline-flex items-center gap-2 font-semibold text-maroon-deep">
                      <input type="checkbox" checked={form.blueShieldVerified} onChange={(e) => setForm({ ...form, blueShieldVerified: e.target.checked })} />
                      Blue-Shield ID Verified
                    </label>
                    <label className="inline-flex items-center gap-2 font-semibold text-maroon-deep">
                      <input type="checkbox" checked={form.officeBiodataVerified} onChange={(e) => setForm({ ...form, officeBiodataVerified: e.target.checked })} />
                      Office Biodata Verified
                    </label>
                    <label className="inline-flex items-center gap-2 font-semibold text-maroon-deep">
                      <input type="checkbox" checked={form.isElite} onChange={(e) => setForm({ ...form, isElite: e.target.checked })} />
                      Elite Advisory
                    </label>
                  </div>
                )}
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-1">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => {
                    if (detail) populateForm(detail);
                    setEditing(false);
                  }}
                  className="min-h-[42px] px-5 rounded-full border border-maroon/25 bg-cream text-maroon-deep font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 min-h-[42px] px-6 rounded-full bg-maroon-deep text-ivory font-semibold hover:bg-maroon disabled:opacity-50"
                >
                  {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                  <span>{saving ? "Saving..." : "Save Changes"}</span>
                </button>
              </div>
            </form>
          ) : (
            /* ROYAL READ-ONLY BIODATA VIEW */
            <div className="p-5 sm:p-7 space-y-6 print:p-6">
              <div className="rounded-3xl bg-gradient-to-br from-[#480622] via-[#770B39] to-[#3C041B] text-[#FFF9F6] p-5 sm:p-7 border border-[#EE9D0C]/45 shadow-lg">
                <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
                  <div className="md:col-span-4 flex flex-col items-center gap-3">
                    {activePhotoOk && activePhoto ? (
                      <button
                        type="button"
                        onClick={() => setLightboxUrl(activePhoto.previewUrl)}
                        aria-label={`Enlarge photo of ${fullName}`}
                        className={`${
                          splitActive ? "w-40 xl:w-48" : "w-44 sm:w-52"
                        } aspect-[3/4] rounded-2xl overflow-hidden border-2 border-[#EE9D0C]/65 bg-[#770B39] shadow-xl cursor-zoom-in transition-transform hover:scale-[1.015]`}
                      >
                        <img
                          src={activePhoto.previewUrl}
                          alt={fullName}
                          onError={() =>
                            setBrokenUrls((prev) => ({ ...prev, [activePhoto.previewUrl]: true }))
                          }
                          className="w-full h-full object-cover object-top"
                        />
                      </button>
                    ) : (
                      <div
                        className={`${
                          splitActive ? "w-40 xl:w-48" : "w-44 sm:w-52"
                        } aspect-[3/4] rounded-2xl border-2 border-[#EE9D0C]/55 bg-gradient-to-br from-[#770B39] to-[#480622] flex flex-col items-center justify-center gap-2 shadow-xl`}
                      >
                        <span className="font-serif text-5xl font-bold text-[#F5C672] tracking-wider">
                          {initialsOf(p.firstName, p.lastName)}
                        </span>
                        <span className="text-[11px] uppercase tracking-[0.2em] text-[#F5C672]/90">
                          No Photo Uploaded
                        </span>
                      </div>
                    )}

                    {photos.length > 1 && (
                      <div className="flex flex-wrap justify-center gap-2 print:hidden">
                        {photos.map((ph, idx) => (
                          <button
                            key={ph.id}
                            type="button"
                            onClick={() => setActivePhotoIdx(idx)}
                            aria-label={`View photo ${idx + 1}`}
                            className={`w-11 h-11 rounded-xl overflow-hidden border-2 transition-all ${
                              idx === activePhotoIdx
                                ? "border-[#F5C672] scale-105"
                                : "border-white/25 opacity-75 hover:opacity-100"
                            }`}
                          >
                            {!brokenUrls[ph.previewUrl] ? (
                              <img
                                src={ph.previewUrl}
                                alt=""
                                onError={() => setBrokenUrls((prev) => ({ ...prev, [ph.previewUrl]: true }))}
                                className="w-full h-full object-cover object-top"
                              />
                            ) : (
                              <span className="w-full h-full flex items-center justify-center bg-[#770B39] text-[10px] font-bold text-[#F5C672]">
                                {idx + 1}
                              </span>
                            )}
                          </button>
                        ))}
                      </div>
                    )}
                    {canManageSensitive && photos.length < 8 && (
                      <label className="print:hidden inline-flex items-center gap-1.5 min-h-[32px] px-3.5 rounded-full bg-white/12 hover:bg-white/20 border border-[#EE9D0C]/45 text-[11px] font-semibold text-[#F5C672] cursor-pointer transition-colors">
                        {uploadingPhoto ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ImagePlus className="w-3.5 h-3.5" />}
                        <span>{uploadingPhoto ? "Uploading..." : `Add Photo (${photos.length}/8)`}</span>
                        <input
                          type="file"
                          multiple
                          accept="image/jpeg,image/png,image/webp"
                          disabled={uploadingPhoto}
                          className="sr-only"
                          onChange={(e) => {
                            const picked = e.target.files ? Array.from(e.target.files) : [];
                            e.target.value = "";
                            if (picked.length > 0) void uploadPhotos(picked);
                          }}
                        />
                      </label>
                    )}
                  </div>

                  <div className="md:col-span-8 space-y-4">
                    <div className="space-y-1.5">
                      <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-[#EE9D0C]">
                        JustShadi Family Biodata · {detail.user.memberCode}
                      </p>
                      <h2 id="view-profile-title" className="font-serif text-3xl sm:text-4xl font-bold text-white leading-tight">
                        {fullName}
                      </h2>
                      <p className="text-sm text-[#F5C672]/90 flex flex-wrap items-center gap-x-2.5 gap-y-1">
                        <span>{p.gender === "bride" ? "Bride" : "Groom"}</span>
                        {age && <span>· {age} yrs</span>}
                        {p.heightCm && <span>· {fmtHeight(p.heightCm)}</span>}
                        <span className="inline-flex items-center gap-1">
                          · <MapPin className="w-3.5 h-3.5 text-[#EE9D0C]" /> {fmtLabel(p.citySlug)}
                        </span>
                      </p>
                    </div>

                    <div className="flex flex-wrap gap-2 text-[11px] font-bold">
                      {p.blueShieldVerified && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-sky-500/20 border border-sky-300/40 text-sky-100">
                          <ShieldCheck className="w-3.5 h-3.5" /> Blue-Shield ID Verified
                        </span>
                      )}
                      {p.officeBiodataVerified && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#EE9D0C]/20 border border-[#EE9D0C]/45 text-[#F5C672]">
                          <Sparkles className="w-3.5 h-3.5" /> Office Verified
                        </span>
                      )}
                      {p.isElite && (
                        <span className="px-2.5 py-1 rounded-full bg-amber-300/25 border border-amber-200/50 text-amber-100">
                          Elite Advisory
                        </span>
                      )}
                      <span className="px-2.5 py-1 rounded-full bg-white/10 border border-white/20 text-[#FFF9F6]">
                        {p.profileCompletionPct}% Complete
                      </span>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 pt-1">
                      <div className="rounded-xl bg-white/8 border border-white/12 px-3 py-2">
                        <div className="text-[10px] uppercase tracking-wider text-[#F5C672]/90">Community</div>
                        <div className="text-xs font-bold text-white truncate">{fmtLabel(p.communitySlug)}</div>
                      </div>
                      <div className="rounded-xl bg-white/8 border border-white/12 px-3 py-2">
                        <div className="text-[10px] uppercase tracking-wider text-[#F5C672]/90">Own Gotra</div>
                        <div className="text-xs font-bold text-white truncate">{p.ownGotra ?? "Not set"}</div>
                      </div>
                      <div className="rounded-xl bg-white/8 border border-white/12 px-3 py-2 col-span-2 sm:col-span-1">
                        <div className="text-[10px] uppercase tracking-wider text-[#F5C672]/90">Income</div>
                        <div className="text-xs font-bold text-white truncate">{p.incomeBracketPersonal ?? "Disclosed on consent"}</div>
                      </div>
                    </div>

                    <div className="pt-2 border-t border-white/12 flex flex-wrap gap-x-5 gap-y-1.5 text-xs text-[#FFF9F6]/90">
                      <span className="inline-flex items-center gap-1.5 tabular-nums">
                        <Phone className="w-3.5 h-3.5 text-[#EE9D0C]" /> {detail.user.phoneE164}
                      </span>
                      <span className="inline-flex items-center gap-1.5 break-all">
                        <Mail className="w-3.5 h-3.5 text-[#EE9D0C]" /> {detail.user.email ?? "No email recorded"}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {p.bioShort && (
                <section className="bg-cream border border-gold/30 rounded-2xl p-5 space-y-1.5">
                  <h3 className="font-serif text-base font-bold text-maroon-deep">About &amp; Family Note</h3>
                  <p className="text-sm text-[#542C3D] leading-relaxed whitespace-pre-wrap">{p.bioShort}</p>
                </section>
              )}

              <div className={`grid grid-cols-1 ${splitActive ? "xl:grid-cols-2" : "md:grid-cols-2"} gap-4`}>
                <section className="bg-cream border border-maroon/15 rounded-2xl p-5 space-y-2">
                  <h3 className="font-serif text-base font-bold text-maroon-deep flex items-center gap-2 pb-1 border-b border-maroon/10">
                    <User className="w-4 h-4 text-[#875000]" /> Personal &amp; Lifestyle
                  </h3>
                  <InfoRow label="Date of Birth" value={p.dob} />
                  <InfoRow label="Marital Status" value={fmtLabel(p.maritalStatus)} />
                  <InfoRow label="Height" value={fmtHeight(p.heightCm)} />
                  <InfoRow label="Weight" value={p.weightKg ? `${p.weightKg} kg` : "—"} />
                  <InfoRow label="Diet" value={fmtLabel(p.diet)} />
                  <InfoRow label="Complexion" value={p.complexion} />
                  <InfoRow label="Blood Group" value={p.bloodGroup} />
                  <InfoRow label="Mother Tongue" value={p.motherTongue} />
                </section>

                <section className="bg-cream border border-maroon/15 rounded-2xl p-5 space-y-2">
                  <h3 className="font-serif text-base font-bold text-maroon-deep flex items-center gap-2 pb-1 border-b border-maroon/10">
                    <Compass className="w-4 h-4 text-[#875000]" /> Heritage, Gotra &amp; Kundli
                  </h3>
                  <InfoRow label="Religion" value={fmtLabel(p.religion)} />
                  <InfoRow label="Community" value={fmtLabel(p.communitySlug)} />
                  <InfoRow label="Sub-Caste" value={p.subCaste} />
                  <InfoRow label="Own / Maternal Gotra" value={`${p.ownGotra ?? "—"} / ${p.maternalGotra ?? "—"}`} />
                  <InfoRow label="Grandmother Gotra" value={p.grandmotherGotra} />
                  <InfoRow label="Birth Time / Place" value={`${p.birthTimeUnknown ? "Unknown" : p.birthTime ?? "—"} · ${p.birthPlace ?? "—"}`} />
                  <InfoRow label="Rashi / Nakshatra" value={`${p.rashi ?? "—"} / ${p.nakshatra ?? "—"}${p.charan ? ` P${p.charan}` : ""}`} />
                  <InfoRow label="Manglik Status" value={fmtLabel(p.manglikStatus)} />
                </section>

                <section className="bg-cream border border-maroon/15 rounded-2xl p-5 space-y-2">
                  <h3 className="font-serif text-base font-bold text-maroon-deep flex items-center gap-2 pb-1 border-b border-maroon/10">
                    <Briefcase className="w-4 h-4 text-[#875000]" /> Education &amp; Career
                  </h3>
                  <InfoRow label="Education" value={p.educationDetail} />
                  <InfoRow label="College / University" value={p.college} />
                  <InfoRow label="Occupation" value={p.occupationTitle} />
                  <InfoRow label="Employer / Business" value={p.employerName} />
                  <InfoRow label="Personal Income" value={p.incomeBracketPersonal} />
                  <InfoRow label="Family Income" value={p.incomeBracketFamily} />
                </section>

                <section className="bg-cream border border-maroon/15 rounded-2xl p-5 space-y-2">
                  <h3 className="font-serif text-base font-bold text-maroon-deep flex items-center gap-2 pb-1 border-b border-maroon/10">
                    <Users className="w-4 h-4 text-[#875000]" /> Family Background
                  </h3>
                  <InfoRow label="Father's Occupation" value={p.fatherOccupation} />
                  <InfoRow label="Mother's Occupation" value={p.motherOccupation} />
                  <InfoRow label="Siblings" value={p.siblingsSummary} />
                  <InfoRow label="Current City" value={fmtLabel(p.citySlug)} />
                  <InfoRow label="Native Place" value={p.nativeCity} />
                  <InfoRow label="State / Region" value={fmtLabel(p.stateSlug)} />
                </section>
              </div>

              {detail.preferences && (
                <section className="bg-cream border border-maroon/15 rounded-2xl p-5 space-y-2">
                  <h3 className="font-serif text-base font-bold text-maroon-deep flex items-center gap-2 pb-1 border-b border-maroon/10">
                    <Heart className="w-4 h-4 text-[#875000]" /> Partner Preferences
                  </h3>
                  <div className="grid sm:grid-cols-3 gap-3 text-xs text-[#542C3D]">
                    <div>
                      Seeking: <strong className="text-maroon-deep capitalize">{detail.preferences.preferredGender}</strong> ({detail.preferences.ageMin}–{detail.preferences.ageMax} yrs)
                    </div>
                    <div>
                      Height Range: <strong className="text-maroon-deep">{detail.preferences.heightMinCm}–{detail.preferences.heightMaxCm} cm</strong>
                    </div>
                    <div>
                      Gotra Exclusion: <strong className="text-maroon-deep">{detail.preferences.excludeSameGotra ? "Own" : "No"}{detail.preferences.excludeMaternalGotra ? " + Maternal" : ""}</strong> · Min {detail.preferences.preferKundliGunaMin} Gunas
                    </div>
                  </div>
                </section>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#542C3D] pt-1 border-t border-maroon/10">
                <span>
                  Created: {formatIstDateTime(detail.user.createdAt)} · Last Login: {formatIstDateTime(detail.user.lastLoginAt)}
                </span>
                <span>JustShadi · Office A7/14, Sector 15, Rohini, Delhi 110089</span>
              </div>
            </div>
                )}
              </div>
            </div>
          )}
        </div>
      </dialog>

      {lightboxUrl && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Enlarged member photo"
          className="fixed inset-0 z-[70] bg-[#1A040A]/90 flex items-center justify-center p-4 print:hidden"
          onClick={() => setLightboxUrl(null)}
        >
          <div className="relative max-w-2xl max-h-[88vh] bg-cream rounded-2xl p-2 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => setLightboxUrl(null)}
              aria-label="Close enlarged photo"
              className="absolute top-3 right-3 min-h-[40px] min-w-[40px] rounded-full bg-maroon-deep text-ivory flex items-center justify-center shadow"
            >
              <X className="w-4 h-4" />
            </button>
            <img src={lightboxUrl} alt={fullName} className="max-h-[82vh] w-auto rounded-xl object-contain" />
          </div>
        </div>
      )}
    </>
  );
}
