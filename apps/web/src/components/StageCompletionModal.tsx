"use client";

import React, { useEffect, useState } from "react";
import { X, CheckCircle2, ShieldCheck } from "lucide-react";
import { GOTRA_GROUPS } from "@justshadi/shared";
import { useToast } from "@/components/ToastProvider";
import { MangalKalashEmblem } from "@/components/BespokeSvgElements";

const BIRTH_CITY_PRESETS = [
  { label: "New Delhi / NCR, India", lat: 28.6139, lng: 77.209, tz: 5.5 },
  { label: "Mumbai, Maharashtra", lat: 19.076, lng: 72.8777, tz: 5.5 },
  { label: "Bengaluru, Karnataka", lat: 12.9716, lng: 77.5946, tz: 5.5 },
  { label: "Jaipur, Rajasthan", lat: 26.9124, lng: 75.7873, tz: 5.5 },
  { label: "Lucknow, Uttar Pradesh", lat: 26.8467, lng: 80.9462, tz: 5.5 },
  { label: "Chandigarh, Punjab/Haryana", lat: 30.7333, lng: 76.7794, tz: 5.5 },
  { label: "Ahmedabad, Gujarat", lat: 23.0225, lng: 72.5714, tz: 5.5 },
  { label: "Kolkata, West Bengal", lat: 22.5726, lng: 88.3639, tz: 5.5 },
  { label: "Hyderabad, Telangana", lat: 17.385, lng: 78.4867, tz: 5.5 },
  { label: "Chennai, Tamil Nadu", lat: 13.0827, lng: 80.2707, tz: 5.5 },
  { label: "London, UK", lat: 51.5072, lng: -0.1276, tz: 0 },
  { label: "New York / NJ, USA", lat: 40.7128, lng: -74.006, tz: -5 },
  { label: "Toronto, Canada", lat: 43.6532, lng: -79.3832, tz: -5 },
  { label: "Dubai, UAE", lat: 25.2048, lng: 55.2708, tz: 4 },
] as const;

export interface StagePrefillData {
  heightCm?: number | null;
  weightKg?: number | null;
  bodyType?: string | null;
  ownGotra?: string | null;
  maternalGotra?: string | null;
  maritalStatus?: string | null;
  childrenStatus?: string | null;
  educationTier?: string | null;
  educationDetail?: string | null;
  professionSector?: string | null;
  occupationTitle?: string | null;
  employerName?: string | null;
  bioShort?: string | null;
  birthTime?: string | null;
  birthPlace?: string | null;
  birthTimeUnknown?: boolean | null;
  manglikStatus?: string | null;
  familyType?: string | null;
  familyValues?: string | null;
  fatherOccupation?: string | null;
  motherOccupation?: string | null;
  siblingsSummary?: string | null;
  incomeBracketPersonal?: string | null;
  incomeBracketFamily?: string | null;
  diet?: string | null;
  smoking?: string | null;
  drinking?: string | null;
  ownHouse?: boolean | null;
  relocationWillingness?: string | null;
  workingAfterMarriage?: string | null;
  prompts?: { q: string; a: string }[];
}

export interface StageCompletionModalProps {
  open: boolean;
  onClose: () => void;
  initialStage?: number;
  initialData?: StagePrefillData | null;
  onCompleted?: () => void;
}

