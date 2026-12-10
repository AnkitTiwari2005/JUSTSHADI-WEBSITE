"use client";

import React, { useState } from "react";
import Image from "next/image";
import { Printer, Share2, Upload } from "lucide-react";
import { useToast } from "@/components/ToastProvider";
import { SacredWeddingRingsEmblem } from "@/components/BespokeSvgElements";

const THEMES = {
  ivory: {
    name: "Royal Ivory & Gold",
    shell: "bg-cream border-gold/70 text-ink",
    accent: "text-maroon-deep",
    divider: "border-gold/40",
  },
  crimson: {
    name: "Wine Burgundy Border",
    shell: "bg-white border-maroon text-ink",
    accent: "text-maroon",
    divider: "border-maroon/25",
  },
  minimal: {
    name: "Classic Crisp Monochrome",
    shell: "bg-white border-stone-400 text-stone-900",
    accent: "text-stone-900",
    divider: "border-stone-200",
  },
} as const;

export function BiodataMakerClient() {
  const { toast } = useToast();
  const [theme, setTheme] = useState<keyof typeof THEMES>("ivory");
  const [invocation, setInvocation] = useState("॥ श्री गणेशाय नमः ॥");
  const [fullName, setFullName] = useState("Aarav Gupta");
  const [dob, setDob] = useState("1997-04-12");
  const [height, setHeight] = useState("5'10\"");
  const [community, setCommunity] = useState("Agarwal · Garg Gotra");
  const [education, setEducation] = useState("B.Tech (NSUT), MBA");
  const [occupation, setOccupation] = useState("Product Manager · New Delhi");
  const [father, setFather] = useState("Businessman (Rohini, New Delhi)");
  const [contact, setContact] = useState("Available on family request");
  const [photoPreview, setPhotoPreview] = useState<string>("/images/profile-pranav.jpg");

  const activeTheme = THEMES[theme];

  function handlePhotoFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/") || file.size > 5 * 1024 * 1024) {
      toast.error("Please choose a JPEG, PNG, or WebP portrait under 5 MB.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setPhotoPreview(reader.result);
        toast.success("Portrait preview updated on your A4 card.");
      }
    };
    reader.readAsDataURL(file);
  }

  function shareOnWhatsApp() {
    const summary = [
      invocation,
      `*Marriage Biodata · ${fullName}*`,
      `Date of Birth: ${dob}`,
      `Height: ${height}`,
      `Community & Gotra: ${community}`,
      `Education: ${education}`,
      `Profession: ${occupation}`,
      `Family Background: ${father}`,
      `Contact: ${contact}`,
      ``,
      `Created on JustShadi · https://justshadi.in/biodata-maker`,
    ]
      .filter(Boolean)
      .join("\n");
    toast.info("Opening WhatsApp with your formatted family biodata...");
    window.open(`https://wa.me/?text=${encodeURIComponent(summary)}`, "_blank", "noopener,noreferrer");
  }

  return (
    <div className="py-12 bg-ivory min-h-[82vh]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-8">
        <div className="no-print flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <span className="text-xs font-bold uppercase tracking-widest text-gold-dark">Free Family Stationery Tool</span>
            <h1 className="font-serif text-4xl sm:text-5xl font-bold text-maroon-deep mt-1">Marriage Biodata Studio</h1>
            <p className="text-sm text-ink-muted mt-1">
              Edit details on the left and download an A4-ready designer JustShadi letterhead PDF in 1 click.
            </p>
          </div>
          <div role="group" aria-label="Letterhead style" className="flex flex-wrap gap-2">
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
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="no-print lg:col-span-5 bg-cream border border-gold/35 rounded-3xl p-6 shadow-card space-y-4 text-sm">
            <div>
              <label htmlFor="bd-inv" className="block text-xs font-bold uppercase tracking-wider text-ink-muted mb-1">Invocation</label>
              <select id="bd-inv" value={invocation} onChange={(e) => setInvocation(e.target.value)} className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-maroon/20 bg-white">
                <option value="॥ श्री गणेशाय नमः ॥">॥ श्री गणेशाय नमः ॥</option>
                <option value="ॐ">ॐ (Om)</option>
                <option value="">None</option>
              </select>
            </div>
            <div>
              <label htmlFor="bd-name" className="block text-xs font-bold uppercase tracking-wider text-ink-muted mb-1">Full Name</label>
              <input id="bd-name" value={fullName} onChange={(e) => setFullName(e.target.value)} className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-maroon/20 bg-white" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="bd-dob" className="block text-xs font-bold uppercase tracking-wider text-ink-muted mb-1">Date of Birth</label>
                <input id="bd-dob" type="date" value={dob} onChange={(e) => setDob(e.target.value)} className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-maroon/20 bg-white" />
              </div>
              <div>
                <label htmlFor="bd-ht" className="block text-xs font-bold uppercase tracking-wider text-ink-muted mb-1">Height</label>
                <input id="bd-ht" value={height} onChange={(e) => setHeight(e.target.value)} className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-maroon/20 bg-white" />
              </div>
            </div>
            <div>
              <label htmlFor="bd-comm" className="block text-xs font-bold uppercase tracking-wider text-ink-muted mb-1">Community &amp; Gotra</label>
              <input id="bd-comm" value={community} onChange={(e) => setCommunity(e.target.value)} className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-maroon/20 bg-white" />
            </div>
            <div>
              <label htmlFor="bd-edu" className="block text-xs font-bold uppercase tracking-wider text-ink-muted mb-1">Education</label>
              <input id="bd-edu" value={education} onChange={(e) => setEducation(e.target.value)} className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-maroon/20 bg-white" />
            </div>
            <div>
              <label htmlFor="bd-occ" className="block text-xs font-bold uppercase tracking-wider text-ink-muted mb-1">Occupation &amp; City</label>
              <input id="bd-occ" value={occupation} onChange={(e) => setOccupation(e.target.value)} className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-maroon/20 bg-white" />
            </div>
            <div>
              <label htmlFor="bd-fat" className="block text-xs font-bold uppercase tracking-wider text-ink-muted mb-1">Father&apos;s Background</label>
              <input id="bd-fat" value={father} onChange={(e) => setFather(e.target.value)} className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-maroon/20 bg-white" />
            </div>
            <div>
              <label htmlFor="bd-cnt" className="block text-xs font-bold uppercase tracking-wider text-ink-muted mb-1">Contact Privacy Note</label>
              <input id="bd-cnt" value={contact} onChange={(e) => setContact(e.target.value)} className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-maroon/20 bg-white" />
            </div>
            <div>
              <label htmlFor="bd-photo" className="block text-xs font-bold uppercase tracking-wider text-ink-muted mb-1">Portrait Photo (Optional)</label>
              <label htmlFor="bd-photo" className="min-h-[44px] px-3.5 py-2 rounded-xl border border-dashed border-maroon/25 bg-white text-xs text-maroon-deep font-semibold flex items-center gap-2 cursor-pointer">
                <Upload className="w-4 h-4 text-gold-dark" /> Choose portrait from device
                <input id="bd-photo" type="file" accept="image/jpeg,image/png,image/webp" onChange={handlePhotoFile} className="hidden" />
              </label>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => {
                  toast.info("Choose 'Save as PDF' in your print dialog for crisp A4 stationery.");
                  window.print();
                }}
                className="min-h-[46px] py-3 px-4 rounded-xl bg-maroon-deep text-ivory font-bold text-xs flex items-center justify-center gap-2 hover:bg-maroon transition-colors"
              >
                <Printer className="w-4 h-4 text-gold-soft" /> Save / Print PDF
              </button>
              <button
                type="button"
                onClick={shareOnWhatsApp}
                className="min-h-[46px] py-3 px-4 rounded-xl bg-emerald-700 text-white font-bold text-xs flex items-center justify-center gap-2 hover:bg-emerald-800 transition-colors"
              >
                <Share2 className="w-4 h-4" /> Share on WhatsApp
              </button>
            </div>
          </div>

          <div className={`lg:col-span-7 border-4 border-double rounded-3xl p-8 sm:p-12 shadow-lift space-y-6 ${activeTheme.shell}`}>
            {invocation && <div className="font-dev text-center text-base font-bold text-gold-dark">{invocation}</div>}
            <div className={`text-center border-b pb-5 ${activeTheme.divider}`}>
              {photoPreview ? (
                <Image
                  src={photoPreview}
                  alt={fullName}
                  width={96}
                  height={96}
                  unoptimized
                  className="w-24 h-24 rounded-full object-cover object-top border-2 border-gold mx-auto mb-3 shadow-sm"
                />
              ) : (
                <div className="w-16 h-16 rounded-full bg-maroon-deep border-2 border-gold mx-auto mb-3 flex items-center justify-center font-serif text-2xl font-bold text-gold-soft">
                  {(fullName.trim()[0] ?? "J").toUpperCase()}
                </div>
              )}
              <h2 className={`font-serif text-3xl sm:text-4xl font-bold ${activeTheme.accent}`}>
                {fullName || "Your Name"}
              </h2>
              <div className="text-xs uppercase tracking-[0.22em] text-gold-dark mt-1 inline-flex items-center gap-1.5">
                <SacredWeddingRingsEmblem size={18} /> Marriage Biodata
              </div>
            </div>
            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              {[
                ["Date of Birth", dob],
                ["Height", height],
                ["Community & Gotra", community],
                ["Education", education],
                ["Profession", occupation],
                ["Family Background", father],
                ["Contact Privacy", contact],
              ].map(([k, v]) => (
                <div key={k} className={`border-b pb-2.5 ${activeTheme.divider}`}>
                  <dt className="text-[11px] font-bold uppercase tracking-wider text-ink-muted">{k}</dt>
                  <dd className="font-medium mt-0.5">{v || "—"}</dd>
                </div>
              ))}
            </dl>
            <div className="pt-4 text-center text-[11px] text-ink-muted">
              Prepared cleanly with JustShadi · Bhagyodya Matrimonial &amp; Astrology Centre (Est. 2005)
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
