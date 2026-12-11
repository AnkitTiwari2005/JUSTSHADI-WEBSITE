import React from "react";
import Image from "next/image";
import Link from "next/link";
import { BRAND_INFO } from "@justshadi/shared";

export const metadata = {
  title: "About JustShadi | Bhagyodya Matrimonial & Astrology Centre (Est. 2005)",
  description: "20+ years of trusted Delhi NCR and Pan-India family matchmaking combined with modern 6-Matrix software.",
  alternates: { canonical: "/about" },
};

export default function AboutPage() {
  return (
    <div className="py-12 bg-ivory min-h-[82vh]">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 space-y-10">
        <div data-fx-dark="true" className="relative overflow-hidden bg-maroon-deep jali text-ivory rounded-3xl p-8 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center shadow-lift">
          <div className="lg:col-span-7 space-y-3">
            <span className="text-xs font-bold uppercase tracking-widest text-gold-soft">Est. {BRAND_INFO.foundedYear} · New Delhi</span>
            <h1 className="font-serif text-3xl sm:text-5xl font-bold text-white">Modern Privacy, Twenty Years of Family Trust</h1>
            <p className="text-sm sm:text-base text-ivory/85 leading-relaxed">
              Operated by {BRAND_INFO.legalEntity} in Sector 15, Rohini, Delhi ({BRAND_INFO.hoursIst}). We bridge experienced relationship advisors &amp; Vedic Jyotish with transparent digital tools.
            </p>
          </div>
          <div className="lg:col-span-5 relative aspect-[4/3] rounded-2xl overflow-hidden border border-gold/45">
            <Image src="/images/hero-mandap.webp" alt="JustShadi Heritage" fill sizes="400px" className="object-cover object-top" />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-sm">
          <div className="bg-cream border border-maroon/12 rounded-3xl p-6 space-y-2 shadow-card">
            <h2 className="font-serif text-2xl font-bold text-maroon-deep">Rohini Advisory Desk</h2>
            <p className="text-ink-muted leading-relaxed">Walk-in or phone family consultations led by {BRAND_INFO.advisorName} and dedicated relationship managers.</p>
          </div>
          <div className="bg-cream border border-maroon/12 rounded-3xl p-6 space-y-2 shadow-card">
            <h2 className="font-serif text-2xl font-bold text-maroon-deep">Zero-Pressure Onboarding</h2>
            <p className="text-ink-muted leading-relaxed">Register with just 7 essential inputs in 45 seconds — extra height, Gotra, career &amp; family matrices unlock naturally when needed.</p>
          </div>
          <div className="bg-cream border border-maroon/12 rounded-3xl p-6 space-y-2 shadow-card">
            <h2 className="font-serif text-2xl font-bold text-maroon-deep">Privacy-First Engineering</h2>
            <p className="text-ink-muted leading-relaxed">EXIF-stripped watermarked portraits, masked surnames publicly, and no plaintext WhatsApp passwords ever.</p>
          </div>
        </div>

        <div className="flex flex-wrap gap-3">
          <Link href="/register" className="min-h-[44px] px-6 rounded-full bg-maroon-deep text-ivory text-xs font-bold inline-flex items-center">
            Register Free in 45s →
          </Link>
          <Link href="/pandit-ji" className="min-h-[44px] px-6 rounded-full border border-maroon/20 bg-cream text-maroon-deep text-xs font-bold inline-flex items-center">
            Meet {BRAND_INFO.advisorName}
          </Link>
        </div>
      </div>
    </div>
  );
}
