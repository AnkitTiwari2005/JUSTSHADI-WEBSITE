"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { BRAND_INFO } from "@justshadi/shared";
import { MagnetWrapper } from "@/components/ReactBitsMotion";
import { useLanguage } from "@/components/LanguageContext";
import { SITE_DICTIONARY } from "@/lib/i18n";

export function HeroTranslatedCopy() {
  const { lang } = useLanguage();
  const h = SITE_DICTIONARY[lang].hero;

  return (
    <div className="lg:col-span-6 space-y-3 sm:space-y-4 lg:min-h-[380px] flex flex-col justify-center relative z-10">
      <div className="inline-flex items-center gap-3 min-h-[24px] text-xs leading-none">
        <span className="w-6 h-[2px] rounded-full bg-gradient-to-r from-vermilion to-gold shrink-0 self-center" aria-hidden="true" />
        <span className="font-dev text-sm leading-none font-semibold text-maroon-deep tracking-wide">
          शुभ विवाह
        </span>
        <span className="h-3.5 w-px bg-gold/75 shrink-0 self-center" aria-hidden="true" />
        <span className="font-semibold uppercase tracking-[0.18em] text-gold-dark text-[11px] leading-none">
          {lang === "hi" ? h.estBadge : `Est. ${BRAND_INFO.foundedYear} · New Delhi`}
        </span>
      </div>

      <h1
        className={`font-serif font-bold text-maroon-deep tracking-[-0.015em] drop-shadow-[0_1px_0_rgba(255,255,255,0.8)] ${
          lang === "hi"
            ? "font-dev text-3xl sm:text-[2.75rem] lg:text-[2.95rem] leading-[1.2]"
            : "text-[2.2rem] sm:text-[2.95rem] lg:text-[3.45rem] xl:text-[3.8rem] leading-[1.03]"
        }`}
      >
        {h.titleBefore}{" "}
        <em className="italic font-semibold text-gold-dark block sm:inline">
          {h.titleEmphasis}
        </em>
      </h1>

      <p className="text-[15px] sm:text-[16.5px] text-ink-muted max-w-xl leading-[1.6]">
        {lang === "hi" ? (
          h.subtitle
        ) : (
          <>
            Family-first matrimony backed by <strong className="font-semibold text-maroon-deep">Blue-Shield ID verification</strong>, Pandit-guided bilingual{" "}
            <strong className="font-semibold text-maroon-deep">36-Guna Kundli</strong> matching, Gotra exclusion filters, and quiet privacy controls.
          </>
        )}
      </p>

      <div className="flex flex-wrap items-center gap-3.5 !mt-3">
        <span data-member-only>
          <MagnetWrapper strength={5}>
            <Link
              href="/app"
              className="btn-3d btn-shimmer min-h-[48px] px-8 py-3 rounded-full bg-gradient-to-b from-maroon to-maroon-deep text-ivory font-semibold text-sm sm:text-[15px] inline-flex items-center gap-2.5 border border-gold/55"
            >
              <span>{lang === "hi" ? "अपने रिश्ते देखें" : "See Your Matches"}</span>
              <ArrowRight className="w-4 h-4 text-gold-soft" />
            </Link>
          </MagnetWrapper>
        </span>
        <span data-guest-only>
        <MagnetWrapper strength={5}>
          <Link
            href="/register"
            className="btn-3d btn-shimmer min-h-[48px] px-8 py-3 rounded-full bg-gradient-to-b from-maroon to-maroon-deep text-ivory font-semibold text-sm sm:text-[15px] inline-flex items-center gap-2.5 border border-gold/55"
          >
            <span>{h.ctaRegister}</span>
            <ArrowRight className="w-4 h-4 text-gold-soft" />
          </Link>
        </MagnetWrapper>
        </span>
      </div>
    </div>
  );
}
