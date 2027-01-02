"use client";

import React from "react";
import { Check } from "lucide-react";
import { DEFAULT_PANDIT_META, type KundliPatrikaMeta } from "@/lib/patrika-meta";
import type { PatrikaBorderStyle, PatrikaLang } from "./Patrika";

/** Visual Classic Toran vs Swastik Border selector shared by Free Kundli and Kundli Matching. */
export function PatrikaBorderPicker({
  lang,
  value,
  onChange,
  tone = "light",
}: {
  lang: PatrikaLang;
  value: PatrikaBorderStyle;
  onChange: (style: PatrikaBorderStyle) => void;
  tone?: "light" | "dark";
}) {
  const dark = tone === "dark";
  return (
    <div className={`pt-3 border-t space-y-2 ${dark ? "border-[#35538C]" : "border-[#D8AE63]/45"}`}>
      <div className="flex items-center justify-between">
        <span className={`text-[11px] font-bold uppercase tracking-wider ${dark ? "text-[#E2ECFF]" : "text-maroon-mid/85"}`}>
          {lang === "hi" ? "पत्रिका PDF बॉर्डर डिज़ाइन चुनें" : "Choose Patrika PDF Border Design"}
        </span>
        <span className={`text-[10.5px] font-medium ${dark ? "text-[#93C5FD]" : "text-maroon-mid/85"}`}>
          {value === "swastik"
            ? lang === "hi" ? "चयनित: स्वस्तिक" : "Selected: Swastik"
            : lang === "hi" ? "चयनित: पारंपरिक तोरण" : "Selected: Classic Toran"}
        </span>
      </div>
      <div
        className="grid grid-cols-1 sm:grid-cols-2 gap-2.5"
        role="group"
        aria-label={lang === "hi" ? "कुंडली बॉर्डर चुनें" : "Select Kundli border style"}
      >
        {([
          {
            id: "classic" as const,
            title: lang === "hi" ? "पारंपरिक तोरण" : "Classic Toran",
            desc: lang === "hi" ? "कमल कोने व सुनहरी दोहरी रेखा" : "Lotus corners & double gold rule",
            thumbClass: "js-border-thumb-classic",
          },
          {
            id: "swastik" as const,
            title: lang === "hi" ? "स्वस्तिक बॉर्डर" : "Swastik Border",
            desc: lang === "hi" ? "चारों ओर लाल-सुनहरा स्वस्तिक फ़्रेम" : "Repeating red & gold Swastik frame",
            thumbClass: "js-border-thumb-swastik",
          },
        ]).map((opt) => {
          const active = value === opt.id;
          const cardClass = dark
            ? active
              ? "border-[#93C5FD] bg-white shadow-sm ring-2 ring-[#60A5FA]/50"
              : "border-[#4A6EB0] bg-[#101C36] hover:bg-[#1A2D54] hover:border-[#93C5FD]"
            : active
              ? "border-maroon bg-white shadow-sm ring-2 ring-gold/40"
              : "border-[#D8AE63]/55 bg-white/65 hover:bg-white hover:border-maroon/45";
          const titleColor = dark ? (active ? "text-[#101C36]" : "text-[#F8FAFF]") : active ? "text-maroon" : "text-maroon/85";
          const descColor = dark ? (active ? "text-[#334155]" : "text-[#CBD9F5]") : "text-ink-muted";
          return (
            <button
              key={opt.id}
              type="button"
              aria-pressed={active}
              onClick={() => onChange(opt.id)}
              className={`group relative flex items-center gap-3 rounded-xl border-2 p-2 text-left transition-all ${cardClass}`}
            >
              <div className={`js-border-thumb ${opt.thumbClass} w-[44px] h-[58px] shrink-0`} aria-hidden="true">
                <div className="w-full h-[9px] rounded-[1px] bg-[#9B1420]" />
                <div className="w-full h-[3px] mt-[2px] bg-[#E8890C]/70 rounded-full" />
                <div className="w-[78%] h-[16px] mt-[3px] rounded-[1px] border border-[#B8860B]/60 bg-[#FFF3D6]" />
                <div className="w-[78%] h-[2px] mt-[3px] bg-[#9B1420]/30 rounded-full" />
                <div className="w-[60%] h-[2px] mt-[2px] bg-[#9B1420]/20 rounded-full" />
              </div>
              <div className="min-w-0 flex-1 pr-5">
                <div className={`text-xs font-bold leading-snug ${titleColor}`}>
                  {opt.title}
                </div>
                <div className={`text-[10.5px] leading-snug mt-0.5 ${descColor}`}>
                  {opt.desc}
                </div>
              </div>
              {active ? (
                <span className={`absolute top-2 right-2 flex h-5 w-5 items-center justify-center rounded-full shadow-xs ${dark ? "bg-[#162442] text-[#93C5FD]" : "bg-maroon text-gold-soft"}`} aria-hidden="true">
                  <Check className="h-3 w-3" strokeWidth={3} />
                </span>
              ) : (
                <span className={`absolute top-2 right-2 h-5 w-5 rounded-full border ${dark ? "border-[#4A6EB0] bg-[#162442]" : "border-[#D8AE63]/70 bg-white/80"}`} aria-hidden="true" />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** Admin-only Pandit Ji cover-box fields (printed inside Page 1 white box, hidden on public tools). */
export function PatrikaPanditFields({
  lang,
  value,
  onChange,
  idPrefix = "patrika",
  stepLabel,
}: {
  lang: PatrikaLang;
  value: Pick<KundliPatrikaMeta, "panditName" | "panditPhone" | "panditAddress">;
  onChange: (next: Pick<KundliPatrikaMeta, "panditName" | "panditPhone" | "panditAddress">) => void;
  idPrefix?: string;
  stepLabel?: string;
}) {
  return (
    <fieldset className="rounded-2xl border border-[#76A67F] bg-[#D5E9D8] p-4 space-y-3 min-w-0 shadow-sm">
      <legend className="px-2.5 py-0.5 rounded-full bg-[#BEDEC3] border border-[#76A67F] flex items-center gap-1.5 text-[10.5px] font-bold uppercase tracking-widest text-[#113D22]">
        <span>{lang === "hi" ? `${stepLabel ?? ""}पंडित जी विवरण` : `${stepLabel ?? ""}Pandit Ji Details`}</span>
        <span className="text-[9px] font-semibold opacity-85">{lang === "hi" ? "· मुखपृष्ठ" : "· Cover Box"}</span>
      </legend>

      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#113D22]/85 -mt-0.5">
        <span>
          {lang === "hi" ? "पृष्ठ 1 के सफेद बॉक्स में छपता है" : "Prints inside the white box on Page 1"}
        </span>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() =>
              onChange({
                panditName: DEFAULT_PANDIT_META.panditName,
                panditPhone: DEFAULT_PANDIT_META.panditPhone,
                panditAddress: DEFAULT_PANDIT_META.panditAddress,
              })
            }
            className="font-semibold text-[#113D22] underline hover:text-maroon"
          >
            {lang === "hi" ? "डिफ़ॉल्ट भरें" : "Default Pandit Ji"}
          </button>
          {(value.panditName || value.panditPhone || value.panditAddress) && (
            <button
              type="button"
              onClick={() => onChange({ panditName: "", panditPhone: "", panditAddress: "" })}
              className="font-semibold text-maroon underline hover:text-maroon-deep"
            >
              {lang === "hi" ? "साफ करें" : "Clear"}
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)] gap-2.5">
        <div>
          <label htmlFor={`${idPrefix}-pandit-name`} className="block text-[11px] font-semibold uppercase tracking-wider text-[#113D22]/90 mb-1">
            {lang === "hi" ? "निर्माता (पंडित जी)" : "Created by (Pandit Ji)"}
          </label>
          <input
            id={`${idPrefix}-pandit-name`}
            type="text"
            maxLength={80}
            value={value.panditName ?? ""}
            onChange={(e) => onChange({ ...value, panditName: e.target.value })}
            placeholder={lang === "hi" ? "पं. संतोष कुमार शास्त्री" : "Pt. Santosh Kumar Shastri"}
            className="w-full min-h-[40px] rounded-xl border border-[#76A67F]/85 bg-white px-3 py-1.5 text-sm text-maroon focus:outline-none focus:border-[#174A2B]"
          />
        </div>
        <div>
          <label htmlFor={`${idPrefix}-pandit-phone`} className="block text-[11px] font-semibold uppercase tracking-wider text-[#113D22]/90 mb-1">
            {lang === "hi" ? "पंडित जी का नंबर" : "Pandit Ji's Number"}
          </label>
          <input
            id={`${idPrefix}-pandit-phone`}
            type="tel"
            maxLength={24}
            value={value.panditPhone ?? ""}
            onChange={(e) => onChange({ ...value, panditPhone: e.target.value })}
            placeholder={lang === "hi" ? "92502 31375" : "e.g. 92502 31375"}
            className="w-full min-h-[40px] rounded-xl border border-[#76A67F]/85 bg-white px-3 py-1.5 text-sm tabular-nums text-maroon focus:outline-none focus:border-[#174A2B]"
          />
        </div>
        <div className="sm:col-span-2">
          <label htmlFor={`${idPrefix}-pandit-address`} className="block text-[11px] font-semibold uppercase tracking-wider text-[#113D22]/90 mb-1">
            {lang === "hi" ? "पंडित जी का पता (वैकल्पिक)" : "Address of Pandit Ji (Optional)"}
          </label>
          <input
            id={`${idPrefix}-pandit-address`}
            type="text"
            maxLength={140}
            value={value.panditAddress ?? ""}
            onChange={(e) => onChange({ ...value, panditAddress: e.target.value })}
            placeholder={lang === "hi" ? "कार्यालय A7/14, सेक्टर 15, रोहिणी, दिल्ली 110089" : "Office A7/14, Sector 15, Rohini, Delhi 110089"}
            className="w-full min-h-[40px] rounded-xl border border-[#76A67F]/85 bg-white px-3 py-1.5 text-sm text-maroon focus:outline-none focus:border-[#174A2B]"
          />
        </div>
      </div>
    </fieldset>
  );
}
