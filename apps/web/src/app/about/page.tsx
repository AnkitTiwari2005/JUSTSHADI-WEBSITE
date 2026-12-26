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

        <section aria-labelledby="journey" className="grid lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-5 relative aspect-[4/3] rounded-t-[999px] rounded-b-3xl overflow-hidden border border-gold/50 shadow-card">
            <Image src="/images/concierge-family.webp" alt="A family talking together at home" fill sizes="(max-width: 1024px) 92vw, 400px" className="object-cover" />
          </div>
          <div className="lg:col-span-7">
            <h2 id="journey" className="font-serif text-3xl font-bold text-maroon-deep">The same desk, with better tools</h2>
            <ol className="mt-5 space-y-5 border-l border-gold/50 pl-6">
              {[
                { when: String(BRAND_INFO.foundedYear), what: "The Rohini matrimonial and astrology centre opens its doors to families in Delhi NCR." },
                { when: "Kundli", what: `Jyotish guidance from ${BRAND_INFO.advisorName} sits alongside every introduction for families who want it.` },
                { when: "Online", what: "The same care, now with private profiles, gotra-aware search, family logins and chat that opens only by consent." },
              ].map((m) => (
                <li key={m.when} className="relative">
                  <span aria-hidden="true" className="absolute -left-[1.85rem] top-1.5 w-2.5 h-2.5 rotate-45 bg-gold" />
                  <h3 className="font-serif text-xl font-bold text-maroon-deep">{m.when}</h3>
                  <p className="text-sm text-ink-muted leading-relaxed">{m.what}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section aria-labelledby="visit" className="rounded-3xl border border-gold/45 bg-cream p-6 sm:p-8 shadow-card grid md:grid-cols-3 gap-6 text-sm">
          <div className="md:col-span-1">
            <h2 id="visit" className="font-serif text-3xl font-bold text-maroon-deep">Visit or call us</h2>
            <p className="text-ink-muted mt-1">{BRAND_INFO.hoursIst}</p>
          </div>
          <address className="not-italic text-ink leading-relaxed">{BRAND_INFO.officeAddress}</address>
          <div className="space-y-2">
            <a href={BRAND_INFO.phoneHref} className="block font-bold text-maroon-deep underline">
              {BRAND_INFO.phoneDisplay}
            </a>
            <Link href="/contact" className="block font-bold text-maroon-deep underline">
              Send us an enquiry
            </Link>
          </div>
        </section>

        <div className="flex flex-wrap gap-3">
          <Link data-guest-only href="/register" className="min-h-[44px] px-6 rounded-full bg-maroon-deep text-ivory text-xs font-bold inline-flex items-center">
            Register Free in 45s →
          </Link>
          <Link data-member-only href="/app" className="min-h-[44px] px-6 rounded-full bg-maroon-deep text-ivory text-xs font-bold inline-flex items-center">
            Open Your Matches →
          </Link>
          <Link href="/pandit-ji" className="min-h-[44px] px-6 rounded-full border border-maroon/20 bg-cream text-maroon-deep text-xs font-bold inline-flex items-center">
            Meet {BRAND_INFO.advisorName}
          </Link>
        </div>
      </div>
    </div>
  );
}
