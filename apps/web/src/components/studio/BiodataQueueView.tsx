"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  Clock,
  FilePlus2,
  FolderOpen,
  Loader2,
  Search,
  ShieldCheck,
  Trash2,
  Upload,
  UserCheck,
  XCircle,
} from "lucide-react";
import { useToast } from "@/components/ToastProvider";
import type { StaffRole } from "./studioTypes";

export interface QueueItemRow {
  id: string;
  queueNumber: number;
  status: "TO_CHECK" | "IN_PROGRESS" | "SECOND_CHECK" | "APPROVED" | "REJECTED";
  sourceFormat: string;
  filename: string;
  candidateName: string;
  gender: string | null;
  age: number | null;
  cityLabel: string | null;
  mobile: string | null;
  photoCount: number;
  claimedById: string | null;
  claimedByLabel: string | null;
  firstCheckedById: string | null;
  firstCheckedByLabel: string | null;
  reviewedById: string | null;
  reviewedByLabel: string | null;
  approvedUserId: string | null;
  rejectionReason: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface HydratedQueueItem {
  id: string;
  queueNumber: number;
  status: QueueItemRow["status"];
  sourceFormat: string;
  filename: string;
  candidateName: string;
  rawText: string;
  draftPayload: {
    coreForm?: Record<string, unknown>;
    extendedForm?: Record<string, unknown>;
    staffNotes?: string;
    autoFilledKeys?: string[];
    checkKeys?: string[];
    additionalMobiles?: { label: string; mobile: string }[];
    leadId?: string;
  };
  firstCheckedById: string | null;
  approvedUserId: string | null;
  photos: { key: string; mimeType: string; dataUrl: string }[];
}

export interface QueueResponsePayload {
  ok: boolean;
  error?: string;
  secondCheckEnabled: boolean;
  kpis: {
    toCheck: number;
    inProgress: number;
    secondCheck: number;
    withMe: number;
    myApprovedToday: number;
    myApprovedWeek: number;
    approvedTotal: number;
    rejectedTotal: number;
    directoryProfilesTotal?: number;
    totalAll: number;
  };
  items: QueueItemRow[];
  teamProgress: {
    userId: string;
    label: string;
    role: string;
    approvedToday: number;
    last7Days: number;
    allTime: number;
  }[];
}

function relativeAgo(iso: string): string {
  const diffMs = Math.max(0, Date.now() - new Date(iso).getTime());
  const mins = Math.floor(diffMs / 60_000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

export function BiodataQueueView({
  staffRole,
  onOpenWorkspace,
  onEnqueueFiles,
  onHydrateItemsIntoWorkspace,
  onOpenMember,
  onSecondCheckChanged,
  onQueueMetaChanged,
  refreshSignal = 0,
}: {
  staffRole: StaffRole;
  onOpenWorkspace: () => void;
  onEnqueueFiles: (files: FileList | File[]) => Promise<void>;
  onHydrateItemsIntoWorkspace: (items: HydratedQueueItem[]) => Promise<void>;
  onOpenMember?: (userId: string) => void;
  onSecondCheckChanged?: (enabled: boolean) => void;
  onQueueMetaChanged?: (pendingCount: number, secondCheckEnabled: boolean) => void;
  refreshSignal?: number;
}) {
  const { toast } = useToast();
  const [statusFilter, setStatusFilter] = useState<"TO_CHECK" | "SECOND_CHECK" | "APPROVED" | "REJECTED" | "ALL">("TO_CHECK");
  const [onlyMine, setOnlyMine] = useState(false);
  const [q, setQ] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [data, setData] = useState<QueueResponsePayload | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [rejectModalOpen, setRejectModalOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState("");
  const [deleteTargetIds, setDeleteTargetIds] = useState<string[] | null>(null);
  const [dragging, setDragging] = useState(false);

  const isSuperAdmin = staffRole === "SUPER_ADMIN";

  const onQueueMetaChangedRef = React.useRef(onQueueMetaChanged);
  onQueueMetaChangedRef.current = onQueueMetaChanged;

  const loadQueue = useCallback(async () => {
    setLoading(true);
    try {
      const sp = new URLSearchParams();
      sp.set("status", statusFilter);
      if (onlyMine) sp.set("onlyMine", "1");
      if (q.trim()) sp.set("q", q.trim());
      const res = await fetch(`/api/studio/intake-queue?${sp.toString()}`, { cache: "no-store" });
      const j = (await res.json().catch(() => ({}))) as QueueResponsePayload;
      if (res.ok && j.ok) {
        setData(j);
        onQueueMetaChangedRef.current?.(
          (j.kpis?.toCheck ?? 0) + (j.kpis?.secondCheck ?? 0),
          Boolean(j.secondCheckEnabled)
        );
      } else {
        toast.error(j.error ?? "Unable to load Biodata Queue.");
      }
    } catch {
      toast.error("Unable to load Biodata Queue.");
    } finally {
      setLoading(false);
    }
  }, [statusFilter, onlyMine, q, toast]);

  useEffect(() => {
    void loadQueue();
  }, [loadQueue, refreshSignal]);

  const openSelectedInWorkspace = async (idsToOpen?: string[]) => {
    const ids = idsToOpen ?? selectedIds;
    if (ids.length === 0) return;
    setBusy(true);
    try {
      const res = await fetch("/api/studio/intake-queue", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "open_items", itemIds: ids }),
      });
      const j = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        items?: HydratedQueueItem[];
        error?: string;
      };
      if (!res.ok || !j.items?.length) {
        toast.error(j.error ?? "Could not open queue items.");
        return;
      }
      await onHydrateItemsIntoWorkspace(j.items);
      setSelectedIds([]);
      await loadQueue();
    } catch {
      toast.error("Network error opening items.");
    } finally {
      setBusy(false);
    }
  };

