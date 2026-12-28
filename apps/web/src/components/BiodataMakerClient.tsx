"use client";

import React, { useEffect, useId, useRef, useState } from "react";
import Image from "next/image";
import { Download, Loader2, Printer, RotateCcw, Share2, Upload, UserCheck } from "lucide-react";
import { ALL_GOTRAS, BIODATA_INVOCATIONS, COMMUNITY_OPTIONS } from "@justshadi/shared";
import { useLanguage } from "@/components/LanguageContext";
import { useToast } from "@/components/ToastProvider";
import { SITE_DICTIONARY } from "@/lib/i18n";
import { ToolsQuickSwitch } from "@/components/ToolsQuickSwitch";
import { SacredWeddingRingsEmblem } from "@/components/BespokeSvgElements";
import { compressPhotoForUpload } from "@/lib/client-photo";
import { downloadElementPdf, preloadDirectPdf } from "@/lib/direct-pdf";
import { printBlackAndWhite } from "@/lib/print-ink";
import {
  isUntouchedBiodataDraft,
  mapProfileToBiodata,
  type MemberMediaItem,
  type MemberProfilePayload,
  type MemberUserPayload,
} from "@/lib/profile-autofill";

const THEMES = {
  ivory: {
    name: "Royal Ivory & Gold",
    shell: "bg-cream border-gold/75 text-ink",
    accent: "text-maroon-deep",
    divider: "border-gold/40",
    invocation: "text-gold-dark",
    subMeta: "text-gold-dark",
    photoRing: "ring-1 ring-gold/45 ring-offset-2 ring-offset-cream border-gold",
    footerRule: "border-gold/35",
    footerBrand: "text-maroon-deep",
    paperHex: "255,253,249",
    wmInk: "#6B1226",
    wmAccent: "#9A6E1C",
    wmGlow: "rgba(184,134,11,0.065)",
    wmEdge: "rgba(154,110,28,0.055)",
  },
  crimson: {
    name: "Wine Burgundy Border",
    shell: "bg-white border-maroon text-ink",
    accent: "text-maroon",
    divider: "border-maroon/25",
    invocation: "text-maroon",
    subMeta: "text-gold-dark",
    photoRing: "ring-1 ring-maroon/30 ring-offset-2 ring-offset-white border-maroon/70",
    footerRule: "border-maroon/25",
    footerBrand: "text-maroon",
    paperHex: "255,255,255",
    wmInk: "#7A1328",
    wmAccent: "#A87C20",
    wmGlow: "rgba(122,19,40,0.038)",
    wmEdge: "rgba(122,19,40,0.045)",
  },
  minimal: {
    name: "Classic Crisp Monochrome",
    shell: "bg-white border-stone-400 text-stone-900",
    accent: "text-stone-900",
    divider: "border-stone-200",
    invocation: "text-stone-600",
    subMeta: "text-stone-500",
    photoRing: "ring-1 ring-stone-300 ring-offset-2 ring-offset-white border-stone-500",
    footerRule: "border-stone-200",
    footerBrand: "text-stone-800",
    paperHex: "255,255,255",
    wmInk: "#3F3A36",
    wmAccent: "#78716C",
    wmGlow: "rgba(63,58,54,0.025)",
    wmEdge: "rgba(63,58,54,0.035)",
  },
} as const;

type ThemeConfig = (typeof THEMES)[keyof typeof THEMES];

