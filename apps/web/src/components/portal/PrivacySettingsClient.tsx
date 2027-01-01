"use client";

import { peekPortal, rememberPortal } from "@/lib/portal-cache";
import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ShieldCheck, Upload, Lock, Trash2, PauseCircle, Check, Video } from "lucide-react";
import { StageCompletionModal, type StagePrefillData } from "@/components/StageCompletionModal";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { useToast } from "@/components/ToastProvider";
import { compressPhotoForUpload } from "@/lib/client-photo";
import { AccountSecurityCards } from "@/components/portal/AccountSecurityCards";
import { useLanguage } from "@/components/LanguageContext";

interface MediaEntry {
  id: string;
  mediaType: "PHOTO" | "GOVT_ID" | "VIDEO_60S";
  visibility: "ALL_SIGNED_IN" | "ACCEPTED_ONLY" | "ON_REQUEST";
  approvalStatus: string;
  isPrimary: boolean;
  url: string;
}

type MeForSettings = {
        profile?: StagePrefillData & { hideEmployerPublicly: boolean; isPaused: boolean; blueShieldVerified: boolean };
        prompts?: { promptQuestion?: string; promptAnswer?: string; q?: string; a?: string }[];
        media?: MediaEntry[];
      };

export default function PrivacySettingsPage() {
  const router = useRouter();
  const { toast } = useToast();
  const { lang } = useLanguage();
  const isHi = lang === "hi";
  const [hideEmployer, setHideEmployer] = useState(true);
  const [photoVis, setPhotoVis] = useState<"ALL_SIGNED_IN" | "ACCEPTED_ONLY" | "ON_REQUEST">("ALL_SIGNED_IN");
  const [isPaused, setIsPaused] = useState(false);
  const [blueShield, setBlueShield] = useState(false);
  const [mediaItems, setMediaItems] = useState<MediaEntry[]>([]);
  const [profilePrefill, setProfilePrefill] = useState<StagePrefillData | null>(null);
  const [photoReqs, setPhotoReqs] = useState<{ id: string; displayName: string; citySlug: string; status: string }[]>([]);
  const [stageModalOpen, setStageModalOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deleteText, setDeleteText] = useState("");
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const [unauth, setUnauth] = useState(false);
  const [uploading, setUploading] = useState<"PHOTO" | "GOVT_ID" | "VIDEO_60S" | null>(null);

  const showMe = useCallback((j: MeForSettings) => {
    if (j.profile) {
      setHideEmployer(j.profile.hideEmployerPublicly);
      setIsPaused(j.profile.isPaused);
      setBlueShield(j.profile.blueShieldVerified);
      setProfilePrefill({
        ...j.profile,
        prompts: (j.prompts ?? []).map((pr) => ({
          q: pr.promptQuestion ?? pr.q ?? "",
          a: pr.promptAnswer ?? pr.a ?? "",
        })),
      });
    }
    if (j.media) {
      setMediaItems(j.media);
      const firstPhoto = j.media.find((m) => m.mediaType === "PHOTO");
      if (firstPhoto) setPhotoVis(firstPhoto.visibility);
    }
  }, []);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/profile/me", { cache: "no-store" });
      if (res.status === 401) {
        setUnauth(true);
        return;
      }
      const j = (await res.json()) as MeForSettings;
      if (res.ok) rememberPortal("/api/profile/me", j);
      showMe(j);
      const pRes = await fetch("/api/app/photo-access", { cache: "no-store" });
      if (pRes.ok) {
        const pJson = (await pRes.json()) as { incoming?: typeof photoReqs };
        setPhotoReqs(pJson.incoming ?? []);
      }
    } catch {
      toast.error("Failed to load privacy settings.");
    }
  }, [toast]);

  useEffect(() => {
    const seen = peekPortal<MeForSettings>("/api/profile/me");
    if (seen) showMe(seen);
    void load();
  }, [load, showMe]);

  async function savePrivacy() {
    setErr("");
    try {
      const res = await fetch("/api/profile/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "update_privacy",
          hideEmployerPublicly: hideEmployer,
          photoVisibility: photoVis,
        }),
      });
      const j = (await res.json()) as { ok?: boolean; message?: string; error?: string };
      const text = j.message ?? j.error ?? "Updated.";
      if (res.ok && j.ok) {
        setMsg(text);
        toast.success(text);
      } else {
        setErr(text);
        toast.error(text);
      }
    } catch {
      toast.error("Network error saving privacy preferences.");
    }
  }

  async function togglePause() {
    const next = !isPaused;
    try {
      const res = await fetch("/api/profile/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "pause_toggle", isPaused: next }),
      });
      if (!res.ok) {
        toast.error("Could not update profile visibility.");
        return;
      }
      setIsPaused(next);
      const text = next ? "Profile paused safely." : "Profile reactivated in search.";
      setMsg(text);
      toast.success(text);
    } catch {
      toast.error("Network error toggling profile pause.");
    }
  }

  async function uploadMedia(e: React.ChangeEvent<HTMLInputElement>, mediaType: "PHOTO" | "GOVT_ID" | "VIDEO_60S") {
    const input = e.target;
    const rawFile = input.files?.[0];
    if (!rawFile) return;
    setUploading(mediaType);
    try {
      await sendMedia(rawFile, mediaType);
    } finally {
      // Clearing the input lets the same file be chosen again after a failure.
      input.value = "";
      setUploading(null);
    }
  }

  async function sendMedia(rawFile: File, mediaType: "PHOTO" | "GOVT_ID" | "VIDEO_60S") {
    setErr("");
    setMsg("");

    let uploadFile = rawFile;
    if (mediaType === "PHOTO" || mediaType === "GOVT_ID") {
      try {
        toast.info("Optimizing portrait orientation & size safely...");
        const prepared = await compressPhotoForUpload(rawFile);
        uploadFile = prepared.file;
      } catch (compErr) {
        const m = compErr instanceof Error ? compErr.message : "Could not process image.";
        setErr(m);
        toast.error(m);
        return;
      }
    }

    const fd = new FormData();
    fd.append("file", uploadFile);
    fd.append("mediaType", mediaType);
    fd.append("visibility", photoVis);

    try {
      const res = await fetch("/api/media/upload", { method: "POST", body: fd });
      const j = (await res.json()) as { ok?: boolean; error?: string; message?: string };
      if (!res.ok) {
        const m = j.error ?? "Upload failed.";
        setErr(m);
        toast.error(m);
      } else {
        const m = j.message ?? "Uploaded safely!";
        setMsg(m);
        toast.success(m);
        void load();
      }
    } catch {
      toast.error("Network error uploading file.");
    }
  }

  async function removeMedia(mediaId: string) {
    try {
      const res = await fetch(`/api/media/${encodeURIComponent(mediaId)}`, { method: "DELETE" });
      if (res.ok) {
        toast.info("Media item removed.");
        void load();
      } else {
        toast.error("Could not delete media item.");
      }
    } catch {
      toast.error("Network error deleting media.");
    }
  }

  async function respondPhotoReq(requestId: string, status: "APPROVED" | "DECLINED") {
    try {
      const res = await fetch("/api/app/photo-access", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ requestId, status }),
      });
      if (res.ok) {
        toast.success(status === "APPROVED" ? "Photo access granted." : "Photo request declined.");
      } else {
        toast.error("Could not update photo request.");
      }
      void load();
    } catch {
      toast.error("Network error updating photo request.");
    }
  }

  async function deleteAccount() {
    setErr("");
    try {
      const res = await fetch("/api/profile/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "delete_account", confirmDelete: deleteText }),
      });
      const j = (await res.json()) as { ok?: boolean; error?: string; code?: string };
      if (!res.ok) {
        const m = j.error ?? "Deletion failed.";
        setErr(m);
        toast.error(m);
        if (j.code === "REAUTH_REQUIRED") {
          setDeleteDialogOpen(false);
          router.push("/login?next=/app/settings");
        }
        return;
      }
      setDeleteDialogOpen(false);
      toast.success("Account erased under DPDP 2023 guidelines.");
      router.push("/");
      router.refresh();
    } catch {
      toast.error("Network error deleting account.");
    }
  }

  async function makeMain(mediaId: string) {
    try {
      const res = await fetch("/api/profile/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "set_primary_photo", mediaId }),
      });
      const j = (await res.json()) as { message?: string; error?: string };
      if (!res.ok) toast.error(j.error ?? "Could not change your main photo.");
      else {
        toast.success(j.message ?? "Main photo updated.");
        void load();
      }
    } catch {
      toast.error("Network error changing your main photo.");
    }
  }

  const photos = mediaItems.filter((m) => m.mediaType === "PHOTO");
  const otherMedia = mediaItems.filter((m) => m.mediaType !== "PHOTO");

  if (unauth) {
    return (
      <div className="py-16 text-center">
        <Link href="/login" className="px-6 py-3 rounded-full bg-maroon-deep text-ivory text-xs font-bold">
          {isHi ? "गोपनीयता व सेटिंग्स के लिए लॉग इन करें →" : "Sign In for Privacy & Settings →"}
        </Link>
      </div>
    );
  }

  return (
    <div className="pb-10 bg-ivory min-h-[84vh]">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 space-y-6">

        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <span className="text-xs font-bold uppercase tracking-widest text-gold-dark">
              {isHi ? "DPDP 2023 सदस्य नियंत्रण" : "DPDP 2023 Member Controls"}
            </span>
            <h1 className="font-serif text-3xl sm:text-4xl font-bold text-maroon-deep mt-1">
              {isHi ? "गोपनीयता, मीडिया व सत्यापन" : "Privacy, Media & Verification"}
            </h1>
          </div>
          <button type="button" onClick={() => setStageModalOpen(true)} className="px-5 py-2.5 rounded-full bg-maroon-deep text-ivory text-xs font-bold">
            {isHi ? "बायोडाटा व पारिवारिक विवरण संपादित करें →" : "Edit Progressive Bio / Family Details →"}
          </button>
        </div>

        {err && <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold">{err}</div>}
        {msg && <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold">{msg}</div>}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Privacy Visibility */}
          <div className="bg-cream border border-gold/40 rounded-3xl p-6 space-y-4 shadow-card text-sm">
            <h2 className="font-serif text-2xl font-bold text-maroon-deep flex items-center gap-2">
              <Lock className="w-5 h-5 text-gold-dark" /> {isHi ? "दृश्यता व गोपनीयता विकल्प" : "Visibility & Privacy Toggles"}
            </h2>
            <div className="space-y-2 text-xs">
              <label className="block font-bold">{isHi ? "आपकी स्पष्ट फ़ोटो कौन देख सकता है?" : "Who can view your clear profile photos?"}</label>
              <select aria-label="Who can view your clear profile photos?"
                value={photoVis}
                onChange={(e) => setPhotoVis(e.target.value as typeof photoVis)}
                className="w-full min-h-[42px] px-3 rounded-xl border border-maroon/20 bg-white"
              >
                <option value="ALL_SIGNED_IN">{isHi ? "सभी लॉग-इन सदस्य (वॉटरमार्क सहित)" : "All signed-in members (watermarked)"}</option>
                <option value="ACCEPTED_ONLY">{isHi ? "केवल स्वीकृत रिश्ते" : "Only Accepted Matches"}</option>
                <option value="ON_REQUEST">{isHi ? "केवल व्यक्तिगत अनुरोध स्वीकृति पर" : "Only on Individual Photo Request Approval"}</option>
              </select>
            </div>
            <label className="flex items-center gap-2.5 text-xs text-ink-muted">
              <input type="checkbox" checked={hideEmployer} onChange={(e) => setHideEmployer(e.target.checked)} className="accent-maroon" />
              {isHi ? "रुचि स्वीकृति तक नियोक्ता / कंपनी का नाम गोपनीय रखें" : "Hide exact employer / company name until interest accepted"}
            </label>
            <button type="button" onClick={savePrivacy} className="min-h-[42px] px-6 rounded-full bg-maroon-deep text-ivory text-xs font-bold">
              {isHi ? "गोपनीयता प्राथमिकता सहेजें" : "Save Privacy Preferences"}
            </button>

            <div className="pt-4 border-t border-maroon/10 flex items-center justify-between gap-3">
              <div className="text-xs">
                <strong className="text-maroon-deep block">{isHi ? "प्रोफ़ाइल अस्थायी रूप से रोकें" : "Pause Profile Temporarily"}</strong>
                <span className="text-ink-muted">
                  {isHi ? "चैट व कुंडली सुरक्षित रखते हुए खोज से अस्थायी रूप से हटें।" : "Hide from Search & Swipe without losing chats or saved Kundlis."}
                </span>
              </div>
              <button
                type="button"
                onClick={togglePause}
                className={`min-h-[38px] px-4 rounded-full text-xs font-bold inline-flex items-center gap-1.5 ${
                  isPaused ? "bg-amber-600 text-white" : "border border-maroon/20 bg-white text-maroon-deep"
                }`}
              >
                <PauseCircle className="w-4 h-4" />{" "}
                {isPaused ? (isHi ? "रोका गया (पुनः चालू करें)" : "Paused (Resume)") : (isHi ? "प्रोफ़ाइल रोकें" : "Pause Profile")}
              </button>
            </div>
          </div>

          {/* Protected Media & Blue Shield Upload */}
          <div className="bg-cream border border-gold/40 rounded-3xl p-6 space-y-5 shadow-card text-sm">
            <h2 className="font-serif text-2xl font-bold text-maroon-deep flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-emerald-700" /> Media &amp; Blue-Shield ID
            </h2>

            <div className="grid grid-cols-1 gap-2.5 text-xs">
              <UploadTile
                icon={<Upload className="w-5 h-5" />}
                title="Add a photo"
                note="JPG, PNG or WebP. Location data is removed and a watermark added."
                accept="image/jpeg,image/png,image/webp"
                busy={uploading === "PHOTO"}
                onChange={(e) => uploadMedia(e, "PHOTO")}
              />
              <UploadTile
                icon={<Video className="w-5 h-5" />}
                title="Add a 60-second video intro"
                note="Optional. MP4 or WebM, up to 3.5 MB."
                accept="video/mp4,video/webm"
                busy={uploading === "VIDEO_60S"}
                onChange={(e) => uploadMedia(e, "VIDEO_60S")}
              />
              <UploadTile
                icon={<ShieldCheck className="w-5 h-5" />}
                title={blueShield ? "Government ID verified" : "Verify with a government ID"}
                note="Masked Aadhaar or passport. Never shown to other members."
                accept="image/jpeg,image/png,image/webp,application/pdf"
                busy={uploading === "GOVT_ID"}
                onChange={(e) => uploadMedia(e, "GOVT_ID")}
              />
            </div>

            {photos.length > 0 && (
              <div className="pt-3 border-t border-maroon/10 space-y-2 text-xs">
                <strong className="text-maroon-deep">Your photos ({photos.length})</strong>
                <ul className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {photos.map((m) => (
                    <li key={m.id} className={`rounded-2xl overflow-hidden border bg-white ${m.isPrimary ? "border-gold ring-2 ring-gold/60" : "border-maroon/10"}`}>
                      <div className="relative aspect-[4/5] bg-ivory">
                        <img
                          src={m.url.startsWith("/images/") ? m.url : `/api/media/${m.id}?variant=wm`}
                          alt="Your uploaded photo"
                          className="absolute inset-0 w-full h-full object-cover object-top"
                        />
                        {m.isPrimary && (
                          <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-gold text-maroon-deep text-[10px] font-bold">Main photo</span>
                        )}
                      </div>
                      <div className="p-2 space-y-1.5">
                        <div className={`text-[11px] font-bold ${m.approvalStatus === "APPROVED" ? "text-emerald-800" : m.approvalStatus === "REJECTED" ? "text-rose-800" : "text-amber-800"}`}>
                          {m.approvalStatus === "APPROVED" ? "Approved" : m.approvalStatus === "REJECTED" ? "Not approved" : "Under review"}
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-1.5">
                          {!m.isPrimary && m.approvalStatus === "APPROVED" && (
                            <button type="button" onClick={() => makeMain(m.id)} className="min-h-[32px] font-bold text-maroon-deep underline">
                              Make main
                            </button>
                          )}
                          <button type="button" onClick={() => removeMedia(m.id)} className="min-h-[32px] ml-auto text-rose-700 inline-flex items-center gap-1">
                            <Trash2 className="w-3.5 h-3.5" /> Remove
                          </button>
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {otherMedia.length > 0 && (
              <div className="pt-3 border-t border-maroon/10 text-xs divide-y divide-maroon/10">
                {otherMedia.map((m) => (
                  <div key={m.id} className="py-2.5 flex items-center justify-between gap-3">
                    <span className="font-bold text-maroon-deep">
                      {m.mediaType === "GOVT_ID" ? "Government ID" : "Video intro"} ·{" "}
                      {m.approvalStatus === "APPROVED" ? "Approved" : m.approvalStatus === "REJECTED" ? "Not approved" : "Under review"}
                    </span>
                    <button type="button" onClick={() => removeMedia(m.id)} className="min-h-[32px] text-rose-700 inline-flex items-center gap-1">
                      <Trash2 className="w-3.5 h-3.5" /> Remove
                    </button>
                  </div>
                ))}
              </div>
            )}

            {photoReqs.length > 0 && (
              <div className="pt-3 border-t border-maroon/10 space-y-2 text-xs">
                <strong className="text-maroon-deep">Incoming Photo Access Requests</strong>
                {photoReqs.map((r) => (
                  <div key={r.id} className="p-2.5 rounded-xl bg-white border border-maroon/10 flex justify-between items-center">
                    <span>{r.displayName} ({r.citySlug}) · {r.status}</span>
                    {r.status === "PENDING" && (
                      <div className="flex gap-1.5">
                        <button type="button" onClick={() => respondPhotoReq(r.id, "APPROVED")} className="px-3 py-1 rounded-full bg-emerald-700 text-white font-bold inline-flex items-center gap-1">
                          <Check className="w-3 h-3" /> Allow
                        </button>
                        <button type="button" onClick={() => respondPhotoReq(r.id, "DECLINED")} className="px-3 py-1 rounded-full bg-rose-100 text-rose-800 font-bold">
                          Decline
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <AccountSecurityCards />

        {/* DPDP right of access */}
        <div className="bg-white border border-maroon/10 rounded-3xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs">
          <div className="space-y-1">
            <h2 className="font-serif text-xl font-bold text-maroon-deep">Download My Data (DPDP Act 2023)</h2>
            <p className="text-ink-muted">Get a copy of the personal data JustShadi holds about you as a JSON file.</p>
          </div>
          <a
            href="/api/profile/export"
            download
            className="shrink-0 min-h-[40px] px-4 inline-flex items-center rounded-xl border border-maroon/20 bg-white text-maroon-deep font-bold"
          >
            Download my data
          </a>
        </div>

        {/* Permanent DPDP Account Erasure */}
        <div className="bg-rose-50/70 border border-rose-200 rounded-3xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs">
          <div className="space-y-1">
            <h2 className="font-serif text-xl font-bold text-rose-900 flex items-center gap-1.5">
              <Trash2 className="w-4 h-4" /> Permanent Account Deletion (DPDP Act 2023)
            </h2>
            <p className="text-rose-800">
              Removes personal identifiers, uploaded photos, active sessions, and queues final database purge. Type <strong>DELETE</strong> to confirm.
            </p>
          </div>
          <div className="flex gap-2 shrink-0">
            <input aria-label="Type DELETE" value={deleteText} onChange={(e) => setDeleteText(e.target.value)} placeholder="Type DELETE" className="w-28 min-h-[40px] px-3 rounded-xl border border-rose-300 bg-white" />
            <button
              type="button"
              disabled={deleteText !== "DELETE"}
              onClick={() => setDeleteDialogOpen(true)}
              className="min-h-[40px] px-4 rounded-xl bg-rose-700 text-white font-bold disabled:opacity-50"
            >
              Delete Forever
            </button>
          </div>
        </div>
      </div>

      <StageCompletionModal open={stageModalOpen} initialData={profilePrefill} onClose={() => setStageModalOpen(false)} onCompleted={load} />
      <ConfirmDialog
        open={deleteDialogOpen}
        title="Erase Your JustShadi Account Forever?"
        description="Under the DPDP Act 2023, all uploaded photos, profile details, messages, and sessions will be erased permanently (statutory GST tax invoices remain anonymized for 8 years)."
        confirmLabel="Erase Forever"
        tone="danger"
        onCancel={() => setDeleteDialogOpen(false)}
        onConfirm={deleteAccount}
      />
    </div>
  );
}

function UploadTile({
  icon,
  title,
  note,
  accept,
  busy,
  onChange,
}: {
  icon: React.ReactNode;
  title: string;
  note: string;
  accept: string;
  busy: boolean;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
}) {
  return (
    <label className="group flex items-center gap-3 p-3.5 rounded-2xl border border-dashed border-maroon/30 bg-white cursor-pointer transition-colors hover:border-gold hover:bg-ivory focus-within:ring-2 focus-within:ring-gold">
      <span className="shrink-0 w-11 h-11 rounded-full bg-ivory border border-gold/45 text-gold-dark flex items-center justify-center transition-transform group-hover:scale-105">
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-bold text-maroon-deep">{busy ? "Uploading…" : title}</span>
        <span className="block text-ink-muted">{note}</span>
      </span>
      <input type="file" accept={accept} disabled={busy} onChange={onChange} className="sr-only" />
    </label>
  );
}