  const submitRejectSelected = async () => {
    if (selectedIds.length === 0) return;
    setBusy(true);
    try {
      const res = await fetch("/api/studio/intake-queue", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "reject_item",
          itemIds: selectedIds,
          reason: rejectReason.trim() || "Incomplete or unclear biodata",
        }),
      });
      const j = (await res.json().catch(() => ({}))) as { rejectedCount?: number; error?: string };
      if (!res.ok) {
        toast.error(j.error ?? "Failed rejecting selected rows.");
        return;
      }
      toast.success(`Marked ${j.rejectedCount ?? selectedIds.length} biodata row(s) as Rejected.`);
      setSelectedIds([]);
      setRejectModalOpen(false);
      setRejectReason("");
      await loadQueue();
    } finally {
      setBusy(false);
    }
  };

  const submitDeleteItems = async () => {
    if (!isSuperAdmin || !deleteTargetIds || deleteTargetIds.length === 0) return;
    setBusy(true);
    try {
      const res = await fetch("/api/studio/intake-queue", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "delete_item", itemIds: deleteTargetIds }),
      });
      const j = (await res.json().catch(() => ({}))) as { deletedCount?: number; error?: string };
      if (!res.ok) {
        toast.error(j.error ?? "Failed deleting selected queue row(s).");
        return;
      }
      toast.success(`Deleted ${j.deletedCount ?? deleteTargetIds.length} queue row(s).`);
      setSelectedIds((prev) => prev.filter((id) => !deleteTargetIds.includes(id)));
      setDeleteTargetIds(null);
      await loadQueue();
    } catch {
      toast.error("Network error deleting queue row(s).");
    } finally {
      setBusy(false);
    }
  };

  const toggleSecondCheck = async () => {
    if (!isSuperAdmin || !data) return;
    const nextVal = !data.secondCheckEnabled;
    const res = await fetch("/api/studio/intake-queue", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "toggle_second_check", enabled: nextVal }),
    });
    const j = (await res.json().catch(() => ({}))) as { ok?: boolean; secondCheckEnabled?: boolean; error?: string };
    if (!res.ok) {
      toast.error(j.error ?? "Only Super Admin can change this.");
      return;
    }
    setData((prev) => (prev ? { ...prev, secondCheckEnabled: nextVal } : prev));
    onSecondCheckChanged?.(nextVal);
    toast.success(nextVal ? "Second check before approval enabled." : "Direct approval restored.");
    await loadQueue();
  };

  const k = data?.kpis;
  const rows = data?.items ?? [];

  return (
    <div className="space-y-5">
      {/* Header Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-serif text-xl sm:text-2xl font-bold text-maroon-deep">
            Biodata Intake Queue
          </h2>
          <p className="text-xs text-[#59464B]">
            Upload many biodatas to the shared Rohini queue, claim tabs across staff, track daily approvals, or log rejections.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onOpenWorkspace}
            className="min-h-[38px] px-4 rounded-xl border border-maroon/25 bg-cream hover:bg-ivory text-xs font-semibold text-maroon-deep inline-flex items-center gap-1.5"
          >
            <FolderOpen className="w-3.5 h-3.5" aria-hidden="true" /> Open Workspace
          </button>
          <label className="cursor-pointer min-h-[38px] px-4 rounded-xl bg-maroon-deep hover:bg-maroon text-ivory text-xs font-bold inline-flex items-center gap-1.5">
            <Upload className="w-3.5 h-3.5" aria-hidden="true" /> Upload to Queue
            <input
              type="file"
              multiple
              accept=".pdf,.docx,.doc,.rtf,.odt,.txt,.html,.htm,image/*"
              onChange={(e) => {
                if (e.target.files?.length) void onEnqueueFiles(e.target.files);
                e.target.value = "";
              }}
              className="sr-only"
            />
          </label>
        </div>
      </div>

      {/* 4 KPI Cards (matching Rohini desk rhythm) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-maroon-deep text-ivory rounded-2xl p-4 shadow-sm space-y-1">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-gold-soft uppercase tracking-wider">
            <Clock className="w-3.5 h-3.5" /> To Check
          </div>
          <div className="font-serif text-3xl font-bold tabular-nums">{k?.toCheck ?? 0}</div>
          <div className="text-[11px] text-ivory/80 tabular-nums">
            {k?.inProgress ?? 0} in progress{data?.secondCheckEnabled ? ` · ${k?.secondCheck ?? 0} awaiting 2nd check` : ""}
          </div>
        </div>

        <div className="bg-cream border border-maroon/15 rounded-2xl p-4 space-y-1">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#5A444B] uppercase tracking-wider">
            <UserCheck className="w-3.5 h-3.5 text-maroon-deep" /> With Me
          </div>
          <div className="font-serif text-3xl font-bold text-maroon-deep tabular-nums">{k?.withMe ?? 0}</div>
          <div className="text-[11px] text-[#59464B]">opened by you, not finished</div>
        </div>

        <div className="bg-cream border border-maroon/15 rounded-2xl p-4 space-y-1">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#5A444B] uppercase tracking-wider">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" /> I Approved Today
          </div>
          <div className="font-serif text-3xl font-bold text-maroon-deep tabular-nums">{k?.myApprovedToday ?? 0}</div>
          <div className="text-[11px] text-[#59464B] tabular-nums">{k?.myApprovedWeek ?? 0} this week</div>
        </div>

        <div className="bg-cream border border-maroon/15 rounded-2xl p-4 space-y-1">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#5A444B] uppercase tracking-wider">
            <FilePlus2 className="w-3.5 h-3.5 text-[#7A5612]" /> Queue Approved
          </div>
          <div className="font-serif text-3xl font-bold text-maroon-deep tabular-nums">{k?.approvedTotal ?? 0}</div>
          <div className="text-[11px] text-[#59464B] tabular-nums">
            {typeof k?.directoryProfilesTotal === "number"
              ? `${k.directoryProfilesTotal} in directory · ${k?.rejectedTotal ?? 0} rejected`
              : `${k?.rejectedTotal ?? 0} rejected`}
          </div>
        </div>
      </div>

      {/* Dropzone into Queue */}
      <label
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          if (e.dataTransfer.files?.length) void onEnqueueFiles(e.dataTransfer.files);
        }}
        className={`block cursor-pointer rounded-2xl border-2 border-dashed p-6 text-center transition-colors ${
          dragging ? "border-maroon bg-maroon/5" : "border-maroon/20 bg-cream/70 hover:border-maroon/40 hover:bg-cream"
        }`}
      >
        <Upload className="w-6 h-6 text-maroon-deep mx-auto mb-2" aria-hidden="true" />
        <div className="text-sm font-bold text-maroon-deep">Drop many biodata files here</div>
        <p className="text-xs text-[#59464B] mt-0.5 max-w-xl mx-auto">
          PDF, Word (.docx/.doc), RTF, or photos — parsed right in your browser and saved to the Rohini queue across devices.
        </p>
        <input
          type="file"
          multiple
          accept=".pdf,.docx,.doc,.rtf,.odt,.txt,.html,.htm,image/*"
          onChange={(e) => {
            if (e.target.files?.length) void onEnqueueFiles(e.target.files);
            e.target.value = "";
          }}
          className="sr-only"
        />
      </label>

      {/* Filters & Batch Bar */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2.5 text-xs">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                ["TO_CHECK", `To check (${k?.toCheck ?? 0})`],
                ...(data?.secondCheckEnabled || (k?.secondCheck ?? 0) > 0
                  ? [["SECOND_CHECK", `2nd check (${k?.secondCheck ?? 0})`] as const]
                  : []),
                ["APPROVED", `Approved (${k?.approvedTotal ?? 0})`],
                ["REJECTED", `Rejected (${k?.rejectedTotal ?? 0})`],
                ["ALL", `All (${k?.totalAll ?? 0})`],
              ] as const
            ).map(([st, label]) => (
              <button
                key={st}
                type="button"
                onClick={() => {
                  setStatusFilter(st);
                  setSelectedIds([]);
                }}
                className={`min-h-[36px] px-3.5 rounded-full font-semibold border transition-colors ${
                  statusFilter === st
                    ? "bg-maroon-deep text-ivory border-maroon-deep"
                    : "bg-cream text-maroon-deep border-maroon/20 hover:bg-parchment/70"
                }`}
              >
                {label}
              </button>
            ))}

            <label className="ml-1 inline-flex items-center gap-2 cursor-pointer font-semibold text-maroon-deep px-2">
              <input
                type="checkbox"
                checked={onlyMine}
                onChange={(e) => setOnlyMine(e.target.checked)}
                className="accent-maroon"
              />
              Only mine
            </label>
          </div>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#5A444B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              aria-label="Search biodata queue"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search name, file name, mobile or #number..."
              className="w-72 pl-8 pr-3 py-2 min-h-[38px] rounded-xl bg-cream border border-maroon/20 text-base sm:text-xs"
            />
          </div>
        </div>

        {/* Selection Bar */}
        <div className="rounded-xl bg-parchment/60 border border-maroon/15 px-3.5 py-2 flex flex-wrap items-center gap-2.5 text-xs">
          <span className="font-bold text-maroon-deep tabular-nums">{selectedIds.length} selected</span>
          <button
            type="button"
            disabled={selectedIds.length === 0 || busy}
            onClick={() => void openSelectedInWorkspace()}
            className="min-h-[32px] px-3.5 rounded-lg bg-maroon-deep text-ivory hover:bg-maroon font-bold inline-flex items-center gap-1.5 disabled:opacity-40"
          >
            <FolderOpen className="w-3.5 h-3.5" aria-hidden="true" /> Open in workspace
          </button>
          <button
            type="button"
            disabled={selectedIds.length === 0 || busy}
            onClick={() => {
              setRejectReason("");
              setRejectModalOpen(true);
            }}
            className="min-h-[32px] px-3 rounded-lg border border-red-300 bg-red-50 text-red-900 font-semibold inline-flex items-center gap-1 disabled:opacity-40"
          >
            <XCircle className="w-3.5 h-3.5" aria-hidden="true" /> Reject
          </button>
          {isSuperAdmin && (
            <button
              type="button"
              disabled={selectedIds.length === 0 || busy}
              onClick={() => setDeleteTargetIds(selectedIds)}
              className="min-h-[32px] px-3 rounded-lg border border-maroon/20 bg-cream text-maroon-deep hover:bg-red-50 hover:text-red-900 font-semibold inline-flex items-center gap-1 disabled:opacity-40"
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" /> Delete
            </button>
          )}
          {selectedIds.length > 0 && (
            <button
              type="button"
              onClick={() => setSelectedIds([])}
              className="font-semibold text-[#5A444B] hover:text-maroon-deep underline"
            >
              Clear
            </button>
          )}
        </div>
      </div>

      {/* Queue Table */}
      <section className="bg-cream border border-maroon/15 rounded-2xl overflow-hidden">
        {loading && !data ? (
          <div className="p-8 text-center">
            <Loader2 className="w-5 h-5 animate-spin text-maroon mx-auto" />
          </div>
        ) : (
          <div role="region" tabIndex={0} aria-label="Biodata queue table" className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="bg-[#F4ECE0] border-b border-maroon/15 text-[#4E3B41]">
                <tr>
                  <th className="py-2.5 px-3 w-8">
                    <input
                      type="checkbox"
                      aria-label="Select all visible rows"
                      checked={rows.length > 0 && rows.every((r) => selectedIds.includes(r.id))}
                      onChange={(e) => setSelectedIds(e.target.checked ? rows.map((r) => r.id) : [])}
                    />
                  </th>
                  <th className="py-2.5 px-2 font-bold uppercase">#</th>
                  <th className="py-2.5 px-3 font-bold uppercase">Biodata</th>
                  <th className="py-2.5 px-3 font-bold uppercase">Age · Gender</th>
                  <th className="py-2.5 px-3 font-bold uppercase">City</th>
                  <th className="py-2.5 px-3 font-bold uppercase">Photos</th>
                  <th className="py-2.5 px-3 font-bold uppercase">Status</th>
                  <th className="py-2.5 px-3 font-bold uppercase">With</th>
                  <th className="py-2.5 px-3 font-bold uppercase text-right">Updated</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-maroon/10 tabular-nums">
                {rows.map((r) => {
                  const checked = selectedIds.includes(r.id);
                  return (
                    <tr key={r.id} className="hover:bg-ivory/80">
                      <td className="py-2.5 px-3">
                        <input
                          type="checkbox"
                          aria-label={`Select #${r.queueNumber} ${r.candidateName}`}
                          checked={checked}
                          onChange={(e) =>
                            setSelectedIds(e.target.checked ? [...selectedIds, r.id] : selectedIds.filter((id) => id !== r.id))
                          }
                        />
                      </td>
                      <td className="py-2.5 px-2 font-mono text-[#5A444B]">{r.queueNumber}</td>
                      <td className="py-2.5 px-3">
                        <button
                          type="button"
                          onClick={() => void openSelectedInWorkspace([r.id])}
                          className="font-bold text-maroon-deep hover:underline text-left block"
                        >
                          {r.candidateName || "Untitled"}
                        </button>
                        <div className="text-[11px] text-[#59464B] truncate max-w-[240px]">
                          {r.filename || r.sourceFormat}
                          {r.mobile ? ` · ${r.mobile}` : ""}
                        </div>
                        {r.status === "REJECTED" && r.rejectionReason && (
                          <div className="text-[11px] text-red-800 mt-0.5">Reason: {r.rejectionReason}</div>
                        )}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        {r.age ? `${r.age} yrs` : "—"}
                        {r.gender ? ` · ${r.gender === "groom" ? "Groom" : "Bride"}` : ""}
                      </td>
                      <td className="py-2.5 px-3 capitalize">{(r.cityLabel || "—").replace(/-/g, " ")}</td>
                      <td className="py-2.5 px-3">{r.photoCount > 0 ? `${r.photoCount} photo${r.photoCount === 1 ? "" : "s"}` : "—"}</td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                            r.status === "APPROVED"
                              ? "bg-emerald-100 text-emerald-900"
                              : r.status === "REJECTED"
                                ? "bg-red-100 text-red-900"
                                : r.status === "IN_PROGRESS"
                                  ? "bg-amber-100 text-amber-950"
                                  : r.status === "SECOND_CHECK"
                                    ? "bg-purple-100 text-purple-950"
                                    : "bg-sky-100 text-sky-900"
                          }`}
                        >
                          {r.status === "IN_PROGRESS"
                            ? "In progress"
                            : r.status === "SECOND_CHECK"
                              ? "2nd check"
                              : r.status === "TO_CHECK"
                                ? "To check"
                                : r.status}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-[#5A444B]">
                        {r.claimedByLabel ?? r.reviewedByLabel ?? r.firstCheckedByLabel ?? "—"}
                        {r.approvedUserId && onOpenMember && (
                          <button
                            type="button"
                            onClick={() => onOpenMember(r.approvedUserId!)}
                            className="ml-1.5 underline text-maroon-deep font-semibold"
                          >
                            View
                          </button>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-right text-[#5A444B] whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-2">
                          <span>{relativeAgo(r.updatedAt)}</span>
                          {isSuperAdmin && (
                            <button
                              type="button"
                              disabled={busy}
                              aria-label={`Delete queue row #${r.queueNumber} ${r.candidateName || "Untitled"}`}
                              title="Delete queue row"
                              onClick={() => setDeleteTargetIds([r.id])}
                              className="p-1.5 rounded-lg text-[#5A444B] hover:text-red-800 hover:bg-red-50 transition-colors disabled:opacity-40"
                            >
                              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {rows.length === 0 && (
                  <tr>
                    <td colSpan={9} className="py-8 text-center text-[#59464B]">
                      {statusFilter === "TO_CHECK" && ((k?.approvedTotal ?? 0) > 0 || (k?.rejectedTotal ?? 0) > 0)
                        ? "No pending biodatas in the queue right now. Switch to Approved, Rejected, or All above to review past items, or drop new files above."
                        : "No biodata items match this view yet. Drop files above or save tabs from the Workspace."}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Team Progress + Second Check Toggle */}
      <section className="bg-cream border border-maroon/15 rounded-2xl p-4 sm:p-5 space-y-3 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-serif text-base font-bold text-maroon-deep">Team progress</h3>
          <label className="inline-flex items-center gap-2 font-semibold text-maroon-deep">
            <input
              type="checkbox"
              disabled={!isSuperAdmin || !data || busy}
              checked={Boolean(data?.secondCheckEnabled)}
              onChange={() => void toggleSecondCheck()}
              className="accent-maroon"
            />
            <ShieldCheck className="w-3.5 h-3.5 text-[#9A6E1C]" aria-hidden="true" />
            <span>Second check before approval</span>
          </label>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="border-b border-maroon/12 text-[#5A444B] text-[11px] uppercase">
              <tr>
                <th className="py-2 px-3 font-bold">Executive</th>
                <th className="py-2 px-3 font-bold">Approved Today</th>
                <th className="py-2 px-3 font-bold">Last 7 Days</th>
                <th className="py-2 px-3 font-bold">All Time</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-maroon/10 tabular-nums">
              {(data?.teamProgress ?? []).map((t) => (
                <tr key={t.userId}>
                  <td className="py-2.5 px-3 font-semibold text-maroon-deep">
                    {t.label} <span className="text-[10px] font-normal text-[#5A444B]">({t.role})</span>
                  </td>
                  <td className="py-2.5 px-3">{t.approvedToday}</td>
                  <td className="py-2.5 px-3">{t.last7Days}</td>
                  <td className="py-2.5 px-3 font-bold">{t.allTime}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {rejectModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Reject selected biodata items"
          className="fixed inset-0 z-50 bg-maroon-deep/75 flex items-center justify-center p-4"
          onClick={() => {
            if (!busy) setRejectModalOpen(false);
          }}
        >
          <div
            className="w-full max-w-md bg-cream border border-maroon/20 rounded-2xl p-5 space-y-3 shadow-2xl text-xs"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="font-serif text-lg font-bold text-maroon-deep">Reject {selectedIds.length} Biodata Item(s)</h3>
            <div className="flex flex-wrap gap-1.5">
              {[
                "Incomplete biodata details / missing DOB",
                "Duplicate profile already on JustShadi",
                "Unusable or unreadable scanned file",
                "Phone number invalid or unreachable",
              ].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setRejectReason(preset)}
                  className="px-2.5 py-1 rounded-full bg-ivory border border-maroon/15 text-[11px] font-medium text-maroon-deep"
                >
                  {preset}
                </button>
              ))}
            </div>
            <textarea
              aria-label="Reason for rejecting selected biodata"
              rows={2}
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="Reason for rejecting this biodata..."
              className="w-full px-3 py-2 rounded-xl border border-maroon/20 bg-ivory text-base sm:text-xs"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => setRejectModalOpen(false)}
                className="min-h-[38px] px-4 rounded-full border border-maroon/20 bg-ivory font-semibold text-maroon-deep disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void submitRejectSelected()}
                className="min-h-[38px] px-4 rounded-full bg-red-800 text-white font-semibold inline-flex items-center gap-1 disabled:opacity-60"
              >
                {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" /> : <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />}
                {busy ? "Rejecting..." : "Mark Rejected"}
              </button>
            </div>
          </div>
        </div>
      )}

      {deleteTargetIds && deleteTargetIds.length > 0 && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Delete selected queue items"
          className="fixed inset-0 z-50 bg-maroon-deep/75 flex items-center justify-center p-4"
          onClick={() => {
            if (!busy) setDeleteTargetIds(null);
          }}
        >
          <div
            className="w-full max-w-sm bg-cream border border-maroon/20 rounded-2xl p-5 space-y-3 shadow-2xl text-xs"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="font-serif text-lg font-bold text-maroon-deep">
              Delete {deleteTargetIds.length} Queue Row{deleteTargetIds.length === 1 ? "" : "s"}?
            </h3>
            <p className="text-[#59464B]">
              Removes the selected queue log row{deleteTargetIds.length === 1 ? "" : "s"} permanently. Approved member profiles in the Member Directory are not affected.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => setDeleteTargetIds(null)}
                className="min-h-[38px] px-4 rounded-full border border-maroon/20 bg-ivory font-semibold text-maroon-deep disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void submitDeleteItems()}
                className="min-h-[38px] px-4 rounded-full bg-red-800 text-white font-semibold inline-flex items-center gap-1 disabled:opacity-60"
              >
                {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" /> : <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />}
                {busy ? "Deleting..." : "Delete"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
