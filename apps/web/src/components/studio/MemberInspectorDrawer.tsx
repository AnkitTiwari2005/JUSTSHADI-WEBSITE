"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Briefcase,
  Check,
  Compass,
  Copy,
  FileText,
  Image as ImageIcon,
  ImagePlus,
  KeyRound,
  PauseCircle,
  PlayCircle,
  Save,
  ShieldCheck,
  ShieldOff,
  Trash2,
  User,
  Users,
  X,
} from "lucide-react";
import { ALL_GOTRAS, COMMUNITY_CANONICAL_MAP, COMMUNITY_OPTIONS, computeAgeFromDob } from "@justshadi/shared";

const INSPECTOR_CITIES: readonly [string, string][] = [
  ["new-delhi", "New Delhi"],
  ["rohini", "Rohini, Delhi"],
  ["pitampura", "Pitampura, Delhi"],
  ["north-delhi", "North Delhi"],
  ["south-delhi", "South Delhi"],
  ["gurgaon", "Gurgaon"],
  ["noida", "Noida"],
  ["faridabad", "Faridabad"],
  ["chandigarh", "Chandigarh"],
  ["jaipur", "Jaipur"],
  ["mumbai", "Mumbai"],
  ["bengaluru", "Bengaluru"],
];
import { compressPhotoForUpload } from "@/lib/client-photo";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { useToast } from "@/components/ToastProvider";
import {
  formatIstDateTime,
  type StaffRole,
  type StudioMemberDetailResponse,
} from "./studioTypes";
import { SavedBiodataPdfViewer } from "./SavedBiodataPdfViewer";

interface MemberInspectorDrawerProps {
  memberId: string | null;
  staffRole: StaffRole;
  onClose: () => void;
  onMemberChanged: () => void;
}

type DrawerTab = "profile" | "gallery" | "verification" | "kundli_notes";