function BiodataStationeryWatermark({ theme }: { theme: ThemeConfig }) {
  const uid = useId().replace(/:/g, "");
  const ink = theme.wmInk;
  const accent = theme.wmAccent;
  const archGradId = `wm-arch-${uid}`;
  const monoGradId = `wm-mono-${uid}`;

  // Symmetrical Rajasthani Mehrab (Mandap) Arch echoing the official JustShadi logo silhouette
  const outerArch =
    "M 42 264 L 42 138 " +
    "C 42 117 52 106 67 101 " +
    "C 69 81 83 68 101 63 " +
    "C 105 45 118 36 130 23 " +
    "C 142 36 155 45 159 63 " +
    "C 177 68 191 81 193 101 " +
    "C 208 106 218 117 218 138 " +
    "L 218 264";

  const innerArch =
    "M 51 264 L 51 140 " +
    "C 51 124 59 113 73 109 " +
    "C 75 91 88 77 105 73 " +
    "C 109 56 120 47 130 35 " +
    "C 140 47 151 56 155 73 " +
    "C 172 77 185 91 187 109 " +
    "C 201 113 209 124 209 140 " +
    "L 209 264";

  const heartPath =
    "M 124.5 223 " +
    "C 124.5 223 116 217.6 116 212.5 " +
    "C 116 209.4 118.4 207.4 120.8 207.4 " +
    "C 122.6 207.4 123.8 208.5 124.5 209.8 " +
    "C 125.2 208.5 126.4 207.4 128.2 207.4 " +
    "C 130.6 207.4 133 209.4 133 212.5 " +
    "C 133 217.6 124.5 223 124.5 223 Z";

  return (
    <div aria-hidden="true" className="pointer-events-none select-none absolute inset-0 z-0 overflow-hidden">
      {/* Single bespoke blind-deboss JustShadi Mandap Arch watermark — clean negative space, zero repeating noise */}
      <div className="absolute left-1/2 top-[56%] -translate-x-1/2 -translate-y-1/2 opacity-[0.095] print:opacity-[0.08]">
        <svg
          width="320"
          height="384"
          viewBox="0 0 260 312"
          fill="none"
          role="presentation"
          className="w-[260px] h-[312px] sm:w-[320px] sm:h-[384px] print:w-[300px] print:h-[360px]"
        >
          <defs>
            <linearGradient id={archGradId} x1="42" y1="12" x2="218" y2="268" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor={accent} />
              <stop offset="50%" stopColor={ink} />
              <stop offset="100%" stopColor={accent} />
            </linearGradient>
            <linearGradient id={monoGradId} x1="88" y1="115" x2="176" y2="195" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor={ink} />
              <stop offset="100%" stopColor={accent} />
            </linearGradient>
          </defs>

          {/* Subtle translucent paper tint inside arch silhouette */}
          <path d={`${outerArch} Z`} fill={accent} fillOpacity="0.06" />

          {/* Twin scalloped Rajasthani Mehrab / Mandap arch strokes */}
          <path d={outerArch} stroke={`url(#${archGradId})`} strokeWidth="2.1" strokeLinejoin="round" />
          <path d={innerArch} stroke={accent} strokeWidth="0.9" strokeLinejoin="round" opacity="0.8" />

          {/* Delicate lotus kalash finial crowning the arch apex */}
          <path
            d="M 130 9 C 126.5 14 126.5 18 130 22 C 133.5 18 133.5 14 130 9 Z"
            fill={accent}
            fillOpacity="0.35"
            stroke={ink}
            strokeWidth="0.9"
          />
          <circle cx="130" cy="6.2" r="1.7" fill={ink} />
          <circle cx="122.5" cy="18.5" r="1.1" fill={accent} />
          <circle cx="137.5" cy="18.5" r="1.1" fill={accent} />

          {/* Side pillar base capitals */}
          <path d="M 32 264 H 228" stroke={`url(#${archGradId})`} strokeWidth="1.6" strokeLinecap="round" />
          <path d="M 42 269 H 218" stroke={accent} strokeWidth="0.85" strokeLinecap="round" opacity="0.7" />
          <circle cx="42" cy="264" r="2.2" fill={ink} />
          <circle cx="218" cy="264" r="2.2" fill={ink} />
          <circle cx="42" cy="146" r="1.6" fill={accent} />
          <circle cx="218" cy="146" r="1.6" fill={accent} />

          {/* Custom engraved intertwined JS monogram (echoing the official crest) */}
          <text
            x="110"
            y="174"
            textAnchor="middle"
            fill={`url(#${monoGradId})`}
            fontFamily="Georgia, 'Times New Roman', serif"
            fontSize="82"
            fontWeight="400"
          >
            J
          </text>
          <text
            x="148"
            y="182"
            textAnchor="middle"
            fill={`url(#${monoGradId})`}
            fontFamily="Georgia, 'Times New Roman', serif"
            fontSize="78"
            fontWeight="400"
          >
            S
          </text>

          {/* Subtle curved gathbandhan ribbon sweep tying J & S together */}
          <path
            d="M 86 154 C 102 140 120 144 130 153 C 140 162 158 164 174 150"
            stroke={accent}
            strokeWidth="1.25"
            strokeLinecap="round"
            opacity="0.72"
          />
          <circle cx="130" cy="153" r="3" fill={ink} />
          <circle cx="130" cy="153" r="1.2" fill={theme.paperHex === "255,255,255" ? "#FFFFFF" : "#FFFDF9"} />

          {/* Signature interlocking twin hearts flanked by crisp hairlines */}
          <path d="M 68 214.5 H 109" stroke={accent} strokeWidth="0.9" strokeLinecap="round" opacity="0.75" />
          <path d="M 151 214.5 H 192" stroke={accent} strokeWidth="0.9" strokeLinecap="round" opacity="0.75" />
          <path d={heartPath} stroke={ink} strokeWidth="1.2" strokeLinejoin="round" />
          <path d={heartPath} transform="translate(11 0)" stroke={accent} strokeWidth="1.2" strokeLinejoin="round" />

          {/* Single dignified brand wordmark inside the arch pedestal */}
          <text
            x="130"
            y="246"
            textAnchor="middle"
            fill={ink}
            fontFamily="Georgia, 'Times New Roman', serif"
            fontSize="12"
            fontWeight="700"
            letterSpacing="4.2"
          >
            JUSTSHADI.IN
          </text>
          <text
            x="130"
            y="286"
            textAnchor="middle"
            fill={accent}
            fontFamily="Georgia, 'Times New Roman', serif"
            fontSize="8.5"
            fontWeight="600"
            letterSpacing="3.4"
          >
            EST. 2005 · NEW DELHI
          </text>
        </svg>
      </div>
    </div>
  );
}

