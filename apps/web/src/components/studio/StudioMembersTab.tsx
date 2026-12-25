"use client";

import React, { useCallback, useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Eye, Search, SlidersHorizontal } from "lucide-react";
import { COMMUNITY_CANONICAL_MAP } from "@justshadi/shared";
import { useToast } from "@/components/ToastProvider";
import { StudioTableSkeleton } from "./StudioSkeletons";
import { MemberInspectorDrawer } from "./MemberInspectorDrawer";
import { MemberProfileViewModal } from "./MemberProfileViewModal";
import { type StaffRole, type StudioMemberRow } from "./studioTypes";

function MemberThumb({
  src,
  firstName,
  lastName,
  sizeClass = "w-11 h-11",
}: {
  src: string | null | undefined;
  firstName: string;
  lastName: string;
  sizeClass?: string;
}) {
  const [failed, setFailed] = useState(false);
  const initials = `${firstName?.trim().charAt(0) ?? ""}${lastName?.trim().charAt(0) ?? ""}`.toUpperCase() || "JS";

  if (!src || failed) {
    return (
      <div
        aria-hidden="true"
        className={`${sizeClass} rounded-xl shrink-0 border border-gold/40 bg-gradient-to-br from-[#3D0D1A] to-[#23060E] text-[#F3DDA6] font-serif text-sm font-bold flex items-center justify-center select-none`}
      >
        {initials}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt=""
      onError={() => setFailed(true)}
      className={`${sizeClass} rounded-xl object-cover object-top bg-parchment shrink-0 border border-maroon/15`}
    />
  );
}

interface StudioMembersTabProps {
  staffRole: StaffRole;
  initialQuery?: string;
  searchNonce?: number;
}

const UNIQUE_COMMUNITIES = Array.from(new Set(Object.values(COMMUNITY_CANONICAL_MAP))).sort();

export function StudioMembersTab({ staffRole, initialQuery = "", searchNonce = 0 }: StudioMembersTabProps) {
  const { toast } = useToast();
  const [q, setQ] = useState(initialQuery);
  const [debouncedQ, setDebouncedQ] = useState(initialQuery);
  const [gender, setGender] = useState("");
  const [status, setStatus] = useState("");
  const [verified, setVerified] = useState("");
  const [source, setSource] = useState("");
  const [community, setCommunity] = useState("");
  const [sort, setSort] = useState("newest");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [members, setMembers] = useState<StudioMemberRow[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [viewId, setViewId] = useState<string | null>(null);
  const [inspectId, setInspectId] = useState<string | null>(null);

  useEffect(() => {
    if (initialQuery) {
      setQ(initialQuery);
      setDebouncedQ(initialQuery);
      setPage(1);
    }
  }, [initialQuery, searchNonce]);

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedQ(q);
      setPage(1);
    }, 260);
    return () => clearTimeout(t);
  }, [q]);

  const loadMembers = useCallback(async () => {
    setLoading(true);
    try {
      const sp = new URLSearchParams();
      sp.set("page", String(page));
      sp.set("limit", "25");
      sp.set("sort", sort);
      if (debouncedQ.trim()) sp.set("q", debouncedQ.trim());
      if (gender) sp.set("gender", gender);
      if (status) sp.set("status", status);
      if (verified) sp.set("verified", verified);
      if (source) sp.set("source", source);
      if (community) sp.set("community", community);

      const res = await fetch(`/api/studio/members?${sp.toString()}`, { cache: "no-store" });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        members?: StudioMemberRow[];
        total?: number;
        totalPages?: number;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        toast.error(data.error ?? "Failed to load directory.");
        return;
      }
      setMembers(data.members ?? []);
      setTotal(data.total ?? 0);
      setTotalPages(data.totalPages ?? 1);
    } catch {
      toast.error("Network error loading member directory.");
    } finally {
      setLoading(false);
    }
  }, [page, sort, debouncedQ, gender, status, verified, source, community, toast]);

  useEffect(() => {
    void loadMembers();
  }, [loadMembers]);

  return (
    <div className="space-y-4">
      {/* Search & Filter Toolbar */}
      <section className="bg-cream border border-maroon/15 rounded-2xl p-4 space-y-3 print:hidden">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-4 h-4 text-[#5A444B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search by JS code, 10-digit mobile, email, name, gotra, or city..."
              aria-label="Search member directory"
              className="w-full pl-10 pr-3 py-2.5 min-h-[44px] rounded-xl bg-ivory border border-maroon/20 text-base sm:text-sm"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <select
              aria-label="Filter gender"
              value={gender}
              onChange={(e) => {
                setGender(e.target.value);
                setPage(1);
              }}
              className="min-h-[44px] px-3 rounded-xl bg-ivory border border-maroon/20 font-medium text-base sm:text-xs"
            >
              <option value="">All Genders</option>
              <option value="bride">Brides</option>
              <option value="groom">Grooms</option>
            </select>

            <select
              aria-label="Filter verification"
              value={verified}
              onChange={(e) => {
                setVerified(e.target.value);
                setPage(1);
              }}
              className="min-h-[44px] px-3 rounded-xl bg-ivory border border-maroon/20 font-medium text-base sm:text-xs"
            >
              <option value="">All Verification</option>
              <option value="blue_shield">Blue-Shield Only</option>
              <option value="office">Office Verified</option>
              <option value="unverified">Unverified</option>
            </select>

            <select
              aria-label="Filter account status"
              value={status}
              onChange={(e) => {
                setStatus(e.target.value);
                setPage(1);
              }}
              className="min-h-[44px] px-3 rounded-xl bg-ivory border border-maroon/20 font-medium text-base sm:text-xs"
            >
              <option value="">All Statuses</option>
              <option value="ACTIVE">Active</option>
              <option value="PAUSED">Paused</option>
              <option value="SUSPENDED">Suspended</option>
              <option value="DELETION_PENDING">Deletion Pending</option>
            </select>

            <select
              aria-label="Filter registration source"
              value={source}
              onChange={(e) => {
                setSource(e.target.value);
                setPage(1);
              }}
              className="min-h-[44px] px-3 rounded-xl bg-ivory border border-maroon/20 font-medium text-base sm:text-xs"
            >
              <option value="">All Sources</option>
              <option value="office">Rohini Office Created</option>
              <option value="self">Self Registered</option>
            </select>

            <select
              aria-label="Filter community"
              value={community}
              onChange={(e) => {
                setCommunity(e.target.value);
                setPage(1);
              }}
              className="min-h-[44px] px-3 rounded-xl bg-ivory border border-maroon/20 font-medium text-base sm:text-xs"
            >
              <option value="">All Communities</option>
              {UNIQUE_COMMUNITIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>

            <select
              aria-label="Sort members"
              value={sort}
              onChange={(e) => {
                setSort(e.target.value);
                setPage(1);
              }}
              className="min-h-[44px] px-3 rounded-xl bg-ivory border border-maroon/20 font-medium text-base sm:text-xs"
            >
              <option value="newest">Sort: Newest</option>
              <option value="completion">Sort: Completion %</option>
              <option value="login">Sort: Recent Login</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#5A444B] tabular-nums">
          <div className="inline-flex items-center gap-1.5">
            <SlidersHorizontal className="w-3.5 h-3.5" />
            Showing <strong>{members.length}</strong> of <strong>{total.toLocaleString("en-IN")}</strong> family accounts
          </div>
          {(q || gender || status || verified || source || community) && (
            <button
              type="button"
              onClick={() => {
                setQ("");
                setGender("");
                setStatus("");
                setVerified("");
                setSource("");
                setCommunity("");
                setPage(1);
              }}
              className="underline font-semibold text-maroon-deep"
            >
              Reset Filters
            </button>
          )}
        </div>
      </section>

      {loading ? (
        <StudioTableSkeleton rows={8} />
      ) : (
        <section className="bg-cream border border-maroon/15 rounded-2xl overflow-hidden print:hidden">
          <div className="px-5 py-3 border-b border-maroon/10 flex items-center justify-between gap-3">
            <h2 id="studio-members-table-title" className="font-serif text-lg font-bold text-maroon-deep">
              Registered Brides, Grooms & Office Families
            </h2>
            <span className="text-xs text-[#5A444B] tabular-nums shrink-0 whitespace-nowrap">
              Page {page} of {totalPages}
            </span>
          </div>

          {/* Mobile Thumb-Friendly Card List (< md) */}
          <div className="md:hidden divide-y divide-maroon/10">
            {members.map((m) => (
              <div key={m.userId} className="p-4 flex items-start gap-3">
                <MemberThumb src={m.primaryPhotoUrl} firstName={m.firstName} lastName={m.lastName} sizeClass="w-12 h-12" />
                <div className="flex-1 min-w-0 space-y-1 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => setViewId(m.userId)}
                      className="font-serif text-sm font-bold text-maroon-deep hover:underline truncate text-left"
                    >
                      {m.firstName} {m.lastName}
                    </button>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                        m.accountStatus === "ACTIVE" ? "bg-emerald-100 text-emerald-900" : "bg-red-100 text-red-900"
                      }`}
                    >
                      {m.accountStatus}
                    </span>
                  </div>
                  <div className="text-[11px] text-[#5A444B] tabular-nums truncate">
                    {m.memberCode} · {m.gender === "bride" ? "Bride" : "Groom"} · {m.age ?? "—"}y · {m.phoneE164}
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <span className="capitalize text-[#4E3B41]">
                      {m.communitySlug} · {m.citySlug.replace(/-/g, " ")} · <strong>{m.activePlanCode}</strong>
                    </span>
                    <div className="flex flex-wrap gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => setViewId(m.userId)}
                        className="inline-flex items-center gap-1 min-h-[36px] px-3 rounded-full border border-maroon/25 bg-ivory text-maroon-deep text-xs font-semibold"
                      >
                        <Eye className="w-3.5 h-3.5" /> View Profile
                      </button>
                      <button
                        type="button"
                        onClick={() => setInspectId(m.userId)}
                        className="min-h-[36px] px-3.5 rounded-full bg-maroon-deep text-ivory text-xs font-semibold"
                      >
                        Inspect / Edit
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ))}
            {members.length === 0 && (
              <div className="p-8 text-center text-sm text-[#5A444B]">
                No members matched your current search criteria.
              </div>
            )}
          </div>

          <div
            role="region"
            tabIndex={0}
            aria-labelledby="studio-members-table-title"
            className="hidden md:block overflow-x-auto"
          >
            <table className="w-full text-left border-collapse text-xs">
              <thead className="sticky top-0 z-10 bg-[#F4ECE0] border-b border-maroon/15 text-[#4E3B41]">
                <tr>
                  <th className="py-3 px-4 font-bold uppercase tracking-wider">Member</th>
                  <th className="py-3 px-3 font-bold uppercase tracking-wider">Community / Gotra</th>
                  <th className="py-3 px-3 font-bold uppercase tracking-wider">City & Career</th>
                  <th className="py-3 px-3 font-bold uppercase tracking-wider">Trust & Plan</th>
                  <th className="py-3 px-3 font-bold uppercase tracking-wider">Status</th>
                  <th className="py-3 px-4 text-right font-bold uppercase tracking-wider">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-maroon/10">
                {members.map((m) => (
                  <tr key={m.userId} className="hover:bg-ivory/80 transition-colors">
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3 min-w-[210px]">
                        <MemberThumb src={m.primaryPhotoUrl} firstName={m.firstName} lastName={m.lastName} />
                        <div className="min-w-0">
                          <button
                            type="button"
                            onClick={() => setViewId(m.userId)}
                            className="font-serif text-sm font-bold text-maroon-deep hover:underline text-left truncate block"
                          >
                            {m.firstName} {m.lastName}
                          </button>
                          <div className="text-[11px] text-[#5A444B] tabular-nums">
                            {m.memberCode} · {m.gender === "bride" ? "Bride" : "Groom"} · {m.age ?? "—"}y · {m.phoneE164}
                          </div>
                        </div>
                      </div>
                    </td>

                    <td className="py-3 px-3 min-w-[150px]">
                      <div className="font-semibold text-maroon-deep capitalize">{m.communitySlug}</div>
                      <div className="text-[11px] text-[#5A444B]">Gotra: {m.ownGotra ?? "Not set"}</div>
                    </td>

                    <td className="py-3 px-3 min-w-[170px]">
                      <div className="font-semibold capitalize text-ink">{m.citySlug.replace(/-/g, " ")}</div>
                      <div className="text-[11px] text-[#5A444B] truncate max-w-[210px]">
                        {m.occupationTitle ?? m.educationDetail ?? "Profile incomplete"}
                      </div>
                    </td>

                    <td className="py-3 px-3 whitespace-nowrap">
                      <div className="flex flex-wrap gap-1.5 items-center">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                            m.blueShieldVerified
                              ? "bg-sky-100 text-sky-900 border border-sky-300"
                              : "bg-parchment text-[#5A444B]"
                          }`}
                        >
                          {m.blueShieldVerified ? "Blue-Shield" : m.officeBiodataVerified ? "Office Verified" : "Pending"}
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-cream border border-maroon/15 text-[11px] font-bold text-maroon-deep">
                          {m.activePlanCode}
                        </span>
                      </div>
                      <div className="text-[11px] text-[#5A444B] mt-1 tabular-nums">
                        {m.photoCount} photo{m.photoCount === 1 ? "" : "s"} · {m.profileCompletionPct}%
                      </div>
                    </td>

                    <td className="py-3 px-3 whitespace-nowrap">
                      <span
                        className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${
                          m.accountStatus === "ACTIVE"
                            ? "bg-emerald-100 text-emerald-900"
                            : m.accountStatus === "SUSPENDED"
                              ? "bg-red-100 text-red-900"
                              : "bg-amber-100 text-amber-950"
                        }`}
                      >
                        {m.accountStatus}
                      </span>
                    </td>

                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setViewId(m.userId)}
                          className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 rounded-full border border-maroon/25 bg-ivory text-maroon-deep text-xs font-semibold hover:bg-parchment transition-colors"
                        >
                          <Eye className="w-3.5 h-3.5" /> View Profile
                        </button>
                        <button
                          type="button"
                          onClick={() => setInspectId(m.userId)}
                          className="min-h-[38px] px-3.5 rounded-full bg-maroon-deep text-ivory text-xs font-semibold hover:bg-maroon-deep/90"
                        >
                          Inspect / Edit
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}

                {members.length === 0 && (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-sm text-[#5A444B]">
                      No members matched your current search criteria.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {totalPages > 1 && (
            <div className="px-5 py-3 border-t border-maroon/10 flex items-center justify-between gap-3 bg-ivory">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="inline-flex items-center gap-1 min-h-[38px] px-3 rounded-full border border-maroon/20 bg-cream text-xs font-semibold disabled:opacity-40"
              >
                <ChevronLeft className="w-4 h-4" /> Previous
              </button>
              <span className="text-xs font-semibold text-maroon-deep tabular-nums">
                Page {page} of {totalPages}
              </span>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="inline-flex items-center gap-1 min-h-[38px] px-3 rounded-full border border-maroon/20 bg-cream text-xs font-semibold disabled:opacity-40"
              >
                Next <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </section>
      )}

      <MemberProfileViewModal
        memberId={viewId}
        staffRole={staffRole}
        onClose={() => setViewId(null)}
        onMemberChanged={() => void loadMembers()}
      />

      <MemberInspectorDrawer
        memberId={inspectId}
        staffRole={staffRole}
        onClose={() => setInspectId(null)}
        onMemberChanged={() => void loadMembers()}
      />
    </div>
  );
}
