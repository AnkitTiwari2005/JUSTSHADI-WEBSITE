"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Calendar, Compass, Search } from "lucide-react";
import { useToast } from "@/components/ToastProvider";
import { StudioTableSkeleton } from "./StudioSkeletons";
import {
  SITE_EDITORIAL_IMAGES,
  type PlatformSettingsDTO,
  type StaffRole,
  type StudioConsultationsResponse,
} from "./studioTypes";

export function StudioKundliTab({
  staffRole,
  settings,
  onOpenMember,
  onSettingsUpdated,
}: {
  staffRole: StaffRole;
  settings: PlatformSettingsDTO | null;
  onOpenMember: (userId: string) => void;
  onSettingsUpdated: () => void;
}) {
  const { toast } = useToast();
  const [subTab, setSubTab] = useState<"bookings" | "horoscopes" | "config">("bookings");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [q, setQ] = useState("");
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<StudioConsultationsResponse | null>(null);
  const [notesDraft, setNotesDraft] = useState<Record<string, string>>({});
  const [assigneeDraft, setAssigneeDraft] = useState<Record<string, string>>({});

  const [deskForm, setDeskForm] = useState({
    ayanamsa: settings?.deskConfig?.ayanamsa ?? "lahiri",
    acceptableGunaThreshold: String(settings?.deskConfig?.acceptableGunaThreshold ?? 18),
    priorityTokenInr: String(settings?.deskConfig?.priorityTokenInr ?? 251),
    consultMinutes: String(settings?.deskConfig?.consultMinutes ?? 15),
    kundliGateEnabled: Boolean(settings?.deskConfig?.kundliGateEnabled),
  });
  const [gallery, setGallery] = useState(settings?.panditGallery ?? []);

  useEffect(() => {
    if (!settings) return;
    setDeskForm({
      ayanamsa: settings.deskConfig?.ayanamsa ?? "lahiri",
      acceptableGunaThreshold: String(settings.deskConfig?.acceptableGunaThreshold ?? 18),
      priorityTokenInr: String(settings.deskConfig?.priorityTokenInr ?? 251),
      consultMinutes: String(settings.deskConfig?.consultMinutes ?? 15),
      kundliGateEnabled: Boolean(settings.deskConfig?.kundliGateEnabled),
    });
    setGallery(settings.panditGallery ?? []);
  }, [settings]);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const sp = new URLSearchParams();
      if (statusFilter !== "ALL") sp.set("status", statusFilter);
      if (q.trim()) sp.set("q", q.trim());
      const res = await fetch(`/api/studio/consultations?${sp.toString()}`, { cache: "no-store" });
      const j = (await res.json().catch(() => ({}))) as StudioConsultationsResponse;
      if (res.ok && j.ok) setData(j);
    } catch {
      toast.error("Failed to load Pandit Ji desk data.");
    } finally {
      setLoading(false);
    }
  }, [statusFilter, q, toast]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const updateBooking = async (
    bookingId: string,
    patch: { status?: "RESERVED" | "COMPLETED" | "CANCELLED"; assignedStaffId?: string | null; staffNotes?: string }
  ) => {
    const res = await fetch("/api/studio/consultations", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ bookingId, ...patch }),
    });
    const j = (await res.json().catch(() => ({}))) as { error?: string };
    if (!res.ok) {
      toast.error(j.error ?? "Failed to update booking.");
      return;
    }
    toast.success("Consultation booking updated.");
    await loadData();
    onSettingsUpdated();
  };

  const saveKundliConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/studio/cms", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        entity: "desk_config",
        payload: {
          ayanamsa: deskForm.ayanamsa,
          acceptableGunaThreshold: Number(deskForm.acceptableGunaThreshold),
          priorityTokenInr: Number(deskForm.priorityTokenInr),
          consultMinutes: Number(deskForm.consultMinutes),
          kundliGateEnabled: deskForm.kundliGateEnabled,
        },
      }),
    });
    const j = (await res.json().catch(() => ({}))) as { error?: string };
    if (!res.ok) {
      toast.error(j.error ?? "Failed to save Kundli desk config.");
      return;
    }
    toast.success("Kundli engine rules & Priority Token updated live.");
    onSettingsUpdated();
  };

  const saveGallery = async () => {
    const res = await fetch("/api/studio/cms", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ entity: "pandit_gallery", payload: { gallery } }),
    });
    const j = (await res.json().catch(() => ({}))) as { error?: string };
    if (!res.ok) {
      toast.error(j.error ?? "Gallery update failed.");
      return;
    }
    toast.success("Rohini Advisory Gallery published to /pandit-ji.");
    onSettingsUpdated();
  };

  const isSuperAdmin = staffRole === "SUPER_ADMIN";

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div role="tablist" className="flex flex-wrap gap-2">
          {[
            ["bookings", `Pandit Slot Bookings (${data?.bookings.length ?? 0})`],
            ["horoscopes", `Member Horoscopes & Charts (${data?.horoscopes.length ?? 0})`],
            ["config", "Gallery & Astrology Rules"],
          ].map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={subTab === id}
              onClick={() => setSubTab(id as "bookings" | "horoscopes" | "config")}
              className={`min-h-[42px] px-4 rounded-full text-xs font-semibold border ${
                subTab === id
                  ? "bg-maroon-deep text-ivory border-maroon-deep"
                  : "bg-cream text-maroon-deep border-maroon/20 hover:bg-parchment/70"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {subTab !== "config" && (
          <div className="flex flex-wrap gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#5A444B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Ref, family name, mobile, Rashi..."
                aria-label="Search bookings or horoscopes"
                className="w-64 pl-8 pr-3 py-2 min-h-[40px] rounded-xl bg-cream border border-maroon/20 text-base sm:text-xs"
              />
            </div>
            {subTab === "bookings" && (
              <select
                aria-label="Filter booking status"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="min-h-[40px] px-3 rounded-xl bg-cream border border-maroon/20 text-xs font-semibold"
              >
                <option value="ALL">All Statuses</option>
                <option value="RESERVED">Reserved</option>
                <option value="COMPLETED">Completed</option>
                <option value="CANCELLED">Cancelled / Released</option>
              </select>
            )}
          </div>
        )}
      </div>

      {loading && !data ? (
        <StudioTableSkeleton rows={6} />
      ) : subTab === "bookings" ? (
        <section className="space-y-3">
          {(data?.bookings ?? []).map((b) => (
            <div key={b.id} className="bg-cream border border-maroon/15 rounded-2xl p-4 space-y-3 text-xs">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono font-bold text-maroon-deep">{b.bookingRef}</span>
                    <span className="px-2 py-0.5 rounded-full bg-ivory border border-maroon/15 font-semibold">
                      <Calendar className="w-3 h-3 inline mr-1" />
                      {b.slotDate} · {b.slotTime} IST
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full font-bold ${
                        b.status === "COMPLETED"
                          ? "bg-emerald-100 text-emerald-900"
                          : b.status === "CANCELLED"
                            ? "bg-red-100 text-red-900"
                            : "bg-amber-100 text-amber-950"
                      }`}
                    >
                      {b.status}
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-parchment font-semibold text-[#7A5612]">
                      {b.priorityStatus === "PAID"
                        ? "Priority Token Paid"
                        : b.priorityStatus === "PENDING"
                          ? "Priority Payment Pending"
                          : "Free Callback"}
                    </span>
                  </div>
                  <div className="font-serif text-base font-bold text-maroon-deep">
                    {b.name} · <span className="font-sans text-xs tabular-nums">{b.mobile}</span>
                    {b.city ? <span className="font-sans text-xs font-normal text-[#5A444B]"> · {b.city}</span> : null}
                  </div>
                  <div className="text-[#5A444B]">
                    Mode:{" "}
                    <strong>
                      {b.channel === "whatsapp_video" ? "WhatsApp Video" : b.channel === "voice" ? "15-Min Phone Call" : b.channel || "Consultation"}
                    </strong>{" "}
                    · Focus: <strong>{b.topic}</strong>
                  </div>
                  {b.kundliSummary && (
                    <div className="text-[#4E3B41] bg-ivory border border-maroon/10 rounded-lg px-3 py-1.5">
                      Kundli Attached: {b.kundliSummary}
                    </div>
                  )}
                  {b.notes && <p className="text-ink italic">Family note: &ldquo;{b.notes}&rdquo;</p>}
                </div>

                <div className="flex flex-wrap gap-2">
                  {b.status !== "COMPLETED" && (
                    <button
                      type="button"
                      onClick={() => void updateBooking(b.id, { status: "COMPLETED" })}
                      className="min-h-[38px] px-3.5 rounded-full bg-emerald-800 text-white font-semibold"
                    >
                      Mark Completed
                    </button>
                  )}
                  {b.status === "RESERVED" && (
                    <button
                      type="button"
                      onClick={() => void updateBooking(b.id, { status: "CANCELLED" })}
                      className="min-h-[38px] px-3.5 rounded-full bg-red-800 text-white font-semibold"
                    >
                      Release Slot
                    </button>
                  )}
                </div>
              </div>

              <div className="grid md:grid-cols-3 gap-2.5 pt-2 border-t border-maroon/10 items-center">
                <select
                  aria-label="Assign Pandit / RM"
                  value={assigneeDraft[b.id] ?? b.assignedStaffId ?? ""}
                  onChange={(e) => setAssigneeDraft({ ...assigneeDraft, [b.id]: e.target.value })}
                  className="min-h-[38px] px-3 rounded-xl border border-maroon/20 bg-ivory text-base sm:text-xs"
                >
                  <option value="">Unassigned (Pandit Desk)</option>
                  {(data?.staffList ?? []).map((st) => (
                    <option key={st.id} value={st.id}>
                      {st.email ?? st.memberCode} ({st.role})
                    </option>
                  ))}
                </select>
                <input aria-label="Consultation outcome / follow-up note"
                  value={notesDraft[b.id] ?? b.staffNotes ?? ""}
                  onChange={(e) => setNotesDraft({ ...notesDraft, [b.id]: e.target.value })}
                  placeholder="Consultation outcome / follow-up note..."
                  className="min-h-[38px] px-3 rounded-xl border border-maroon/20 bg-ivory text-base sm:text-xs"
                />
                <button
                  type="button"
                  onClick={() =>
                    void updateBooking(b.id, {
                      assignedStaffId: (assigneeDraft[b.id] ?? b.assignedStaffId) || null,
                      staffNotes: notesDraft[b.id] ?? b.staffNotes ?? "",
                    })
                  }
                  className="min-h-[38px] px-4 rounded-full bg-maroon-deep text-ivory font-semibold"
                >
                  Save Assignee & Notes
                </button>
              </div>
            </div>
          ))}
          {(data?.bookings.length ?? 0) === 0 && (
            <div className="bg-cream border border-maroon/12 rounded-2xl p-8 text-center text-xs text-[#5A444B]">
              No Pandit Ji consultations matched the current filter.
            </div>
          )}
        </section>
      ) : subTab === "horoscopes" ? (
        <div className="space-y-5">
          <section className="bg-cream border border-maroon/15 rounded-2xl overflow-hidden">
            <div className="px-5 py-3 border-b border-maroon/10">
              <h2 id="studio-horoscopes-title" className="font-serif text-lg font-bold text-maroon-deep">
                Member Birth Charts & Manglik Index
              </h2>
            </div>
            <div role="region" tabIndex={0} aria-labelledby="studio-horoscopes-title" className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="sticky top-0 bg-[#F4ECE0] border-b border-maroon/15 text-[#4E3B41]">
                  <tr>
                    <th className="py-2.5 px-4 font-bold uppercase">Member</th>
                    <th className="py-2.5 px-3 font-bold uppercase">DOB & Birth Time</th>
                    <th className="py-2.5 px-3 font-bold uppercase">Birth Place</th>
                    <th className="py-2.5 px-3 font-bold uppercase">Rashi / Nakshatra</th>
                    <th className="py-2.5 px-3 font-bold uppercase">Manglik</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-maroon/10 tabular-nums">
                  {(data?.horoscopes ?? []).map((h) => (
                    <tr key={h.userId} className="hover:bg-ivory">
                      <td className="py-2.5 px-4">
                        <button
                          type="button"
                          onClick={() => onOpenMember(h.userId)}
                          className="font-bold text-maroon-deep hover:underline block text-left"
                        >
                          {h.firstName} {h.lastName}
                        </button>
                        <span className="text-[11px] text-[#5A444B]">{h.memberCode}</span>
                      </td>
                      <td className="py-2.5 px-3">
                        {h.dob} {h.birthTime ? `· ${h.birthTime}` : ""}
                      </td>
                      <td className="py-2.5 px-3">{h.birthPlace ?? "—"}</td>
                      <td className="py-2.5 px-3">
                        {h.rashi ?? "—"} / {h.nakshatra ?? "—"} {h.charan ? `P${h.charan}` : ""}
                      </td>
                      <td className="py-2.5 px-3 capitalize">{h.manglikStatus.replace(/_/g, " ")}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="bg-cream border border-maroon/15 rounded-2xl p-5 space-y-3">
            <h3 className="font-serif text-base font-bold text-maroon-deep">User Saved Kundli Charts ({data?.savedCharts.length ?? 0})</h3>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
              {(data?.savedCharts ?? []).map((c) => (
                <div key={c.id} className="p-3 rounded-xl bg-ivory border border-maroon/12 space-y-1">
                  <div className="font-bold text-maroon-deep">{c.label}</div>
                  <div className="text-[#5A444B]">
                    {c.personPayload.dob ?? "—"} · {c.personPayload.place ?? "—"}
                  </div>
                  <div className="text-[#7A5612] font-semibold">
                    {c.computedSummary?.rashi ?? "Chart"} · {c.computedSummary?.nakshatra ?? ""}
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      ) : (
        <div className="grid lg:grid-cols-2 gap-6">
          <form onSubmit={saveKundliConfig} className="bg-cream border border-maroon/15 rounded-2xl p-5 space-y-3 text-xs">
            <h3 className="font-serif text-lg font-bold text-maroon-deep flex items-center gap-1.5">
              <Compass className="w-4 h-4 text-[#9A6E1C]" /> Kundli Engine & Consultation Settings
            </h3>
            {!isSuperAdmin && (
              <p className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-950">
                View-only for RM. Ask a Super Admin to adjust Ayanamsa or Priority Token fee.
              </p>
            )}
            <label className="block space-y-1">
              <span className="font-semibold text-maroon-deep">Default Ayanamsa Standard</span>
              <select
                disabled={!isSuperAdmin}
                value={deskForm.ayanamsa}
                onChange={(e) => setDeskForm({ ...deskForm, ayanamsa: e.target.value as "lahiri" | "raman" | "kp" })}
                className="w-full px-3 py-2 rounded-xl border border-maroon/20 bg-ivory text-base sm:text-sm"
              >
                <option value="lahiri">Lahiri (Chitrapaksha Standard)</option>
                <option value="raman">B.V. Raman</option>
                <option value="kp">Krishnamurti (KP)</option>
              </select>
            </label>
            <div className="grid grid-cols-3 gap-2">
              <label className="space-y-1">
                <span className="font-semibold text-maroon-deep">Min Guna</span>
                <input
                  type="number"
                  min={12}
                  max={24}
                  disabled={!isSuperAdmin}
                  value={deskForm.acceptableGunaThreshold}
                  onChange={(e) => setDeskForm({ ...deskForm, acceptableGunaThreshold: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-maroon/20 bg-ivory tabular-nums"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-maroon-deep">Token (₹)</span>
                <input
                  type="number"
                  min={51}
                  max={5000}
                  disabled={!isSuperAdmin}
                  value={deskForm.priorityTokenInr}
                  onChange={(e) => setDeskForm({ ...deskForm, priorityTokenInr: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-maroon/20 bg-ivory tabular-nums"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-maroon-deep">Slot Mins</span>
                <input
                  type="number"
                  min={10}
                  max={90}
                  disabled={!isSuperAdmin}
                  value={deskForm.consultMinutes}
                  onChange={(e) => setDeskForm({ ...deskForm, consultMinutes: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-maroon/20 bg-ivory tabular-nums"
                />
              </label>
            </div>
            <label className="inline-flex items-center gap-2 font-semibold text-maroon-deep pt-1">
              <input
                type="checkbox"
                disabled={!isSuperAdmin}
                checked={deskForm.kundliGateEnabled}
                onChange={(e) => setDeskForm({ ...deskForm, kundliGateEnabled: e.target.checked })}
              />
              Enable Kundli Quota Gate for Paid Plans
            </label>
            {isSuperAdmin && (
              <button type="submit" className="w-full min-h-[42px] rounded-full bg-maroon-deep text-ivory font-semibold">
                Save Kundli & Token Config
              </button>
            )}
          </form>

          <div className="bg-cream border border-maroon/15 rounded-2xl p-5 space-y-3 text-xs">
            <h3 className="font-serif text-lg font-bold text-maroon-deep">Rohini Desk Gallery Cards (/pandit-ji)</h3>
            <div className="space-y-3 max-h-96 overflow-y-auto pr-1">
              {gallery.map((g, idx) => (
                <div key={idx} className="p-3 rounded-xl bg-ivory border border-maroon/12 space-y-2">
                  <input aria-label="Card Title"
                    disabled={!isSuperAdmin}
                    value={g.title}
                    onChange={(e) => {
                      const next = [...gallery];
                      next[idx] = { ...g, title: e.target.value };
                      setGallery(next);
                    }}
                    placeholder="Card Title"
                    className="w-full px-2.5 py-1.5 rounded-lg border border-maroon/20 bg-cream font-bold"
                  />
                  <select
                    disabled={!isSuperAdmin}
                    aria-label={`Image for card ${idx + 1}`}
                    value={g.imageUrl}
                    onChange={(e) => {
                      const next = [...gallery];
                      next[idx] = { ...g, imageUrl: e.target.value };
                      setGallery(next);
                    }}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-maroon/20 bg-cream"
                  >
                    {SITE_EDITORIAL_IMAGES.map((img) => (
                      <option key={img} value={img}>
                        {img}
                      </option>
                    ))}
                  </select>
                  <input aria-label="Editorial Caption"
                    disabled={!isSuperAdmin}
                    value={g.caption}
                    onChange={(e) => {
                      const next = [...gallery];
                      next[idx] = { ...g, caption: e.target.value };
                      setGallery(next);
                    }}
                    placeholder="Editorial Caption"
                    className="w-full px-2.5 py-1.5 rounded-lg border border-maroon/20 bg-cream"
                  />
                </div>
              ))}
            </div>
            {isSuperAdmin && (
              <button
                type="button"
                onClick={() => void saveGallery()}
                className="w-full min-h-[42px] rounded-full bg-maroon-deep text-ivory font-semibold"
              >
                Publish Pandit Ji Gallery
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
