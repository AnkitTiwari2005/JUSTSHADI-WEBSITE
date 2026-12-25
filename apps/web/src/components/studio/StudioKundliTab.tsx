"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Calendar, Compass, Flame, HeartHandshake, Search, Settings, ScrollText, Users } from "lucide-react";
import { searchKundliCities, type AyanamsaSystem } from "@justshadi/kundli";
import { FreeKundliClient, type KundliPersonPrefill } from "@/components/FreeKundliClient";
import { KundliMatchingClient } from "@/components/KundliMatchingClient";
import { ManglikDoshaClient } from "@/components/ManglikDoshaClient";
import { useToast } from "@/components/ToastProvider";
import { StudioTableSkeleton } from "./StudioSkeletons";
import {
  SITE_EDITORIAL_IMAGES,
  type PlatformSettingsDTO,
  type StaffRole,
  type StudioConsultationsResponse,
} from "./studioTypes";

type PanditSubTab = "create_kundli" | "matchmaking" | "manglik" | "horoscopes" | "bookings" | "config";
type HoroscopeRow = StudioConsultationsResponse["horoscopes"][number];
type SavedChartRow = StudioConsultationsResponse["savedCharts"][number];

function resolveCityGeo(placeRaw: string | null | undefined, lat?: number | null, lng?: number | null, tz?: number | null) {
  const place = (placeRaw ?? "").trim();
  if (typeof lat === "number" && Number.isFinite(lat) && typeof lng === "number" && Number.isFinite(lng)) {
    return {
      place: place || "New Delhi, Delhi",
      lat,
      lng,
      tzOffsetHours: typeof tz === "number" && Number.isFinite(tz) ? tz : 5.5,
    };
  }
  const hit = place ? searchKundliCities(place, 1)[0] : undefined;
  return {
    place: place || (hit ? `${hit.name}, ${hit.state}` : "New Delhi, Delhi"),
    lat: hit?.lat ?? 28.6139,
    lng: hit?.lng ?? 77.209,
    tzOffsetHours: hit?.tzOffsetHours ?? 5.5,
  };
}

function horoscopeToPrefill(h: HoroscopeRow, ayanamsa: AyanamsaSystem): KundliPersonPrefill {
  const geo = resolveCityGeo(h.birthPlace, h.birthLat, h.birthLng, h.birthTz);
  return {
    name: `${h.firstName} ${h.lastName}`.trim(),
    gender: h.gender === "groom" ? "male" : "female",
    dob: h.dob,
    time: h.birthTime ?? "12:00",
    timeUnknown: Boolean(h.birthTimeUnknown) || !h.birthTime,
    place: geo.place,
    lat: geo.lat,
    lng: geo.lng,
    tzOffsetHours: geo.tzOffsetHours,
    ayanamsa,
    nonce: Date.now() + Math.floor(Math.random() * 1000),
  };
}