export function MemberInspectorDrawer({
  memberId,
  staffRole,
  onClose,
  onMemberChanged,
}: MemberInspectorDrawerProps) {
  const { toast } = useToast();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [drawerTab, setDrawerTab] = useState<DrawerTab>("profile");
  const [loading, setLoading] = useState(false);
  const [detail, setDetail] = useState<StudioMemberDetailResponse | null>(null);
  const [saving, setSaving] = useState(false);
  const [activationUrl, setActivationUrl] = useState<string | null>(null);
  const [noteText, setNoteText] = useState("");
  const [noteCategory, setNoteCategory] = useState("GENERAL");
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [uploadAsPrimary, setUploadAsPrimary] = useState(false);
  const [uploadVisibility, setUploadVisibility] = useState<"ALL_SIGNED_IN" | "ACCEPTED_ONLY" | "ON_REQUEST">("ALL_SIGNED_IN");
  const [confirmStatus, setConfirmStatus] = useState<"ACTIVE" | "PAUSED" | "SUSPENDED" | null>(null);
  const [confirmDeleteMediaId, setConfirmDeleteMediaId] = useState<string | null>(null);
  const [confirmDeleteProfile, setConfirmDeleteProfile] = useState(false);
  const [deletingProfile, setDeletingProfile] = useState(false);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);

  const [form, setForm] = useState({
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
  });

  const canManageSensitive = staffRole === "SUPER_ADMIN" || staffRole === "RM";

  const loadMember = useCallback(async (id: string) => {
    setLoading(true);
    setActivationUrl(null);
    try {
      const res = await fetch(`/api/studio/members/${id}`, { cache: "no-store" });
      const data = (await res.json().catch(() => ({}))) as StudioMemberDetailResponse;
      if (!res.ok || !data.ok) {
        toast.error(data.error ?? "Unable to load member dossier.");
        return;
      }
      setDetail(data);
      if (data.profile) {
        const p = data.profile;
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
          blueShieldVerified: p.blueShieldVerified,
          officeBiodataVerified: p.officeBiodataVerified,
          isElite: p.isElite,
        });
      }
    } catch {
      toast.error("Network error loading member record.");
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    const d = dialogRef.current;
    if (!d) return;
    if (memberId) {
      if (!d.open) d.showModal();
      setDrawerTab("profile");
      void loadMember(memberId);
    } else if (d.open) {
      d.close();
      setDetail(null);
    }
  }, [memberId, loadMember]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!memberId) return;
    setSaving(true);
    try {
      const payload: Record<string, unknown> = {
        ...form,
        heightCm: form.heightCm ? Number(form.heightCm) : undefined,
        weightKg: form.weightKg ? Number(form.weightKg) : undefined,
      };
      if (!canManageSensitive) {
        delete payload.blueShieldVerified;
        delete payload.officeBiodataVerified;
        delete payload.isElite;
      }
      const res = await fetch(`/api/studio/members/${memberId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const j = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!res.ok) {
        toast.error(j.error ?? "Failed to update profile.");
        return;
      }
      toast.success("Member biodata saved & public directory cache refreshed.");
      await loadMember(memberId);
      onMemberChanged();
    } catch {
      toast.error("Network error saving biodata.");
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = async (nextStatus: "ACTIVE" | "PAUSED" | "SUSPENDED") => {
    if (!memberId) return;
    try {
      const res = await fetch(`/api/studio/members/${memberId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ accountStatus: nextStatus }),
      });
      const j = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!res.ok) {
        toast.error(j.error ?? "Status update denied.");
        return;
      }
      toast.success(`Member status updated to ${nextStatus}.`);
      setConfirmStatus(null);
      await loadMember(memberId);
      onMemberChanged();
    } catch {
      toast.error("Network error updating account status.");
    }
  };

  const runMemberAction = async (action: "force_logout" | "unlock" | "cancel_deletion", okMessage: string) => {
    if (!memberId) return;
    try {
      const res = await fetch(`/api/studio/members/${memberId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const j = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!res.ok || j.ok === false) {
        toast.error(j.error ?? "That action could not be completed.");
        return;
      }
      toast.success(okMessage);
      await loadMember(memberId);
      onMemberChanged();
    } catch {
      toast.error("Network error. Please try again.");
    }
  };

  const reissueActivationLink = async () => {
    if (!memberId) return;
    try {
      const res = await fetch(`/api/studio/members/${memberId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "reissue_activation" }),
      });
      const j = (await res.json().catch(() => ({}))) as { ok?: boolean; activationUrl?: string; error?: string };
      if (!res.ok || !j.activationUrl) {
        toast.error(j.error ?? "Could not issue activation link.");
        return;
      }
      setActivationUrl(j.activationUrl);
      toast.success("Fresh 48-hour activation link generated.");
    } catch {
      toast.error("Network error generating activation link.");
    }
  };

  const deleteProfile = async () => {
    if (!memberId || !detail || deletingProfile) return;
    setDeletingProfile(true);
    try {
      const res = await fetch(`/api/studio/members/${memberId}`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirmMemberCode: detail.user.memberCode }),
      });
      const j = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!res.ok || !j.ok) {
        toast.error(j.error ?? "Unable to delete profile.");
        return;
      }
      toast.success(`Profile ${detail.user.memberCode} permanently deleted.`);
      setConfirmDeleteProfile(false);
      onMemberChanged();
      onClose();
    } catch {
      toast.error("Network error deleting profile.");
    } finally {
      setDeletingProfile(false);
    }
  };

  const addNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!memberId || noteText.trim().length < 2) return;
    try {
      const res = await fetch(`/api/studio/members/${memberId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "add_note", category: noteCategory, note: noteText.trim() }),
      });
      const j = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!res.ok) {
        toast.error(j.error ?? "Unable to save note.");
        return;
      }
      setNoteText("");
      toast.success("Private staff note added to dossier.");
      await loadMember(memberId);
    } catch {
      toast.error("Network error saving note.");
    }
  };

  const uploadPortraits = async (files: FileList | File[]) => {
    if (!memberId) return;
    const list = Array.from(files);
    if (list.length === 0) return;
    const currentPhotoCount = (detail?.media ?? []).filter((m) => m.mediaType === "PHOTO").length;
    const remainingSlots = Math.max(0, 8 - currentPhotoCount);
    if (remainingSlots <= 0) {
      toast.info("Maximum 8 portraits reached for this member. Remove an older photo first.");
      return;
    }
    const batch = list.slice(0, remainingSlots);
    setUploadingPhoto(true);
    let okCount = 0;
    let firstError = "";
    try {
      for (let i = 0; i < batch.length; i++) {
        const rawFile = batch[i]!;
        let uploadFile = rawFile;
        try {
          const prepared = await compressPhotoForUpload(rawFile, { maxSide: 1400, targetBytes: 2.2 * 1024 * 1024 });
          uploadFile = prepared.file;
        } catch {
          // If client compression cannot decode a file type, let the server validate and report cleanly.
        }
        const fd = new FormData();
        fd.append("file", uploadFile);
        const makePrimary = currentPhotoCount === 0 ? i === 0 : uploadAsPrimary && i === 0;
        fd.append("setPrimary", makePrimary ? "true" : "false");
        fd.append("visibility", uploadVisibility);
        const res = await fetch(`/api/studio/members/${memberId}`, { method: "POST", body: fd });
        const j = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
        if (res.ok) okCount++;
        else if (!firstError) firstError = j.error ?? "Photo upload failed.";
      }
      if (okCount > 0) {
        toast.success(
          okCount === 1
            ? "Portrait watermarked, EXIF-stripped & saved."
            : `${okCount} portraits watermarked, EXIF-stripped & saved.`
        );
        await loadMember(memberId);
        onMemberChanged();
      }
      if (firstError) toast.error(firstError);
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
      toast.success("Primary profile portrait updated.");
      await loadMember(memberId);
      onMemberChanged();
    } else {
      const j = (await res.json().catch(() => ({}))) as { error?: string };
      toast.error(j.error ?? "Failed to update primary portrait.");
    }
  };

  const setPhotoVisibility = async (mediaId: string, visibility: "ALL_SIGNED_IN" | "ACCEPTED_ONLY" | "ON_REQUEST") => {
    if (!memberId) return;
    const res = await fetch(`/api/studio/members/${memberId}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "set_photo_visibility", mediaId, visibility }),
    });
    if (res.ok) {
      toast.success(`Photo visibility changed to ${visibility.replace(/_/g, " ")}.`);
      await loadMember(memberId);
    } else {
      const j = (await res.json().catch(() => ({}))) as { error?: string };
      toast.error(j.error ?? "Visibility update blocked.");
    }
  };

  const removePhoto = async () => {
    if (!memberId || !confirmDeleteMediaId) return;
    const res = await fetch(`/api/studio/members/${memberId}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "remove_member_photo", mediaId: confirmDeleteMediaId }),
    });
    if (res.ok) {
      toast.success("Member photo removed.");
      setConfirmDeleteMediaId(null);
      await loadMember(memberId);
      onMemberChanged();
    } else {
      const j = (await res.json().catch(() => ({}))) as { error?: string };
      toast.error(j.error ?? "Photo removal blocked.");
    }
  };

  return (
    <>
      <dialog
        ref={dialogRef}
        aria-label="Member Inspector Drawer"
        onClose={onClose}
        onClick={(e) => {
          if (e.target === dialogRef.current) onClose();
        }}
        className="ml-auto mr-0 my-0 p-0 h-full max-h-none w-full max-w-3xl bg-[#FFF9F6] text-ink border-l border-gold/40 shadow-2xl backdrop:bg-maroon-deep/60"
      >
        {memberId && (
          <div className="flex flex-col h-full">
            {/* Drawer Header with Portrait Avatar & Quick Chips */}
            <div className="bg-gradient-to-br from-[#480622] via-[#770B39] to-[#A50F50] text-[#FFF9F6] px-5 py-4 flex items-center justify-between gap-4 shrink-0 border-b border-gold/30">
              <div className="flex items-center gap-3.5 min-w-0">
                {(() => {
                  const primaryPhoto =
                    detail?.media.find((m) => m.mediaType === "PHOTO" && m.isPrimary) ??
                    detail?.media.find((m) => m.mediaType === "PHOTO");
                  const initials = detail?.profile
                    ? `${detail.profile.firstName?.[0] ?? ""}${detail.profile.lastName?.[0] ?? ""}`.toUpperCase() || "JS"
                    : "JS";
                  if (primaryPhoto) {
                    return (
                      <button
                        type="button"
                        onClick={() => setLightboxUrl(primaryPhoto.previewUrl)}
                        aria-label="Enlarge member portrait"
                        className="w-14 h-14 rounded-2xl overflow-hidden border-2 border-[#F5C672]/70 bg-white/10 shrink-0 shadow-md hover:scale-105 transition-transform"
                      >
                        <img
                          src={primaryPhoto.previewUrl}
                          alt={detail?.profile ? `${detail.profile.firstName} ${detail.profile.lastName}` : "Member portrait"}
                          className="w-full h-full object-cover object-top"
                        />
                      </button>
                    );
                  }
                  return (
                    <div className="w-14 h-14 rounded-2xl border border-[#F5C672]/45 bg-white/10 flex items-center justify-center font-serif text-lg font-bold text-[#F5C672] shrink-0">
                      {initials}
                    </div>
                  );
                })()}

                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5 text-[10.5px]">
                    <span className="font-mono font-bold tracking-wider text-[#F5C672]">
                      {detail?.user.memberCode ?? "Loading..."}
                    </span>
                    {detail?.user.accountStatus && (
                      <span
                        className={`px-2 py-0.5 rounded-full font-bold tracking-wide ${
                          detail.user.accountStatus === "ACTIVE"
                            ? "bg-emerald-500/25 border border-emerald-300/40 text-emerald-100"
                            : detail.user.accountStatus === "SUSPENDED"
                              ? "bg-red-500/25 border border-red-300/40 text-red-100"
                              : "bg-amber-500/25 border border-amber-300/40 text-amber-100"
                        }`}
                      >
                        {detail.user.accountStatus}
                      </span>
                    )}
                    {detail?.profile?.blueShieldVerified && (
                      <span className="px-2 py-0.5 rounded-full bg-sky-500/25 border border-sky-300/40 text-sky-100 font-semibold">
                        Blue-Shield
                      </span>
                    )}
                    {detail?.profile?.officeBiodataVerified && (
                      <span className="px-2 py-0.5 rounded-full bg-gold/25 border border-gold/50 text-[#F8E2AC] font-semibold">
                        Office Verified
                      </span>
                    )}
                    {detail?.profile?.isElite && (
                      <span className="px-2 py-0.5 rounded-full bg-amber-300/25 border border-amber-200/50 text-amber-100 font-semibold">
                        Elite
                      </span>
                    )}
                  </div>
                  <h2 className="font-serif text-xl font-bold mt-0.5 truncate leading-tight">
                    {detail?.profile
                      ? `${detail.profile.firstName} ${detail.profile.lastName}`
                      : loading
                        ? "Loading Dossier..."
                        : "Member Profile"}
                  </h2>
                  <p className="text-[11.5px] text-[#FFF9F6]/80 tabular-nums truncate mt-0.5">
                    {detail
                      ? [
                          detail.profile?.dob ? `${computeAgeFromDob(detail.profile.dob) ?? ""} yrs`.trim() : null,
                          detail.profile?.citySlug ? detail.profile.citySlug.replace(/-/g, " ") : null,
                          detail.user.phoneE164,
                          detail.user.email ?? "No email",
                        ]
                          .filter(Boolean)
                          .join(" · ")
                      : ""}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close Member Inspector"
                className="min-h-[40px] min-w-[40px] rounded-full bg-white/10 hover:bg-white/20 border border-white/15 flex items-center justify-center shrink-0 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Tactile Pill Sub-Tabs */}
            <div role="tablist" className="bg-[#F2E9DB] border-b border-maroon/12 px-4 py-2 flex gap-1.5 overflow-x-auto shrink-0">
              {(
                [
                  ["profile", "Profile & 6-Matrix", User],
                  ["gallery", `Media (${detail?.media.length ?? 0})`, ImageIcon],
                  ["verification", "Verification & Status", ShieldCheck],
                  ["kundli_notes", `Kundli & Notes (${detail?.notes.length ?? 0})`, Compass],
                ] as const
              ).map(([id, label, Icon]) => {
                const active = drawerTab === id;
                return (
                  <button
                    key={id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setDrawerTab(id)}
                    className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-all ${
                      active
                        ? "bg-[#480622] text-[#F5C672] shadow-sm"
                        : "text-[#542C3D] hover:bg-white/70 hover:text-maroon-deep"
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4 overscroll-contain">
              {loading && !detail ? (
                <div className="space-y-3 animate-pulse" aria-busy="true">
                  <div className="h-28 rounded-2xl bg-maroon/10" />
                  <div className="h-36 rounded-2xl bg-maroon/10" />
                  <div className="h-36 rounded-2xl bg-maroon/10" />
                </div>
              ) : detail && drawerTab === "profile" ? (
                <form id="inspector-profile-form" onSubmit={handleSaveProfile} className="space-y-4">
                  {/* Card 1: Identity & Physical */}
                  <fieldset className="rounded-2xl border border-[#EE9D0C] bg-[#FCE9E3] p-4 space-y-3 shadow-xs">
                    <legend className="px-2.5 py-0.5 rounded-full bg-[#FCE9E3] border border-[#EE9D0C]/70 text-[10.5px] font-bold uppercase tracking-widest text-[#5C1A1B] inline-flex items-center gap-1.5">
                      <User className="w-3 h-3" /> Identity &amp; Physical
                    </legend>
                    <div className="grid sm:grid-cols-2 gap-3 text-xs">
                      <label className="space-y-1">
                        <span className="font-semibold uppercase tracking-wider text-[10.5px] text-maroon-mid/85">First Name</span>
                        <input
                          value={form.firstName}
                          onChange={(e) => setForm({ ...form, firstName: e.target.value })}
                          className="w-full px-3 py-2 rounded-xl border border-[#EE9D0C]/75 bg-white text-base sm:text-sm font-medium focus:outline-none focus:border-maroon"
                          required
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="font-semibold uppercase tracking-wider text-[10.5px] text-maroon-mid/85">Last Name</span>
                        <input
                          value={form.lastName}
                          onChange={(e) => setForm({ ...form, lastName: e.target.value })}
                          className="w-full px-3 py-2 rounded-xl border border-[#EE9D0C]/75 bg-white text-base sm:text-sm font-medium focus:outline-none focus:border-maroon"
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="font-semibold uppercase tracking-wider text-[10.5px] text-maroon-mid/85">Gender</span>
                        <select
                          value={form.gender}
                          onChange={(e) => setForm({ ...form, gender: e.target.value })}
                          className="w-full px-3 py-2 rounded-xl border border-[#EE9D0C]/75 bg-white text-base sm:text-sm focus:outline-none focus:border-maroon"
                        >
                          <option value="bride">Bride (18+)</option>
                          <option value="groom">Groom (21+)</option>
                        </select>
                      </label>
                      <label className="space-y-1">
                        <span className="font-semibold uppercase tracking-wider text-[10.5px] text-maroon-mid/85">Date of Birth</span>
                        <input
                          type="date"
                          value={form.dob}
                          onChange={(e) => setForm({ ...form, dob: e.target.value })}
                          className="w-full px-3 py-2 rounded-xl border border-[#EE9D0C]/75 bg-white text-base sm:text-sm tabular-nums focus:outline-none focus:border-maroon"
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="font-semibold uppercase tracking-wider text-[10.5px] text-maroon-mid/85">Community / Caste</span>
                        <input
                          list="studio-inspector-communities"
                          value={form.communitySlug}
                          onChange={(e) => setForm({ ...form, communitySlug: e.target.value })}
                          className="w-full px-3 py-2 rounded-xl border border-[#EE9D0C]/75 bg-white text-base sm:text-sm capitalize focus:outline-none focus:border-maroon"
                        />
                        <datalist id="studio-inspector-communities">
                          {Array.from(
                            new Set([...Object.values(COMMUNITY_CANONICAL_MAP), ...COMMUNITY_OPTIONS.map((c) => c.slug)])
                          ).sort().map((c) => (
                            <option key={c} value={c} />
                          ))}
                        </datalist>
                      </label>
                      <label className="space-y-1">
                        <span className="font-semibold uppercase tracking-wider text-[10.5px] text-maroon-mid/85">Sub-Caste / Sect</span>
                        <input
                          value={form.subCaste}
                          onChange={(e) => setForm({ ...form, subCaste: e.target.value })}
                          className="w-full px-3 py-2 rounded-xl border border-[#EE9D0C]/75 bg-white text-base sm:text-sm focus:outline-none focus:border-maroon"
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="font-semibold uppercase tracking-wider text-[10.5px] text-maroon-mid/85">Living City</span>
                        <input
                          list="studio-inspector-cities"
                          value={form.citySlug}
                          onChange={(e) => setForm({ ...form, citySlug: e.target.value })}
                          className="w-full px-3 py-2 rounded-xl border border-[#EE9D0C]/75 bg-white text-base sm:text-sm capitalize focus:outline-none focus:border-maroon"
                        />
                        <datalist id="studio-inspector-cities">
                          {INSPECTOR_CITIES.map(([slug, label]) => (
                            <option key={slug} value={slug}>
                              {label}
                            </option>
                          ))}
                        </datalist>
                      </label>
                      <label className="space-y-1">
                        <span className="font-semibold uppercase tracking-wider text-[10.5px] text-maroon-mid/85">Marital Status</span>
                        <select
                          value={form.maritalStatus}
                          onChange={(e) => setForm({ ...form, maritalStatus: e.target.value })}
                          className="w-full px-3 py-2 rounded-xl border border-[#EE9D0C]/75 bg-white text-base sm:text-sm focus:outline-none focus:border-maroon"
                        >
                          <option value="">Not stated</option>
                          <option value="never_married">Never Married</option>
                          <option value="divorced">Divorced</option>
                          <option value="awaiting_divorce">Awaiting Divorce</option>
                          <option value="widow_widower">Widow / Widower</option>
                          <option value="annulled">Annulled</option>
                        </select>
                      </label>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                      <label className="space-y-1">
                        <span className="font-semibold uppercase tracking-wider text-[10.5px] text-maroon-mid/85">Height (cm)</span>
                        <input
                          type="number"
                          min={120}
                          max={225}
                          value={form.heightCm}
                          onChange={(e) => setForm({ ...form, heightCm: e.target.value })}
                          className="w-full px-3 py-2 rounded-xl border border-[#EE9D0C]/75 bg-white text-base sm:text-sm tabular-nums focus:outline-none focus:border-maroon"
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="font-semibold uppercase tracking-wider text-[10.5px] text-maroon-mid/85">Weight (kg)</span>
                        <input
                          type="number"
                          min={35}
                          max={160}
                          value={form.weightKg}
                          onChange={(e) => setForm({ ...form, weightKg: e.target.value })}
                          className="w-full px-3 py-2 rounded-xl border border-[#EE9D0C]/75 bg-white text-base sm:text-sm tabular-nums focus:outline-none focus:border-maroon"
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="font-semibold uppercase tracking-wider text-[10.5px] text-maroon-mid/85">Diet</span>
                        <select
                          value={form.diet}
                          onChange={(e) => setForm({ ...form, diet: e.target.value })}
                          className="w-full px-3 py-2 rounded-xl border border-[#EE9D0C]/75 bg-white text-base sm:text-sm focus:outline-none focus:border-maroon"
                        >
                          <option value="">Not stated</option>
                          <option value="pure_veg">Pure Veg</option>
                          <option value="no_onion_garlic">No Onion / No Garlic</option>
                          <option value="jain">Jain</option>
                          <option value="eggetarian">Eggetarian</option>
                          <option value="non_veg">Non-Veg</option>
                        </select>
                      </label>
                    </div>
                  </fieldset>

                  {/* Card 2: Education & Career (full-width text fields so titles never clip!) */}
                  <fieldset className="rounded-2xl border border-[#A5BEDD] bg-[#EFF4FB] p-4 space-y-3 shadow-xs">
                    <legend className="px-2.5 py-0.5 rounded-full bg-[#D8E5F5] border border-[#A5BEDD]/80 text-[10.5px] font-bold uppercase tracking-widest text-[#1B3A5E] inline-flex items-center gap-1.5">
                      <Briefcase className="w-3 h-3" /> Education &amp; Career
                    </legend>
                    <div className="grid sm:grid-cols-2 gap-3 text-xs">
                      <label className="space-y-1 sm:col-span-2">
                        <span className="font-semibold uppercase tracking-wider text-[10.5px] text-[#1B3A5E]/85">Education</span>
                        <input
                          value={form.educationDetail}
                          onChange={(e) => setForm({ ...form, educationDetail: e.target.value })}
                          className="w-full px-3 py-2 rounded-xl border border-[#A5BEDD]/80 bg-white text-base sm:text-sm focus:outline-none focus:border-[#1B3A5E]"
                        />
                      </label>
                      <label className="space-y-1 sm:col-span-2">
                        <span className="font-semibold uppercase tracking-wider text-[10.5px] text-[#1B3A5E]/85">College / University</span>
                        <input
                          value={form.college}
                          onChange={(e) => setForm({ ...form, college: e.target.value })}
                          className="w-full px-3 py-2 rounded-xl border border-[#A5BEDD]/80 bg-white text-base sm:text-sm focus:outline-none focus:border-[#1B3A5E]"
                        />
                      </label>
                      <label className="space-y-1 sm:col-span-2">
                        <span className="font-semibold uppercase tracking-wider text-[10.5px] text-[#1B3A5E]/85">Occupation / Designation</span>
                        <input
                          value={form.occupationTitle}
                          onChange={(e) => setForm({ ...form, occupationTitle: e.target.value })}
                          className="w-full px-3 py-2 rounded-xl border border-[#A5BEDD]/80 bg-white text-base sm:text-sm focus:outline-none focus:border-[#1B3A5E]"
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="font-semibold uppercase tracking-wider text-[10.5px] text-[#1B3A5E]/85">Employer / Company</span>
                        <input
                          value={form.employerName}
                          onChange={(e) => setForm({ ...form, employerName: e.target.value })}
                          className="w-full px-3 py-2 rounded-xl border border-[#A5BEDD]/80 bg-white text-base sm:text-sm focus:outline-none focus:border-[#1B3A5E]"
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="font-semibold uppercase tracking-wider text-[10.5px] text-[#1B3A5E]/85">Annual Income</span>
                        <input
                          value={form.incomeBracketPersonal}
                          onChange={(e) => setForm({ ...form, incomeBracketPersonal: e.target.value })}
                          placeholder="e.g. ₹20–25 LPA"
                          className="w-full px-3 py-2 rounded-xl border border-[#A5BEDD]/80 bg-white text-base sm:text-sm focus:outline-none focus:border-[#1B3A5E]"
                        />
                      </label>
                    </div>
                  </fieldset>

                  {/* Card 3: Heritage, Gotra & Kundli */}
                  <fieldset className="rounded-2xl border border-[#DDA5AD] bg-[#FDEEEF] p-4 space-y-3 shadow-xs">
                    <legend className="px-2.5 py-0.5 rounded-full bg-[#F7D6DA] border border-[#DDA5AD]/75 text-[10.5px] font-bold uppercase tracking-widest text-[#A50F50] inline-flex items-center gap-1.5">
                      <Compass className="w-3 h-3" /> Gotra &amp; Kundli
                    </legend>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                      <label className="space-y-1">
                        <span className="font-semibold uppercase tracking-wider text-[10.5px] text-[#A50F50]/85">Own Gotra</span>
                        <input
                          list="studio-inspector-gotras"
                          value={form.ownGotra}
                          onChange={(e) => setForm({ ...form, ownGotra: e.target.value })}
                          className="w-full px-3 py-2 rounded-xl border border-[#DDA5AD]/80 bg-white text-base sm:text-sm focus:outline-none focus:border-[#9B1420]"
                        />
                        <datalist id="studio-inspector-gotras">
                          {ALL_GOTRAS.map((g) => (
                            <option key={g} value={g} />
                          ))}
                        </datalist>
                      </label>
                      <label className="space-y-1">
                        <span className="font-semibold uppercase tracking-wider text-[10.5px] text-[#A50F50]/85">Maternal (Nani)</span>
                        <input
                          value={form.maternalGotra}
                          onChange={(e) => setForm({ ...form, maternalGotra: e.target.value })}
                          className="w-full px-3 py-2 rounded-xl border border-[#DDA5AD]/80 bg-white text-base sm:text-sm focus:outline-none focus:border-[#9B1420]"
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="font-semibold uppercase tracking-wider text-[10.5px] text-[#A50F50]/85">Grandmother (Dadi)</span>
                        <input
                          value={form.grandmotherGotra}
                          onChange={(e) => setForm({ ...form, grandmotherGotra: e.target.value })}
                          className="w-full px-3 py-2 rounded-xl border border-[#DDA5AD]/80 bg-white text-base sm:text-sm focus:outline-none focus:border-[#9B1420]"
                        />
                      </label>
                    </div>
                    <div className="grid sm:grid-cols-2 gap-3 text-xs">
                      <label className="space-y-1">
                        <span className="font-semibold uppercase tracking-wider text-[10.5px] text-[#A50F50]/85">Birth Time</span>
                        <input
                          value={form.birthTime}
                          onChange={(e) => setForm({ ...form, birthTime: e.target.value })}
                          placeholder="e.g. 08:45 AM"
                          className="w-full px-3 py-2 rounded-xl border border-[#DDA5AD]/80 bg-white text-base sm:text-sm tabular-nums focus:outline-none focus:border-[#9B1420]"
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="font-semibold uppercase tracking-wider text-[10.5px] text-[#A50F50]/85">Birth Place</span>
                        <input
                          value={form.birthPlace}
                          onChange={(e) => setForm({ ...form, birthPlace: e.target.value })}
                          placeholder="e.g. New Delhi"
                          className="w-full px-3 py-2 rounded-xl border border-[#DDA5AD]/80 bg-white text-base sm:text-sm focus:outline-none focus:border-[#9B1420]"
                        />
                      </label>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                      <label className="space-y-1">
                        <span className="font-semibold uppercase tracking-wider text-[10.5px] text-[#A50F50]/85">Rashi</span>
                        <input
                          value={form.rashi}
                          onChange={(e) => setForm({ ...form, rashi: e.target.value })}
                          className="w-full px-3 py-2 rounded-xl border border-[#DDA5AD]/80 bg-white text-base sm:text-sm focus:outline-none focus:border-[#9B1420]"
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="font-semibold uppercase tracking-wider text-[10.5px] text-[#A50F50]/85">Nakshatra</span>
                        <input
                          value={form.nakshatra}
                          onChange={(e) => setForm({ ...form, nakshatra: e.target.value })}
                          className="w-full px-3 py-2 rounded-xl border border-[#DDA5AD]/80 bg-white text-base sm:text-sm focus:outline-none focus:border-[#9B1420]"
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="font-semibold uppercase tracking-wider text-[10.5px] text-[#A50F50]/85">Manglik Status</span>
                        <select
                          value={form.manglikStatus}
                          onChange={(e) => setForm({ ...form, manglikStatus: e.target.value })}
                          className="w-full px-3 py-2 rounded-xl border border-[#DDA5AD]/80 bg-white text-base sm:text-sm focus:outline-none focus:border-[#9B1420]"
                        >
                          <option value="non_manglik">Non-Manglik</option>
                          <option value="anshik_manglik">Anshik Manglik</option>
                          <option value="manglik">Manglik</option>
                          <option value="dont_know">To Verify</option>
                        </select>
                      </label>
                    </div>
                  </fieldset>

                  {/* Card 4: Family & Bio */}
                  <fieldset className="rounded-2xl border border-[#9DC0A0] bg-[#EEF6EF] p-4 space-y-3 shadow-xs">
                    <legend className="px-2.5 py-0.5 rounded-full bg-[#D4E9D6] border border-[#9DC0A0]/75 text-[10.5px] font-bold uppercase tracking-widest text-[#174A2B] inline-flex items-center gap-1.5">
                      <Users className="w-3 h-3" /> Family &amp; Editorial Note
                    </legend>
                    <div className="grid sm:grid-cols-2 gap-3 text-xs">
                      <label className="space-y-1">
                        <span className="font-semibold uppercase tracking-wider text-[10.5px] text-[#174A2B]/85">Father&apos;s Occupation</span>
                        <input
                          value={form.fatherOccupation}
                          onChange={(e) => setForm({ ...form, fatherOccupation: e.target.value })}
                          className="w-full px-3 py-2 rounded-xl border border-[#9DC0A0]/85 bg-white text-base sm:text-sm focus:outline-none focus:border-[#174A2B]"
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="font-semibold uppercase tracking-wider text-[10.5px] text-[#174A2B]/85">Mother&apos;s Occupation</span>
                        <input
                          value={form.motherOccupation}
                          onChange={(e) => setForm({ ...form, motherOccupation: e.target.value })}
                          className="w-full px-3 py-2 rounded-xl border border-[#9DC0A0]/85 bg-white text-base sm:text-sm focus:outline-none focus:border-[#174A2B]"
                        />
                      </label>
                      <label className="block space-y-1 sm:col-span-2">
                        <span className="font-semibold uppercase tracking-wider text-[10.5px] text-[#174A2B]/85">Family Summary / Siblings</span>
                        <input
                          value={form.siblingsSummary}
                          onChange={(e) => setForm({ ...form, siblingsSummary: e.target.value })}
                          className="w-full px-3 py-2 rounded-xl border border-[#9DC0A0]/85 bg-white text-base sm:text-sm focus:outline-none focus:border-[#174A2B]"
                        />
                      </label>
                      <label className="block space-y-1 sm:col-span-2">
                        <span className="font-semibold uppercase tracking-wider text-[10.5px] text-[#174A2B]/85">Editorial Bio Note</span>
                        <textarea
                          rows={3}
                          value={form.bioShort}
                          onChange={(e) => setForm({ ...form, bioShort: e.target.value })}
                          className="w-full px-3 py-2 rounded-xl border border-[#9DC0A0]/85 bg-white text-base sm:text-sm focus:outline-none focus:border-[#174A2B]"
                        />
                      </label>
                    </div>
                  </fieldset>

                  {canManageSensitive && (
                    <div className="rounded-2xl border border-gold/45 bg-cream p-3.5 flex flex-wrap gap-2.5 text-xs">
                      <label className={`inline-flex items-center gap-2 px-3 py-2 rounded-xl border cursor-pointer font-semibold transition-colors ${form.blueShieldVerified ? "bg-sky-50 border-sky-400 text-sky-950" : "bg-white border-maroon/15 text-maroon-deep"}`}>
                        <input
                          type="checkbox"
                          checked={form.blueShieldVerified}
                          onChange={(e) => setForm({ ...form, blueShieldVerified: e.target.checked })}
                          className="accent-sky-700"
                        />
                        Blue-Shield Verified
                      </label>
                      <label className={`inline-flex items-center gap-2 px-3 py-2 rounded-xl border cursor-pointer font-semibold transition-colors ${form.officeBiodataVerified ? "bg-amber-50 border-amber-400 text-amber-950" : "bg-white border-maroon/15 text-maroon-deep"}`}>
                        <input
                          type="checkbox"
                          checked={form.officeBiodataVerified}
                          onChange={(e) => setForm({ ...form, officeBiodataVerified: e.target.checked })}
                          className="accent-amber-700"
                        />
                        Office Biodata Verified
                      </label>
                      <label className={`inline-flex items-center gap-2 px-3 py-2 rounded-xl border cursor-pointer font-semibold transition-colors ${form.isElite ? "bg-maroon-deep border-maroon-deep text-[#F5C672]" : "bg-white border-maroon/15 text-maroon-deep"}`}>
                        <input
                          type="checkbox"
                          checked={form.isElite}
                          onChange={(e) => setForm({ ...form, isElite: e.target.checked })}
                          className="accent-amber-400"
                        />
                        Elite Concierge Tag
                      </label>
                    </div>
                  )}
                </form>
              ) : detail && drawerTab === "gallery" ? (
                <div className="space-y-4">
                  {canManageSensitive ? (
                    <div className="bg-cream border border-dashed border-maroon/30 rounded-2xl p-4 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <div className="text-sm font-bold text-maroon-deep">
                            Add Watermarked Portraits ({detail.media.filter((m) => m.mediaType === "PHOTO").length} / 8)
                          </div>
                          <div className="text-xs text-[#542C3D]">
                            Auto-compressed, EXIF-stripped &amp; watermarked (multi-select JPG/PNG/WebP)
                          </div>
                        </div>
                        <label className="inline-flex items-center gap-2 min-h-[40px] px-4 rounded-full bg-maroon-deep text-ivory text-xs font-semibold cursor-pointer hover:bg-maroon transition-colors">
                          <ImagePlus className="w-4 h-4" />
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
                              if (picked.length > 0) void uploadPortraits(picked);
                            }}
                          />
                        </label>
                      </div>
                      <div className="flex flex-wrap items-center gap-4 pt-2 border-t border-maroon/10 text-xs text-[#542C3D]">
                        <label className="inline-flex items-center gap-1.5 cursor-pointer font-medium">
                          <input
                            type="checkbox"
                            checked={uploadAsPrimary}
                            onChange={(e) => setUploadAsPrimary(e.target.checked)}
                            className="h-3.5 w-3.5 rounded accent-maroon"
                          />
                          <span>Set first uploaded photo as Primary</span>
                        </label>
                        <label className="inline-flex items-center gap-1.5 font-medium">
                          <span>Privacy:</span>
                          <select
                            aria-label="New upload visibility"
                            value={uploadVisibility}
                            onChange={(e) => setUploadVisibility(e.target.value as "ALL_SIGNED_IN" | "ACCEPTED_ONLY" | "ON_REQUEST")}
                            className="px-2 py-1 rounded-lg border border-maroon/20 bg-white text-[11px] font-semibold text-maroon-deep"
                          >
                            <option value="ALL_SIGNED_IN">All Signed In</option>
                            <option value="ACCEPTED_ONLY">Accepted Only</option>
                            <option value="ON_REQUEST">On Request</option>
                          </select>
                        </label>
                      </div>
                    </div>
                  ) : (
                    <div className="bg-ivory border border-maroon/15 rounded-2xl p-3.5 text-xs text-[#542C3D]">
                      Uploading or removing member portraits requires <strong>Relationship Manager</strong> or <strong>Super Admin</strong> access.
                    </div>
                  )}

                  <div className="grid sm:grid-cols-2 gap-4">
                    {detail.media.map((m) => {
                      const isPdfDoc = m.mediaType === "BIODATA_DOC" && !m.mimeType?.startsWith("image/");
                      if (isPdfDoc) {
                        return (
                          <div key={m.id} className="sm:col-span-2">
                            <SavedBiodataPdfViewer
                              url={m.previewUrl}
                              label={`Saved Biodata PDF (${m.id.slice(0, 8)})`}
                              createdAt={m.createdAt}
                              onEnlarge={(dataUrl) => setLightboxUrl(dataUrl)}
                            />
                          </div>
                        );
                      }
                      return (
                      <div key={m.id} className="bg-cream border border-maroon/15 rounded-2xl overflow-hidden flex flex-col">
                        <button
                          type="button"
                          onClick={() => setLightboxUrl(m.previewUrl)}
                          className="aspect-[4/3] bg-parchment/60 overflow-hidden block w-full text-left"
                        >
                          <img
                            src={m.previewUrl}
                            alt={`${detail.profile?.firstName ?? "Member"} ${m.mediaType}`}
                            className="w-full h-full object-cover object-top"
                          />
                        </button>
                        <div className="p-3 space-y-2 text-xs">
                          <div className="flex flex-wrap items-center justify-between gap-1.5">
                            <span className="font-bold text-maroon-deep inline-flex items-center gap-1">
                              {m.mediaType === "BIODATA_DOC" && <FileText className="w-3.5 h-3.5 text-[#875000]" />}
                              {m.mediaType} {m.isPrimary ? "· Primary" : ""}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                                m.approvalStatus === "APPROVED"
                                  ? "bg-emerald-100 text-emerald-900"
                                  : m.approvalStatus === "REJECTED"
                                    ? "bg-red-100 text-red-900"
                                    : "bg-amber-100 text-amber-950"
                              }`}
                            >
                              {m.approvalStatus}
                            </span>
                          </div>

                          {m.mediaType === "PHOTO" && (
                            <div className="flex flex-wrap items-center gap-2 pt-1">
                              {!m.isPrimary && (
                                <button
                                  type="button"
                                  onClick={() => void setPrimaryPhoto(m.id)}
                                  className="px-2.5 py-1.5 rounded-lg bg-maroon-deep text-ivory font-semibold text-[11px]"
                                >
                                  Set Primary
                                </button>
                              )}
                              {canManageSensitive && (
                                <>
                                  <select
                                    aria-label="Photo visibility"
                                    value={m.visibility}
                                    onChange={(e) =>
                                      void setPhotoVisibility(
                                        m.id,
                                        e.target.value as "ALL_SIGNED_IN" | "ACCEPTED_ONLY" | "ON_REQUEST"
                                      )
                                    }
                                    className="px-2 py-1.5 rounded-lg border border-maroon/20 bg-ivory text-[11px] font-semibold"
                                  >
                                    <option value="ALL_SIGNED_IN">All Signed In</option>
                                    <option value="ACCEPTED_ONLY">Accepted Only</option>
                                    <option value="ON_REQUEST">On Request</option>
                                  </select>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteMediaId(m.id)}
                                    aria-label="Remove portrait"
                                    className="px-2 py-1.5 rounded-lg border border-red-200 bg-red-50 text-red-900 font-semibold text-[11px] inline-flex items-center gap-1"
                                  >
                                    <Trash2 className="w-3 h-3" /> Remove
                                  </button>
                                </>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                      );
                    })}
                    {detail.media.length === 0 && (
                      <div className="sm:col-span-2 bg-cream border border-maroon/12 rounded-2xl p-6 text-center text-xs text-[#542C3D]">
                        No portraits or documents uploaded for this account yet.
                      </div>
                    )}
                  </div>
                </div>
              ) : detail && drawerTab === "verification" ? (
                <div className="space-y-4">
                  <div className="bg-cream border border-maroon/15 rounded-2xl p-4 space-y-3 text-xs">
                    <h3 className="font-serif text-base font-bold text-maroon-deep">Account Lifecycle & Access</h3>
                    <div className="grid sm:grid-cols-2 gap-2 text-[#542C3D]">
                      <div>Created: {formatIstDateTime(detail.user.createdAt)}</div>
                      <div>Last Login: {formatIstDateTime(detail.user.lastLoginAt)}</div>
                      <div>Phone Verified: {detail.user.phoneVerifiedAt ? "Yes" : "Pending OTP"}</div>
                      <div>
                        Active Plan:{" "}
                        <strong className="text-maroon-deep">{detail.subscriptions[0]?.planCode ?? "FREE"}</strong>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2 pt-2">
                      {canManageSensitive && detail.user.accountStatus !== "ACTIVE" && detail.user.accountStatus !== "DELETION_PENDING" && (
                        <button
                          type="button"
                          onClick={() => setConfirmStatus("ACTIVE")}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-emerald-800 text-white font-semibold"
                        >
                          <PlayCircle className="w-3.5 h-3.5" /> Restore Active
                        </button>
                      )}
                      {detail.user.accountStatus === "ACTIVE" && (
                        <button
                          type="button"
                          onClick={() => setConfirmStatus("PAUSED")}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-maroon/25 bg-ivory text-maroon-deep font-semibold"
                        >
                          <PauseCircle className="w-3.5 h-3.5" /> Pause Profile
                        </button>
                      )}
                      {detail.user.accountStatus !== "SUSPENDED" && detail.user.accountStatus !== "DELETION_PENDING" && (
                        <button
                          type="button"
                          onClick={() => setConfirmStatus("SUSPENDED")}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-red-800 text-white font-semibold"
                        >
                          <ShieldOff className="w-3.5 h-3.5" /> Suspend & Revoke Sessions
                        </button>
                      )}
                      {canManageSensitive && (
                        <>
                          <button
                            type="button"
                            onClick={() => void runMemberAction("force_logout", "Signed out of every device.")}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-maroon/25 bg-ivory text-maroon-deep font-semibold"
                          >
                            Sign Out Everywhere
                          </button>
                          <button
                            type="button"
                            onClick={() => void runMemberAction("unlock", "Login lock cleared.")}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-maroon/25 bg-ivory text-maroon-deep font-semibold"
                          >
                            Clear Login Lock
                          </button>
                        </>
                      )}
                      {staffRole === "SUPER_ADMIN" && detail.user.accountStatus === "DELETION_PENDING" && (
                        <button
                          type="button"
                          onClick={() => void runMemberAction("cancel_deletion", "Deletion request cancelled. The profile is paused.")}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-emerald-800 text-white font-semibold"
                        >
                          Cancel Deletion Request
                        </button>
                      )}
                    </div>

                    {staffRole === "SUPER_ADMIN" && (
                      <div className="pt-3 mt-1 border-t border-red-200/80 flex flex-wrap items-center justify-between gap-2.5">
                        <div className="text-[11px] text-[#542C3D]">
                          <strong className="text-red-900">Danger Zone:</strong> Permanently delete this profile, photos, chats &amp; linked intake copy.
                        </div>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteProfile(true)}
                          className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 py-2 rounded-full border border-red-300 bg-red-50 hover:bg-red-100 text-red-900 font-semibold transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" /> Delete Profile
                        </button>
                      </div>
                    )}
                  </div>

                  {canManageSensitive && (
                    <div className="bg-cream border border-maroon/15 rounded-2xl p-4 space-y-3 text-xs">
                      <h3 className="font-serif text-base font-bold text-maroon-deep flex items-center gap-1.5">
                        <KeyRound className="w-4 h-4 text-[#875000]" /> 48-Hour Family Activation Link
                      </h3>
                      <p className="text-[#542C3D]">
                        Generate a fresh single-use{" "}
                        <code className="font-mono text-[11px] bg-ivory px-1 py-0.5 rounded border border-maroon/15">/activate/...</code>{" "}
                        link for Rohini office families so they can set their own password.
                      </p>
                      <button
                        type="button"
                        onClick={() => void reissueActivationLink()}
                        className="min-h-[40px] px-4 rounded-full bg-maroon-deep text-ivory font-semibold"
                      >
                        Issue New 48h Activation Link
                      </button>

                      {activationUrl && (
                        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-300 space-y-2">
                          <div className="font-bold text-emerald-950 flex items-center gap-1">
                            <Check className="w-3.5 h-3.5" /> Ready to Send on WhatsApp:
                          </div>
                          <div className="font-mono text-[11px] break-all text-emerald-900 select-all">{activationUrl}</div>
                          <button
                            type="button"
                            onClick={() => {
                              void navigator.clipboard.writeText(activationUrl).catch(() => {});
                              toast.info("Activation link copied.");
                            }}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-800 text-white font-semibold"
                          >
                            <Copy className="w-3 h-3" /> Copy Link
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ) : detail && drawerTab === "kundli_notes" ? (
                <div className="space-y-4">
                  <div className="bg-cream border border-maroon/15 rounded-2xl p-4 space-y-2 text-xs">
                    <h3 className="font-serif text-base font-bold text-maroon-deep">
                      Astrological & Match Preferences Summary
                    </h3>
                    <div className="grid sm:grid-cols-2 gap-2 text-[#542C3D]">
                      <div>DOB: <strong className="text-maroon-deep">{detail.profile?.dob ?? "—"}</strong></div>
                      <div>Rashi / Nakshatra: <strong>{detail.profile?.rashi ?? "—"} / {detail.profile?.nakshatra ?? "—"}</strong></div>
                      <div>Own / Maternal Gotra: <strong>{detail.profile?.ownGotra ?? "—"} / {detail.profile?.maternalGotra ?? "—"}</strong></div>
                      <div>
                        Age Seek: <strong>{detail.preferences ? `${detail.preferences.ageMin}–${detail.preferences.ageMax} yrs` : "—"}</strong>
                      </div>
                    </div>
                    {detail.savedKundlis.length > 0 && (
                      <div className="pt-2 border-t border-maroon/10 space-y-1">
                        <div className="font-bold text-maroon-deep">Saved Charts ({detail.savedKundlis.length})</div>
                        {detail.savedKundlis.map((sk) => (
                          <div key={sk.id} className="text-[#542C3D]">
                            • {sk.label} ({sk.computedSummary?.rashi ?? "Chart"} · {sk.computedSummary?.nakshatra ?? ""})
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <form onSubmit={addNote} className="bg-cream border border-maroon/15 rounded-2xl p-4 space-y-3 text-xs">
                    <h3 className="font-serif text-base font-bold text-maroon-deep flex items-center gap-1.5">
                      <ShieldCheck className="w-4 h-4 text-[#875000]" /> Internal Staff Dossier Notes
                    </h3>
                    <div className="flex gap-2">
                      <select
                        value={noteCategory}
                        onChange={(e) => setNoteCategory(e.target.value)}
                        aria-label="Note category"
                        className="px-3 py-2 rounded-xl border border-maroon/20 bg-ivory font-semibold text-base sm:text-xs"
                      >
                        <option value="GENERAL">General RM Note</option>
                        <option value="VERIFICATION">Verification Call</option>
                        <option value="MATCHMAKING">Family Shortlist</option>
                        <option value="SAFETY">Safety Observation</option>
                      </select>
                    </div>
                    <textarea aria-label="Log private conversation notes with family, expectations, or verification checks"
                      rows={2}
                      value={noteText}
                      onChange={(e) => setNoteText(e.target.value)}
                      placeholder="Log private conversation notes with family, expectations, or verification checks..."
                      className="w-full px-3 py-2 rounded-xl border border-maroon/20 bg-ivory text-base sm:text-sm"
                    />
                    <button
                      type="submit"
                      className="min-h-[40px] px-4 rounded-full bg-maroon-deep text-ivory font-semibold"
                    >
                      Save Internal Note
                    </button>
                  </form>

                  <div className="space-y-2">
                    {detail.notes.map((n) => (
                      <div key={n.id} className="p-3 rounded-xl bg-cream border border-maroon/12 text-xs space-y-1">
                        <div className="flex justify-between gap-2 text-[11px]">
                          <span className="font-bold text-[#875000]">{n.category}</span>
                          <span className="text-[#542C3D]">{n.authorLabel} · {formatIstDateTime(n.createdAt)}</span>
                        </div>
                        <p className="text-ink whitespace-pre-wrap">{n.note}</p>
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>

            {/* Sticky Footer Save Bar on Profile tab */}
            {detail && drawerTab === "profile" && (
              <div className="shrink-0 border-t border-gold/35 bg-[#FFF9F6] px-5 py-3 flex flex-wrap items-center justify-between gap-2 shadow-[0_-4px_16px_rgba(45,8,18,0.06)]">
                <span className="text-[11px] text-[#542C3D]">
                  Updates profile &amp; refreshes directory immediately
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={onClose}
                    className="min-h-[40px] px-4 rounded-full border border-maroon/20 bg-white text-maroon-deep text-xs font-semibold hover:bg-cream"
                  >
                    Close
                  </button>
                  <button
                    type="submit"
                    form="inspector-profile-form"
                    disabled={saving}
                    className="min-h-[40px] px-5 rounded-full bg-maroon-deep text-[#F5C672] text-xs font-bold inline-flex items-center gap-1.5 hover:bg-maroon disabled:opacity-60 shadow-sm"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>{saving ? "Saving..." : "Save Biodata"}</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </dialog>

      {/* Photo Lightbox Preview */}
      {lightboxUrl && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-maroon-deep/85 flex items-center justify-center p-4"
          onClick={() => setLightboxUrl(null)}
        >
          <div className="relative max-w-2xl max-h-[85vh] bg-cream rounded-2xl p-2" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => setLightboxUrl(null)}
              aria-label="Close image preview"
              className="absolute top-3 right-3 min-h-[40px] min-w-[40px] rounded-full bg-maroon-deep text-ivory flex items-center justify-center shadow"
            >
              <X className="w-4 h-4" />
            </button>
            <img src={lightboxUrl} alt="Member asset inspection" className="max-h-[78vh] w-auto rounded-xl object-contain" />
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(confirmDeleteMediaId)}
        title="Remove Member Portrait?"
        description="This permanently deletes this portrait from encrypted storage. If it was Primary, another portrait will be promoted automatically."
        confirmLabel="Remove Photo"
        tone="danger"
        onCancel={() => setConfirmDeleteMediaId(null)}
        onConfirm={() => void removePhoto()}
      />

      <ConfirmDialog
        open={Boolean(confirmStatus)}
        title={confirmStatus === "SUSPENDED" ? "Suspend Member & Revoke Sessions?" : `Set Account to ${confirmStatus}?`}
        description={
          confirmStatus === "SUSPENDED"
            ? "This immediately logs the member out of all sessions and hides them from search."
            : "This updates profile visibility across JustShadi immediately."
        }
        confirmLabel={`Confirm ${confirmStatus ?? ""}`}
        tone={confirmStatus === "SUSPENDED" ? "danger" : "primary"}
        onCancel={() => setConfirmStatus(null)}
        onConfirm={() => {
          if (confirmStatus) void handleStatusChange(confirmStatus);
        }}
      />

      <ConfirmDialog
        open={confirmDeleteProfile && Boolean(detail)}
        title="Permanently Delete Member Profile?"
        description={`This permanently deletes ${detail?.profile?.firstName ? `${detail.profile.firstName} ${detail.profile.lastName ?? ""}`.trim() : "this member"} (${detail?.user.memberCode ?? ""}) along with their profile, encrypted photos, chats, interests, saved Kundlis, and linked biodata intake copy. Statutory invoices and audit logs stay anonymized. This cannot be undone.`}
        confirmLabel="Delete Profile Permanently"
        tone="danger"
        requireConfirmText={detail?.user.memberCode}
        busy={deletingProfile}
        onCancel={() => {
          if (!deletingProfile) setConfirmDeleteProfile(false);
        }}
        onConfirm={() => void deleteProfile()}
      />
    </>
  );
}
