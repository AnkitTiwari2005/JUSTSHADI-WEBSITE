"use client";

import React, { useState } from "react";
import { X, CheckCircle2, Sparkles, ShieldCheck } from "lucide-react";
import { TOP_GOTRAS } from "@justshadi/shared";

export interface StageCompletionModalProps {
  open: boolean;
  onClose: () => void;
  initialStage?: number;
  onCompleted?: () => void;
}

export function StageCompletionModal({
  open,
  onClose,
  initialStage = 1,
  onCompleted,
}: StageCompletionModalProps) {
  const [stage, setStage] = useState<number>(Math.max(1, Math.min(5, initialStage)));
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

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
        setErr(json.error ?? "Please verify all fields.");
        return;
      }
      setMsg(`Stage ${stage} saved! Profile completeness: ${json.profileCompletionPct ?? 100}%`);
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
      setErr("Network error while saving profile stage.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Complete progressive profile details"
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <div className="bg-ivory border-2 border-gold/50 rounded-3xl max-w-xl w-full shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">
        <div className="bg-maroon-deep text-ivory p-5 flex items-center justify-between">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-widest text-gold-soft flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" /> Progressive Onboarding · Stage {stage} of 5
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
                  childrenStatus: "none",
                });
              }}
            >
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">Height (cm) *</label>
                  <input name="heightCm" type="number" min={130} max={215} defaultValue={168} required className="w-full min-h-[42px] px-3 rounded-xl border border-maroon/20 bg-white" />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Weight (kg) *</label>
                  <input name="weightKg" type="number" min={38} max={140} defaultValue={62} required className="w-full min-h-[42px] px-3 rounded-xl border border-maroon/20 bg-white" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">Body Type *</label>
                  <select name="bodyType" defaultValue="athletic" className="w-full min-h-[42px] px-3 rounded-xl border border-maroon/20 bg-white">
                    <option value="slim">Slim</option>
                    <option value="athletic">Athletic</option>
                    <option value="average">Balanced / Average</option>
                    <option value="heavy">Heavy</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Marital Status *</label>
                  <select name="maritalStatus" defaultValue="never_married" className="w-full min-h-[42px] px-3 rounded-xl border border-maroon/20 bg-white">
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
                  <select name="ownGotra" defaultValue="Garg" className="w-full min-h-[42px] px-3 rounded-xl border border-maroon/20 bg-white">
                    {TOP_GOTRAS.map((g) => (
                      <option key={g} value={g}>{g}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Maternal (Mama) Gotra</label>
                  <input name="maternalGotra" placeholder="e.g. Bansal" className="w-full min-h-[42px] px-3 rounded-xl border border-maroon/20 bg-white" />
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
                  bioShort: fd.get("bioShort"),
                });
              }}
            >
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">Qualification Tier *</label>
                  <select name="educationTier" defaultValue="masters" className="w-full min-h-[42px] px-3 rounded-xl border border-maroon/20 bg-white">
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
                  <select name="professionSector" defaultValue="it-software" className="w-full min-h-[42px] px-3 rounded-xl border border-maroon/20 bg-white">
                    <option value="it-software">IT &amp; Software</option>
                    <option value="business">Business / Enterprise</option>
                    <option value="doctors">Doctors &amp; Healthcare</option>
                    <option value="ca-finance">Finance / CA</option>
                    <option value="mba">Management / Consulting</option>
                    <option value="government">Govt / Civil Services</option>
                  </select>
                </div>
              </div>
              <input name="educationDetail" required placeholder="Degree & Institution (e.g. B.Tech NSUT, MBA)" className="w-full min-h-[42px] px-3 rounded-xl border border-maroon/20 bg-white" />
              <input name="occupationTitle" required placeholder="Role Title (e.g. Senior Product Manager)" className="w-full min-h-[42px] px-3 rounded-xl border border-maroon/20 bg-white" />
              <input name="employerName" placeholder="Employer Name (strictly hidden until mutual consent)" className="w-full min-h-[42px] px-3 rounded-xl border border-maroon/20 bg-white" />
              <textarea name="bioShort" rows={2} placeholder="Brief warm note about your values & interests..." className="w-full p-3 rounded-xl border border-maroon/20 bg-white" />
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
                submitStage({
                  birthTimeUnknown: fd.get("birthTimeUnknown") === "on",
                  birthTime: fd.get("birthTime"),
                  birthPlace: fd.get("birthPlace"),
                  birthLat: 28.6139,
                  birthLng: 77.209,
                  birthTz: 5.5,
                  manglikStatus: fd.get("manglikStatus"),
                });
              }}
            >
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">Birth Time (24h HH:MM)</label>
                  <input name="birthTime" defaultValue="09:15" placeholder="09:15" className="w-full min-h-[42px] px-3 rounded-xl border border-maroon/20 bg-white" />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Manglik Status</label>
                  <select name="manglikStatus" defaultValue="non_manglik" className="w-full min-h-[42px] px-3 rounded-xl border border-maroon/20 bg-white">
                    <option value="non_manglik">Non-Manglik</option>
                    <option value="manglik">Manglik</option>
                    <option value="anshik_manglik">Anshik (Partial) Manglik</option>
                    <option value="dont_know">Calculate Automatically</option>
                  </select>
                </div>
              </div>
              <input name="birthPlace" required defaultValue="New Delhi, India" placeholder="Birth City / Town" className="w-full min-h-[42px] px-3 rounded-xl border border-maroon/20 bg-white" />
              <label className="flex items-center gap-2 text-xs text-ink-muted">
                <input type="checkbox" name="birthTimeUnknown" className="accent-maroon" /> Exact birth time unknown (calculate Moon chart estimate)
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
                  diet: fd.get("diet"),
                  smoking: "never",
                  drinking: fd.get("drinking"),
                  ownHouse: fd.get("ownHouse") === "on",
                  relocationWillingness: fd.get("relocationWillingness"),
                  workingAfterMarriage: "flexible",
                });
              }}
            >
              <div className="grid grid-cols-2 gap-3">
                <select name="familyType" defaultValue="joint" className="min-h-[42px] px-3 rounded-xl border border-maroon/20 bg-white">
                  <option value="joint">Joint Family</option>
                  <option value="nuclear">Nuclear Family</option>
                  <option value="extended">Extended Family</option>
                </select>
                <select name="familyValues" defaultValue="moderate" className="min-h-[42px] px-3 rounded-xl border border-maroon/20 bg-white">
                  <option value="moderate">Moderate Values</option>
                  <option value="traditional">Traditional Values</option>
                  <option value="liberal">Modern / Liberal</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <input name="fatherOccupation" required placeholder="Father's Occupation *" className="min-h-[42px] px-3 rounded-xl border border-maroon/20 bg-white" />
                <input name="motherOccupation" required placeholder="Mother's Occupation *" className="min-h-[42px] px-3 rounded-xl border border-maroon/20 bg-white" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <input name="siblingsSummary" defaultValue="1 Younger Sibling" placeholder="Siblings" className="min-h-[42px] px-3 rounded-xl border border-maroon/20 bg-white" />
                <input name="incomeBracketPersonal" required defaultValue="15-25 LPA" placeholder="Annual Income *" className="min-h-[42px] px-3 rounded-xl border border-maroon/20 bg-white" />
              </div>
              <div className="grid grid-cols-3 gap-2">
                <select name="diet" defaultValue="pure_veg" className="min-h-[42px] px-2.5 rounded-xl border border-maroon/20 bg-white text-xs">
                  <option value="pure_veg">Pure Veg</option>
                  <option value="jain">Jain</option>
                  <option value="no_onion_garlic">No Onion/Garlic</option>
                  <option value="eggetarian">Eggetarian</option>
                  <option value="non_veg">Non-Veg</option>
                </select>
                <select name="drinking" defaultValue="never" className="min-h-[42px] px-2.5 rounded-xl border border-maroon/20 bg-white text-xs">
                  <option value="never">Non-Drinker</option>
                  <option value="socially">Occasional</option>
                </select>
                <select name="relocationWillingness" defaultValue="within_india_only" className="min-h-[42px] px-2.5 rounded-xl border border-maroon/20 bg-white text-xs">
                  <option value="within_india_only">Within India</option>
                  <option value="open_anywhere">Open Globally</option>
                  <option value="same_city_preferred">Same City</option>
                </select>
              </div>
              <label className="flex items-center gap-2 text-xs text-ink-muted">
                <input type="checkbox" name="ownHouse" defaultChecked className="accent-maroon" /> Family owns residential property
              </label>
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
                <input name="a1" required defaultValue="Adrak chai with parents, brisk morning walk, and family lunch." className="w-full min-h-[42px] px-3 rounded-xl border border-maroon/20 bg-white" />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">2. What matters most in a marriage</label>
                <input name="a2" required defaultValue="Calm communication, mutual respect, and shared humour." className="w-full min-h-[42px] px-3 rounded-xl border border-maroon/20 bg-white" />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">3. Our family traditions we cherish</label>
                <input name="a3" defaultValue="Celebrating Diwali & Holi with extended family and annual temple visits." className="w-full min-h-[42px] px-3 rounded-xl border border-maroon/20 bg-white" />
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
