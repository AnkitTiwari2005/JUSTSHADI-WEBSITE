"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { Check, ShieldAlert, ShieldCheck, Trash2, X } from "lucide-react";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { useToast } from "@/components/ToastProvider";
import { StudioTableSkeleton } from "./StudioSkeletons";
import {
  formatIstDateTime,
  type StaffRole,
  type StudioModerationResponse,
  type StudioSafetyResponse,
} from "./studioTypes";

export function StudioModerationSafetyTab({
  staffRole,
  onOpenMember,
  onQueueChanged,
}: {
  staffRole: StaffRole;
  onOpenMember: (userId: string) => void;
  onQueueChanged: () => void;
}) {
  const { toast } = useToast();
  const [subTab, setSubTab] = useState<"media" | "profiles" | "safety">("media");
  const [mediaStatusFilter, setMediaStatusFilter] = useState<"PENDING" | "APPROVED" | "REJECTED" | "ALL">("PENDING");
  const [mediaTypeFilter, setMediaTypeFilter] = useState<"ALL" | "PHOTO" | "GOVT_ID" | "VIDEO_60S">("ALL");
  const [shieldFilter, setShieldFilter] = useState<"pending" | "id_uploaded" | "verified" | "all">("pending");
  const [shieldQuery, setShieldQuery] = useState("");
  const [loading, setLoading] = useState(true);
  // The search box waits for a pause in typing, and only the newest answer is shown (a slower, older one cannot replace it).
  const [appliedQuery, setAppliedQuery] = useState("");
  const loadSeq = useRef(0);
  const [modData, setModData] = useState<StudioModerationResponse | null>(null);
  const [safetyData, setSafetyData] = useState<StudioSafetyResponse | null>(null);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);
  const [rejectTarget, setRejectTarget] = useState<{ id: string; label: string } | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [confirmAction, setConfirmAction] = useState<{
    type: "suspend" | "purge";
    userId: string;
    reportId?: string;
    label: string;
  } | null>(null);

  const canVerifyIdentity = staffRole === "SUPER_ADMIN" || staffRole === "RM";
  const isSuperAdmin = staffRole === "SUPER_ADMIN";

  useEffect(() => {
    const timer = setTimeout(() => setAppliedQuery(shieldQuery.trim()), 300);
    return () => clearTimeout(timer);
  }, [shieldQuery]);

  const loadAll = useCallback(async () => {
    const seq = ++loadSeq.current;
    setLoading(true);
    try {
      const sp = new URLSearchParams();
      if (mediaStatusFilter !== "ALL") sp.set("status", mediaStatusFilter);
      if (mediaTypeFilter !== "ALL") sp.set("type", mediaTypeFilter);
      sp.set("shield", shieldFilter);
      if (appliedQuery) sp.set("q", appliedQuery);

      const [mRes, sRes] = await Promise.all([
        fetch(`/api/studio/moderation?${sp.toString()}`, { cache: "no-store" }),
        fetch("/api/studio/safety", { cache: "no-store" }),
      ]);
      const [mJson, sJson] = await Promise.all([
        mRes.json() as Promise<StudioModerationResponse>,
        sRes.json() as Promise<StudioSafetyResponse>,
      ]);
      if (seq !== loadSeq.current) return;
      if (mRes.ok && mJson.ok) setModData(mJson);
      if (sRes.ok && sJson.ok) setSafetyData(sJson);
    } catch {
      if (seq === loadSeq.current) toast.error("Failed to refresh moderation & safety queues.");
    } finally {
      if (seq === loadSeq.current) setLoading(false);
    }
  }, [mediaStatusFilter, mediaTypeFilter, shieldFilter, appliedQuery, toast]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleMediaAction = async (mediaId: string, action: "approve_media" | "reject_media", reason?: string) => {
    const res = await fetch("/api/studio/moderation", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, mediaId, ...(reason?.trim() ? { reason: reason.trim().slice(0, 200) } : {}) }),
    });
    const j = (await res.json().catch(() => ({}))) as { error?: string };
    if (!res.ok) {
      toast.error(j.error ?? "Moderation action failed.");
      return;
    }
    toast.success(action === "approve_media" ? "Media approved." : "Media rejected.");
    setRejectTarget(null);
    setRejectReason("");
    await loadAll();
    onQueueChanged();
  };

  const handleBlueShield = async (userId: string) => {
    const res = await fetch("/api/studio/moderation", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "approve_blue_shield", userId }),
    });
    const j = (await res.json().catch(() => ({}))) as { error?: string };
    if (!res.ok) {
      toast.error(j.error ?? "Verification failed.");
      return;
    }
    toast.success("Blue-Shield trust verification granted.");
    await loadAll();
    onQueueChanged();
  };

  const handleResolveReport = async (reportId: string, action: "resolve_report" | "dismiss_report" = "resolve_report") => {
    const res = await fetch("/api/studio/safety", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, reportId }),
    });
    if (!res.ok) {
      const j = (await res.json().catch(() => ({}))) as { error?: string };
      toast.error(j.error ?? "Unable to update this report.");
      await loadAll();
      return;
    }
    toast.success(action === "dismiss_report" ? "Report dismissed." : "Safety report marked resolved.");
    await loadAll();
    onQueueChanged();
  };

  const runConfirmedSafety = async () => {
    if (!confirmAction) return;
    const action = confirmAction.type === "purge" ? "purge_deleted_user" : "suspend_user";
    const res = await fetch("/api/studio/safety", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action,
        targetUserId: confirmAction.userId,
        reportId: confirmAction.reportId,
      }),
    });
    const j = (await res.json().catch(() => ({}))) as { error?: string };
    if (!res.ok) {
      toast.error(j.error ?? "Action blocked.");
      return;
    }
    toast.success(confirmAction.type === "purge" ? "Member data purged per DPDP erasure." : "Account suspended & sessions revoked.");
    setConfirmAction(null);
    await loadAll();
    onQueueChanged();
  };

  if (loading && !modData) return <StudioTableSkeleton rows={6} />;

  const visibleMedia = (modData?.mediaQueue ?? []).filter((m) => canVerifyIdentity || m.mediaType !== "GOVT_ID");
  // The whole queue, not just the first page of it that is listed below.
  const pendingMediaCount = modData?.counts?.PENDING ?? visibleMedia.filter((m) => m.approvalStatus === "PENDING").length;
  const openReportCount = (safetyData?.reports ?? []).filter((r) => r.status === "OPEN").length;

  return (
    <div className="space-y-5">
      <div role="tablist" className="flex flex-wrap gap-2">
        {[
          ["media", `Photo & ID Queue (${pendingMediaCount} pending)`],
          ["profiles", `Blue-Shield Verification (${modData?.profiles.length ?? 0})`],
          ["safety", `Safety Reports & DPDP (${openReportCount} open)`],
        ].map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={subTab === id}
            onClick={() => setSubTab(id as "media" | "profiles" | "safety")}
            className={`min-h-[42px] px-4 rounded-full text-xs font-semibold border transition-colors ${
              subTab === id
                ? "bg-maroon-deep text-ivory border-maroon-deep"
                : "bg-cream text-maroon-deep border-maroon/20 hover:bg-parchment/70"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {subTab === "media" && (
        <section className="space-y-3">
          {!canVerifyIdentity && (
            <div className="p-3 rounded-xl bg-amber-50 border border-amber-300 text-xs text-amber-950">
              Moderator view: Government ID documents are restricted to RM and Super Admin accounts. Only member photos appear below.
            </div>
          )}
          <div className="bg-cream border border-maroon/15 rounded-2xl p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  ["PENDING", `Pending (${modData?.counts?.PENDING ?? 0})`],
                  ["APPROVED", `Approved (${modData?.counts?.APPROVED ?? 0})`],
                  ["REJECTED", `Rejected (${modData?.counts?.REJECTED ?? 0})`],
                  ["ALL", "All Media"],
                ] as const
              ).map(([st, label]) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setMediaStatusFilter(st)}
                  className={`min-h-[34px] px-3 rounded-full font-semibold border transition-colors ${
                    mediaStatusFilter === st
                      ? "bg-maroon-deep text-ivory border-maroon-deep"
                      : "bg-ivory text-maroon-deep border-maroon/15 hover:bg-parchment/70"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  ["ALL", "All Types"],
                  ["PHOTO", "Photos"],
                  ...(canVerifyIdentity ? [["GOVT_ID", "Govt IDs"]] as const : []),
                  ["VIDEO_60S", "Videos"],
                ] as const
              ).map(([tp, label]) => (
                <button
                  key={tp}
                  type="button"
                  onClick={() => setMediaTypeFilter(tp)}
                  className={`min-h-[34px] px-3 rounded-full font-semibold border transition-colors ${
                    mediaTypeFilter === tp
                      ? "bg-gold/30 text-maroon-deep border-gold"
                      : "bg-ivory text-[#5A444B] border-maroon/15 hover:bg-parchment/70"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {visibleMedia.map((m) => (
              <div key={m.id} className="bg-cream border border-maroon/15 rounded-2xl overflow-hidden flex flex-col">
                {m.mediaType === "VIDEO_60S" ? (
                  <video
                    src={m.previewUrl}
                    controls
                    preload="metadata"
                    aria-label={`Video introduction from ${m.firstName}`}
                    className="aspect-[4/3] bg-black w-full object-contain"
                  />
                ) : (
                  <button
                    type="button"
                    onClick={() => setLightboxUrl(m.previewUrl)}
                    className="aspect-[4/3] bg-parchment overflow-hidden block w-full"
                  >
                    <img
                      src={m.previewUrl}
                      alt={`${m.firstName} ${m.mediaType}`}
                      className="w-full h-full object-cover object-top"
                    />
                  </button>
                )}
                <div className="p-4 space-y-2.5 text-xs flex-1 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => onOpenMember(m.userId)}
                        className="font-serif text-sm font-bold text-maroon-deep hover:underline text-left"
                      >
                        {m.firstName} {m.lastName}
                      </button>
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
                    <div className="text-[#5A444B] mt-0.5">
                      {m.mediaType} · {formatIstDateTime(m.createdAt)}
                    </div>
                  </div>
                  <div className="flex gap-2 pt-1">
                    {m.approvalStatus !== "APPROVED" && (
                      <button
                        type="button"
                        onClick={() => void handleMediaAction(m.id, "approve_media")}
                        className="flex-1 min-h-[38px] rounded-full bg-emerald-800 text-white font-semibold inline-flex items-center justify-center gap-1"
                      >
                        <Check className="w-3.5 h-3.5" /> {m.approvalStatus === "REJECTED" ? "Re-approve" : "Approve"}
                      </button>
                    )}
                    {m.approvalStatus !== "REJECTED" && (
                      <button
                        type="button"
                        onClick={() => {
                          setRejectReason("");
                          setRejectTarget({ id: m.id, label: `${m.firstName} ${m.lastName} (${m.mediaType})` });
                        }}
                        className={`flex-1 min-h-[38px] rounded-full font-semibold inline-flex items-center justify-center gap-1 ${
                          m.approvalStatus === "APPROVED"
                            ? "border border-red-300 bg-red-50 text-red-900"
                            : "bg-red-800 text-white"
                        }`}
                      >
                        <X className="w-3.5 h-3.5" /> {m.approvalStatus === "APPROVED" ? "Revoke / Reject" : "Reject"}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
            {pendingMediaCount > visibleMedia.filter((m) => m.approvalStatus === "PENDING").length && (
              <p className="sm:col-span-2 lg:col-span-3 text-xs text-[#5A444B]">
                Showing the oldest uploads first. Newer ones appear as you review these.
              </p>
            )}
            {visibleMedia.length === 0 && (
              <div className="sm:col-span-2 lg:col-span-3 bg-cream border border-maroon/12 rounded-2xl p-8 text-center text-xs text-[#5A444B]">
                Moderation media queue is currently clear.
              </div>
            )}
          </div>
        </section>
      )}

      {subTab === "profiles" && (
        <section className="bg-cream border border-maroon/15 rounded-2xl overflow-hidden">
          <div className="px-5 py-3 border-b border-maroon/10 flex flex-wrap items-center justify-between gap-2">
            <h2 id="mod-profiles-title" className="font-serif text-lg font-bold text-maroon-deep">
              Blue-Shield Verification Queue
            </h2>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <div className="flex flex-wrap gap-1">
                {(
                  [
                    ["pending", "Pending Verification"],
                    ...(canVerifyIdentity ? [["id_uploaded", "Has Govt ID"]] as const : []),
                    ["verified", "Verified"],
                    ["all", "All"],
                  ] as const
                ).map(([f, label]) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setShieldFilter(f)}
                    className={`min-h-[34px] px-3 rounded-full font-semibold border ${
                      shieldFilter === f
                        ? "bg-maroon-deep text-ivory border-maroon-deep"
                        : "bg-ivory text-maroon-deep border-maroon/15"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <input
                type="search"
                aria-label="Filter verification queue"
                value={shieldQuery}
                onChange={(e) => setShieldQuery(e.target.value)}
                placeholder="Name, JS code, city..."
                className="min-h-[34px] px-3 rounded-xl border border-maroon/20 bg-ivory text-xs w-44"
              />
            </div>
          </div>
          <div role="region" tabIndex={0} aria-labelledby="mod-profiles-title" className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="sticky top-0 bg-[#F4ECE0] border-b border-maroon/15 text-[#4E3B41]">
                <tr>
                  <th className="py-3 px-4 font-bold uppercase">Member</th>
                  <th className="py-3 px-3 font-bold uppercase">Community / Gotra</th>
                  <th className="py-3 px-3 font-bold uppercase">City / Career</th>
                  <th className="py-3 px-3 font-bold uppercase">Badge</th>
                  <th className="py-3 px-4 text-right font-bold uppercase">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-maroon/10">
                {(modData?.profiles ?? []).map((p) => (
                  <tr key={p.userId} className="hover:bg-ivory">
                    <td className="py-3 px-4">
                      <button
                        type="button"
                        onClick={() => onOpenMember(p.userId)}
                        className="font-serif text-sm font-bold text-maroon-deep hover:underline block text-left"
                      >
                        {p.firstName} {p.lastName}
                      </button>
                      <span className="text-[11px] text-[#5A444B] tabular-nums">{p.memberCode}</span>
                    </td>
                    <td className="py-3 px-3 capitalize">
                      {p.communitySlug} · {p.ownGotra ?? "—"}
                    </td>
                    <td className="py-3 px-3">
                      <div className="capitalize">{p.citySlug.replace(/-/g, " ")}</div>
                      <div className="text-[11px] text-[#5A444B]">{p.occupationTitle ?? p.educationDetail ?? "—"}</div>
                    </td>
                    <td className="py-3 px-3">
                      <div className="flex flex-wrap gap-1">
                        {p.blueShieldVerified ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-sky-100 text-sky-900 font-bold">
                            <ShieldCheck className="w-3 h-3" /> Verified
                          </span>
                        ) : (
                          <span className="px-2.5 py-0.5 rounded-full bg-parchment text-[#5A444B] font-semibold">Pending</span>
                        )}
                        {p.govtIdStatus && (
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              p.govtIdStatus === "PENDING"
                                ? "bg-amber-100 text-amber-950"
                                : p.govtIdStatus === "APPROVED"
                                  ? "bg-emerald-100 text-emerald-900"
                                  : "bg-red-100 text-red-900"
                            }`}
                          >
                            ID: {p.govtIdStatus}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap space-x-2">
                      {!p.blueShieldVerified && canVerifyIdentity && (
                        <button
                          type="button"
                          onClick={() => void handleBlueShield(p.userId)}
                          className="min-h-[36px] px-3 rounded-full bg-maroon-deep text-ivory font-semibold"
                        >
                          Grant Blue-Shield
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onOpenMember(p.userId)}
                        className="min-h-[36px] px-3 rounded-full border border-maroon/20 bg-ivory font-semibold text-maroon-deep"
                      >
                        Inspect
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {subTab === "safety" && (
        <div className="space-y-5">
          <section className="bg-cream border border-maroon/15 rounded-2xl p-5 space-y-3">
            <h2 className="font-serif text-lg font-bold text-maroon-deep flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-red-700" /> Member Safety & Conduct Reports
            </h2>
            <div className="space-y-3 text-xs">
              {(safetyData?.reports ?? []).map((r) => (
                <div key={r.id} className="p-4 rounded-xl bg-ivory border border-maroon/12 flex flex-wrap justify-between gap-4">
                  <div className="space-y-1 max-w-2xl">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                          r.status === "OPEN" ? "bg-red-100 text-red-900" : "bg-emerald-100 text-emerald-900"
                        }`}
                      >
                        {r.status}
                      </span>
                      <span className="font-bold text-maroon-deep">{r.reason}</span>
                      <span className="text-[#5A444B]">{formatIstDateTime(r.createdAt)}</span>
                    </div>
                    <div className="text-[#4E3B41]">
                      Reporter: <strong>{r.reporterLabel}</strong> &rarr; Reported:{" "}
                      <button
                        type="button"
                        onClick={() => onOpenMember(r.reportedUserId)}
                        className="underline font-bold text-maroon-deep"
                      >
                        {r.reportedLabel}
                      </button>{" "}
                      ({r.reportedStatus})
                    </div>
                    {r.details && <p className="text-ink bg-cream p-2.5 rounded-lg border border-maroon/10">{r.details}</p>}
                  </div>
                  <div className="flex flex-wrap items-start gap-2">
                    {r.status === "OPEN" && (
                      <button
                        type="button"
                        onClick={() => void handleResolveReport(r.id)}
                        className="min-h-[38px] px-3.5 rounded-full bg-emerald-800 text-white font-semibold"
                      >
                        Mark Resolved
                      </button>
                    )}
                    {r.status === "OPEN" && (
                      <button
                        type="button"
                        onClick={() => void handleResolveReport(r.id, "dismiss_report")}
                        className="min-h-[38px] px-3.5 rounded-full border border-maroon/25 bg-white text-maroon font-semibold"
                      >
                        Dismiss
                      </button>
                    )}
                    {r.reportedStatus !== "SUSPENDED" && r.reportedStatus !== "DELETION_PENDING" && (
                      <button
                        type="button"
                        onClick={() =>
                          setConfirmAction({
                            type: "suspend",
                            userId: r.reportedUserId,
                            reportId: r.id,
                            label: r.reportedLabel,
                          })
                        }
                        className="min-h-[38px] px-3.5 rounded-full bg-red-800 text-white font-semibold"
                      >
                        Suspend Account
                      </button>
                    )}
                  </div>
                </div>
              ))}
              {(safetyData?.reports.length ?? 0) === 0 && (
                <p className="text-[#5A444B]">No member safety reports on file.</p>
              )}
            </div>
          </section>

          <section className="bg-cream border border-maroon/15 rounded-2xl p-5 space-y-3">
            <h3 className="font-serif text-lg font-bold text-maroon-deep">DPDP Data Erasure Queue</h3>
            <p className="text-xs text-[#5A444B]">
              Hard purge deletes personal data, photos, horoscopes, and credentials while legally preserving GST invoice rows.
            </p>
            <div className="space-y-2 text-xs">
              {(safetyData?.deletionRequests ?? []).map((req) => (
                <div key={req.id} className="p-3 rounded-xl bg-red-50 border border-red-200 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <strong className="font-mono text-maroon-deep">{req.memberCode}</strong>
                    <span className="text-[#5A444B] ml-2">Requested: {formatIstDateTime(req.updatedAt)}</span>
                  </div>
                  {isSuperAdmin ? (
                    <button
                      type="button"
                      onClick={() => setConfirmAction({ type: "purge", userId: req.id, label: req.memberCode })}
                      className="inline-flex items-center gap-1 min-h-[38px] px-4 rounded-full bg-red-900 text-white font-semibold"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Execute DPDP Purge
                    </button>
                  ) : (
                    <span className="text-[11px] font-semibold text-red-900">Super Admin Required</span>
                  )}
                </div>
              ))}
              {(safetyData?.deletionRequests.length ?? 0) === 0 && (
                <p className="text-xs text-[#5A444B]">No accounts currently awaiting DPDP erasure.</p>
              )}
            </div>
          </section>
        </div>
      )}

      {lightboxUrl && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-maroon-deep/85 flex items-center justify-center p-4"
          onClick={() => setLightboxUrl(null)}
        >
          <div className="relative max-w-2xl bg-cream rounded-2xl p-2" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => setLightboxUrl(null)}
              aria-label="Close preview"
              className="absolute top-3 right-3 min-h-[40px] min-w-[40px] rounded-full bg-maroon-deep text-ivory flex items-center justify-center"
            >
              <X className="w-4 h-4" />
            </button>
            <img src={lightboxUrl} alt="Moderation inspection" className="max-h-[80vh] w-auto rounded-xl object-contain" />
          </div>
        </div>
      )}

      {rejectTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Reject media reason"
          className="fixed inset-0 z-50 bg-maroon-deep/75 flex items-center justify-center p-4"
          onClick={() => setRejectTarget(null)}
        >
          <div
            className="w-full max-w-md bg-cream border border-maroon/20 rounded-2xl p-5 space-y-3 shadow-2xl text-xs"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="font-serif text-lg font-bold text-maroon-deep">Reject Media Item</h3>
                <p className="text-[#5A444B]">{rejectTarget.label}</p>
              </div>
              <button
                type="button"
                aria-label="Close reject dialog"
                onClick={() => setRejectTarget(null)}
                className="min-h-[34px] min-w-[34px] rounded-full hover:bg-parchment flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {[
                "Photo blurry or low resolution",
                "Group photo — upload solo portrait",
                "Face not clearly visible",
                "Government ID unreadable or cropped",
              ].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setRejectReason(preset)}
                  className="px-2.5 py-1 rounded-full bg-ivory border border-maroon/15 hover:border-maroon/40 text-[11px] font-medium text-maroon-deep"
                >
                  {preset}
                </button>
              ))}
            </div>
            <textarea
              aria-label="Reason for rejecting media item"
              rows={2}
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="Optional note shown to member (blank uses standard guideline note)..."
              className="w-full px-3 py-2 rounded-xl border border-maroon/20 bg-ivory text-base sm:text-xs"
            />
            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setRejectTarget(null)}
                className="min-h-[38px] px-4 rounded-full border border-maroon/20 bg-ivory font-semibold text-maroon-deep"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleMediaAction(rejectTarget.id, "reject_media", rejectReason)}
                className="min-h-[38px] px-4 rounded-full bg-red-800 text-white font-semibold"
              >
                Confirm Reject
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(confirmAction)}
        title={confirmAction?.type === "purge" ? "Execute Irreversible DPDP Purge?" : "Suspend Member Account?"}
        description={
          confirmAction?.type === "purge"
            ? `Permanently erase ${confirmAction.label}'s profile, photos, chats, and credentials? Legal GST billing records remain anonymized.`
            : `Suspend ${confirmAction?.label ?? "this account"} and revoke active sessions immediately?`
        }
        confirmLabel={confirmAction?.type === "purge" ? "Permanent Purge" : "Suspend Account"}
        tone="danger"
        onCancel={() => setConfirmAction(null)}
        onConfirm={() => void runConfirmedSafety()}
      />
    </div>
  );
}
