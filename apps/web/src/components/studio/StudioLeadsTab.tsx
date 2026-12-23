"use client";

import React, { useCallback, useEffect, useState } from "react";
import { LayoutGrid, List, Search, Star, Trash2, UserPlus } from "lucide-react";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { useToast } from "@/components/ToastProvider";
import { StudioKanbanSkeleton } from "./StudioSkeletons";
import {
  formatIstDateTime,
  type IntakeDraftPrefill,
  type StaffRole,
  type StudioLeadsResponse,
} from "./studioTypes";

const STAGES: StudioLeadsResponse["leads"][number]["status"][] = ["NEW", "CALLED", "SHORTLISTED", "CONVERTED", "CLOSED"];

export function StudioLeadsTab({
  staffRole,
  onConvertLeadToIntake,
  onLeadsChanged,
}: {
  staffRole: StaffRole;
  onConvertLeadToIntake: (draft: IntakeDraftPrefill) => void;
  onLeadsChanged: () => void;
}) {
  const { toast } = useToast();
  const [subTab, setSubTab] = useState<"leads" | "careers">("leads");
  const [viewMode, setViewMode] = useState<"kanban" | "table">("kanban");
  const [q, setQ] = useState("");
  const [sourceFilter, setSourceFilter] = useState("ALL");
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<StudioLeadsResponse | null>(null);
  const [selectedLeadId, setSelectedLeadId] = useState<string | null>(null);
  const [checkedIds, setCheckedIds] = useState<string[]>([]);
  const [bulkStatus, setBulkStatus] = useState<"CALLED" | "SHORTLISTED" | "CLOSED">("CALLED");
  const [deleteLeadId, setDeleteLeadId] = useState<string | null>(null);
  const [noteEdit, setNoteEdit] = useState("");
  const [followUpEdit, setFollowUpEdit] = useState("");
  const [rmEdit, setRmEdit] = useState("");

  const isSuperAdmin = staffRole === "SUPER_ADMIN";

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const sp = new URLSearchParams();
      if (q.trim()) sp.set("q", q.trim());
      if (sourceFilter !== "ALL") sp.set("source", sourceFilter);
      const res = await fetch(`/api/studio/leads?${sp.toString()}`, { cache: "no-store" });
      const j = (await res.json().catch(() => ({}))) as StudioLeadsResponse;
      if (res.ok && j.ok) setData(j);
    } catch {
      toast.error("Failed to fetch CRM leads & careers inbox.");
    } finally {
      setLoading(false);
    }
  }, [q, sourceFilter, toast]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const activeLead = data?.leads.find((l) => l.id === selectedLeadId) ?? null;

  useEffect(() => {
    if (!activeLead) return;
    setNoteEdit(activeLead.staffNotes ?? "");
    setFollowUpEdit(activeLead.followUpAt ? activeLead.followUpAt.slice(0, 16) : "");
    setRmEdit(activeLead.assignedRmId ?? "");
  }, [activeLead]);

  const patchLead = async (
    leadId: string,
    payload: { status?: string; staffNotes?: string; priority?: boolean; followUpAt?: string | null; assignedRmId?: string | null }
  ) => {
    const res = await fetch("/api/studio/leads", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ entity: "lead", leadId, ...payload }),
    });
    const j = (await res.json().catch(() => ({}))) as { error?: string };
    if (!res.ok) {
      toast.error(j.error ?? "Unable to update lead.");
      return;
    }
    toast.success("Lead pipeline updated.");
    await loadData();
    onLeadsChanged();
  };

  const runBulkStatus = async () => {
    if (!checkedIds.length) return;
    const res = await fetch("/api/studio/leads", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ leadIds: checkedIds, status: bulkStatus }),
    });
    if (res.ok) {
      toast.success(`Updated ${checkedIds.length} leads to ${bulkStatus}.`);
      setCheckedIds([]);
      await loadData();
      onLeadsChanged();
    } else {
      toast.error("Bulk update failed.");
    }
  };

  const confirmDeleteLead = async () => {
    if (!deleteLeadId) return;
    const res = await fetch(`/api/studio/leads?id=${deleteLeadId}`, { method: "DELETE" });
    if (res.ok) {
      toast.success("Lead deleted.");
      if (selectedLeadId === deleteLeadId) setSelectedLeadId(null);
      setDeleteLeadId(null);
      await loadData();
      onLeadsChanged();
    } else {
      toast.error("Only Super Admin may delete leads.");
    }
  };

  const patchApplication = async (applicationId: string, status: "NEW" | "REVIEWED" | "ARCHIVED") => {
    const res = await fetch("/api/studio/leads", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ entity: "job_application", applicationId, status }),
    });
    if (res.ok) {
      toast.success(`Applicant marked ${status}.`);
      await loadData();
    } else {
      toast.error("Failed to update application.");
    }
  };

  const uniqueSources = Array.from(new Set((data?.leads ?? []).map((l) => l.source))).sort();

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div role="tablist" className="flex flex-wrap gap-2">
          <button
            type="button"
            role="tab"
            aria-selected={subTab === "leads"}
            onClick={() => setSubTab("leads")}
            className={`min-h-[42px] px-4 rounded-full text-xs font-semibold border ${
              subTab === "leads"
                ? "bg-maroon-deep text-ivory border-maroon-deep"
                : "bg-cream text-maroon-deep border-maroon/20"
            }`}
          >
            Family & Concierge Leads ({data?.leads.length ?? 0})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={subTab === "careers"}
            onClick={() => setSubTab("careers")}
            className={`min-h-[42px] px-4 rounded-full text-xs font-semibold border ${
              subTab === "careers"
                ? "bg-maroon-deep text-ivory border-maroon-deep"
                : "bg-cream text-maroon-deep border-maroon/20"
            }`}
          >
            Careers Applications ({data?.applications.length ?? 0})
          </button>
        </div>

        {subTab === "leads" && (
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#5A444B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Name, mobile, city..."
                aria-label="Search leads"
                className="pl-8 pr-3 py-2 min-h-[40px] rounded-xl bg-cream border border-maroon/20 text-base sm:text-xs"
              />
            </div>
            <select
              aria-label="Filter lead source"
              value={sourceFilter}
              onChange={(e) => setSourceFilter(e.target.value)}
              className="min-h-[40px] px-3 rounded-xl bg-cream border border-maroon/20 text-xs font-semibold"
            >
              <option value="ALL">All Sources</option>
              {uniqueSources.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
            <div className="inline-flex rounded-full bg-cream border border-maroon/20 p-1">
              <button
                type="button"
                onClick={() => setViewMode("kanban")}
                className={`px-3 py-1 rounded-full text-xs font-semibold inline-flex items-center gap-1 ${
                  viewMode === "kanban" ? "bg-maroon-deep text-ivory" : "text-maroon-deep"
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" /> Kanban
              </button>
              <button
                type="button"
                onClick={() => setViewMode("table")}
                className={`px-3 py-1 rounded-full text-xs font-semibold inline-flex items-center gap-1 ${
                  viewMode === "table" ? "bg-maroon-deep text-ivory" : "text-maroon-deep"
                }`}
              >
                <List className="w-3.5 h-3.5" /> Table
              </button>
            </div>
          </div>
        )}
      </div>

      {loading && !data ? (
        <StudioKanbanSkeleton />
      ) : subTab === "leads" ? (
        <div className="space-y-4">
          {viewMode === "kanban" ? (
            <div className="grid sm:grid-cols-2 xl:grid-cols-5 gap-3">
              {STAGES.map((stage) => {
                const colLeads = (data?.leads ?? []).filter((l) => l.status === stage);
                return (
                  <div key={stage} className="bg-cream border border-maroon/15 rounded-2xl p-3 flex flex-col gap-2.5 min-h-[280px]">
                    <div className="flex items-center justify-between px-1 pb-1.5 border-b border-maroon/10">
                      <span className="text-xs font-bold uppercase tracking-wider text-maroon-deep">{stage}</span>
                      <span className="px-2 py-0.5 rounded-full bg-parchment text-[11px] font-bold tabular-nums text-maroon-deep">
                        {colLeads.length}
                      </span>
                    </div>
                    <div className="space-y-2.5 flex-1">
                      {colLeads.map((l) => (
                        <div
                          key={l.id}
                          className={`p-3 rounded-xl bg-ivory border text-xs space-y-1.5 cursor-pointer transition-colors ${
                            selectedLeadId === l.id ? "border-maroon-deep ring-1 ring-maroon-deep/30" : "border-maroon/15 hover:border-maroon/35"
                          }`}
                          onClick={() => setSelectedLeadId(l.id)}
                        >
                          <div className="flex items-start justify-between gap-1.5">
                            <span className="font-bold text-maroon-deep truncate">
                              {l.name?.trim() || l.email || "Family Enquiry"}
                            </span>
                            <button
                              type="button"
                              aria-label="Toggle priority star"
                              onClick={(e) => {
                                e.stopPropagation();
                                void patchLead(l.id, { priority: !l.priority });
                              }}
                              className="p-0.5 shrink-0"
                            >
                              <Star className={`w-3.5 h-3.5 ${l.priority ? "fill-amber-500 text-amber-600" : "text-[#8A757B]"}`} />
                            </button>
                          </div>
                          <div className="text-[11px] text-[#5A444B] tabular-nums truncate">
                            {l.mobile?.trim() || l.email || "—"} · {l.city ?? "India"}
                          </div>
                          <div className="flex flex-wrap gap-1">
                            <span className="px-1.5 py-0.5 rounded bg-cream border border-maroon/10 text-[10px] font-semibold">
                              {l.source}
                            </span>
                            {l.assignedRmLabel && (
                              <span className="px-1.5 py-0.5 rounded bg-amber-50 text-amber-950 text-[10px] font-semibold truncate max-w-[120px]">
                                {l.assignedRmLabel}
                              </span>
                            )}
                          </div>
                          {l.staffNotes && <p className="text-[11px] text-[#4E3B41] line-clamp-2">{l.staffNotes}</p>}
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="bg-cream border border-maroon/15 rounded-2xl overflow-hidden">
              {checkedIds.length > 0 && (
                <div className="px-4 py-2.5 bg-amber-50 border-b border-amber-200 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-bold text-amber-950">{checkedIds.length} selected</span>
                  <div className="flex items-center gap-2">
                    <select
                      aria-label="Bulk status"
                      value={bulkStatus}
                      onChange={(e) => setBulkStatus(e.target.value as "CALLED" | "SHORTLISTED" | "CLOSED")}
                      className="px-2.5 py-1.5 rounded-lg border border-maroon/20 bg-white"
                    >
                      <option value="CALLED">Mark CALLED</option>
                      <option value="SHORTLISTED">Mark SHORTLISTED</option>
                      <option value="CLOSED">Mark CLOSED</option>
                    </select>
                    <button
                      type="button"
                      onClick={() => void runBulkStatus()}
                      className="px-3 py-1.5 rounded-full bg-maroon-deep text-ivory font-semibold"
                    >
                      Apply Bulk
                    </button>
                  </div>
                </div>
              )}
              <div role="region" tabIndex={0} aria-label="Leads CRM Table" className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="sticky top-0 bg-[#F4ECE0] border-b border-maroon/15 text-[#4E3B41]">
                    <tr>
                      <th className="py-2.5 px-3 w-8" />
                      <th className="py-2.5 px-3 font-bold uppercase">Enquiry</th>
                      <th className="py-2.5 px-3 font-bold uppercase">Source & Topic</th>
                      <th className="py-2.5 px-3 font-bold uppercase">Stage</th>
                      <th className="py-2.5 px-3 font-bold uppercase">RM & Follow-Up</th>
                      <th className="py-2.5 px-4 text-right font-bold uppercase">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-maroon/10">
                    {(data?.leads ?? []).map((l) => (
                      <tr key={l.id} className="hover:bg-ivory">
                        <td className="py-2.5 px-3">
                          <input aria-label="Select this lead"
                            type="checkbox"
                            checked={checkedIds.includes(l.id)}
                            onChange={(e) =>
                              setCheckedIds(
                                e.target.checked ? [...checkedIds, l.id] : checkedIds.filter((id) => id !== l.id)
                              )
                            }
                          />
                        </td>
                        <td className="py-2.5 px-3">
                          <div className="font-bold text-maroon-deep">{l.name}</div>
                          <div className="text-[11px] text-[#5A444B] tabular-nums">{l.mobile} · {l.city ?? "—"}</div>
                        </td>
                        <td className="py-2.5 px-3">
                          <div className="font-semibold">{l.source}</div>
                          <div className="text-[11px] text-[#5A444B] truncate max-w-[200px]">{l.topic ?? l.message ?? "—"}</div>
                        </td>
                        <td className="py-2.5 px-3 font-bold text-maroon-deep">{l.status}</td>
                        <td className="py-2.5 px-3 text-[11px] text-[#5A444B]">
                          {l.assignedRmLabel ?? "Unassigned"} {l.followUpAt ? `· ${formatIstDateTime(l.followUpAt)}` : ""}
                        </td>
                        <td className="py-2.5 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => setSelectedLeadId(l.id)}
                            className="px-3 py-1.5 rounded-full bg-maroon-deep text-ivory font-semibold"
                          >
                            Manage
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Selected Lead Inspector Card */}
          {activeLead && (
            <section className="bg-cream border-2 border-maroon/25 rounded-2xl p-5 space-y-4 text-xs">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#7A5612]">
                    Selected Lead · {activeLead.source} · {formatIstDateTime(activeLead.createdAt)}
                  </span>
                  <h3 className="font-serif text-xl font-bold text-maroon-deep">
                    {activeLead.name} ({activeLead.mobile})
                  </h3>
                  {activeLead.message && <p className="text-[#4E3B41] mt-1">{activeLead.message}</p>}
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const parts = activeLead.name.trim().split(/\s+/);
                      onConvertLeadToIntake({
                        leadId: activeLead.id,
                        firstName: parts[0] ?? "",
                        lastName: parts.slice(1).join(" ") || "Family",
                        mobile: activeLead.mobile,
                        citySlug: activeLead.city ?? "new-delhi",
                      });
                    }}
                    className="inline-flex items-center gap-1.5 min-h-[38px] px-4 rounded-full bg-emerald-800 text-white font-semibold"
                  >
                    <UserPlus className="w-3.5 h-3.5" /> Convert to Office Biodata
                  </button>
                  {isSuperAdmin && (
                    <button
                      type="button"
                      onClick={() => setDeleteLeadId(activeLead.id)}
                      className="inline-flex items-center gap-1 min-h-[38px] px-3.5 rounded-full bg-red-800 text-white font-semibold"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Delete
                    </button>
                  )}
                </div>
              </div>

              <div className="grid md:grid-cols-4 gap-3 items-end">
                <label className="space-y-1">
                  <span className="font-semibold text-maroon-deep">Stage</span>
                  <select
                    value={activeLead.status}
                    onChange={(e) => void patchLead(activeLead.id, { status: e.target.value })}
                    className="w-full min-h-[40px] px-3 rounded-xl border border-maroon/20 bg-ivory text-base sm:text-xs"
                  >
                    {STAGES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-maroon-deep">Assign RM</span>
                  <select
                    value={rmEdit}
                    onChange={(e) => setRmEdit(e.target.value)}
                    className="w-full min-h-[40px] px-3 rounded-xl border border-maroon/20 bg-ivory text-base sm:text-xs"
                  >
                    <option value="">Unassigned</option>
                    {(data?.staffList ?? []).map((st) => (
                      <option key={st.id} value={st.id}>
                        {st.email ?? st.memberCode}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-maroon-deep">Follow-Up Time</span>
                  <input
                    type="datetime-local"
                    value={followUpEdit}
                    onChange={(e) => setFollowUpEdit(e.target.value)}
                    className="w-full min-h-[40px] px-3 rounded-xl border border-maroon/20 bg-ivory text-base sm:text-xs"
                  />
                </label>
                <button
                  type="button"
                  onClick={() =>
                    void patchLead(activeLead.id, {
                      assignedRmId: rmEdit || null,
                      followUpAt: followUpEdit || null,
                      staffNotes: noteEdit,
                    })
                  }
                  className="min-h-[40px] px-4 rounded-full bg-maroon-deep text-ivory font-semibold"
                >
                  Save Lead Notes & Schedule
                </button>
              </div>
              <textarea aria-label="Write RM call summary or family expectations"
                rows={2}
                value={noteEdit}
                onChange={(e) => setNoteEdit(e.target.value)}
                placeholder="Write RM call summary or family expectations..."
                className="w-full px-3 py-2 rounded-xl border border-maroon/20 bg-ivory text-base sm:text-sm"
              />
            </section>
          )}
        </div>
      ) : (
        <section className="space-y-3">
          {(data?.applications ?? []).map((a) => (
            <div key={a.id} className="bg-cream border border-maroon/15 rounded-2xl p-4 flex flex-wrap justify-between gap-4 text-xs">
              <div className="space-y-1 max-w-2xl">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-bold text-[#7A5612]">{a.jobTitle}</span>
                  <span className="px-2 py-0.5 rounded-full bg-parchment font-bold text-maroon-deep">{a.status}</span>
                  <span className="text-[#5A444B]">{formatIstDateTime(a.createdAt)}</span>
                </div>
                <div className="font-serif text-base font-bold text-maroon-deep">
                  {a.applicantName} · {a.mobile} · {a.email}
                </div>
                {a.coverNote && <p className="text-ink bg-ivory p-2.5 rounded-xl border border-maroon/10">{a.coverNote}</p>}
              </div>
              <div className="flex flex-wrap items-start gap-2">
                {a.status !== "REVIEWED" && (
                  <button
                    type="button"
                    onClick={() => void patchApplication(a.id, "REVIEWED")}
                    className="min-h-[38px] px-3.5 rounded-full bg-emerald-800 text-white font-semibold"
                  >
                    Mark Reviewed
                  </button>
                )}
                {a.status !== "ARCHIVED" && (
                  <button
                    type="button"
                    onClick={() => void patchApplication(a.id, "ARCHIVED")}
                    className="min-h-[38px] px-3.5 rounded-full border border-maroon/20 bg-ivory font-semibold text-maroon-deep"
                  >
                    Archive
                  </button>
                )}
              </div>
            </div>
          ))}
          {(data?.applications.length ?? 0) === 0 && (
            <div className="bg-cream border border-maroon/12 rounded-2xl p-8 text-center text-xs text-[#5A444B]">
              No job applications submitted yet.
            </div>
          )}
        </section>
      )}

      <ConfirmDialog
        open={Boolean(deleteLeadId)}
        title="Delete Enquiry Lead?"
        description="This permanently deletes this CRM lead record. Use stage CLOSED if you wish to keep lead history."
        confirmLabel="Delete Lead"
        tone="danger"
        onCancel={() => setDeleteLeadId(null)}
        onConfirm={() => void confirmDeleteLead()}
      />
    </div>
  );
}
