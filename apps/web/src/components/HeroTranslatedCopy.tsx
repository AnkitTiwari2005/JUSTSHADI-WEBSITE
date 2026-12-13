"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { BRAND_INFO } from "@justshadi/shared";
import { MagnetWrapper } from "@/components/ReactBitsMotion";
import { SwipeDeckGlyph } from "@/components/BespokeSvgElements";
import { useLanguage } from "@/components/LanguageContext";
import { SITE_DICTIONARY } from "@/lib/i18n";

export function HeroTranslatedCopy() {
  const { lang } = useLanguage();
  const h = SITE_DICTIONARY[lang].hero;

  return (
    <div className="lg:col-span-6 space-y-4 relative z-10">
      <div className="inline-flex items-center gap-3 text-xs">
        <span className="w-6 h-[1.5px] bg-gold shrink-0" aria-hidden="true" />
        <span className="font-dev text-sm font-semibold text-maroon-deep tracking-wide">
          शुभ विवाह
        </span>
        <span className="h-3.5 w-px bg-gold/65 shrink-0" aria-hidden="true" />
        <span className="font-semibold uppercase tracking-[0.2em] text-gold-dark text-[11px]">
          {lang === "hi" ? h.estBadge : `Est. ${BRAND_INFO.foundedYear} · New Delhi`}
        </span>
      </div>

      <h1
        className={`font-serif font-bold text-maroon-deep tracking-[-0.015em] ${
          lang === "hi"
            ? "font-dev text-3xl sm:text-[2.85rem] lg:text-[3.1rem] leading-[1.2]"
            : "text-4xl sm:text-5xl lg:text-[3.75rem] xl:text-[4rem] leading-[1.02]"
        }`}
      >
        {h.titleBefore}{" "}
        <em className="italic font-semibold text-gold-dark block sm:inline">
          {h.titleEmphasis}
        </em>
      </h1>

      <p className="text-sm sm:text-base text-ink-muted max-w-xl leading-relaxed">
        {lang === "hi" ? (
          h.subtitle
        ) : (
          <>
            India&apos;s family-first matrimony house — Blue-Shield ID verified profiles, Pandit-guided bilingual{" "}
            <strong className="text-maroon-deep">36-Guna Kundlis</strong>, Own &amp; Maternal Gotra exclusion, and progressive privacy controls built with dignity.
          </>
        )}
      </p>

      <div className="flex flex-wrap items-center gap-3 !mt-3">
        <MagnetWrapper strength={5}>
          <Link
            href="/register"
            className="btn-shimmer min-h-[48px] px-7 py-2.5 rounded-full bg-maroon-deep text-ivory font-semibold text-sm inline-flex items-center gap-2 hover:bg-maroon transition-all shadow-lift"
          >
            <span>{h.ctaRegister}</span>
            <ArrowRight className="w-4 h-4 text-gold-soft" />
          </Link>
        </MagnetWrapper>
        <Link
          href="/app/swipe"
          className="active:scale-[0.98] min-h-[48px] px-6 py-2.5 rounded-full bg-cream border border-maroon/25 text-maroon-deep font-semibold text-sm inline-flex items-center gap-2 hover:border-gold transition-all"
        >
          <SwipeDeckGlyph />
          <span>{h.ctaSwipe}</span>
        </Link>
      </div>
    </div>
  );
}