interface BiodataFields {
  invocation: string;
  fullName: string;
  dob: string;
  tob: string;
  pob: string;
  height: string;
  community: string;
  gotra: string;
  rashi: string;
  manglik: string;
  education: string;
  occupation: string;
  income: string;
  father: string;
  mother: string;
  siblings: string;
  familyType: string;
  nativePlace: string;
  hobbies: string;
  expectations: string;
  contact: string;
  address: string;
}

const DEFAULT_FIELDS: BiodataFields = {
  invocation: "॥ श्री गणेशाय नमः ॥",
  fullName: "Aarav Gupta",
  dob: "1997-04-12",
  tob: "10:15 AM",
  pob: "New Delhi, Delhi",
  height: "5'10\"",
  community: "Hindu · Agarwal",
  gotra: "Garg (Maternal: Bansal)",
  rashi: "Mithuna · Ardra",
  manglik: "Non-Manglik",
  education: "B.Tech (NSUT), MBA (IIM)",
  occupation: "Senior Product Manager",
  income: "₹32 LPA+",
  father: "Rajesh Gupta (Textile Business, Rohini)",
  mother: "Sunita Gupta (Homemaker)",
  siblings: "1 Younger Sister (CA, Unmarried)",
  familyType: "Joint · Moderate Values",
  nativePlace: "Hisar, Haryana",
  hobbies: "Classical music, badminton & family travel",
  expectations: "Well-educated, warm, family-oriented partner settled in Delhi NCR or metro.",
  contact: "Available on mutual family consent (+91 Rohini Desk)",
  address: "Sector 15, Rohini, New Delhi (Masked for Privacy)",
};

const DRAFT_STORAGE_KEY = "js_biodata_draft_v1";

