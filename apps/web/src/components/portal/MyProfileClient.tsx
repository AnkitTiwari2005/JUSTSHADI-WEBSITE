"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BadgeCheck, Briefcase, Camera, Check, HeartHandshake, Lock, Pencil, Ruler, ScrollText, Sparkles, UserRound, Users, X } from "lucide-react";
import { ALL_GOTRAS } from "@justshadi/shared";
import { useToast } from "@/components/ToastProvider";
import { KundliLocationField, type KundliGeoValue } from "@/components/KundliLocationField";
import { clearPortalCache } from "@/lib/portal-cache";
import { useLanguage } from "@/components/LanguageContext";

export interface MyProfileData {
  [key: string]: unknown;
  firstName: string;
  lastName: string;
  gender: string;
  dob: string;
  profileCompletionPct: number;
  blueShieldVerified: boolean;
}

type Options = readonly (readonly [string, string])[];
interface Field {
  name: string;
  label: string;
  kind?: "text" | "number" | "select" | "textarea" | "checkbox" | "time" | "height" | "list";
  options?: Options;
  required?: boolean;
  max?: number;
  min?: number;
  hint?: string;
  wide?: boolean;
  /** Show with a capital first letter; the stored text is left as the member typed it. */
  cap?: boolean;
}

const BODY: Options = [["slim", "Slim"], ["athletic", "Athletic"], ["average", "Balanced / Average"], ["heavy", "Heavy"]];
const MARITAL: Options = [["never_married", "Never married"], ["divorced", "Divorced"], ["awaiting_divorce", "Awaiting divorce"], ["widow_widower", "Widow / Widower"], ["annulled", "Annulled"]];
const CHILDREN: Options = [["none", "No children"], ["has_children_living_together", "Children living with me"], ["has_children_separate", "Children living separately"]];
const COMPLEXION: Options = [["very_fair", "Very fair"], ["fair", "Fair"], ["wheatish", "Wheatish"], ["dusky", "Dusky"]];
const EDUCATION: Options = [["doctorate", "PhD / Doctorate"], ["md_ms", "Doctor (MBBS / MD / MS)"], ["ca_cs_cma", "CA / CS / CMA"], ["iit_iim", "IIT / IIM / Premier"], ["masters", "Master's / MBA"], ["bachelors", "Bachelor's / B.Tech"], ["diploma", "Diploma"], ["other", "Other"]];
const SECTOR: Options = [["it-software", "IT & Software"], ["business", "Business"], ["doctors", "Doctors & Healthcare"], ["ca-finance", "Finance / CA"], ["mba", "Management / Consulting"], ["government", "Government / Civil Services"]];
const FAMILY_TYPE: Options = [["joint", "Joint family"], ["nuclear", "Nuclear family"], ["extended", "Extended family"]];
const VALUES: Options = [["traditional", "Traditional"], ["moderate", "Moderate"], ["liberal", "Modern / Liberal"]];
const DIET: Options = [["pure_veg", "Pure vegetarian"], ["jain", "Jain"], ["no_onion_garlic", "No onion or garlic"], ["eggetarian", "Eggetarian"], ["non_veg", "Non-vegetarian"]];
const SMOKING: Options = [["never", "Never"], ["occasionally", "Occasionally"], ["regularly", "Regularly"]];
const DRINKING: Options = [["never", "Never"], ["socially", "Socially"], ["regularly", "Regularly"]];
const RELOCATE: Options = [["same_city_preferred", "Same city preferred"], ["within_india_only", "Anywhere in India"], ["open_abroad", "Open to moving abroad"], ["open_anywhere", "Open to anywhere"]];
const WORKING: Options = [["yes", "Will continue working"], ["flexible", "Flexible"], ["homemaker_preferred", "Homemaker"]];
const MANGLIK: Options = [["non_manglik", "Non-Manglik"], ["manglik", "Manglik"], ["anshik_manglik", "Anshik (partial) Manglik"], ["dont_know", "Not sure"]];
const BLOOD: Options = ["A+", "A-", "B+", "B-", "O+", "O-", "AB+", "AB-", "unknown"].map((b) => [b, b === "unknown" ? "Not known" : b] as const);

