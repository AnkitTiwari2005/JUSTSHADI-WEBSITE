import React from "react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Heart, Lock, Users, ArrowRight, Smartphone } from "lucide-react";
import { CONCIERGE_SERVICES, MEMBERSHIP_PLANS, BRAND_INFO } from "@justshadi/shared";
import { getDirectoryProfiles, getSiteRuntimeData } from "@/lib/profile-service";
import { getSessionContext } from "@/lib/auth";
import { SwipeDeck } from "@/components/SwipeDeck";
import { JsonLd } from "@/components/JsonLd";
import {
  QuickHeroSearch,
  FeaturedProfilesSection,
  GotraInteractiveFinder,
  FaqAccordion,
} from "@/components/HomeClientWidgets";
import {
  ArchitecturalHairline,
  TiltedCard,
  MagnetWrapper,
  SpotlightCard,
  RevealInView,
  MarqueeStrip,
  ScrollParallaxLayer,
} from "@/components/ReactBitsMotion";
import {
  BlueShieldHeritageBadge,
  DiamondLotusTick,
  FreeToolMedallionIcon,
  KalashCalligraphyDivider,
  MangalKalashEmblem,
  NakshatraAstrolabeEmblem,
  PrivacyPillarGlyph,
  RoyalToranArchBanner,
  SacredWeddingRingsEmblem,
  SixMatrixRadarSeal,
  StepTriptychEmblem,
  SwipeDeckGlyph,
  VedicMandalaMedallion,
} from "@/components/BespokeSvgElements";

const MARQUEE_ITEMS = [
  { en: "Shubh Vivah", dev: "शुभ विवाह" },
  { en: "6-Matrix Match", dev: "100-Pt Fit" },
  { en: "Blue-Shield ID", dev: "Verified" },
  { en: "Gotra Exclusion", dev: "गोत्र सुरक्षा" },
  { en: "36-Guna Ashtakoot", dev: "EN & हिंदी" },
  { en: "Family Mode", dev: "Parent Access" },
  { en: "Watermarked Photos", dev: "EXIF Scrubbed" },
  { en: "Rohini Desk", dev: "Est. 2005" },
];

const HOME_FAQS = [
  {
    q: "How does the 45-second Progressive Registration work?",
    a: "Sign up with 7 essential details to start browsing immediately. Height, weight, Gotra, family info, and horoscope details open cleanly only when you use those specific features.",
  },
  {
    q: "How does Blue-Shield ID Verification work?",
    a: "Members verify their mobile via OTP and upload an encrypted government ID reviewed by our Rohini verification desk. Unverified profiles cannot impersonate Blue-Shield members.",
  },
  {
    q: "How are photos, workplaces & phone numbers protected?",
    a: "Every photo is stripped of hidden GPS metadata, stored privately behind signed URLs, watermarked, and gated by member visibility settings. Surnames, employers, and phone numbers unlock only after consent.",
  },
  {
    q: "Can parents co-manage the profile in Family Mode?",
    a: "Yes. Parents or guardians receive their own delegate login tied to the bride or groom profile so families can review, shortlist, and discuss matches together.",
  },
  {
    q: "How does Gotra Exclusion & the 6-Matrix Match Engine work?",
    a: "Our engine evaluates Cultural and Gotra safety (including Maternal Gotra), Physical compatibility (Height, Weight, Build, Blood Group), Geography and NCR relocation, Career, Lifestyle/Diet, and 36-Guna Astrology.",
  },
  {
    q: "Are the 36-Guna Kundli tools genuinely free and bilingual?",
    a: "Yes. Full Ashtakoot matching (Birth, Nakshatra & Name modes), Manglik checks, Janam Kundli, Marriage Biodata Maker (PDF & WhatsApp), Match DNA Quiz & Wedding Budget Planner work in English and Hindi.",
  },
];

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const site = await getSiteRuntimeData();
  const title = site.siteSeoTitle || "JustShadi | Trusted Family-First Hindu Matrimony & Kundli";
  const description =
    site.siteSeoDescription ||
    "India's family-first luxury matrimony house with Blue-Shield ID verified profiles, bilingual 36-Guna Kundli matching, Gotra exclusion & Family Mode. Est. 2005.";
  return {
    title: { absolute: title },
    description,
    alternates: { canonical: "/" },
    openGraph: { title, description, url: BRAND_INFO.siteUrl },
  };
}

