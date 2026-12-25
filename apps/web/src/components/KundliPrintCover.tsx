"use client";

import React from "react";
import { ShubhVivahBannerOrnament } from "./VedicPrintGraphics";

export function KundliPrintCover({
  reportTitle,
  recipientTitle,
  subtitle,
  lang = "en",
}: {
  reportTitle: string;
  recipientTitle: string;
  subtitle?: string;
  lang?: "en" | "hi";
}) {
  return (
    <section
      aria-label={reportTitle}
      className="hidden print:flex flex-col justify-between h-[260mm] max-h-[264mm] w-full overflow-hidden rounded-2xl border-[3px] border-[#8B1D24] bg-[#FFFDF9] p-6 relative"
      style={{ breakAfter: "page", pageBreakAfter: "always" }}
    >
      {/* Inner Sacred Gold Filigree Frame */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-3 rounded-xl border-[1.5px] border-[#C8963E]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-[18px] rounded-lg border border-dashed border-[#C8963E]/55"
      />

      {/* Top Invocation & JustShadi Heritage Branding */}
      <div className="relative z-10 text-center pt-4 space-y-3">
        <p className="text-[12px] font-bold tracking-[0.26em] uppercase text-[#8B1D24]">
          {lang === "hi"
            ? "॥ श्री गणेशाय नमः · वक्रतुण्ड महाकाय ॥"
            : "॥ SHRI GANESHAYA NAMAH · VAKRATUNDA MAHAKAYA ॥"}
        </p>

        <div className="flex flex-col items-center justify-center gap-2 pt-1">
          <img
            src="/images/justshadi-logo.webp"
            alt="JustShadi Heritage Seal"
            className="h-16 w-16 rounded-2xl object-contain border-2 border-[#C8963E] bg-[#FFFDF9] p-1"
          />
          <div>
            <div className="font-serif text-3xl font-bold tracking-tight text-[#2D0812]">
              JustShadi
            </div>
            <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-[#85560F] mt-0.5">
              Bhagyodya Matrimonial &amp; Vedic Jyotish House · Est. 2005
            </p>
          </div>
        </div>

        <div className="mx-auto w-56 h-[2px] bg-gradient-to-r from-transparent via-[#C8963E] to-transparent" />
      </div>

      {/* Center Lord Ganesha Sacred Patrika Artwork (Page 1 Centerpiece) */}
      <div className="relative z-10 flex flex-col items-center justify-center my-auto px-6">
        <div className="relative p-3 rounded-[28px] border-2 border-[#C8963E] bg-gradient-to-b from-[#FAF3E3] via-[#FFFDF9] to-[#F6E8CC]">
          <div className="overflow-hidden rounded-[20px] border border-[#8B1D24]/35 bg-[#2D0812]">
            <img
              src="/images/ganesha-patrika-cover.webp"
              alt="Lord Shri Ganesha — Remover of Obstacles"
              className="w-[88mm] h-[112mm] object-cover object-top block"
            />
          </div>
        </div>

        <div className="mt-4 text-center space-y-2 max-w-md">
          <ShubhVivahBannerOrnament />
          <p className="text-xs font-bold uppercase tracking-[0.24em] text-[#9E1B32]">
            {reportTitle}
          </p>
          <p className="font-serif text-3xl font-bold text-[#2D0812] leading-snug">
            {recipientTitle}
          </p>
          {subtitle && (
            <p className="text-sm font-medium text-[#5C3A21]">{subtitle}</p>
          )}
        </div>
      </div>

      {/* Bottom Sacred Closing & Studio Details (Zero Data Tables on Cover) */}
      <div className="relative z-10 text-center pb-4 space-y-2">
        <div className="mx-auto w-44 h-px bg-gradient-to-r from-transparent via-[#8B1D24]/45 to-transparent" />
        <p className="font-serif text-sm italic text-[#5C3A21]">
          {lang === "hi"
            ? "शुभं करोति कल्याणम् आरोग्यं धनसम्पदाम्"
            : "Mangalam Bhagavan Vishnu · Shubham Bhavatu Sarvada"}
        </p>
        <p className="text-[10px] font-semibold tracking-[0.14em] uppercase text-[#85560F]">
          justshadi.in · Sector 15 Rohini, New Delhi · Advisory: Pt. Santosh Kumar Shastri
        </p>
      </div>
    </section>
  );
}