const feetInches = (cm: number) => {
  const inches = Math.round(cm / 2.54);
  return `${Math.floor(inches / 12)} ft ${inches % 12} in (${cm} cm)`;
};
const HEIGHTS: Options = Array.from({ length: 33 }, (_, i) => {
  const cm = Math.round((52 + i) * 2.54); // 4 ft 4 in to 7 ft
  return [String(cm), feetInches(cm)] as const;
});

const pretty = (v: string) => v.replace(/[-_]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());

function age(dob: string): number {
  const born = new Date(`${dob}T00:00:00`);
  const now = new Date();
  let a = now.getFullYear() - born.getFullYear();
  if (now.getMonth() < born.getMonth() || (now.getMonth() === born.getMonth() && now.getDate() < born.getDate())) a -= 1;
  return a;
}

const longDate = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  return new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(Date.UTC(y!, m! - 1, d!));
};

const capital = (v: string) => v.charAt(0).toUpperCase() + v.slice(1);

function display(field: Field, value: unknown): string {
  if (field.kind === "checkbox") return value ? "Yes" : "No";
  if (field.kind === "list") return Array.isArray(value) && value.length ? value.map((v) => (field.cap ? capital(String(v)) : String(v))).join(", ") : "";
  if (value === null || value === undefined || value === "") return "";
  if (field.kind === "height") return feetInches(Number(value));
  if (field.options) return field.options.find(([v]) => v === String(value))?.[1] ?? pretty(String(value));
  return field.cap ? capital(String(value)) : String(value);
}

interface SectionProps {
  id: string;
  title: string;
  icon: React.ElementType;
  fields: Field[];
  values: Record<string, unknown>;
  canEdit: boolean;
  open: boolean;
  onOpen: (id: string | null) => void;
  save: (data: Record<string, unknown>) => Promise<string | null>;
  note?: string;
  extra?: React.ReactNode;
}

const INPUT = "w-full min-h-[48px] px-3.5 rounded-xl border-2 border-maroon/20 bg-white text-base text-ink focus:border-gold-dark";

