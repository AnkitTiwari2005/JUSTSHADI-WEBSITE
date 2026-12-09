import React from "react";
import Link from "next/link";
import { BRAND_INFO } from "@justshadi/shared";

export function InfoPageShell({
  eyebrow,
  title,
  subtitle,
  sections,
  ctaHref,
  ctaLabel,
}: {
  eyebrow: string;
  title: string;
  subtitle: string;
  sections: { heading: string; body: string }[];
  ctaHref?: string;
  ctaLabel?: string;
}) {
  return (
    <div className="py-12 sm:py-16 bg-ivory min-h-[80vh]">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 space-y-8">
        <div className="bg-maroon-deep jali text-ivory rounded-3xl p-8 sm:p-10 space-y-3 shadow-lift">
          <div className="text-xs font-bold uppercase tracking-widest text-gold-soft">{eyebrow}</div>
          <h1 className="font-serif text-3xl sm:text-5xl font-bold text-white leading-tight">{title}</h1>
          <p className="text-sm sm:text-base text-ivory/85 max-w-2xl leading-relaxed">{subtitle}</p>
        </div>

        <div className="bg-cream border border-gold/35 rounded-3xl p-7 sm:p-9 space-y-6 shadow-card">
          {sections.map((s) => (
            <section key={s.heading} className="space-y-2 border-b border-maroon/10 pb-5 last:border-none last:pb-0">
              <h2 className="font-serif text-2xl font-bold text-maroon-deep">{s.heading}</h2>
              <p className="text-sm text-ink-muted leading-relaxed">{s.body}</p>
            </section>
          ))}
          {ctaHref && ctaLabel && (
            <div className="pt-2">
              <Link
                href={ctaHref}
                className="min-h-[44px] inline-flex items-center px-6 py-2.5 rounded-full bg-maroon-deep text-ivory text-xs font-bold hover:bg-maroon transition-colors"
              >
                {ctaLabel} →
              </Link>
            </div>
          )}
          <div className="text-xs text-ink-muted pt-4 border-t border-maroon/10">
            {BRAND_INFO.legalEntity} · {BRAND_INFO.officeAddress} · Support: {BRAND_INFO.supportEmail}
          </div>
        </div>
      </div>
    </div>
  );
}
