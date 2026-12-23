"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ShieldCheck, Upload, Lock, Trash2, PauseCircle, Check, Video } from "lucide-react";
import { PortalNav } from "@/components/PortalNav";
import { StageCompletionModal, type StagePrefillData } from "@/components/StageCompletionModal";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { useToast } from "@/components/ToastProvider";
import { compressPhotoForUpload } from "@/lib/client-photo";

interface MediaEntry {
  id: string;
  mediaType: "PHOTO" | "GOVT_ID" | "VIDEO_60S";
  visibility: "ALL_SIGNED_IN" | "ACCEPTED_ONLY" | "ON_REQUEST";
  approvalStatus: string;
  isPrimary: boolean;
  url: string;
}

export default function PrivacySettingsPage() {
  const router = useRouter();
  const { toast } = useToast();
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

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/profile/me", { cache: "no-store" });
      if (res.status === 401) {
        setUnauth(true);
        return;
      }
      const j = (await res.json()) as {
        profile?: StagePrefillData & { hideEmployerPublicly: boolean; isPaused: boolean; blueShieldVerified: boolean };
        prompts?: { promptQuestion?: string; promptAnswer?: string; q?: string; a?: string }[];
        media?: MediaEntry[];
      };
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
    void load();
  }, [load]);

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
    const rawFile = e.target.files?.[0];
    if (!rawFile) return;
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

  if (unauth) {
    return (
      <div className="py-16 text-center">
        <Link href="/login" className="px-6 py-3 rounded-full bg-maroon-deep text-ivory text-xs font-bold">
          Sign In for Privacy &amp; Settings →
        </Link>
      </div>
    );
  }

  return (
    <div className="py-10 bg-ivory min-h-[84vh]">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 space-y-6">
        <PortalNav />

        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <span className="text-xs font-bold uppercase tracking-widest text-gold-dark">DPDP 2023 Member Controls</span>
            <h1 className="font-serif text-3xl sm:text-4xl font-bold text-maroon-deep mt-1">Privacy, Media &amp; Verification</h1>
          </div>
          <button type="button" onClick={() => setStageModalOpen(true)} className="px-5 py-2.5 rounded-full bg-maroon-deep text-ivory text-xs font-bold">
            Edit Progressive Bio / Family Details →
          </button>
        </div>

        {err && <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold">{err}</div>}
        {msg && <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold">{msg}</div>}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Privacy Visibility */}
          <div className="bg-cream border border-gold/40 rounded-3xl p-6 space-y-4 shadow-card text-sm">
            <h2 className="font-serif text-2xl font-bold text-maroon-deep flex items-center gap-2">
              <Lock className="w-5 h-5 text-gold-dark" /> Visibility &amp; Privacy Toggles
            </h2>
            <div className="space-y-2 text-xs">
              <label className="block font-bold">Who can view your clear profile photos?</label>
              <select aria-label="Who can view your clear profile photos?"
                value={photoVis}
                onChange={(e) => setPhotoVis(e.target.value as typeof photoVis)}
                className="w-full min-h-[42px] px-3 rounded-xl border border-maroon/20 bg-white"
              >
                <option value="ALL_SIGNED_IN">All signed-in members (watermarked)</option>
                <option value="ACCEPTED_ONLY">Only Accepted Matches</option>
                <option value="ON_REQUEST">Only on Individual Photo Request Approval</option>
              </select>
            </div>
            <label className="flex items-center gap-2.5 text-xs text-ink-muted">
              <input type="checkbox" checked={hideEmployer} onChange={(e) => setHideEmployer(e.target.checked)} className="accent-maroon" />
              Hide exact employer / company name until interest accepted
            </label>
            <button type="button" onClick={savePrivacy} className="min-h-[42px] px-6 rounded-full bg-maroon-deep text-ivory text-xs font-bold">
              Save Privacy Preferences
            </button>

            <div className="pt-4 border-t border-maroon/10 flex items-center justify-between gap-3">
              <div className="text-xs">
                <strong className="text-maroon-deep block">Pause Profile Temporarily</strong>
                <span className="text-ink-muted">Hide from Search &amp; Swipe without losing chats or saved Kundlis.</span>
              </div>
              <button
                type="button"
                onClick={togglePause}
                className={`min-h-[38px] px-4 rounded-full text-xs font-bold inline-flex items-center gap-1.5 ${
                  isPaused ? "bg-amber-600 text-white" : "border border-maroon/20 bg-white text-maroon-deep"
                }`}
              >
                <PauseCircle className="w-4 h-4" /> {isPaused ? "Paused (Resume)" : "Pause Profile"}
              </button>
            </div>
          </div>

          {/* Protected Media & Blue Shield Upload */}
          <div className="bg-cream border border-gold/40 rounded-3xl p-6 space-y-5 shadow-card text-sm">
            <h2 className="font-serif text-2xl font-bold text-maroon-deep flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-emerald-700" /> Media &amp; Blue-Shield ID
            </h2>

            <div className="space-y-3 text-xs">
              <label className="block p-4 rounded-2xl border border-dashed border-maroon/30 bg-white cursor-pointer hover:border-gold">
                <div className="font-bold text-maroon-deep flex items-center gap-2"><Upload className="w-4 h-4 text-gold-dark" /> Upload Protected Portrait (EXIF-stripped)</div>
                <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => uploadMedia(e, "PHOTO")} className="mt-2 block text-[11px]" />
              </label>

              <label className="block p-4 rounded-2xl border border-dashed border-maroon/30 bg-white cursor-pointer hover:border-gold">
                <div className="font-bold text-maroon-deep flex items-center gap-2">
                  <Video className="w-4 h-4 text-gold-dark" /> Upload 60-Second Video Intro (MP4/WebM)
                </div>
                <span className="text-ink-muted block mt-0.5">Optional calm introduction for verified families (max 3.5 MB).</span>
                <input type="file" accept="video/mp4,video/webm" onChange={(e) => uploadMedia(e, "VIDEO_60S")} className="mt-2 block text-[11px]" />
              </label>

              <label className="block p-4 rounded-2xl border border-dashed border-maroon/30 bg-white cursor-pointer hover:border-gold">
                <div className="font-bold text-maroon-deep flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-emerald-700" /> Upload Govt ID (Masked Aadhaar / Passport){blueShield ? " · Verified ✓" : ""}
                </div>
                <span className="text-ink-muted block mt-0.5">Never visible to other members; inspected strictly by Rohini moderators.</span>
                <input type="file" accept="image/jpeg,image/png,image/webp,application/pdf" onChange={(e) => uploadMedia(e, "GOVT_ID")} className="mt-2 block text-[11px]" />
              </label>
            </div>

            {mediaItems.length > 0 && (
              <div className="pt-3 border-t border-maroon/10 space-y-2 text-xs">
                <strong className="text-maroon-deep">Your Uploaded Media ({mediaItems.length})</strong>
                <div className="divide-y divide-maroon/10">
                  {mediaItems.map((m) => (
                    <div key={m.id} className="py-2.5 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        {m.mediaType === "PHOTO" && (
                          <img
                            src={m.url.startsWith("/images/") ? m.url : `/api/media/${m.id}?variant=wm`}
                            alt="Watermarked member portrait preview"
                            className="w-11 h-14 rounded-lg object-cover border border-gold/45 shrink-0"
                          />
                        )}
                        <div className="min-w-0">
                          <div className="font-bold text-maroon-deep">
                            {m.mediaType} ·{" "}
                            {m.approvalStatus === "APPROVED" ? "Approved" : m.approvalStatus === "REJECTED" ? "Not approved" : "Under review"}
                          </div>
                          {m.mediaType === "PHOTO" && (
                            <div className="text-[11px] text-ink-muted">EXIF scrubbed · Watermark active</div>
                          )}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeMedia(m.id)}
                        className="text-rose-700 hover:underline inline-flex items-center gap-1 shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" /> Remove
                      </button>
                    </div>
                  ))}
                </div>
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