function Section({ id, title, icon: Icon, fields, values, canEdit, open, onOpen, save, note, extra }: SectionProps) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const data: Record<string, unknown> = {};
    for (const f of fields) {
      const raw = String(fd.get(f.name) ?? "").trim();
      if (f.kind === "checkbox") data[f.name] = fd.get(f.name) === "on";
      else if (f.kind === "list") data[f.name] = raw.split(",").map((s) => s.trim()).filter(Boolean);
      else if (f.kind === "number" || f.kind === "height") data[f.name] = raw ? Number(raw) : undefined;
      else data[f.name] = raw;
    }
    setBusy(true);
    setError("");
    const problem = await save(data);
    setBusy(false);
    if (problem) setError(problem);
    else onOpen(null);
  }

  return (
    <section id={id} aria-labelledby={`${id}-h`} className="scroll-mt-24 rounded-3xl border border-gold/45 bg-cream shadow-card overflow-hidden">
      <div className="flex items-center justify-between gap-3 px-5 sm:px-6 py-3.5 border-b border-gold/30 bg-ivory">
        <h2 id={`${id}-h`} className="flex items-center gap-2.5 font-serif text-xl sm:text-2xl font-bold text-maroon-deep">
          <Icon className="w-5 h-5 text-gold-dark shrink-0" />
          {title}
        </h2>
        {canEdit && (
          <button
            type="button"
            onClick={() => {
              setError("");
              onOpen(open ? null : id);
            }}
            aria-expanded={open}
            className="min-h-[44px] shrink-0 inline-flex items-center gap-1.5 px-4 rounded-full border-2 border-maroon/25 text-sm font-bold text-maroon-deep hover:border-gold-dark"
          >
            {open ? <X className="w-4 h-4" /> : <Pencil className="w-4 h-4" />}
            {open ? "Close" : "Edit"}
            <span className="sr-only"> {title}</span>
          </button>
        )}
      </div>

      {open ? (
        <form onSubmit={submit} className="p-5 sm:p-6 grid gap-4 sm:grid-cols-2">
          {fields.map((f) => {
            const value = values[f.name];
            const text = value === null || value === undefined ? "" : Array.isArray(value) ? value.join(", ") : String(value);
            const options = f.kind === "height" ? HEIGHTS : f.options;
            const inputId = `${id}-${f.name}`;
            if (f.kind === "checkbox") {
              return (
                <label key={f.name} className="flex items-center gap-3 min-h-[48px] text-base text-ink sm:col-span-2">
                  <input type="checkbox" name={f.name} defaultChecked={Boolean(value)} className="w-5 h-5 accent-maroon" />
                  {f.label}
                </label>
              );
            }
            return (
              <div key={f.name} className={f.wide || f.kind === "textarea" ? "sm:col-span-2" : ""}>
                <label htmlFor={inputId} className="block text-sm font-bold text-maroon-deep mb-1">
                  {f.label}
                  {f.required && <span aria-hidden="true" className="text-rose-700"> *</span>}
                </label>
                {options ? (
                  <select id={inputId} name={f.name} required={f.required} defaultValue={text} className={INPUT}>
                    <option value="">Select…</option>
                    {/* A value entered by our office that is not in the list is kept, not silently replaced. */}
                    {text && !options.some(([v]) => v === text) && <option value={text}>{f.kind === "height" ? feetInches(Number(text)) : pretty(text)}</option>}
                    {options.map(([v, l]) => (
                      <option key={v} value={v}>{l}</option>
                    ))}
                  </select>
                ) : f.kind === "textarea" ? (
                  <textarea id={inputId} name={f.name} rows={4} maxLength={f.max} defaultValue={text} className={`${INPUT} py-3 leading-relaxed`} />
                ) : (
                  <input
                    id={inputId}
                    name={f.name}
                    type={f.kind === "number" ? "number" : f.kind === "time" ? "time" : "text"}
                    required={f.required}
                    maxLength={f.max}
                    min={f.kind === "number" ? f.min : undefined}
                    max={f.kind === "number" ? f.max : undefined}
                    defaultValue={text}
                    className={INPUT}
                  />
                )}
                {f.hint && <p className="mt-1 text-xs text-ink-muted">{f.hint}</p>}
              </div>
            );
          })}
          {error && (
            <p role="alert" className="sm:col-span-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm font-semibold text-rose-800">
              {error}
            </p>
          )}
          <div className="sm:col-span-2 flex flex-wrap gap-3">
            <button disabled={busy} type="submit" className="min-h-[48px] px-8 rounded-full bg-maroon-deep text-ivory text-base font-bold inline-flex items-center gap-2 disabled:opacity-60">
              <Check className="w-5 h-5" />
              {busy ? "Saving…" : "Save"}
            </button>
            <button type="button" onClick={() => onOpen(null)} className="min-h-[48px] px-6 rounded-full border-2 border-maroon/20 text-base font-bold text-maroon-deep">
              Cancel
            </button>
          </div>
        </form>
      ) : (
        <div className="p-5 sm:p-6 space-y-4">
          <dl className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
            {fields.map((f) => {
              const text = display(f, values[f.name]);
              return (
                <div key={f.name} className={f.wide || f.kind === "textarea" ? "sm:col-span-2" : ""}>
                  <dt className="text-xs font-bold uppercase tracking-wide text-gold-dark">{f.label}</dt>
                  <dd className={`text-base leading-relaxed break-words ${text ? "text-ink font-medium" : "text-ink-muted italic"}`}>{text || "Not added yet"}</dd>
                </div>
              );
            })}
          </dl>
          {extra}
          {note && <p className="text-xs text-ink-muted border-t border-gold/25 pt-3">{note}</p>}
        </div>
      )}
    </section>
  );
}