export default async function HomePage() {
  const [sessionCtx, siteData] = await Promise.all([
    getSessionContext(),
    getSiteRuntimeData(),
  ]);
  const scoredProfiles = await getDirectoryProfiles({ viewerUserId: sessionCtx?.effectiveUserId ?? null });
  const signedIn = Boolean(sessionCtx);
  const brideSwipeDeck = scoredProfiles.filter((p) => p.gender === "bride");
  const liveFaqs =
    siteData.faqs.length > 0
      ? siteData.faqs.map((f) => ({ q: f.question, a: f.answer }))
      : HOME_FAQS;
  const servicesList = siteData.services.length > 0 ? siteData.services : CONCIERGE_SERVICES;

  const faqJsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: liveFaqs.map((f) => ({
      "@type": "Question",
      name: f.q,
      acceptedAnswer: { "@type": "Answer", text: f.a },
    })),
  };

  return (
    <div className="space-y-0">
      <JsonLd data={faqJsonLd} />
      {/* 1. ARCHITECTURAL EDITORIAL HERO */}
      <section className="relative overflow-hidden bg-ivory jali-dark pt-10 pb-14 sm:pt-14 sm:pb-16 lg:pt-16 lg:pb-20">
        <div aria-hidden="true" className="font-dev pointer-events-none select-none hidden xl:block absolute -right-6 top-8 text-[19rem] leading-none text-maroon/[0.035]">
          शुभ
        </div>
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-8 items-center">
            {/* Left Editorial Copy & Actions */}
            <div className="lg:col-span-6 space-y-6 relative z-10">
              <div className="inline-flex items-center gap-2.5 px-2 py-1.5 pr-4 rounded-full bg-cream border border-gold/40 shadow-sm text-xs">
                <span className="font-dev px-3 py-1 rounded-full bg-maroon-deep text-gold-soft font-semibold">शुभ विवाह</span>
                <span className="font-bold uppercase tracking-widest text-maroon-deep text-[11px]">
                  Est. {BRAND_INFO.foundedYear} · New Delhi
                </span>
              </div>

              <h1 className="font-serif text-4xl sm:text-6xl lg:text-[4.25rem] font-semibold text-maroon-deep leading-[1.05] tracking-[-0.02em]">
                Where family heritage meets{" "}
                <em className="italic font-medium text-gold-dark block sm:inline">verified certainty.</em>
              </h1>

              <p className="text-base sm:text-lg text-ink-muted max-w-xl leading-relaxed">
                India&apos;s family-first matrimony house — Blue-Shield ID verified profiles, Pandit-guided bilingual{" "}
                <strong className="text-maroon-deep">36-Guna Kundlis</strong>, Own &amp; Maternal Gotra exclusion, and progressive privacy controls built with dignity.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <MagnetWrapper strength={5}>
                  <Link
                    href="/register"
                    className="btn-shimmer min-h-[48px] px-7 py-3 rounded-full bg-maroon-deep text-ivory font-semibold text-sm inline-flex items-center gap-2 hover:bg-maroon transition-all shadow-lift"
                  >
                    <span>Register Free · 45 Seconds</span>
                    <ArrowRight className="w-4 h-4 text-gold-soft" />
                  </Link>
                </MagnetWrapper>
                <Link
                  href="/app/swipe"
                  className="active:scale-[0.98] min-h-[48px] px-6 py-3 rounded-full bg-cream border border-maroon/25 text-maroon-deep font-semibold text-sm inline-flex items-center gap-2 hover:border-gold transition-all"
                >
                  <SwipeDeckGlyph />
                  <span>Try Swipe Deck</span>
                </Link>
              </div>

              <div className="flex flex-wrap gap-2.5 pt-2 text-xs font-semibold text-ink">
                <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-cream border border-maroon/12">
                  <BlueShieldHeritageBadge size={15} />
                  <span>ID &amp; OTP Verified</span>
                </span>
                <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-cream border border-maroon/12">
                  <Lock className="w-3.5 h-3.5 text-gold-dark shrink-0" />
                  <span>Watermarked Photos</span>
                </span>
                <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-cream border border-maroon/12">
                  <Users className="w-3.5 h-3.5 text-gold-dark shrink-0" />
                  <span>Family Mode Co-Login</span>
                </span>
              </div>
            </div>

            {/* Right Framed Editorial Portrait Composition */}
            <div className="lg:col-span-6 relative flex justify-center">
              <div className="relative w-full max-w-[360px] sm:max-w-[390px]">
                <svg
                  aria-hidden="true"
                  viewBox="0 0 200 200"
                  className="pointer-events-none absolute -right-8 -top-8 w-44 h-44 text-gold/55 animate-spin-slow"
                >
                  <circle cx="100" cy="100" r="88" fill="none" stroke="currentColor" strokeWidth="1" strokeDasharray="4 7" />
                  <circle cx="100" cy="100" r="68" fill="none" stroke="currentColor" strokeWidth="0.75" strokeOpacity="0.5" />
                </svg>

                <div className="relative z-10">
                  <div className="absolute -inset-2.5 arch border border-gold/45 pointer-events-none" aria-hidden="true" />
                  <div className="arch relative aspect-[3/4] overflow-hidden shadow-lift border-4 border-cream bg-ivory-deep">
                    <Image
                      src="/images/hero-mandap.jpg"
                      alt="Indian bride and groom smiling beneath a sunlit floral mandap arch"
                      fill
                      priority
                      sizes="(max-width: 768px) 90vw, 390px"
                      className="object-cover object-top"
                    />
                    <div className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-maroon-deep/75 via-transparent to-transparent" />
                    <div className="font-dev absolute bottom-4 left-1/2 -translate-x-1/2 whitespace-nowrap px-4 py-1.5 rounded-full bg-ivory/95 text-maroon-deep text-xs font-semibold shadow-card backdrop-blur">
                      सा वरदा · सः पत्नी · सौभाग्यम्
                    </div>
                  </div>
                </div>

                <ScrollParallaxLayer
                  offsetPx={-14}
                  fromZero
                  className="hidden sm:block absolute -left-12 bottom-10 z-20 w-28 aspect-[3/4] arch overflow-hidden border-4 border-cream shadow-lift -rotate-6"
                >
                  <Image
                    src="/images/hero-story-couple.jpg"
                    alt="Happy engaged couple in sunlit sandstone courtyard"
                    loading="lazy"
                    fill
                    sizes="120px"
                    className="object-cover object-top"
                  />
                </ScrollParallaxLayer>

                <div className="absolute z-20 -right-2 sm:-right-6 top-12 animate-floaty">
                  <div className="flex items-center gap-2 rounded-full bg-cream px-4 py-2 shadow-lift border border-gold/40">
                    <Heart className="w-4 h-4 fill-gold text-gold shrink-0" />
                    <div>
                      <div className="font-serif text-lg font-bold leading-none text-maroon-deep tabular-nums">94%</div>
                      <div className="text-[10px] font-bold uppercase tracking-wider text-ink-muted">6-Matrix Fit</div>
                    </div>
                  </div>
                </div>

                <div className="hidden sm:flex absolute z-20 -right-4 bottom-24 items-center gap-2 rounded-full bg-cream px-3.5 py-2 shadow-lift border border-maroon/12">
                  <BlueShieldHeritageBadge size={16} />
                  <span className="text-[11px] font-bold text-maroon-deep">Blue-Shield ID</span>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-10 lg:mt-12 relative z-20">
            <QuickHeroSearch />
          </div>
        </div>
      </section>

      {/* 2. ROYAL MARQUEE TICKER (WCAG 2.2.2 Pause Control) */}
      <MarqueeStrip items={MARQUEE_ITEMS} />

      {/* 3. QUIET ARCHITECTURAL PROOF LEDGER (Divide-X Hairline Columns) */}
      <section className="py-10 bg-ivory-deep border-b border-maroon/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-6">
          <ArchitecturalHairline />
          <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-maroon/12">
            {[
              {
                title: "20+ Years",
                desc: "Est. 2005 · Bhagyodya Matrimonial & Astrology Centre, Rohini",
                pad: "lg:pr-6",
              },
              {
                title: "86 Portals",
                desc: "Indexed communities, NCR cities, professions & NRI corridors",
                pad: "lg:px-6",
              },
              {
                title: "6-Matrix Fit",
                desc: "Culture, Physical, Geo, Career, Lifestyle & 36-Guna Astro",
                pad: "lg:px-6",
              },
              {
                title: "Zero Exposure",
                desc: "Watermarked portraits & family-gated employer/contact data",
                pad: "lg:pl-6",
              },
            ].map((item, idx) => (
              <RevealInView key={item.title} delay={idx * 0.06} className={`py-3 lg:py-1 ${item.pad}`}>
                <div className="w-7 h-[2px] rounded-full bg-gold/70 mb-2.5" aria-hidden="true" />
                <div className="font-serif text-3xl sm:text-4xl font-semibold text-maroon-deep tabular-nums">
                  {item.title}
                </div>
                <p className="text-xs text-ink-muted mt-1.5 leading-relaxed">{item.desc}</p>
              </RevealInView>
            ))}
          </div>
        </div>
      </section>

      {/* 4. FEATURED CURATED PROFILES */}
      <section className="pt-16 pb-10 sm:pt-20 sm:pb-12 bg-ivory">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-12">
          <FeaturedProfilesSection profiles={scoredProfiles} signedIn={signedIn} />
          <KalashCalligraphyDivider className="pt-2" />
        </div>
      </section>

      {/* 5. INTERACTIVE LEFT/RIGHT SWIPE & 6-MATRIX ENGINE */}
      <section className="py-16 sm:py-20 bg-ivory-deep jali-dark border-y border-maroon/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <RevealInView className="lg:col-span-5 space-y-5">
            <div className="flex items-center gap-3.5">
              <SixMatrixRadarSeal size={50} />
              <span className="text-xs font-bold uppercase tracking-widest text-gold-dark">Swipe &amp; Match Engine</span>
            </div>
            <h2 className="editorial-heading font-serif text-3xl sm:text-5xl font-semibold text-maroon-deep leading-tight">
              Swipe right on <span className="text-gold-dark italic">6-Matrix certainty.</span>
            </h2>
            <p className="editorial-prose text-sm sm:text-base text-ink-muted leading-relaxed">
              Fast gesture-driven discovery backed by a 100-point compatibility scorer built for Indian families.
            </p>
            <ul className="space-y-3.5 text-sm text-ink">
              {[
                ["Cultural & Gotra Gate", "Enforces 18+/21+ legal age, Marital & Own/Maternal Gotra rules"],
                ["Physical, Geo & Career", "Bidirectional Height, Weight, Blood Group, NCR clustering & Relocation"],
                ["Lifestyle, Kundli & DNA", "Diet strictness, Family Values, 36-Guna score & Undo Swipe learning"],
              ].map(([title, sub]) => (
                <li key={title} className="flex items-start gap-3">
                  <DiamondLotusTick className="mt-1" />
                  <div>
                    <div className="font-semibold text-maroon-deep">{title}</div>
                    <div className="text-xs text-ink-muted">{sub}</div>
                  </div>
                </li>
              ))}
            </ul>
            <div className="pt-1 flex flex-wrap gap-3">
              <MagnetWrapper strength={4}>
                <Link
                  href="/app/swipe"
                  className="btn-shimmer active:scale-[0.98] min-h-[46px] inline-flex items-center gap-2 px-6 py-3 rounded-full bg-maroon-deep text-ivory text-sm font-semibold hover:bg-maroon transition-all"
                >
                  Launch Full Swipe Deck →
                </Link>
              </MagnetWrapper>
              <Link
                href="/compatibility-quiz"
                className="active:scale-[0.98] min-h-[46px] inline-flex items-center gap-2 px-5 py-3 rounded-full bg-cream border border-maroon/20 text-maroon-deep text-sm font-semibold hover:border-gold transition-all"
              >
                Take 6-Q Match DNA Quiz
              </Link>
            </div>
          </RevealInView>

          <div className="lg:col-span-7">
            <SwipeDeck profiles={brideSwipeDeck} signedIn={signedIn} />
          </div>
        </div>
      </section>

      {/* 6. HOW JUSTSHADI WORKS — CLEAN EDITORIAL DIVIDE-X TRIPTYCH */}
      <section className="py-16 sm:py-20 bg-ivory">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-10">
          <div className="max-w-2xl">
            <span className="text-xs font-bold uppercase tracking-widest text-gold-dark">How It Works</span>
            <h2 className="editorial-heading font-serif text-3xl sm:text-5xl font-semibold text-maroon-deep mt-1">
              Respectful matchmaking from first greeting to shubh vivah.
            </h2>
          </div>

          <ArchitecturalHairline className="hidden md:block" />

          <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-maroon/12 border-y border-maroon/12">
            {[
              {
                num: "01" as const,
                title: "Register in 45 Seconds",
                img: "/images/step-01-graphic.jpg",
                alt: "Heirloom cream marriage ledger with burgundy fountain pen and antique gold chronometer on warm ivory",
                body: "Start with 7 core details instead of an exhausting 50-field form. Deeper details open only when you use Kundli, Gotra, or verified chat.",
              },
              {
                num: "02" as const,
                title: "Verify & Filter Automatically",
                img: "/images/step-02-graphic.jpg",
                alt: "Faceted royal sapphire-blue Blue-Shield crest beside interlocking matte gold Gotra rings on warm ivory",
                body: "Confirm your mobile via OTP and encrypted ID. Set Own/Maternal Gotra rules, physical preferences, and diet boundaries in one step.",
              },
              {
                num: "03" as const,
                title: "Match, Co-Manage & Meet",
                img: "/images/step-03-graphic.jpg",
                alt: "North-Indian geometric Kundli chart plaque beside sculpted gold wedding bands and carved jali arch on warm ivory",
                body: "Swipe or filter across 6 matrices, inspect 36-Guna Ashtakoot scores in Hindi or English, and involve parents cleanly via Family Mode.",
              },
            ].map((step, idx) => (
              <RevealInView
                key={step.num}
                delay={idx * 0.08}
                className="group py-7 md:py-9 md:px-8 first:md:pl-0 last:md:pr-0 flex flex-col justify-between gap-5"
              >
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-4">
                    <div className="font-serif text-5xl font-semibold text-gold/75 group-hover:text-gold-dark transition-colors leading-none tabular-nums">
                      {step.num}
                    </div>
                    <StepTriptychEmblem step={step.num} />
                  </div>
                  <div className="relative aspect-[16/10] w-full rounded-2xl overflow-hidden border border-gold/35 bg-ivory shadow-sm">
                    <Image
                      src={step.img}
                      alt={step.alt}
                      fill
                      sizes="(max-width: 768px) 92vw, 380px"
                      className="object-cover transition-transform duration-500 ease-out group-hover:scale-[1.02]"
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <h3 className="font-serif text-2xl font-semibold text-maroon-deep">{step.title}</h3>
                  <p className="editorial-prose text-sm text-ink-muted leading-relaxed">{step.body}</p>
                </div>
              </RevealInView>
            ))}
          </div>
        </div>
      </section>

      {/* 7. FIND YOUR CIRCLE: GOTRA + 86 DIRECTORY TABS */}
      <section className="py-16 sm:py-20 bg-ivory-deep border-t border-maroon/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-8">
          <div>
            <span className="text-xs font-bold uppercase tracking-widest text-gold-dark">Directories</span>
            <h2 className="editorial-heading font-serif text-3xl sm:text-5xl font-semibold text-maroon-deep mt-1">
              Gotra Exclusion &amp; 86 Directory Portals
            </h2>
            <p className="editorial-prose text-sm text-ink-muted mt-1.5 max-w-[64ch]">
              Every portal filters verified profiles across Communities, Languages, Cities, Professions, NRI regions &amp; Special preferences.
            </p>
          </div>
          <GotraInteractiveFinder />
        </div>
      </section>

      {/* 8. PRIVACY & PROCESS DARK STATEMENT BAND (SpotlightCard Glow) */}
      <section className="relative overflow-hidden py-16 sm:py-20 bg-maroon-deep jali text-ivory">
        <ScrollParallaxLayer
          offsetPx={18}
          rotateDeg={-10}
          className="pointer-events-none select-none hidden md:block absolute -bottom-24 -left-24 z-0"
        >
          <VedicMandalaMedallion tone="dark" className="w-80 h-80 opacity-[0.09]" animateSpin={false} />
        </ScrollParallaxLayer>
        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div>
              <span className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-gold-soft">
                <BlueShieldHeritageBadge size={16} />
                Safety &amp; DPDP Architecture
              </span>
              <h2 className="editorial-heading font-serif text-3xl sm:text-5xl font-semibold mt-1.5 text-white">
                Privacy is our core standard.
              </h2>
            </div>
            <Link href="/safety" className="text-xs font-bold text-gold-soft underline">
              Read Safety &amp; Privacy Guarantees →
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 mt-9">
            {(
              [
                ["progressive", "45-Second Stage-0", "Only 7 basics upfront. Photos, height & horoscope open smoothly in context."],
                ["shield", "Blue-Shield Review", "OTP verification paired with encrypted government ID checks at our Rohini desk."],
                ["watermark", "Signed Watermarks", "EXIF GPS stripped automatically; portraits never sit on public open endpoints."],
                ["family", "Family Mode Access", "Dedicated guardian co-login so families review, shortlist & decide safely together."],
              ] as const
            ).map(([kind, title, body], idx) => (
              <SpotlightCard
                key={title}
                delay={idx * 0.06}
                spotlightColor="rgba(231, 201, 131, 0.16)"
                className="group p-6 rounded-3xl bg-white/5 border border-gold/30 hover:border-gold/65"
              >
                <div className="space-y-3">
                  <PrivacyPillarGlyph kind={kind} />
                  <div className="font-serif text-xl font-semibold text-gold-soft">{title}</div>
                  <p className="text-xs sm:text-sm text-ivory/80 leading-relaxed">{body}</p>
                </div>
              </SpotlightCard>
            ))}
          </div>
        </div>
      </section>

      {/* 9. BILINGUAL KUNDLI HERITAGE & 6 FREE FAMILY TOOLS */}
      <section className="py-16 sm:py-20 bg-ivory">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-10">
          <RevealInView className="relative overflow-hidden grid grid-cols-1 lg:grid-cols-12 gap-8 items-center bg-cream border border-gold/35 rounded-3xl p-6 sm:p-8 shadow-card">
            <VedicMandalaMedallion
              className="pointer-events-none select-none hidden sm:block absolute -bottom-24 -right-24 w-72 h-72 opacity-[0.07] z-0"
            />
            <div className="relative z-10 lg:col-span-5 aspect-[4/3] rounded-2xl overflow-hidden border border-gold/35">
              <Image
                src="/images/vedic-kundli-brass.jpg"
                alt="Traditional brass Vedic astrolabe, handmade parchment horoscope scroll, and diya"
                fill
                sizes="(max-width: 1024px) 92vw, 480px"
                className="object-cover"
              />
            </div>
            <div className="relative z-10 lg:col-span-7 space-y-4">
              <div className="inline-flex items-center gap-2.5 text-xs font-bold uppercase tracking-widest text-gold-dark">
                <NakshatraAstrolabeEmblem size={24} />
                <span>Bilingual Vedic Desk · Since {BRAND_INFO.foundedYear}</span>
              </div>
              <h2 className="editorial-heading font-serif text-3xl sm:text-4xl font-semibold text-maroon-deep leading-[1.35] sm:leading-[1.35]">
                Kundli &amp; family planning tools built in{" "}
                <span className="italic text-gold-dark">
                  English &amp; <span className="font-dev not-italic">हिंदी</span>.
                </span>
              </h2>
              <p className="editorial-prose text-sm sm:text-base text-ink-muted leading-relaxed">
                Guided by <strong className="font-semibold text-maroon-deep">{BRAND_INFO.advisorName}</strong> at our Rohini centre. Run 36-Guna Ashtakoot checks, generate Janam Kundlis, build printable PDF marriage biodatas, and plan wedding budgets free.
              </p>
              <div className="flex flex-wrap gap-3 pt-1">
                <Link
                  href="/kundli-matching"
                  className="btn-shimmer active:scale-[0.98] min-h-[44px] px-5 py-2.5 rounded-full bg-maroon-deep text-ivory text-xs font-bold inline-flex items-center transition-all"
                >
                  Launch 36-Guna Matcher →
                </Link>
                <Link
                  href="/pandit-ji"
                  className="active:scale-[0.98] min-h-[44px] px-5 py-2.5 rounded-full border border-maroon/25 text-maroon-deep text-xs font-bold inline-flex items-center hover:border-gold transition-all"
                >
                  Book Pandit Ji Consultation
                </Link>
              </div>
            </div>
          </RevealInView>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {(
              [
                ["kundli", "36-Guna Kundli Matcher", "English + Hindi · Birth Details & Name modes + complete 8-Koota & Manglik score.", "/kundli-matching"],
                ["janam", "Free Janam Kundli", "Instant personal Rashi, Nakshatra Pada, Lagna & Mars house analysis for any Indian city.", "/free-kundli"],
                ["manglik", "Manglik Dosha Checker", "Interactive Kuja placement calculator with classical Vedic cancellations explained clearly.", "/manglik-dosha"],
                ["biodata", "Marriage Biodata Maker", "Live royal letterhead studio downloadable as crisp A4 PDF or shared with families.", "/biodata-maker"],
                ["dna", "Match DNA Quiz (6 Qs)", "Discover your 6-pillar relationship archetype and calibrate Matrix 6 ranking.", "/compatibility-quiz"],
                ["budget", "Wedding Budget Planner", "Interactive guest & allocation sliders with printable category breakdown.", "/wedding-budget"],
              ] as const
            ).map(([toolKey, title, desc, href], idx) => (
              <SpotlightCard
                key={href}
                delay={idx * 0.05}
                className="group rounded-3xl bg-cream border border-maroon/12 hover:border-gold shadow-card"
              >
                <Link href={href} className="p-6 h-full flex flex-col justify-between gap-4 block">
                  <div>
                    <div className="flex items-center justify-between gap-3 mb-3">
                      <FreeToolMedallionIcon tool={toolKey} />
                      <span className="inline-block px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-[10px] font-bold uppercase tracking-wider">
                        Free Tool
                      </span>
                    </div>
                    <h3 className="font-serif text-xl font-semibold text-maroon-deep">{title}</h3>
                    <p className="text-xs sm:text-sm text-ink-muted mt-1.5 leading-relaxed">{desc}</p>
                  </div>
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-maroon-deep">
                    <span>Open Tool</span>
                    <span className="text-gold-dark transition-transform duration-200 group-hover:translate-x-1">→</span>
                  </span>
                </Link>
              </SpotlightCard>
            ))}
          </div>
        </div>
      </section>

      {/* 10. CONCIERGE FAMILY LIFESTYLE + MEMBERSHIP MATRIX */}
      <section className="pt-14 pb-10 sm:pt-16 sm:pb-12 bg-ivory-deep border-t border-maroon/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-12">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-5 space-y-5">
              <span className="text-xs font-bold uppercase tracking-widest text-gold-dark">Concierge &amp; Mobile Apps</span>
              <h2 className="editorial-heading font-serif text-3xl sm:text-4xl font-semibold text-maroon-deep leading-tight">
                Personal family advisory alongside Android &amp; iOS apps.
              </h2>
              <div className="relative aspect-[4/3] rounded-3xl overflow-hidden border border-gold/40 shadow-card">
                <Image
                  src="/images/concierge-family.jpg"
                  alt="Warm Indian family discussing matches over tea in a sunlit living room"
                  fill
                  sizes="(max-width: 1024px) 92vw, 480px"
                  className="object-cover"
                />
              </div>
              <div className="p-4 rounded-2xl bg-maroon-deep text-ivory flex items-center gap-3.5 text-xs">
                <Smartphone className="w-8 h-8 text-gold-soft shrink-0" />
                <div>
                  <div className="font-bold text-gold-soft">Android (.aab) &amp; iOS (.ipa) Companion Apps</div>
                  <div className="text-ivory/80">Real-time Push Alerts, Swipe Deck, Family Mode &amp; 1-Tap Biodata Share.</div>
                </div>
              </div>
            </div>

            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {servicesList.slice(0, 8).map((svc, idx) => (
                <SpotlightCard
                  key={svc.slug}
                  delay={idx * 0.04}
                  className="group rounded-2xl bg-cream border border-maroon/10 hover:border-gold shadow-sm"
                >
                  <Link href={`/services/${svc.slug}`} className="p-5 h-full flex flex-col justify-between gap-2 block">
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span className="font-serif font-semibold text-xl text-maroon-deep">{svc.name}</span>
                        <span className="text-[11px] font-bold text-gold-dark shrink-0">{svc.priceLabel}</span>
                      </div>
                      <p className="text-xs text-ink-muted leading-relaxed">{svc.tagline}</p>
                    </div>
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-maroon-deep">
                      <span>View Deliverables</span>
                      <span className="text-gold-dark transition-transform duration-200 group-hover:translate-x-1">→</span>
                    </span>
                  </Link>
                </SpotlightCard>
              ))}
            </div>
          </div>

          {/* Highlighted 4-Tier Membership Matrix */}
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
              <div>
                <span className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-gold-dark">
                  <MangalKalashEmblem size={20} animateDraw={false} />
                  <span>Membership Plans</span>
                </span>
                <h2 className="editorial-heading font-serif text-3xl sm:text-4xl font-semibold text-maroon-deep mt-1">
                  Transparent digital plans with zero hidden fees
                </h2>
              </div>
              <Link href="/membership" className="text-xs font-bold text-maroon-deep underline decoration-gold">
                Compare Full Plan Matrix &amp; Annual Discounts →
              </Link>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {MEMBERSHIP_PLANS.map((plan, idx) => {
                const isPopular = plan.code === "GOLD";
                return (
                  <RevealInView key={plan.code} delay={idx * 0.06} className="h-full">
                    <TiltedCard maxTilt={3} className="h-full">
                      <div
                        className={`h-full rounded-3xl p-6 border flex flex-col justify-between gap-5 shadow-card ${
                          isPopular
                            ? "bg-maroon-deep text-ivory border-gold shadow-lift ring-1 ring-gold/40"
                            : "bg-cream text-ink border-maroon/12 hover:border-gold/55 transition-colors"
                        }`}
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <div className={`text-xs font-bold uppercase tracking-wider ${isPopular ? "text-gold-soft" : "text-gold-dark"}`}>
                              {plan.name}
                            </div>
                            {isPopular && (
                              <span className="px-2.5 py-0.5 rounded-full bg-gold text-maroon-deep text-[10px] font-extrabold">
                                MOST POPULAR
                              </span>
                            )}
                          </div>
                          <div className={`font-serif text-3xl font-semibold mt-2 tabular-nums ${isPopular ? "text-white" : "text-maroon-deep"}`}>
                            ₹{plan.monthlyInr.toLocaleString("en-IN")}
                            <span className="text-xs font-sans font-normal opacity-75">/mo</span>
                          </div>
                          <ul className={`mt-4 space-y-2 text-xs ${isPopular ? "text-ivory/90" : "text-ink-muted"}`}>
                            {plan.features.map((f) => (
                              <li key={f} className="flex items-start gap-2">
                                <DiamondLotusTick /> <span>{f}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                        <Link
                          href={`/app/upgrade?plan=${plan.code.toLowerCase()}`}
                          className={`btn-shimmer active:scale-[0.98] min-h-[44px] w-full py-2.5 rounded-xl text-center text-xs font-bold flex items-center justify-center transition-all ${
                            isPopular
                              ? "bg-gold text-maroon-deep hover:bg-gold-soft"
                              : "bg-maroon-deep text-ivory hover:bg-maroon"
                          }`}
                        >
                          {plan.monthlyInr === 0 ? "Join Free" : `Choose ${plan.name}`}
                        </Link>
                      </div>
                    </TiltedCard>
                  </RevealInView>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* 11. BLESSED UNIONS & COUPLE STORIES VISUAL SHOWCASE */}
      <section className="pt-8 pb-14 sm:pt-10 sm:pb-16 bg-ivory border-t border-maroon/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-5">
          <RoyalToranArchBanner />
          <RevealInView className="bg-cream border border-gold/40 rounded-3xl p-6 sm:p-10 shadow-card grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-6 relative aspect-[16/10] rounded-2xl overflow-hidden border border-gold/45 shadow-sm">
              <Image
                src="/images/story-haveli-couple.jpg"
                alt="Happy newlywed Indian couple in silk attire laughing beneath carved Rajasthani sandstone arches"
                fill
                sizes="(max-width: 1024px) 92vw, 560px"
                className="object-cover object-top"
              />
            </div>
            <div className="lg:col-span-6 space-y-4">
              <div className="inline-flex items-center gap-2.5 text-xs font-bold uppercase tracking-widest text-gold-dark">
                <SacredWeddingRingsEmblem size={28} />
                <span>Blessed Family Unions · Since {BRAND_INFO.foundedYear}</span>
              </div>
              <h2 className="editorial-heading font-serif text-3xl sm:text-4xl font-semibold text-maroon-deep leading-tight">
                Real families. Verified introductions. <span className="italic text-gold-dark">Lifelong harmony.</span>
              </h2>
              <blockquote className="editorial-prose text-sm sm:text-base text-ink-muted leading-relaxed border-l-2 border-gold pl-4">
                &ldquo;From setting Mama-Gotra filters cleanly to checking a 29/36 Ashtakoot Milan with Pandit Ji in Pitampura, both families felt calm and respected from day one.&rdquo;
              </blockquote>
              <div className="text-xs font-semibold text-maroon-deep">
                Published only with signed couple release · Rohini &amp; South Delhi families
              </div>
              <div className="flex flex-wrap gap-3 pt-1">
                <Link
                  href="/success-stories"
                  className="btn-shimmer active:scale-[0.98] min-h-[44px] px-6 py-2.5 rounded-full bg-maroon-deep text-ivory text-xs font-bold inline-flex items-center gap-2 transition-all"
                >
                  Explore Verified Couple Stories →
                </Link>
                <Link
                  href="/register"
                  className="active:scale-[0.98] min-h-[44px] px-5 py-2.5 rounded-full border border-maroon/25 text-maroon-deep text-xs font-bold inline-flex items-center hover:border-gold transition-all"
                >
                  Begin Your Family Story
                </Link>
              </div>
            </div>
          </RevealInView>
        </div>
      </section>

      {/* 12. FAQ SECTION */}
      <section className="pt-10 pb-16 sm:pt-12 sm:pb-20 bg-ivory-deep border-t border-maroon/10">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 space-y-5">
          <KalashCalligraphyDivider className="py-1" />
          <div className="text-center space-y-2">
            <div className="flex justify-center">
              <MangalKalashEmblem size={30} />
            </div>
            <span className="block text-xs font-bold uppercase tracking-widest text-gold-dark">Questions Answered</span>
            <h2 className="editorial-heading font-serif text-3xl sm:text-5xl font-semibold text-maroon-deep mt-1">
              Everything families ask first
            </h2>
          </div>
          <FaqAccordion faqs={liveFaqs} />
        </div>
      </section>
    </div>
  );
}