export function BiodataMakerClient() {
  const { toast } = useToast();
  const { lang } = useLanguage();
  const tb = SITE_DICTIONARY[lang].biodata;
  const [theme, setTheme] = useState<keyof typeof THEMES>("ivory");
  const [fields, setFields] = useState<BiodataFields>(DEFAULT_FIELDS);
  const [photoPreview, setPhotoPreview] = useState<string>("/images/biodata-sample-portrait.jpg");
  const [hydrated, setHydrated] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [loadedFromProfile, setLoadedFromProfile] = useState(false);
  const [memberProfile, setMemberProfile] = useState<{
    profile: MemberProfilePayload;
    user: MemberUserPayload | null;
    media: MemberMediaItem[];
  } | null>(null);
  const cardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let localDraft: Partial<BiodataFields> | null = null;
    try {
      const saved = window.localStorage.getItem(DRAFT_STORAGE_KEY);
      if (saved) {
        localDraft = JSON.parse(saved) as Partial<BiodataFields>;
        setFields((prev) => ({ ...prev, ...localDraft }));
      }
    } catch {}
    setHydrated(true);

    // Check session first so guests never trigger a 401 fetch for /api/profile/me
    let active = true;
    fetch("/api/auth/session", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then(async (session: { signedIn?: boolean; user?: { role?: string } } | null) => {
        if (!active || !session?.signedIn) return;
        const role = session.user?.role ?? "";
        if (role !== "MEMBER" && role !== "PARENT_DELEGATE") return;
        const res = await fetch("/api/profile/me", { cache: "no-store" }).catch(() => null);
        if (!res?.ok || !active) return;
        const json = (await res.json().catch(() => null)) as {
          ok?: boolean;
          profile?: MemberProfilePayload;
          user?: MemberUserPayload;
          media?: MemberMediaItem[];
        } | null;
        if (!json?.ok || !json.profile || !active) return;
        setMemberProfile({ profile: json.profile, user: json.user ?? null, media: json.media ?? [] });
        if (isUntouchedBiodataDraft(localDraft, DEFAULT_FIELDS)) {
          const mapped = mapProfileToBiodata(json.profile, json.user, json.media);
          setFields((prev) => ({ ...prev, ...mapped.fields }));
          if (mapped.photoUrl) setPhotoPreview(mapped.photoUrl);
          setLoadedFromProfile(true);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  function applyProfileAutofill() {
    if (!memberProfile) return;
    const mapped = mapProfileToBiodata(memberProfile.profile, memberProfile.user, memberProfile.media);
    setFields((prev) => ({ ...prev, ...mapped.fields }));
    if (mapped.photoUrl) setPhotoPreview(mapped.photoUrl);
    setLoadedFromProfile(true);
    toast.success(lang === "hi" ? "आपकी प्रोफ़ाइल से विवरण भर दिए गए हैं।" : "Filled biodata from your JustShadi profile.");
  }

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(fields));
    } catch {}
  }, [fields, hydrated]);

  function updateField<K extends keyof BiodataFields>(key: K, val: string) {
    setFields((prev) => ({ ...prev, [key]: val }));
  }

  function resetDraft() {
    setFields(DEFAULT_FIELDS);
    setPhotoPreview("/images/biodata-sample-portrait.jpg");
    try {
      window.localStorage.removeItem(DRAFT_STORAGE_KEY);
    } catch {}
    toast.success("Biodata reset cleanly to default template.");
  }

  const activeTheme = THEMES[theme];

  async function handlePhotoFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const prepared = await compressPhotoForUpload(file, { maxSide: 900, targetBytes: 450 * 1024 });
      setPhotoPreview(prepared.dataUrl);
      toast.success(`Portrait optimized (${prepared.sizeLabel}) on your A4 card.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not process portrait image.");
    }
  }

  function shareOnWhatsApp() {
    const f = fields;
    const summary = [
      f.invocation ? `${f.invocation}` : "॥ श्री गणेशाय नमः ॥",
      `*Marriage Biodata · ${f.fullName}*`,
      "",
      `*Personal & Horoscope*`,
      `• *Birth:* ${[f.dob, f.tob, f.pob].filter(Boolean).join(" · ")}`,
      `• *Height / Manglik:* ${f.height} · ${f.manglik}`,
      `• *Community & Gotra:* ${[f.community, f.gotra].filter(Boolean).join(" · ")}`,
      f.rashi ? `• *Rashi / Nakshatra:* ${f.rashi}` : "",
      "",
      `*Education & Career*`,
      f.education ? `• *Education:* ${f.education}` : "",
      `• *Profession:* ${[f.occupation, f.income].filter(Boolean).join(" · ")}`,
      "",
      `*Family Background*`,
      f.father ? `• *Father:* ${f.father}` : "",
      f.mother ? `• *Mother:* ${f.mother}` : "",
      f.siblings ? `• *Siblings:* ${f.siblings}` : "",
      f.familyType || f.nativePlace
        ? `• *Family:* ${[f.familyType, f.nativePlace ? `Native: ${f.nativePlace}` : ""].filter(Boolean).join(" · ")}`
        : "",
      "",
      f.hobbies ? `*Hobbies:* ${f.hobbies}` : "",
      f.expectations ? `*Partner Expectations:* ${f.expectations}` : "",
      `• *Contact:* ${f.contact}`,
      f.address ? `• *Residence:* ${f.address}` : "",
      "",
      `Created cleanly on *JustShadi* · https://justshadi.in/biodata-maker`,
    ]
      .filter((line, idx, arr) => {
        if (line === "") {
          return idx > 0 && arr[idx - 1] !== "" && idx < arr.length - 1;
        }
        return true;
      })
      .join("\n");
    toast.info("Opening WhatsApp with your structured 22-field family biodata...");
    window.open(`https://wa.me/?text=${encodeURIComponent(summary)}`, "_blank", "noopener,noreferrer");
  }

  const sections: { title: string; pairs: [string, string][] }[] = [
    {
      title: tb.secPersonal,
      pairs: [
        ["Date of Birth", fields.dob],
        ["Time & Place of Birth", [fields.tob, fields.pob].filter(Boolean).join(" · ")],
        ["Height", fields.height],
        ["Community", fields.community],
        ["Gotra", fields.gotra],
        ["Rashi / Nakshatra", fields.rashi],
        ["Manglik Status", fields.manglik],
      ],
    },
    {
      title: tb.secCareer,
      pairs: [
        ["Education", fields.education],
        ["Occupation / Role", fields.occupation],
        ["Annual Income", fields.income],
      ],
    },
    {
      title: tb.secFamily,
      pairs: [
        ["Father", fields.father],
        ["Mother", fields.mother],
        ["Siblings", fields.siblings],
        ["Family Type", fields.familyType],
        ["Native Place", fields.nativePlace],
      ],
    },
    {
      title: tb.secContact,
      pairs: [
        ["Hobbies & Interests", fields.hobbies],
        ["Partner Expectations", fields.expectations],
        ["Contact", fields.contact],
        ["Address", fields.address],
      ],
    },
  ];

  return (
    <div className="py-10 sm:py-12 print:py-0 bg-ivory print:bg-white min-h-[82vh] print:min-h-0">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 print:px-0 print:max-w-none space-y-8 print:space-y-0">
        <div className="no-print">
          <ToolsQuickSwitch currentPath="/biodata-maker" />
        </div>

        <div className="no-print flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h1 className="font-serif text-3xl sm:text-5xl font-bold text-maroon-deep">
              {tb.title}
            </h1>
            <p className="text-sm text-ink-muted mt-1">
              {tb.subtitle}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div role="group" aria-label={tb.themeLabel} className="flex flex-wrap gap-2">
              {(Object.keys(THEMES) as (keyof typeof THEMES)[]).map((k) => (
                <button
                  key={k}
                  type="button"
                  aria-pressed={theme === k}
                  onClick={() => setTheme(k)}
                  className={`min-h-[38px] px-3.5 py-1.5 rounded-full text-xs font-bold border transition-colors ${
                    theme === k ? "bg-maroon-deep text-ivory border-maroon-deep" : "bg-cream border-maroon/15 text-ink"
                  }`}
                >
                  {THEMES[k].name}
                </button>
              ))}
            </div>
            {memberProfile && (
              <button
                type="button"
                onClick={applyProfileAutofill}
                className="min-h-[38px] px-3.5 py-1.5 rounded-full border border-gold/60 bg-gold-soft/30 text-xs font-bold text-maroon-deep inline-flex items-center gap-1.5 hover:bg-gold-soft/50"
              >
                <UserCheck className="w-3.5 h-3.5" /> {lang === "hi" ? "प्रोफ़ाइल से भरें" : "Fill from My Profile"}
              </button>
            )}
            <button
              type="button"
              onClick={resetDraft}
              className="min-h-[38px] px-3 py-1.5 rounded-full border border-maroon/20 bg-cream text-xs font-semibold text-maroon inline-flex items-center gap-1 hover:bg-ivory"
            >
              <RotateCcw className="w-3.5 h-3.5" /> {tb.resetSample}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 print:block gap-8 items-start">
          {/* 22-Field Form */}
          <div className="no-print lg:col-span-5 bg-cream border border-gold/35 rounded-3xl p-5 sm:p-6 shadow-card space-y-4 text-xs sm:text-sm">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="bd-inv" className="block text-[11px] font-bold uppercase tracking-wider text-ink-muted mb-1">Invocation</label>
                <select id="bd-inv" value={fields.invocation} onChange={(e) => updateField("invocation", e.target.value)} className="w-full min-h-[40px] px-3 py-1.5 rounded-xl border border-maroon/20 bg-white">
                  {BIODATA_INVOCATIONS.map((inv) => (
                    <option key={inv.value || "none"} value={inv.value}>{inv.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="bd-name" className="block text-[11px] font-bold uppercase tracking-wider text-ink-muted mb-1">Full Name</label>
                <input id="bd-name" value={fields.fullName} onChange={(e) => updateField("fullName", e.target.value)} className="w-full min-h-[40px] px-3 py-1.5 rounded-xl border border-maroon/20 bg-white" />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label htmlFor="bd-dob" className="block text-[11px] font-bold uppercase tracking-wider text-ink-muted mb-1">Birth Date</label>
                <input id="bd-dob" type="date" value={fields.dob} onChange={(e) => updateField("dob", e.target.value)} className="w-full min-h-[40px] px-2 py-1.5 rounded-xl border border-maroon/20 bg-white text-xs" />
              </div>
              <div>
                <label htmlFor="bd-tob" className="block text-[11px] font-bold uppercase tracking-wider text-ink-muted mb-1">Birth Time</label>
                <input id="bd-tob" value={fields.tob} onChange={(e) => updateField("tob", e.target.value)} placeholder="10:15 AM" className="w-full min-h-[40px] px-2.5 py-1.5 rounded-xl border border-maroon/20 bg-white text-xs" />
              </div>
              <div>
                <label htmlFor="bd-ht" className="block text-[11px] font-bold uppercase tracking-wider text-ink-muted mb-1">Height</label>
                <input id="bd-ht" value={fields.height} onChange={(e) => updateField("height", e.target.value)} className="w-full min-h-[40px] px-2.5 py-1.5 rounded-xl border border-maroon/20 bg-white text-xs" />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="bd-pob" className="block text-[11px] font-bold uppercase tracking-wider text-ink-muted mb-1">Place of Birth</label>
                <input id="bd-pob" value={fields.pob} onChange={(e) => updateField("pob", e.target.value)} className="w-full min-h-[40px] px-3 py-1.5 rounded-xl border border-maroon/20 bg-white" />
              </div>
              <div>
                <label htmlFor="bd-manglik" className="block text-[11px] font-bold uppercase tracking-wider text-ink-muted mb-1">Manglik Status</label>
                <select id="bd-manglik" value={fields.manglik} onChange={(e) => updateField("manglik", e.target.value)} className="w-full min-h-[40px] px-3 py-1.5 rounded-xl border border-maroon/20 bg-white">
                  <option value="Non-Manglik">Non-Manglik</option>
                  <option value="Anshik Manglik">Anshik Manglik</option>
                  <option value="Manglik">Manglik</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <div>
                <label htmlFor="bd-comm" className="block text-[11px] font-bold uppercase tracking-wider text-ink-muted mb-1">Community / Sect</label>
                <input
                  id="bd-comm"
                  list="bd-community-list"
                  value={fields.community}
                  onChange={(e) => updateField("community", e.target.value)}
                  placeholder="e.g. Jain · Digambar"
                  className="w-full min-h-[40px] px-2.5 py-1.5 rounded-xl border border-maroon/20 bg-white text-xs"
                />
                <datalist id="bd-community-list">
                  {COMMUNITY_OPTIONS.map((c) => (
                    <option key={c.slug} value={c.label} />
                  ))}
                </datalist>
              </div>
              <div>
                <label htmlFor="bd-gotra" className="block text-[11px] font-bold uppercase tracking-wider text-ink-muted mb-1">Gotra</label>
                <input
                  id="bd-gotra"
                  list="bd-gotra-list"
                  value={fields.gotra}
                  onChange={(e) => updateField("gotra", e.target.value)}
                  placeholder="e.g. Garg / Oswal / Bhardwaj"
                  className="w-full min-h-[40px] px-2.5 py-1.5 rounded-xl border border-maroon/20 bg-white text-xs"
                />
                <datalist id="bd-gotra-list">
                  {ALL_GOTRAS.map((g) => (
                    <option key={g} value={g} />
                  ))}
                </datalist>
              </div>
              <div>
                <label htmlFor="bd-rashi" className="block text-[11px] font-bold uppercase tracking-wider text-ink-muted mb-1">Rashi / Nakshatra</label>
                <input id="bd-rashi" value={fields.rashi} onChange={(e) => updateField("rashi", e.target.value)} className="w-full min-h-[40px] px-2.5 py-1.5 rounded-xl border border-maroon/20 bg-white text-xs" />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="bd-edu" className="block text-[11px] font-bold uppercase tracking-wider text-ink-muted mb-1">Education</label>
                <input id="bd-edu" value={fields.education} onChange={(e) => updateField("education", e.target.value)} className="w-full min-h-[40px] px-3 py-1.5 rounded-xl border border-maroon/20 bg-white" />
              </div>
              <div>
                <label htmlFor="bd-occ" className="block text-[11px] font-bold uppercase tracking-wider text-ink-muted mb-1">Profession</label>
                <input id="bd-occ" value={fields.occupation} onChange={(e) => updateField("occupation", e.target.value)} className="w-full min-h-[40px] px-3 py-1.5 rounded-xl border border-maroon/20 bg-white" />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="bd-inc" className="block text-[11px] font-bold uppercase tracking-wider text-ink-muted mb-1">Annual Income</label>
                <input id="bd-inc" value={fields.income} onChange={(e) => updateField("income", e.target.value)} className="w-full min-h-[40px] px-3 py-1.5 rounded-xl border border-maroon/20 bg-white" />
              </div>
              <div>
                <label htmlFor="bd-nat" className="block text-[11px] font-bold uppercase tracking-wider text-ink-muted mb-1">Native Place</label>
                <input id="bd-nat" value={fields.nativePlace} onChange={(e) => updateField("nativePlace", e.target.value)} className="w-full min-h-[40px] px-3 py-1.5 rounded-xl border border-maroon/20 bg-white" />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="bd-fat" className="block text-[11px] font-bold uppercase tracking-wider text-ink-muted mb-1">Father&apos;s Details</label>
                <input id="bd-fat" value={fields.father} onChange={(e) => updateField("father", e.target.value)} className="w-full min-h-[40px] px-3 py-1.5 rounded-xl border border-maroon/20 bg-white" />
              </div>
              <div>
                <label htmlFor="bd-mot" className="block text-[11px] font-bold uppercase tracking-wider text-ink-muted mb-1">Mother&apos;s Details</label>
                <input id="bd-mot" value={fields.mother} onChange={(e) => updateField("mother", e.target.value)} className="w-full min-h-[40px] px-3 py-1.5 rounded-xl border border-maroon/20 bg-white" />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="bd-sib" className="block text-[11px] font-bold uppercase tracking-wider text-ink-muted mb-1">Siblings</label>
                <input id="bd-sib" value={fields.siblings} onChange={(e) => updateField("siblings", e.target.value)} className="w-full min-h-[40px] px-3 py-1.5 rounded-xl border border-maroon/20 bg-white" />
              </div>
              <div>
                <label htmlFor="bd-ftype" className="block text-[11px] font-bold uppercase tracking-wider text-ink-muted mb-1">Family Type</label>
                <input id="bd-ftype" value={fields.familyType} onChange={(e) => updateField("familyType", e.target.value)} className="w-full min-h-[40px] px-3 py-1.5 rounded-xl border border-maroon/20 bg-white" />
              </div>
            </div>

            <div>
              <label htmlFor="bd-hob" className="block text-[11px] font-bold uppercase tracking-wider text-ink-muted mb-1">Hobbies &amp; Interests</label>
              <input id="bd-hob" value={fields.hobbies} onChange={(e) => updateField("hobbies", e.target.value)} className="w-full min-h-[40px] px-3 py-1.5 rounded-xl border border-maroon/20 bg-white" />
            </div>
            <div>
              <label htmlFor="bd-exp" className="block text-[11px] font-bold uppercase tracking-wider text-ink-muted mb-1">Partner Expectations</label>
              <textarea id="bd-exp" rows={2} value={fields.expectations} onChange={(e) => updateField("expectations", e.target.value)} className="w-full px-3 py-2 rounded-xl border border-maroon/20 bg-white leading-relaxed" />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="bd-cnt" className="block text-[11px] font-bold uppercase tracking-wider text-ink-muted mb-1">Contact Note</label>
                <input id="bd-cnt" value={fields.contact} onChange={(e) => updateField("contact", e.target.value)} className="w-full min-h-[40px] px-3 py-1.5 rounded-xl border border-maroon/20 bg-white" />
              </div>
              <div>
                <label htmlFor="bd-addr" className="block text-[11px] font-bold uppercase tracking-wider text-ink-muted mb-1">Address / Locality</label>
                <input id="bd-addr" value={fields.address} onChange={(e) => updateField("address", e.target.value)} className="w-full min-h-[40px] px-3 py-1.5 rounded-xl border border-maroon/20 bg-white" />
              </div>
            </div>

            <div>
              <label htmlFor="bd-photo" className="block text-[11px] font-bold uppercase tracking-wider text-ink-muted mb-1">
                {tb.uploadPhoto}
              </label>
              <label htmlFor="bd-photo" className="min-h-[42px] px-3.5 py-2 rounded-xl border border-dashed border-maroon/25 bg-white text-xs text-maroon-deep font-semibold flex items-center gap-2 cursor-pointer">
                <Upload className="w-4 h-4 text-gold-dark" /> {tb.uploadPhoto}
                <input id="bd-photo" type="file" accept="image/jpeg,image/png,image/webp,.heic,.heif" onChange={handlePhotoFile} className="hidden" />
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2">
              <button
                type="button"
                disabled={downloadingPdf}
                onPointerEnter={preloadDirectPdf}
                onFocus={preloadDirectPdf}
                onClick={async () => {
                  if (!cardRef.current || downloadingPdf) return;
                  setDownloadingPdf(true);
                  try {
                    const filename = `JustShadi-Biodata-${fields.fullName || "Member"}.pdf`;
                    await downloadElementPdf({
                      element: cardRef.current,
                      filename,
                      backgroundColor: "#ffffff",
                      fitOnePage: true,
                    });
                    toast.success(lang === "hi" ? "बायोडाटा PDF डाउनलोड हो गया!" : "Biodata PDF downloaded directly!");
                  } catch {
                    toast.error(lang === "hi" ? "PDF बनाने में समस्या आई — प्रिंट विकल्प आज़माएं।" : "Could not generate PDF directly. Try Print instead.");
                  } finally {
                    setDownloadingPdf(false);
                  }
                }}
                className="min-h-[46px] py-3 px-4 rounded-xl bg-maroon-deep text-ivory font-bold text-xs flex items-center justify-center gap-2 hover:bg-maroon transition-colors disabled:opacity-60"
              >
                {downloadingPdf ? <Loader2 className="w-4 h-4 animate-spin text-gold-soft" /> : <Download className="w-4 h-4 text-gold-soft" />}
                <span>{downloadingPdf ? (lang === "hi" ? "PDF बन रहा है..." : "Building PDF...") : tb.downloadPdf}</span>
              </button>
              <button
                type="button"
                onClick={shareOnWhatsApp}
                className="order-last sm:order-none min-h-[46px] py-3 px-4 rounded-xl bg-emerald-700 text-white font-bold text-xs flex items-center justify-center gap-2 hover:bg-emerald-800 transition-colors"
              >
                <Share2 className="w-4 h-4" /> {tb.whatsappShare}
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="min-h-[44px] py-2.5 px-4 rounded-xl border border-maroon/30 bg-white text-maroon-deep font-bold text-xs flex items-center justify-center gap-2 hover:bg-cream transition-colors"
              >
                <Printer className="w-4 h-4" />
                <span>{lang === "hi" ? "प्रिंट करें" : "Print"}</span>
              </button>
              <button
                type="button"
                onClick={printBlackAndWhite}
                className="min-h-[44px] py-2.5 px-4 rounded-xl border border-maroon/30 bg-white text-maroon-deep font-bold text-xs flex items-center justify-center gap-2 hover:bg-cream transition-colors"
              >
                <Printer className="w-4 h-4" />
                <span>{lang === "hi" ? "ब्लैक एंड व्हाइट प्रिंट" : "Black & White Print"}</span>
              </button>
            </div>
          </div>

          {/* Printable Guaranteed 1-Page Heirloom A4 Card */}
          <div className="lg:col-span-7 print:col-span-12 space-y-2.5">
            {loadedFromProfile && (
              <p role="note" className="no-print rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-2 text-xs font-semibold text-emerald-950">
                {lang === "hi"
                  ? "आपकी JustShadi प्रोफ़ाइल से विवरण स्वतः भरे गए हैं। आप किसी भी फ़ील्ड को बदल सकते हैं।"
                  : "Auto-filled from your JustShadi profile. You can freely edit any field before downloading."}
              </p>
            )}
            <div
              ref={cardRef}
              className={`relative overflow-hidden border-[3px] print:border-[3px] border-double rounded-3xl print:rounded-xl p-6 sm:p-10 print:px-7 print:py-5 shadow-lift space-y-6 print:space-y-3 print-avoid ${activeTheme.shell}`}
            >
              {/* Single bespoke blind-deboss Mandap Arch watermark — clean negative space, zero clutter */}
              <BiodataStationeryWatermark theme={activeTheme} />

              {fields.invocation && (
                <div className={`relative z-10 flex items-center justify-center gap-3 font-dev text-center text-base print:text-lg font-bold print:mb-0 ${activeTheme.invocation}`}>
                  <span aria-hidden="true" className="h-px w-10 sm:w-14 opacity-45" style={{ backgroundColor: activeTheme.wmAccent }} />
                  <span>{fields.invocation}</span>
                  <span aria-hidden="true" className="h-px w-10 sm:w-14 opacity-45" style={{ backgroundColor: activeTheme.wmAccent }} />
                </div>
              )}

              <div
                className={`relative z-10 text-center print:text-left print:flex print:items-center print:gap-5 border-b pb-5 print:pb-3 ${activeTheme.divider}`}
              >
                {photoPreview ? (
                  <div className="relative z-20 inline-block rounded-2xl bg-white p-0.5 mx-auto print:mx-0 mb-3 print:mb-0 shadow-sm shrink-0">
                    <Image
                      src={photoPreview}
                      alt={fields.fullName}
                      width={104}
                      height={104}
                      unoptimized
                      className={`w-24 h-24 print:w-20 print:h-24 rounded-xl object-cover object-top border-2 block ${activeTheme.photoRing}`}
                    />
                  </div>
                ) : null}
                <div className="min-w-0">
                  <h2 className={`font-serif text-3xl sm:text-4xl print:text-[32px] font-bold leading-tight ${activeTheme.accent}`}>
                    {fields.fullName || "Your Name"}
                  </h2>
                  <div className={`text-xs print:text-sm uppercase tracking-[0.22em] mt-1 inline-flex items-center gap-1.5 ${activeTheme.subMeta}`}>
                    <SacredWeddingRingsEmblem size={18} /> Marriage Biodata
                  </div>
                  <p className="hidden print:block text-[14px] text-ink-muted mt-0.5">
                    {fields.dob} · {fields.height} · {fields.community}
                  </p>
                </div>
              </div>

              <div className="relative z-10 space-y-5 print:space-y-2.5">
                {sections.map((sec) => {
                  const visible = sec.pairs.filter(([, v]) => v.trim() !== "");
                  if (!visible.length) return null;
                  return (
                    <div key={sec.title} className="space-y-2.5 print:space-y-1 print-avoid">
                      <h3 className={`flex items-center gap-2 font-serif text-base print:text-[19px] font-bold border-b pb-1 print:pb-0.5 ${activeTheme.accent} ${activeTheme.divider}`}>
                        <span
                          aria-hidden="true"
                          className="inline-block w-1.5 h-1.5 rotate-45 shrink-0"
                          style={{ backgroundColor: activeTheme.wmAccent }}
                        />
                        <span>{sec.title}</span>
                      </h3>
                      <dl className="grid grid-cols-1 sm:grid-cols-2 print:grid-cols-2 gap-x-6 print:gap-x-5 gap-y-2 print:gap-y-1.5 text-xs sm:text-sm print:text-[15px] print:leading-snug">
                        {visible.map(([k, v]) => (
                          <div key={k}>
                            <dt className="text-[10px] print:text-[11.5px] font-bold uppercase tracking-wider text-ink-muted">{k}</dt>
                            <dd className="font-medium mt-0.5 print:mt-0 text-ink">{v}</dd>
                          </div>
                        ))}
                      </dl>
                    </div>
                  );
                })}
              </div>

              <div className={`relative z-10 pt-2.5 border-t text-center text-[11px] print:text-[12px] text-ink-muted flex print:flex-row flex-col sm:flex-row items-center justify-between gap-1 ${activeTheme.footerRule}`}>
                <span>Prepared cleanly with JustShadi · Bhagyodya Matrimonial &amp; Astrology Centre</span>
                <span className={`font-semibold ${activeTheme.footerBrand}`}>justshadi.in · 011-41424098</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