export function StageCompletionModal({
  open,
  onClose,
  initialStage = 1,
  initialData,
  onCompleted,
}: StageCompletionModalProps) {
  const { toast } = useToast();
  const [stage, setStage] = useState<number>(Math.max(1, Math.min(5, initialStage)));
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const [birthPresetIdx, setBirthPresetIdx] = useState(0);

  useEffect(() => {
    if (open) {
      setStage(Math.max(1, Math.min(5, initialStage)));
      setMsg("");
      setErr("");
    }
  }, [open, initialStage]);

  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  async function submitStage(payload: Record<string, unknown>) {
    setBusy(true);
    setMsg("");
    setErr("");
    try {
      const res = await fetch("/api/profile/stage", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ stage, data: payload }),
      });
      const json = (await res.json()) as { ok?: boolean; error?: string; profileCompletionPct?: number };
      if (!res.ok) {
        const message = json.error ?? "Please verify all fields.";
        setErr(message);
        toast.error(message);
        return;
      }
      const okMsg = `Stage ${stage} saved! Profile completeness: ${json.profileCompletionPct ?? 100}%`;
      setMsg(okMsg);
      toast.success(okMsg);
      onCompleted?.();
      if (stage < 5) {
        setTimeout(() => {
          setMsg("");
          setStage((s) => s + 1);
        }, 700);
      } else {
        setTimeout(() => onClose(), 800);
      }
    } catch {
      const message = "Network error while saving profile stage.";
      setErr(message);
      toast.error(message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Complete progressive profile details"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !busy) onClose();
      }}
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <div className="bg-ivory border-2 border-gold/50 rounded-3xl max-w-xl w-full shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">
        <div className="bg-maroon-deep text-ivory p-5 flex items-center justify-between">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-widest text-gold-soft flex items-center gap-1.5">
              <MangalKalashEmblem size={18} animateDraw={false} /> Progressive Onboarding · Stage {stage} of 5
            </div>
            <h2 className="font-serif text-xl font-bold text-white mt-0.5">
              {stage === 1 && "Physical & Cultural Matrix"}
              {stage === 2 && "Education & Career Matrix"}
              {stage === 3 && "Horoscope & Birth Details"}
              {stage === 4 && "Family, Income & Lifestyle"}
              {stage === 5 && "Q&A Prompts & Blue-Shield Ready"}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="w-9 h-9 rounded-full bg-white/10 text-ivory flex items-center justify-center hover:bg-white/20"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-4 text-sm">
          <div className="flex gap-1.5">
            {[1, 2, 3, 4, 5].map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => {
                  setMsg("");
                  setErr("");
                  setStage(s);
                }}
                className={`flex-1 py-1.5 rounded-full text-[11px] font-bold border transition-colors ${
                  stage === s ? "bg-maroon-deep text-ivory border-maroon-deep" : "bg-cream border-maroon/15 text-ink-muted"
                }`}
              >
                Stage {s}
              </button>
            ))}
          </div>

          {stage === 1 && (
            <form
              className="space-y-3"
              onSubmit={(e) => {
                e.preventDefault();
                const fd = new FormData(e.currentTarget);
                submitStage({
                  heightCm: Number(fd.get("heightCm")),
                  weightKg: Number(fd.get("weightKg")),
                  bodyType: fd.get("bodyType"),
                  ownGotra: fd.get("ownGotra"),
                  maternalGotra: fd.get("maternalGotra"),
                  maritalStatus: fd.get("maritalStatus"),
                  childrenStatus: initialData?.childrenStatus ?? "none",
                });
              }}
            >
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">Height (cm) *</label>
                  <input aria-label="Height (cm)" name="heightCm" type="number" min={130} max={215} defaultValue={initialData?.heightCm ?? 168} required className="w-full min-h-[42px] px-3 rounded-xl border border-maroon/20 bg-white" />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Weight (kg) *</label>
                  <input aria-label="Weight (kg)" name="weightKg" type="number" min={38} max={140} defaultValue={initialData?.weightKg ?? 62} required className="w-full min-h-[42px] px-3 rounded-xl border border-maroon/20 bg-white" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">Body Type *</label>
                  <select aria-label="Body Type" name="bodyType" defaultValue={initialData?.bodyType ?? "athletic"} className="w-full min-h-[42px] px-3 rounded-xl border border-maroon/20 bg-white">
                    <option value="slim">Slim</option>
                    <option value="athletic">Athletic</option>
                    <option value="average">Balanced / Average</option>
                    <option value="heavy">Heavy</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Marital Status *</label>
                  <select aria-label="Marital Status" name="maritalStatus" required defaultValue={initialData?.maritalStatus ?? ""} className="w-full min-h-[42px] px-3 rounded-xl border border-maroon/20 bg-white">
                    <option value="">Select…</option>
                    <option value="never_married">Never Married</option>
                    <option value="divorced">Divorced</option>
                    <option value="awaiting_divorce">Awaiting Divorce</option>
                    <option value="widow_widower">Widow / Widower</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">Own Gotra *</label>
                  <select aria-label="Own Gotra" name="ownGotra" defaultValue={initialData?.ownGotra ?? "Garg"} className="w-full min-h-[42px] px-3 rounded-xl border border-maroon/20 bg-white">
                    {Object.entries(GOTRA_GROUPS).map(([grp, list]) => (
                      <optgroup key={grp} label={grp}>
                        {Array.from(new Set(list)).map((g) => (
                          <option key={`${grp}-${g}`} value={g}>{g}</option>
                        ))}
                      </optgroup>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Maternal (Mama) Gotra</label>
                  <input aria-label="Maternal (Mama) Gotra" name="maternalGotra" defaultValue={initialData?.maternalGotra ?? ""} placeholder="e.g. Bansal" className="w-full min-h-[42px] px-3 rounded-xl border border-maroon/20 bg-white" />
                </div>
              </div>
              <button disabled={busy} type="submit" className="w-full min-h-[44px] rounded-xl bg-maroon-deep text-ivory font-bold text-xs">
                {busy ? "Saving..." : "Save Stage 1 & Continue →"}
              </button>
            </form>
          )}

          {stage === 2 && (
            <form
              className="space-y-3"
              onSubmit={(e) => {
                e.preventDefault();
                const fd = new FormData(e.currentTarget);
                submitStage({
                  educationTier: fd.get("educationTier"),
                  educationDetail: fd.get("educationDetail"),
                  professionSector: fd.get("professionSector"),
                  occupationTitle: fd.get("occupationTitle"),
                  employerName: fd.get("employerName"),
                  // An empty note is left out: sending "" failed the 10-character rule and blocked the whole step.
                  bioShort: (fd.get("bioShort") as string)?.trim() || undefined,
                });
              }}
            >
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">Qualification Tier *</label>
                  <select aria-label="Qualification Tier" name="educationTier" defaultValue={initialData?.educationTier ?? "masters"} className="w-full min-h-[42px] px-3 rounded-xl border border-maroon/20 bg-white">
                    <option value="iit_iim">IIT / IIM / Premier</option>
                    <option value="md_ms">Doctor (MBBS / MD / MS)</option>
                    <option value="ca_cs_cma">CA / CS / CMA</option>
                    <option value="masters">Master&apos;s / MBA</option>
                    <option value="bachelors">Bachelor&apos;s / B.Tech</option>
                    <option value="doctorate">PhD / Doctorate</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Sector *</label>
                  <select aria-label="Sector" name="professionSector" defaultValue={initialData?.professionSector ?? "it-software"} className="w-full min-h-[42px] px-3 rounded-xl border border-maroon/20 bg-white">
                    <option value="it-software">IT &amp; Software</option>
                    <option value="business">Business / Enterprise</option>
                    <option value="doctors">Doctors &amp; Healthcare</option>
                    <option value="ca-finance">Finance / CA</option>
                    <option value="mba">Management / Consulting</option>
                    <option value="government">Govt / Civil Services</option>
                  </select>
                </div>
              </div>
              <input aria-label="Degree & Institution (e.g. B.Tech NSUT, MBA)" name="educationDetail" defaultValue={initialData?.educationDetail ?? ""} required placeholder="Degree & Institution (e.g. B.Tech NSUT, MBA)" className="w-full min-h-[42px] px-3 rounded-xl border border-maroon/20 bg-white" />
              <input aria-label="Role Title (e.g. Senior Product Manager)" name="occupationTitle" defaultValue={initialData?.occupationTitle ?? ""} required placeholder="Role Title (e.g. Senior Product Manager)" className="w-full min-h-[42px] px-3 rounded-xl border border-maroon/20 bg-white" />
              <input aria-label="Employer Name (strictly hidden until mutual consent)" name="employerName" defaultValue={initialData?.employerName ?? ""} placeholder="Employer Name (strictly hidden until mutual consent)" className="w-full min-h-[42px] px-3 rounded-xl border border-maroon/20 bg-white" />
              <textarea aria-label="Brief warm note about your values & interests" name="bioShort" defaultValue={initialData?.bioShort ?? ""} rows={2} placeholder="Brief warm note about your values & interests..." className="w-full p-3 rounded-xl border border-maroon/20 bg-white" />
              <button disabled={busy} type="submit" className="w-full min-h-[44px] rounded-xl bg-maroon-deep text-ivory font-bold text-xs">
                {busy ? "Saving..." : "Save Stage 2 & Continue →"}
              </button>
            </form>
          )}

          {stage === 3 && (
            <form
              className="space-y-3"
              onSubmit={(e) => {
                e.preventDefault();
                const fd = new FormData(e.currentTarget);
                const preset = BIRTH_CITY_PRESETS[birthPresetIdx] ?? BIRTH_CITY_PRESETS[0];
                submitStage({
                  birthTimeUnknown: fd.get("birthTimeUnknown") === "on",
                  birthTime: fd.get("birthTime"),
                  birthPlace: (fd.get("birthPlace") as string)?.trim() || preset.label,
                  birthLat: preset.lat,
                  birthLng: preset.lng,
                  birthTz: preset.tz,
                  manglikStatus: fd.get("manglikStatus"),
                });
              }}
            >
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">Birth Time (24h HH:MM)</label>
                  <input aria-label="Birth Time (24h HH:MM)" name="birthTime" defaultValue={initialData?.birthTime ?? "09:15"} placeholder="09:15" className="w-full min-h-[42px] px-3 rounded-xl border border-maroon/20 bg-white" />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Manglik Status</label>
                  <select aria-label="Manglik Status" name="manglikStatus" defaultValue={initialData?.manglikStatus ?? "non_manglik"} className="w-full min-h-[42px] px-3 rounded-xl border border-maroon/20 bg-white">
                    <option value="non_manglik">Non-Manglik</option>
                    <option value="manglik">Manglik</option>
                    <option value="anshik_manglik">Anshik (Partial) Manglik</option>
                    <option value="dont_know">Calculate Automatically</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">Birth City / Timezone Preset</label>
                  <select aria-label="Birth City / Timezone Preset"
                    value={birthPresetIdx}
                    onChange={(e) => setBirthPresetIdx(Number(e.target.value))}
                    className="w-full min-h-[42px] px-3 rounded-xl border border-maroon/20 bg-white text-xs"
                  >
                    {BIRTH_CITY_PRESETS.map((c, idx) => (
                      <option key={c.label} value={idx}>{c.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Exact Birth Place Label *</label>
                  <input aria-label="Exact Birth Place Label" name="birthPlace" required defaultValue={initialData?.birthPlace ?? "New Delhi, India"} placeholder="Birth City / Town" className="w-full min-h-[42px] px-3 rounded-xl border border-maroon/20 bg-white" />
                </div>
              </div>
              <label className="flex items-center gap-2 text-xs text-ink-muted">
                <input type="checkbox" name="birthTimeUnknown" defaultChecked={Boolean(initialData?.birthTimeUnknown)} className="accent-maroon" /> Exact birth time unknown (calculate Moon chart estimate)
              </label>
              <button disabled={busy} type="submit" className="w-full min-h-[44px] rounded-xl bg-maroon-deep text-ivory font-bold text-xs">
                {busy ? "Computing..." : "Compute Rashi/Nakshatra & Save →"}
              </button>
            </form>
          )}

          {stage === 4 && (
            <form
              className="space-y-3"
              onSubmit={(e) => {
                e.preventDefault();
                const fd = new FormData(e.currentTarget);
                submitStage({
                  familyType: fd.get("familyType"),
                  familyValues: fd.get("familyValues"),
                  fatherOccupation: fd.get("fatherOccupation"),
                  motherOccupation: fd.get("motherOccupation"),
                  siblingsSummary: fd.get("siblingsSummary"),
                  incomeBracketPersonal: fd.get("incomeBracketPersonal"),
                  incomeBracketFamily: fd.get("incomeBracketFamily"),
                  diet: fd.get("diet"),
                  smoking: fd.get("smoking"),
                  drinking: fd.get("drinking"),
                  ownHouse: fd.get("ownHouse") === "on",
                  relocationWillingness: fd.get("relocationWillingness"),
                  workingAfterMarriage: fd.get("workingAfterMarriage"),
                });
              }}
            >
              <div className="grid grid-cols-2 gap-3">
                <select aria-label="Family type" name="familyType" defaultValue={initialData?.familyType ?? "joint"} className="min-h-[42px] px-3 rounded-xl border border-maroon/20 bg-white">
                  <option value="joint">Joint Family</option>
                  <option value="nuclear">Nuclear Family</option>
                  <option value="extended">Extended Family</option>
                </select>
                <select aria-label="Family values" name="familyValues" defaultValue={initialData?.familyValues ?? "moderate"} className="min-h-[42px] px-3 rounded-xl border border-maroon/20 bg-white">
                  <option value="moderate">Moderate Values</option>
                  <option value="traditional">Traditional Values</option>
                  <option value="liberal">Modern / Liberal</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <input aria-label="Father's Occupation" name="fatherOccupation" defaultValue={initialData?.fatherOccupation ?? ""} required placeholder="Father's Occupation *" className="min-h-[42px] px-3 rounded-xl border border-maroon/20 bg-white" />
                <input aria-label="Mother's Occupation" name="motherOccupation" defaultValue={initialData?.motherOccupation ?? ""} required placeholder="Mother's Occupation *" className="min-h-[42px] px-3 rounded-xl border border-maroon/20 bg-white" />
              </div>
              <div className="grid grid-cols-3 gap-2">
                <input aria-label="Siblings" name="siblingsSummary" defaultValue={initialData?.siblingsSummary ?? "1 Younger Sibling"} placeholder="Siblings" className="min-h-[42px] px-2.5 rounded-xl border border-maroon/20 bg-white text-xs" />
                <input aria-label="Personal Income" name="incomeBracketPersonal" required defaultValue={initialData?.incomeBracketPersonal ?? "15-25 LPA"} placeholder="Personal Income *" className="min-h-[42px] px-2.5 rounded-xl border border-maroon/20 bg-white text-xs" />
                <input aria-label="Family Income" name="incomeBracketFamily" defaultValue={initialData?.incomeBracketFamily ?? "30-50 LPA"} placeholder="Family Income" className="min-h-[42px] px-2.5 rounded-xl border border-maroon/20 bg-white text-xs" />
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <select aria-label="Diet" name="diet" required defaultValue={initialData?.diet ?? ""} className="min-h-[42px] px-2.5 rounded-xl border border-maroon/20 bg-white text-xs">
                  <option value="">Select…</option>
                  <option value="pure_veg">Pure Veg</option>
                  <option value="jain">Jain</option>
                  <option value="no_onion_garlic">No Onion/Garlic</option>
                  <option value="eggetarian">Eggetarian</option>
                  <option value="non_veg">Non-Veg</option>
                </select>
                <select aria-label="Smoking" name="smoking" defaultValue={initialData?.smoking ?? "never"} className="min-h-[42px] px-2.5 rounded-xl border border-maroon/20 bg-white text-xs">
                  <option value="never">Non-Smoker</option>
                  <option value="occasionally">Occasional Smoke</option>
                  <option value="regularly">Regular Smoke</option>
                </select>
                <select aria-label="Drinking" name="drinking" defaultValue={initialData?.drinking ?? "never"} className="min-h-[42px] px-2.5 rounded-xl border border-maroon/20 bg-white text-xs">
                  <option value="never">Non-Drinker</option>
                  <option value="socially">Occasional Drink</option>
                  <option value="regularly">Regular Drink</option>
                </select>
                <select aria-label="Working after marriage" name="workingAfterMarriage" defaultValue={initialData?.workingAfterMarriage ?? "flexible"} className="min-h-[42px] px-2.5 rounded-xl border border-maroon/20 bg-white text-xs">
                  <option value="flexible">Career Flexible</option>
                  <option value="yes">Continue Working</option>
                  <option value="homemaker_preferred">Homemaker</option>
                </select>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <select aria-label="Willingness to relocate" name="relocationWillingness" defaultValue={initialData?.relocationWillingness ?? "within_india_only"} className="min-h-[42px] px-3 rounded-xl border border-maroon/20 bg-white text-xs">
                  <option value="within_india_only">Relocate: Within India</option>
                  <option value="open_anywhere">Relocate: Open Globally</option>
                  <option value="same_city_preferred">Relocate: Same City Preferred</option>
                </select>
                <label className="flex items-center gap-2 text-xs text-ink-muted">
                  <input type="checkbox" name="ownHouse" defaultChecked={initialData?.ownHouse ?? true} className="accent-maroon" /> Family owns residential property
                </label>
              </div>
              <button disabled={busy} type="submit" className="w-full min-h-[44px] rounded-xl bg-maroon-deep text-ivory font-bold text-xs">
                {busy ? "Saving..." : "Save Stage 4 & Continue →"}
              </button>
            </form>
          )}

          {stage === 5 && (
            <form
              className="space-y-3"
              onSubmit={(e) => {
                e.preventDefault();
                const fd = new FormData(e.currentTarget);
                submitStage({
                  prompts: [
                    { q: "Sunday mornings at home look like", a: fd.get("a1") },
                    { q: "What matters most in a marriage", a: fd.get("a2") },
                    { q: "Our family traditions we cherish", a: fd.get("a3") },
                  ],
                });
              }}
            >
              <div className="p-3 rounded-xl bg-cream border border-gold/40 text-xs text-ink-muted flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" />
                Answer up to 3 warm prompts so matches connect beyond statistics. Upload photos &amp; Govt ID anytime in Settings.
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">1. Sunday mornings at home look like</label>
                <input aria-label="1. Sunday mornings at home look like" name="a1" required defaultValue={initialData?.prompts?.[0]?.a ?? "Adrak chai with parents, brisk morning walk, and family lunch."} className="w-full min-h-[42px] px-3 rounded-xl border border-maroon/20 bg-white" />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">2. What matters most in a marriage</label>
                <input aria-label="2. What matters most in a marriage" name="a2" required defaultValue={initialData?.prompts?.[1]?.a ?? "Calm communication, mutual respect, and shared humour."} className="w-full min-h-[42px] px-3 rounded-xl border border-maroon/20 bg-white" />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">3. Our family traditions we cherish</label>
                <input aria-label="3. Our family traditions we cherish" name="a3" defaultValue={initialData?.prompts?.[2]?.a ?? "Celebrating Diwali & Holi with extended family and annual temple visits."} className="w-full min-h-[42px] px-3 rounded-xl border border-maroon/20 bg-white" />
              </div>
              <button disabled={busy} type="submit" className="w-full min-h-[44px] rounded-xl bg-maroon-deep text-ivory font-bold text-xs">
                {busy ? "Finishing..." : "Complete 100% Profile Setup ✓"}
              </button>
            </form>
          )}

          {err && <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold">{err}</div>}
          {msg && (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" /> {msg}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