function savedChartToPrefill(c: SavedChartRow, ayanamsa: AyanamsaSystem): KundliPersonPrefill {
  const p = c.personPayload;
  const geo = resolveCityGeo(p.place, p.lat, p.lng, p.tz);
  return {
    name: p.name || c.label,
    dob: p.dob || "1995-01-01",
    time: p.time ?? "12:00",
    timeUnknown: Boolean(p.timeUnknown) || !p.time,
    place: geo.place,
    lat: geo.lat,
    lng: geo.lng,
    tzOffsetHours: geo.tzOffsetHours,
    ayanamsa,
    nonce: Date.now() + Math.floor(Math.random() * 1000),
  };
}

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
  const [subTab, setSubTab] = useState<PanditSubTab>("create_kundli");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [q, setQ] = useState("");
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<StudioConsultationsResponse | null>(null);
  const [notesDraft, setNotesDraft] = useState<Record<string, string>>({});
  const [assigneeDraft, setAssigneeDraft] = useState<Record<string, string>>({});

  // Live Workbench prefill state (preserved across sub-tab switches)
  const [selectedKundliMemberId, setSelectedKundliMemberId] = useState<string>("");
  const [kundliPrefill, setKundliPrefill] = useState<KundliPersonPrefill | null>(null);
  const [groomMemberId, setGroomMemberId] = useState<string>("");
  const [brideMemberId, setBrideMemberId] = useState<string>("");
  const [groomPrefill, setGroomPrefill] = useState<KundliPersonPrefill | null>(null);
  const [bridePrefill, setBridePrefill] = useState<KundliPersonPrefill | null>(null);
  const [manglikMemberId, setManglikMemberId] = useState<string>("");
  const [manglikPrefill, setManglikPrefill] = useState<KundliPersonPrefill | null>(null);
  const [memberFilter, setMemberFilter] = useState("");

  const [deskForm, setDeskForm] = useState({
    ayanamsa: settings?.deskConfig?.ayanamsa ?? "lahiri",
    acceptableGunaThreshold: String(settings?.deskConfig?.acceptableGunaThreshold ?? 18),
    priorityTokenInr: String(settings?.deskConfig?.priorityTokenInr ?? 251),
    consultMinutes: String(settings?.deskConfig?.consultMinutes ?? 15),
    kundliGateEnabled: Boolean(settings?.deskConfig?.kundliGateEnabled),
  });
  const [gallery, setGallery] = useState(settings?.panditGallery ?? []);

  const defaultAyanamsa: AyanamsaSystem =
    settings?.deskConfig?.ayanamsa === "raman" ? "raman" : "lahiri";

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

  const horoscopes = useMemo(() => data?.horoscopes ?? [], [data?.horoscopes]);
  const filteredPickerMembers = useMemo(() => {
    const term = memberFilter.trim().toLowerCase();
    if (!term) return horoscopes;
    return horoscopes.filter((h) =>
      `${h.firstName} ${h.lastName} ${h.memberCode} ${h.birthPlace ?? ""} ${h.rashi ?? ""}`
        .toLowerCase()
        .includes(term)
    );
  }, [horoscopes, memberFilter]);

  const groomOptions = useMemo(() => {
    const males = filteredPickerMembers.filter((h) => h.gender === "groom");
    const others = filteredPickerMembers.filter((h) => h.gender !== "groom");
    return [...males, ...others];
  }, [filteredPickerMembers]);

  const brideOptions = useMemo(() => {
    const females = filteredPickerMembers.filter((h) => h.gender === "bride");
    const others = filteredPickerMembers.filter((h) => h.gender !== "bride");
    return [...females, ...others];
  }, [filteredPickerMembers]);

  const loadMemberIntoKundli = (userId: string) => {
    setSelectedKundliMemberId(userId);
    const found = horoscopes.find((h) => h.userId === userId);
    if (!found) return;
    setKundliPrefill(horoscopeToPrefill(found, defaultAyanamsa));
    toast.success(`Loaded ${found.firstName} ${found.lastName} into Kundli Builder.`);
  };

  const loadMemberIntoMatch = (role: "groom" | "bride", userId: string) => {
    if (role === "groom") setGroomMemberId(userId);
    else setBrideMemberId(userId);
    const found = horoscopes.find((h) => h.userId === userId);
    if (!found) return;
    const pre = horoscopeToPrefill(found, defaultAyanamsa);
    if (role === "groom") setGroomPrefill(pre);
    else setBridePrefill(pre);
    toast.success(`Loaded ${found.firstName} ${found.lastName} as ${role === "groom" ? "Groom" : "Bride"}.`);
  };

  const loadMemberIntoManglik = (userId: string) => {
    setManglikMemberId(userId);
    const found = horoscopes.find((h) => h.userId === userId);
    if (!found) return;
    setManglikPrefill(horoscopeToPrefill(found, defaultAyanamsa));
    toast.success(`Loaded ${found.firstName} ${found.lastName} into Manglik Checker.`);
  };

  const saveDeskChart = async (payload: {
    label: string;
    name: string;
    dob: string;
    time?: string;
    timeUnknown: boolean;
    place: string;
    lat: number;
    lng: number;
    tz: number;
  }): Promise<boolean> => {
    const res = await fetch("/api/studio/consultations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "save_chart",
        targetUserId: selectedKundliMemberId || null,
        ...payload,
      }),
    });
    const j = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
    if (!res.ok || !j.ok) {
      toast.error(j.error ?? "Could not save chart.");
      return false;
    }
    toast.success(
      selectedKundliMemberId
        ? "Kundli saved and linked to the selected member."
        : "Walk-in Kundli saved to Office Desk Charts."
    );
    await loadData();
    return true;
  };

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
  const formatMemberOption = (h: HoroscopeRow) =>
    `${h.firstName} ${h.lastName} · ${h.memberCode} (${h.gender === "groom" ? "M" : "F"}, ${h.dob}${h.rashi ? ` · ${h.rashi}` : ""})`;

  const TABS: { id: PanditSubTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: "create_kundli", label: "Create Kundli", icon: ScrollText },
    { id: "matchmaking", label: "36-Guna Matchmaking", icon: HeartHandshake },
    { id: "manglik", label: "Manglik Check", icon: Flame },
    { id: "horoscopes", label: `Member Charts (${data?.horoscopes.length ?? 0})`, icon: Users },
    { id: "bookings", label: `Slot Bookings (${data?.bookings.length ?? 0})`, icon: Calendar },
    { id: "config", label: "Rules & Gallery", icon: Settings },
  ];

  return (
    <div className="space-y-5 print:space-y-0">
      {/* Sub-navigation Workbench Bar (hidden when printing Patrika PDFs) */}
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <div role="tablist" aria-label="Pandit Ji Workbench" className="flex flex-wrap gap-2">
          {TABS.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={subTab === id}
              onClick={() => setSubTab(id)}
              className={`inline-flex items-center gap-1.5 min-h-[42px] px-4 rounded-full text-xs font-semibold border transition-colors ${
                subTab === id
                  ? "bg-maroon-deep text-ivory border-maroon-deep shadow-xs"
                  : "bg-cream text-maroon-deep border-maroon/20 hover:bg-parchment/70"
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{label}</span>
            </button>
          ))}
        </div>

        {(subTab === "bookings" || subTab === "horoscopes") && (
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

      {/* 1. CREATE JANAM KUNDLI WORKBENCH (21-Page Printable Patrika) */}
      {subTab === "create_kundli" && (
        <div className="space-y-4 print:space-y-0">
          <div className="bg-cream border border-gold/40 rounded-2xl p-4 flex flex-col lg:flex-row lg:items-center gap-3 print:hidden">
            <div className="text-xs space-y-0.5 shrink-0">
              <div className="font-serif font-bold text-sm text-maroon-deep">Office Quick-Load Member</div>
              <div className="text-[#5A444B]">Pick a registered profile to auto-fill DOB, time &amp; city — or type walk-in details below.</div>
            </div>
            <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 flex-1 min-w-0">
              <input
                type="search"
                value={memberFilter}
                onChange={(e) => setMemberFilter(e.target.value)}
                placeholder="Filter by name / JS code / city..."
                aria-label="Filter members for Kundli quick-load"
                className="w-full sm:w-52 min-h-[40px] px-3 rounded-xl bg-ivory border border-maroon/20 text-base sm:text-xs"
              />
              <select
                aria-label="Select member to load into Kundli Builder"
                value={selectedKundliMemberId}
                onChange={(e) => loadMemberIntoKundli(e.target.value)}
                className="flex-1 min-w-[200px] min-h-[40px] px-3 rounded-xl bg-ivory border border-maroon/20 text-xs font-semibold text-maroon-deep"
              >
                <option value="">Walk-in / Blank chart ({filteredPickerMembers.length} members ready)</option>
                {filteredPickerMembers.map((h) => (
                  <option key={h.userId} value={h.userId}>
                    {formatMemberOption(h)}
                  </option>
                ))}
              </select>
              {selectedKundliMemberId && (
                <button
                  type="button"
                  onClick={() => onOpenMember(selectedKundliMemberId)}
                  className="min-h-[40px] px-3.5 rounded-xl border border-maroon/25 bg-ivory hover:bg-parchment text-xs font-semibold text-maroon-deep shrink-0"
                >
                  Open Dossier
                </button>
              )}
            </div>
          </div>

          <FreeKundliClient
            embedded
            defaultAyanamsa={defaultAyanamsa}
            prefill={kundliPrefill}
            externalSavedCharts={data?.savedCharts ?? []}
            onSaveChart={saveDeskChart}
            onSendToMatch={(person) => {
              if (person.gender === "female") {
                setBridePrefill(person);
                setBrideMemberId(selectedKundliMemberId);
              } else {
                setGroomPrefill(person);
                setGroomMemberId(selectedKundliMemberId);
              }
              setSubTab("matchmaking");
              toast.success(
                `Loaded ${person.name || "chart"} into Matchmaking as ${person.gender === "female" ? "Bride" : "Groom"}.`
              );
            }}
          />
        </div>
      )}

      {/* 2. 36-GUNA & 10-PORUTHAM MATCHMAKING WORKBENCH (16-Page Printable Vivah Milan) */}
      {subTab === "matchmaking" && (
        <div className="space-y-4 print:space-y-0">
          <div className="bg-cream border border-gold/40 rounded-2xl p-4 space-y-3 print:hidden">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs">
                <span className="font-serif font-bold text-sm text-maroon-deep">Load Registered Couple Directly</span>
                <span className="text-[#5A444B] ml-2">Auto-fill Groom &amp; Bride birth coordinates from the member directory.</span>
              </div>
              <input
                type="search"
                value={memberFilter}
                onChange={(e) => setMemberFilter(e.target.value)}
                placeholder="Filter members by name / JS code..."
                aria-label="Filter members for Matchmaking quick-load"
                className="w-full sm:w-60 min-h-[38px] px-3 rounded-xl bg-ivory border border-maroon/20 text-base sm:text-xs"
              />
            </div>
            <div className="grid md:grid-cols-2 gap-3 text-xs">
              <label className="space-y-1">
                <span className="font-bold text-maroon-deep">Groom (वर)</span>
                <select
                  aria-label="Load Groom from registered members"
                  value={groomMemberId}
                  onChange={(e) => loadMemberIntoMatch("groom", e.target.value)}
                  className="w-full min-h-[40px] px-3 rounded-xl bg-ivory border border-maroon/20 font-semibold text-maroon-deep"
                >
                  <option value="">Choose Groom or type manually below...</option>
                  {groomOptions.map((h) => (
                    <option key={h.userId} value={h.userId}>
                      {formatMemberOption(h)}
                    </option>
                  ))}
                </select>
              </label>
              <label className="space-y-1">
                <span className="font-bold text-maroon-deep">Bride (वधू)</span>
                <select
                  aria-label="Load Bride from registered members"
                  value={brideMemberId}
                  onChange={(e) => loadMemberIntoMatch("bride", e.target.value)}
                  className="w-full min-h-[40px] px-3 rounded-xl bg-ivory border border-maroon/20 font-semibold text-maroon-deep"
                >
                  <option value="">Choose Bride or type manually below...</option>
                  {brideOptions.map((h) => (
                    <option key={h.userId} value={h.userId}>
                      {formatMemberOption(h)}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </div>

          <KundliMatchingClient
            embedded
            defaultAyanamsa={defaultAyanamsa}
            prefillGroom={groomPrefill}
            prefillBride={bridePrefill}
            externalSavedCharts={data?.savedCharts ?? []}
          />
        </div>
      )}

      {/* 3. MANGLIK DOSHA & CANCELLATION CHECKER */}
      {subTab === "manglik" && (
        <div className="space-y-4 print:space-y-0">
          <div className="bg-cream border border-gold/40 rounded-2xl p-4 flex flex-col lg:flex-row lg:items-center gap-3 print:hidden">
            <div className="text-xs space-y-0.5 shrink-0">
              <div className="font-serif font-bold text-sm text-maroon-deep">Quick-Load Member for Kuja Review</div>
              <div className="text-[#5A444B]">Select a profile to inspect Lagna, Chandra &amp; Shukra Manglik cancellations.</div>
            </div>
            <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 flex-1 min-w-0">
              <input
                type="search"
                value={memberFilter}
                onChange={(e) => setMemberFilter(e.target.value)}
                placeholder="Filter by name / JS code..."
                aria-label="Filter members for Manglik quick-load"
                className="w-full sm:w-52 min-h-[40px] px-3 rounded-xl bg-ivory border border-maroon/20 text-base sm:text-xs"
              />
              <select
                aria-label="Select member to load into Manglik Checker"
                value={manglikMemberId}
                onChange={(e) => loadMemberIntoManglik(e.target.value)}
                className="flex-1 min-w-[200px] min-h-[40px] px-3 rounded-xl bg-ivory border border-maroon/20 text-xs font-semibold text-maroon-deep"
              >
                <option value="">Choose member or enter details below...</option>
                {filteredPickerMembers.map((h) => (
                  <option key={h.userId} value={h.userId}>
                    {formatMemberOption(h)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <ManglikDoshaClient
            embedded
            defaultAyanamsa={defaultAyanamsa}
            prefill={manglikPrefill}
          />
        </div>
      )}

      {/* 4. SLOT BOOKINGS TRIAGE DESK */}
      {subTab === "bookings" && (
        loading && !data ? (
          <StudioTableSkeleton rows={6} />
        ) : (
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
                  <input
                    aria-label="Consultation outcome / follow-up note"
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
                    Save Assignee &amp; Notes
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
        )
      )}

      {/* 5. MEMBER HOROSCOPES & SAVED CHARTS (with 1-click launch buttons) */}
      {subTab === "horoscopes" && (
        loading && !data ? (
          <StudioTableSkeleton rows={6} />
        ) : (
          <div className="space-y-5">
            <section className="bg-cream border border-maroon/15 rounded-2xl overflow-hidden">
              <div className="px-5 py-3 border-b border-maroon/10 flex flex-wrap items-center justify-between gap-2">
                <h2 id="studio-horoscopes-title" className="font-serif text-lg font-bold text-maroon-deep">
                  Member Birth Charts &amp; Manglik Index
                </h2>
                <span className="text-[11px] text-[#5A444B]">Click any action button to open straight in the Pandit Workbench.</span>
              </div>
              <div role="region" tabIndex={0} aria-labelledby="studio-horoscopes-title" className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="sticky top-0 bg-[#F4ECE0] border-b border-maroon/15 text-[#4E3B41]">
                    <tr>
                      <th className="py-2.5 px-4 font-bold uppercase">Member</th>
                      <th className="py-2.5 px-3 font-bold uppercase">DOB &amp; Birth Time</th>
                      <th className="py-2.5 px-3 font-bold uppercase">Birth Place</th>
                      <th className="py-2.5 px-3 font-bold uppercase">Rashi / Nakshatra</th>
                      <th className="py-2.5 px-3 font-bold uppercase">Manglik</th>
                      <th className="py-2.5 px-4 font-bold uppercase text-right">Open In Tool</th>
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
                          <span className="text-[11px] text-[#5A444B]">
                            {h.memberCode} · {h.gender === "groom" ? "Groom" : "Bride"}
                          </span>
                        </td>
                        <td className="py-2.5 px-3">
                          {h.dob} {h.birthTime ? `· ${h.birthTime}` : ""}
                        </td>
                        <td className="py-2.5 px-3">{h.birthPlace ?? "—"}</td>
                        <td className="py-2.5 px-3">
                          {h.rashi ?? "—"} / {h.nakshatra ?? "—"} {h.charan ? `P${h.charan}` : ""}
                        </td>
                        <td className="py-2.5 px-3 capitalize">{h.manglikStatus.replace(/_/g, " ")}</td>
                        <td className="py-2.5 px-4">
                          <div className="flex flex-wrap justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                loadMemberIntoKundli(h.userId);
                                setSubTab("create_kundli");
                              }}
                              className="px-2.5 py-1 rounded-full bg-maroon-deep text-ivory font-semibold text-[11px] hover:bg-maroon"
                            >
                              Kundli
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                loadMemberIntoMatch("groom", h.userId);
                                setSubTab("matchmaking");
                              }}
                              className="px-2.5 py-1 rounded-full border border-maroon/25 bg-ivory text-maroon-deep font-semibold text-[11px] hover:bg-parchment"
                            >
                              Groom
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                loadMemberIntoMatch("bride", h.userId);
                                setSubTab("matchmaking");
                              }}
                              className="px-2.5 py-1 rounded-full border border-maroon/25 bg-ivory text-maroon-deep font-semibold text-[11px] hover:bg-parchment"
                            >
                              Bride
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                loadMemberIntoManglik(h.userId);
                                setSubTab("manglik");
                              }}
                              className="px-2.5 py-1 rounded-full border border-gold/40 bg-amber-50 text-amber-950 font-semibold text-[11px] hover:bg-amber-100"
                            >
                              Manglik
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="bg-cream border border-maroon/15 rounded-2xl p-5 space-y-3">
              <h3 className="font-serif text-base font-bold text-maroon-deep">
                Saved Kundli Charts ({data?.savedCharts.length ?? 0})
              </h3>
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                {(data?.savedCharts ?? []).map((c) => (
                  <div key={c.id} className="p-3.5 rounded-xl bg-ivory border border-maroon/12 space-y-2">
                    <div className="space-y-0.5">
                      <div className="font-bold text-maroon-deep">{c.label}</div>
                      <div className="text-[#5A444B]">
                        {c.personPayload.dob ?? "—"} · {c.personPayload.place ?? "—"}
                      </div>
                      <div className="text-[#7A5612] font-semibold">
                        {c.computedSummary?.rashi ?? "Chart"} · {c.computedSummary?.nakshatra ?? ""}
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          setKundliPrefill(savedChartToPrefill(c, defaultAyanamsa));
                          setSelectedKundliMemberId("");
                          setSubTab("create_kundli");
                        }}
                        className="px-2.5 py-1 rounded-full bg-maroon-deep text-ivory font-semibold text-[11px]"
                      >
                        Open Kundli
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setGroomPrefill(savedChartToPrefill(c, defaultAyanamsa));
                          setSubTab("matchmaking");
                        }}
                        className="px-2.5 py-1 rounded-full border border-maroon/25 bg-cream text-maroon-deep font-semibold text-[11px]"
                      >
                        As Groom
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setBridePrefill(savedChartToPrefill(c, defaultAyanamsa));
                          setSubTab("matchmaking");
                        }}
                        className="px-2.5 py-1 rounded-full border border-maroon/25 bg-cream text-maroon-deep font-semibold text-[11px]"
                      >
                        As Bride
                      </button>
                    </div>
                  </div>
                ))}
                {(data?.savedCharts.length ?? 0) === 0 && (
                  <p className="text-[#5A444B] sm:col-span-2 lg:col-span-3">
                    No saved charts yet. Open &ldquo;Create Kundli&rdquo; and click &ldquo;Save to Office Desk&rdquo; to keep a walk-in or family chart here.
                  </p>
                )}
              </div>
            </section>
          </div>
        )
      )}

      {/* 6. RULES & GALLERY CONFIG */}
      {subTab === "config" && (
        <div className="grid lg:grid-cols-2 gap-6">
          <form onSubmit={saveKundliConfig} className="bg-cream border border-maroon/15 rounded-2xl p-5 space-y-3 text-xs">
            <h3 className="font-serif text-lg font-bold text-maroon-deep flex items-center gap-1.5">
              <Compass className="w-4 h-4 text-[#9A6E1C]" /> Kundli Engine &amp; Consultation Settings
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
                Save Kundli &amp; Token Config
              </button>
            )}
          </form>

          <div className="bg-cream border border-maroon/15 rounded-2xl p-5 space-y-3 text-xs">
            <h3 className="font-serif text-lg font-bold text-maroon-deep">Rohini Desk Gallery Cards (/pandit-ji)</h3>
            <div className="space-y-3 max-h-96 overflow-y-auto pr-1">
              {gallery.map((g, idx) => (
                <div key={idx} className="p-3 rounded-xl bg-ivory border border-maroon/12 space-y-2">
                  <input
                    aria-label="Card Title"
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
                  <input
                    aria-label="Editorial Caption"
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