export function MyProfileClient({
  profile,
  memberCode,
  photos,
  prompts,
  preferences,
  canEdit,
  familyView = false,
}: {
  profile: MyProfileData;
  memberCode: string;
  photos: { id: string; url: string; pending: boolean }[];
  prompts: { q: string; a: string }[];
  preferences: { ageMin: number; ageMax: number; heightMinCm: number; heightMaxCm: number; communities: string[]; excludeSameGotra: boolean } | null;
  canEdit: boolean;
  familyView?: boolean;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const { lang } = useLanguage();
  const isHi = lang === "hi";
  const [open, setOpen] = useState<string | null>(null);
  const str = (k: string) => (typeof profile[k] === "string" ? (profile[k] as string) : "");
  const num = (k: string, fallback: number) => (typeof profile[k] === "number" ? (profile[k] as number) : fallback);

  const [birthPlace, setBirthPlace] = useState<KundliGeoValue>({
    place: str("birthPlace") || "New Delhi, Delhi",
    lat: num("birthLat", 28.6139),
    lng: num("birthLng", 77.209),
    tzOffsetHours: num("birthTz", 5.5),
  });

  const values: Record<string, unknown> = {
    ...profile,
    city: pretty(str("citySlug")),
    community: pretty(str("communitySlug")),
  };

  async function send(url: string, method: string, body: unknown): Promise<string | null> {
    try {
      const res = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const json = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!res.ok) return json.error ?? "Could not save. Please check the details and try again.";
      clearPortalCache();
      toast.success("Your profile has been saved.");
      router.refresh();
      return null;
    } catch {
      return "Network problem. Your changes were not saved.";
    }
  }
  const basics = (data: Record<string, unknown>) => send("/api/profile/me", "PATCH", { action: "update_basics", data });
  const step = (stage: number, data: Record<string, unknown>) => send("/api/profile/stage", "POST", { stage, data });
  /** Leave out answers that were not chosen, so optional fields do not fail validation. */
  const filled = (data: Record<string, unknown>) => Object.fromEntries(Object.entries(data).filter(([, v]) => v !== "" && v !== undefined));

  const main = photos.find((p) => !p.pending) ?? photos[0];
  const name = `${profile.firstName} ${profile.lastName}`;
  const pct = Math.max(0, Math.min(100, profile.profileCompletionPct));
  const missing = [
    { id: "about", label: "Write about yourself", done: Boolean(str("bioShort")) },
    { id: "physical", label: "Height and gotra", done: Boolean(profile.heightCm && profile.ownGotra) },
    { id: "career", label: "Education and work", done: Boolean(profile.educationDetail && profile.occupationTitle) },
    { id: "family", label: "Family details", done: Boolean(profile.familyType && profile.diet) },
    { id: "horoscope", label: "Birth details", done: Boolean(profile.birthPlace) },
  ].filter((m) => !m.done);

  const common = { values, canEdit, onOpen: setOpen };
  function goTo(id: string) {
    setOpen(id);
    window.setTimeout(() => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" }), 0);
  }

  return (
    <div className="pb-16 bg-ivory min-h-[84vh]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-6">
        {/* Identity card */}
        <header className="rounded-3xl border-2 border-gold/55 bg-maroon-deep text-ivory shadow-lift overflow-hidden">
          <div className="jali p-5 sm:p-7 flex flex-col sm:flex-row items-center sm:items-stretch gap-5 sm:gap-7 text-center sm:text-left">
            <div className="shrink-0 w-36 h-44 sm:w-40 sm:h-52 arch overflow-hidden border-4 border-gold/70 bg-ivory flex items-center justify-center">
              {main ? (
                <img src={main.url} alt={`Your main photo${main.pending ? " (awaiting approval)" : ""}`} className="w-full h-full object-cover object-top" />
              ) : familyView ? (
                <span className="flex flex-col items-center gap-2 text-maroon-deep text-sm font-bold p-3">
                  <Camera className="w-8 h-8 text-gold-dark" />
                  No photo yet
                </span>
              ) : (
                <Link href="/app/settings" className="flex flex-col items-center gap-2 text-maroon-deep text-sm font-bold p-3">
                  <Camera className="w-8 h-8 text-gold-dark" />
                  Add your photo
                </Link>
              )}
            </div>
            <div className="min-w-0 flex-1 space-y-3 self-center">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.2em] text-gold-soft">
                  {profile.gender === "bride" ? (isHi ? "वधू प्रोफ़ाइल" : "Bride profile") : isHi ? "वर प्रोफ़ाइल" : "Groom profile"} · {memberCode}
                </p>
                <h1 className="font-serif text-3xl sm:text-4xl font-bold text-white break-words">{name}</h1>
                <p className="text-base text-ivory/90">
                  {[`${age(profile.dob)} ${isHi ? "वर्ष" : "years"}`, profile.heightCm ? feetInches(Number(profile.heightCm)).replace(/ \(.*/, "") : "", pretty(str("communitySlug")), pretty(str("citySlug"))]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
                {str("occupationTitle") && <p className="text-base text-ivory/80">{str("occupationTitle")}</p>}
              </div>
              <p className="inline-flex items-center gap-2 text-sm font-semibold text-gold-soft">
                {profile.blueShieldVerified ? <BadgeCheck className="w-5 h-5" /> : <Lock className="w-4 h-4" />}
                {profile.blueShieldVerified
                  ? isHi
                    ? "ब्लू-शील्ड पहचान सत्यापित"
                    : "Blue-Shield identity verified"
                  : isHi
                    ? "पहचान अभी सत्यापित नहीं हुई"
                    : "Identity not verified yet"}
                {!profile.blueShieldVerified && !familyView && (
                  <Link href="/app/settings" className="underline text-ivory">
                    {isHi ? "अभी सत्यापित करें" : "Verify now"}
                  </Link>
                )}
              </p>
              <div>
                <div className="flex items-center justify-between text-sm font-bold mb-1">
                  <span>{isHi ? "प्रोफ़ाइल पूर्णता" : "Profile completed"}</span>
                  <span>{pct}%</span>
                </div>
                <div className="h-3 rounded-full bg-white/15 overflow-hidden" role="progressbar" aria-label="Profile completed" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
                  <div className="h-full rounded-full bg-gradient-to-r from-gold to-gold-soft" style={{ width: `${pct}%` }} />
                </div>
              </div>
              {canEdit && missing.length > 0 && (
                <div className="flex flex-wrap justify-center sm:justify-start gap-2">
                  {missing.map((m) => (
                    <button key={m.id} type="button" onClick={() => goTo(m.id)} className="min-h-[40px] px-3.5 rounded-full bg-ivory text-maroon-deep text-sm font-bold hover:bg-gold-soft">
                      + {m.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </header>

        {!canEdit && (
          <p className="rounded-2xl border border-gold/45 bg-cream p-4 text-sm text-maroon-deep">
            You are viewing this profile as a family member without permission to edit it.
          </p>
        )}

        <Section
          {...common}
          id="about"
          title="About Me"
          icon={Sparkles}
          open={open === "about"}
          save={basics}
          fields={[
            { name: "bioShort", label: "In my own words", kind: "textarea", max: 500, hint: "A warm note about your nature, values and interests (up to 500 characters)." },
            { name: "hobbies", label: "Interests and hobbies", kind: "list", cap: true, wide: true, hint: "Separate with commas, for example: Reading, Classical music, Travel" },
            { name: "motherTongue", label: "Mother tongue", max: 40, cap: true },
          ]}
          extra={
            prompts.length > 0 ? (
              <ul className="space-y-3">
                {prompts.map((p) => (
                  <li key={p.q} className="rounded-2xl border border-gold/30 bg-ivory p-3.5">
                    <p className="text-xs font-bold uppercase tracking-wide text-gold-dark">{p.q}</p>
                    <p className="text-base text-ink">{p.a}</p>
                  </li>
                ))}
              </ul>
            ) : null
          }
        />

        <div className="grid gap-6 lg:grid-cols-2 lg:items-start">
          <Section
            {...common}
            id="basics"
            title="Basic Details"
            icon={UserRound}
            open={open === "basics"}
            save={basics}
            fields={[
              { name: "city", label: "Current city", required: true, max: 80 },
              { name: "nativeCity", label: "Native place", max: 80 },
              { name: "community", label: "Community", required: true, max: 48 },
              { name: "subCaste", label: "Sub-caste", max: 60 },
              { name: "complexion", label: "Complexion", kind: "select", options: COMPLEXION },
            ]}
            extra={
              <dl className="grid gap-4 sm:grid-cols-2 rounded-2xl border border-gold/30 bg-ivory p-4">
                <div>
                  <dt className="text-xs font-bold uppercase tracking-wide text-gold-dark">Date of birth</dt>
                  <dd className="text-base font-medium">{longDate(profile.dob)}</dd>
                </div>
                <div>
                  <dt className="text-xs font-bold uppercase tracking-wide text-gold-dark">Profile created for</dt>
                  <dd className="text-base font-medium">{pretty(str("createdFor")) || "Myself"}</dd>
                </div>
              </dl>
            }
            note="To correct your name, gender or date of birth, please contact our office. These are tied to identity verification."
          />

          <Section
            {...common}
            id="physical"
            title="Physical and Gotra"
            icon={Ruler}
            open={open === "physical"}
            save={(d) => step(1, { ...filled(d), maternalGotra: d.maternalGotra, grandmotherGotra: d.grandmotherGotra })}
            fields={[
              { name: "heightCm", label: "Height", kind: "height", required: true },
              { name: "weightKg", label: "Weight (kg)", kind: "number", min: 35, max: 160, required: true },
              { name: "bodyType", label: "Body type", kind: "select", options: BODY, required: true },
              { name: "maritalStatus", label: "Marital status", kind: "select", options: MARITAL, required: true },
              { name: "childrenStatus", label: "Children", kind: "select", options: CHILDREN, required: true },
              { name: "ownGotra", label: "Own gotra", kind: "select", options: ALL_GOTRAS.map((g) => [g, g] as const), required: true },
              { name: "maternalGotra", label: "Mother's gotra", max: 60 },
              { name: "grandmotherGotra", label: "Grandmother's gotra", max: 60 },
            ]}
          />

          <Section
            {...common}
            id="career"
            title="Education and Work"
            icon={Briefcase}
            open={open === "career"}
            save={async (d) => {
              const { college, ...rest } = d;
              const problem = await step(2, { ...filled(rest), employerName: d.employerName });
              return problem ?? (await basics({ college }));
            }}
            fields={[
              { name: "educationTier", label: "Highest qualification", kind: "select", options: EDUCATION, required: true },
              { name: "educationDetail", label: "Degree and subject", required: true, max: 120 },
              { name: "college", label: "College / University", max: 120 },
              { name: "professionSector", label: "Field of work", kind: "select", options: SECTOR, required: true },
              { name: "occupationTitle", label: "Job title or business", required: true, max: 120 },
              { name: "employerName", label: "Employer / firm name", max: 120 },
            ]}
            note="Your employer's name stays hidden until both families agree, unless you change that in Privacy."
          />

          <Section
            {...common}
            id="family"
            title="Family and Lifestyle"
            icon={Users}
            open={open === "family"}
            save={(d) => step(4, { ...filled(d), siblingsSummary: d.siblingsSummary ?? "", incomeBracketFamily: d.incomeBracketFamily, ownHouse: d.ownHouse })}
            fields={[
              { name: "familyType", label: "Family type", kind: "select", options: FAMILY_TYPE, required: true },
              { name: "familyValues", label: "Family values", kind: "select", options: VALUES, required: true },
              { name: "fatherOccupation", label: "Father's occupation", required: true, max: 100 },
              { name: "motherOccupation", label: "Mother's occupation", required: true, max: 100 },
              { name: "siblingsSummary", label: "Brothers and sisters", max: 160, wide: true },
              { name: "incomeBracketPersonal", label: "My annual income", required: true, max: 60 },
              { name: "incomeBracketFamily", label: "Family annual income", max: 60 },
              { name: "diet", label: "Food habits", kind: "select", options: DIET, required: true },
              { name: "smoking", label: "Smoking", kind: "select", options: SMOKING, required: true },
              { name: "drinking", label: "Drinking", kind: "select", options: DRINKING, required: true },
              { name: "bloodGroup", label: "Blood group", kind: "select", options: BLOOD },
              { name: "relocationWillingness", label: "Moving after marriage", kind: "select", options: RELOCATE, required: true },
              { name: "workingAfterMarriage", label: "Work after marriage", kind: "select", options: WORKING, required: true },
              { name: "ownHouse", label: "Family owns its home", kind: "checkbox" },
            ]}
          />
        </div>

        {/* Birth details use the city finder, so they have their own form */}
        <section id="horoscope" aria-labelledby="horoscope-h" className="scroll-mt-24 rounded-3xl border border-gold/45 bg-cream shadow-card overflow-hidden">
          <div className="flex items-center justify-between gap-3 px-5 sm:px-6 py-3.5 border-b border-gold/30 bg-ivory">
            <h2 id="horoscope-h" className="flex items-center gap-2.5 font-serif text-xl sm:text-2xl font-bold text-maroon-deep">
              <ScrollText className="w-5 h-5 text-gold-dark" />
              Horoscope
            </h2>
            {canEdit && (
              <button type="button" aria-expanded={open === "horoscope"} onClick={() => setOpen(open === "horoscope" ? null : "horoscope")} className="min-h-[44px] inline-flex items-center gap-1.5 px-4 rounded-full border-2 border-maroon/25 text-sm font-bold text-maroon-deep hover:border-gold-dark">
                {open === "horoscope" ? <X className="w-4 h-4" /> : <Pencil className="w-4 h-4" />}
                {open === "horoscope" ? "Close" : "Edit"}
                <span className="sr-only"> Horoscope</span>
              </button>
            )}
          </div>
          {open === "horoscope" ? (
            <form
              className="p-5 sm:p-6 grid gap-4 sm:grid-cols-2"
              onSubmit={async (e) => {
                e.preventDefault();
                const fd = new FormData(e.currentTarget);
                const problem = await step(3, {
                  birthTime: String(fd.get("birthTime") ?? ""),
                  birthTimeUnknown: fd.get("birthTimeUnknown") === "on",
                  birthPlace: birthPlace.place,
                  birthLat: birthPlace.lat,
                  birthLng: birthPlace.lng,
                  birthTz: birthPlace.tzOffsetHours,
                  manglikStatus: String(fd.get("manglikStatus") || "dont_know"),
                });
                if (problem) toast.error(problem);
                else setOpen(null);
              }}
            >
              <div>
                <label htmlFor="h-time" className="block text-sm font-bold text-maroon-deep mb-1">Time of birth</label>
                <input id="h-time" name="birthTime" type="time" defaultValue={str("birthTime")} className={INPUT} />
                <label className="mt-2 flex items-center gap-2.5 text-sm text-ink">
                  <input type="checkbox" name="birthTimeUnknown" defaultChecked={Boolean(profile.birthTimeUnknown)} className="w-5 h-5 accent-maroon" />
                  Exact time not known
                </label>
              </div>
              <div>
                <label htmlFor="h-manglik" className="block text-sm font-bold text-maroon-deep mb-1">Manglik</label>
                <select id="h-manglik" name="manglikStatus" defaultValue={str("manglikStatus") || "dont_know"} className={INPUT}>
                  {MANGLIK.map(([v, l]) => (
                    <option key={v} value={v}>{l}</option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2">
                <KundliLocationField value={birthPlace} onChange={setBirthPlace} label="Place of birth" />
              </div>
              <div className="sm:col-span-2">
                <button type="submit" className="min-h-[48px] px-8 rounded-full bg-maroon-deep text-ivory text-base font-bold inline-flex items-center gap-2">
                  <Check className="w-5 h-5" /> Save
                </button>
              </div>
            </form>
          ) : (
            <div className="p-5 sm:p-6 space-y-4">
              <dl className="grid gap-x-8 gap-y-4 grid-cols-2 sm:grid-cols-3">
                {(
                  [
                    ["Time of birth", profile.birthTimeUnknown ? "Not known" : str("birthTime")],
                    ["Place of birth", str("birthPlace")],
                    ["Manglik", str("manglikStatus") ? display({ name: "m", label: "", options: MANGLIK }, profile.manglikStatus) : ""],
                    ["Rashi", str("rashi")],
                    ["Nakshatra", str("nakshatra")],
                    ["Charan", profile.charan ? String(profile.charan) : ""],
                  ] as const
                ).map(([label, text]) => (
                  <div key={label}>
                    <dt className="text-xs font-bold uppercase tracking-wide text-gold-dark">{label}</dt>
                    <dd className={`text-base ${text ? "text-ink font-medium" : "text-ink-muted italic"}`}>{text || "Not added yet"}</dd>
                  </div>
                ))}
              </dl>
              <Link href="/free-kundli" className="inline-flex min-h-[48px] items-center gap-2 px-6 rounded-full bg-gold text-maroon-deep text-base font-bold">
                <ScrollText className="w-5 h-5" /> Make my full Kundli
              </Link>
            </div>
          )}
        </section>

        <div className="grid gap-6 lg:grid-cols-2 lg:items-start">
          <section aria-labelledby="photos-h" className="rounded-3xl border border-gold/45 bg-cream shadow-card p-5 sm:p-6 space-y-4">
            <h2 id="photos-h" className="flex items-center gap-2.5 font-serif text-xl sm:text-2xl font-bold text-maroon-deep">
              <Camera className="w-5 h-5 text-gold-dark" /> {isHi ? "मेरे फ़ोटो" : "My Photos"}
            </h2>
            {photos.length > 0 ? (
              <ul className="grid grid-cols-3 gap-3">
                {photos.map((p, i) => (
                  <li key={p.id} className="relative aspect-[4/5] rounded-2xl overflow-hidden border border-gold/40 bg-ivory">
                    <img src={p.url} alt={`Your photo ${i + 1}`} loading="lazy" className="w-full h-full object-cover object-top" />
                    {p.pending && <span className="absolute inset-x-0 bottom-0 bg-maroon-deep/90 text-ivory text-xs font-bold text-center py-1">{isHi ? "समीक्षाधीन" : "Awaiting approval"}</span>}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-base text-ink-muted">{isHi ? "फ़ोटो वाले प्रोफ़ाइल पर परिवारों की प्रतिक्रिया कहीं अधिक रहती है।" : "Profiles with a photo receive far more attention from families."}</p>
            )}
            {!familyView && (
              <Link href="/app/settings" className="inline-flex min-h-[48px] items-center px-6 rounded-full border-2 border-maroon/25 text-base font-bold text-maroon-deep">
                {isHi ? "फ़ोटो जोड़ें या बदलें →" : "Add or change photos →"}
              </Link>
            )}
          </section>

          <section aria-labelledby="pref-h" className="rounded-3xl border border-gold/45 bg-cream shadow-card p-5 sm:p-6 space-y-4">
            <h2 id="pref-h" className="flex items-center gap-2.5 font-serif text-xl sm:text-2xl font-bold text-maroon-deep">
              <HeartHandshake className="w-5 h-5 text-gold-dark" /> {isHi ? "पार्टनर अपेक्षाएँ" : "Looking For"}
            </h2>
            {preferences ? (
              <ul className="space-y-1.5 text-base text-ink">
                <li>{isHi ? "आयु" : "Age"} {preferences.ageMin} – {preferences.ageMax} {isHi ? "वर्ष" : "years"}</li>
                <li>{isHi ? "कद" : "Height"} {feetInches(preferences.heightMinCm).replace(/ \(.*/, "")} – {feetInches(preferences.heightMaxCm).replace(/ \(.*/, "")}</li>
                <li>{preferences.communities.length ? preferences.communities.map(pretty).join(", ") : isHi ? "सभी समुदाय" : "Any community"}</li>
                <li>{preferences.excludeSameGotra ? (isHi ? "अलग गोत्र आवश्यक" : "A different gotra") : isHi ? "कोई भी गोत्र" : "Any gotra"}</li>
              </ul>
            ) : (
              <p className="text-base text-ink-muted">{isHi ? "अभी पार्टनर प्राथमिकताएँ नहीं जोड़ी गई हैं।" : "You have not said what you are looking for yet."}</p>
            )}
            <Link href="/app?tab=preferences" className="inline-flex min-h-[48px] items-center px-6 rounded-full border-2 border-maroon/25 text-base font-bold text-maroon-deep">
              {isHi ? "मेरी प्राथमिकताएँ बदलें →" : "Change my preferences →"}
            </Link>
          </section>
        </div>
      </div>
    </div>
  );
}
