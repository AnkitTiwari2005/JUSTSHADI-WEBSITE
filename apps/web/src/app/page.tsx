import React from "react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Smartphone } from "lucide-react";
import { CONCIERGE_SERVICES, BRAND_INFO } from "@justshadi/shared";
import { getDirectoryProfiles, getSiteRuntimeData } from "@/lib/profile-service";
import { toGuestCard } from "@/lib/profile-cards";
import { SwipeDeck } from "@/components/SwipeDeck";
import { JsonLd } from "@/components/JsonLd";
import { HeroArchShowcase } from "@/components/HeroArchShowcase";
import { HeroTranslatedCopy } from "@/components/HeroTranslatedCopy";
import { ShowcaseBottomSection } from "@/components/ShowcaseBottomSection";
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
  SixMatrixRadarSeal,
  StepTriptychEmblem,
  VedicMandalaMedallion,
} from "@/components/BespokeSvgElements";
import { Bi } from "@/components/Bilingual";
import { HOME_EXTRA_DICT, SERVICE_NAME_HI } from "@/lib/i18n-extended";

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
    a: "Every photo is stripped of hidden GPS metadata, stored privately behind signed URLs, watermarked, and gated by member visibility settings. Others see only your first initial and surname; employers and phone numbers unlock only after consent.",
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

export const revalidate = 120;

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
  const [siteData, scoredProfiles] = await Promise.all([
    getSiteRuntimeData(),
    getDirectoryProfiles({ viewerUserId: null }),
  ]);
  const signedIn = false;
  const compactAll = scoredProfiles.map(toGuestCard);
  const compactBrides = compactAll.filter((p) => p.gender === "bride").slice(0, 6);
  const compactGrooms = compactAll.filter((p) => p.gender === "groom").slice(0, 6);
  // Interleave 6 showcase brides + 6 showcase grooms so HomePage stays lightweight & sub-1s
  const compactFeatured: typeof compactAll = [];
  for (let i = 0; i < Math.max(compactBrides.length, compactGrooms.length); i++) {
    if (compactGrooms[i]) compactFeatured.push(compactGrooms[i]!);
    if (compactBrides[i]) compactFeatured.push(compactBrides[i]!);
  }
  const brideSwipeDeck = compactAll.filter((p) => p.gender === "bride").slice(0, 12);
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
      <section className="relative overflow-hidden bg-ivory jali-dark pt-3 pb-6 sm:pt-4 sm:pb-7 lg:pt-4 lg:pb-8">
        <div aria-hidden="true" className="font-dev pointer-events-none select-none hidden xl:block absolute -right-6 top-6 text-[18rem] leading-none text-maroon/[0.035]">
          शुभ
        </div>
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-center">
            {/* Left Editorial Copy & Actions (EN SSR + instant HI toggle) */}
            <HeroTranslatedCopy />

            {/* Right Framed Editorial Portrait Composition */}
            <div className="lg:col-span-6 relative flex justify-center">
              <HeroArchShowcase />
            </div>
          </div>

          <div className="mt-6 sm:mt-7 lg:mt-8 relative z-20">
            <QuickHeroSearch />
          </div>
        </div>
      </section>

      {/* 2. ROYAL MARQUEE TICKER (WCAG 2.2.2 Pause Control) */}
      <MarqueeStrip items={MARQUEE_ITEMS} hiItems={HOME_EXTRA_DICT.hi.marquee} />

      {/* 3. QUIET ARCHITECTURAL PROOF LEDGER (Divide-X Hairline Columns) */}
      <section className="py-10 bg-ivory-deep border-b border-maroon/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-6">
          <ArchitecturalHairline />
          <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-maroon/12">
            {HOME_EXTRA_DICT.en.proofLedger.map((item, idx) => {
              const hiItem = HOME_EXTRA_DICT.hi.proofLedger[idx]!;
              return (
                <RevealInView key={item.title} delay={idx * 0.06} className={`py-3 lg:py-1 ${item.pad}`}>
                  <div className={`w-10 h-[3px] rounded-full bg-gradient-to-r ${item.bar} mb-2.5`} aria-hidden="true" />
                  <div className="font-serif text-3xl sm:text-4xl font-semibold text-maroon-deep tabular-nums">
                    <Bi en={item.title} hi={hiItem.title} />
                  </div>
                  <p className="text-[13.5px] font-medium text-ink-muted mt-1.5 leading-relaxed">
                    <Bi en={item.desc} hi={hiItem.desc} />
                  </p>
                </RevealInView>
              );
            })}
          </div>
        </div>
      </section>

      {/* 4. FEATURED CURATED PROFILES */}
      <section className="pt-10 pb-8 sm:pt-12 sm:pb-10 bg-ivory">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-8">
          <FeaturedProfilesSection profiles={compactFeatured} signedIn={signedIn} />
          <KalashCalligraphyDivider className="pt-1" />
        </div>
      </section>

      {/* 5. INTERACTIVE LEFT/RIGHT SWIPE & 6-MATRIX ENGINE */}
      <section className="py-10 lg:py-12 bg-ivory-deep jali-dark border-y border-maroon/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <RevealInView className="lg:col-span-5 space-y-4">
            <div className="flex items-start gap-3.5">
              <SixMatrixRadarSeal size={44} className="shrink-0 mt-0.5" />
              <h2 className="editorial-heading font-serif text-2xl sm:text-4xl font-semibold text-maroon-deep leading-tight">
                <Bi en={HOME_EXTRA_DICT.en.swipeIntro.headingBefore} hi={HOME_EXTRA_DICT.hi.swipeIntro.headingBefore} />{" "}
                <span className="whitespace-nowrap text-gold-dark italic">
                  <Bi en={HOME_EXTRA_DICT.en.swipeIntro.headingHighlight} hi={HOME_EXTRA_DICT.hi.swipeIntro.headingHighlight} />
                </span>{" "}
                <span className="text-gold-dark italic">
                  <Bi en={HOME_EXTRA_DICT.en.swipeIntro.headingEnd} hi={HOME_EXTRA_DICT.hi.swipeIntro.headingEnd} />
                </span>
              </h2>
            </div>
            <p className="editorial-prose text-[15px] text-ink-muted leading-relaxed">
              <Bi en={HOME_EXTRA_DICT.en.swipeIntro.subtitle} hi={HOME_EXTRA_DICT.hi.swipeIntro.subtitle} />
            </p>
            <ul className="space-y-3 text-sm text-ink">
              {HOME_EXTRA_DICT.en.swipeIntro.bullets.map(([title, sub], i) => {
                const [hiTitle, hiSub] = HOME_EXTRA_DICT.hi.swipeIntro.bullets[i]!;
                return (
                  <li key={title} className="flex items-start gap-2.5">
                    <DiamondLotusTick className="mt-1" />
                    <div>
                      <div className="font-semibold text-maroon-deep text-[14.5px]"><Bi en={title} hi={hiTitle} /></div>
                      <div className="text-[13.5px] text-ink-muted leading-relaxed"><Bi en={sub} hi={hiSub} /></div>
                    </div>
                  </li>
                );
              })}
            </ul>
            <div className="pt-1 flex flex-wrap gap-3">
              <MagnetWrapper strength={4}>
                <Link
                  href="/app/swipe"
                  className="btn-3d btn-shimmer active:scale-[0.98] min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-gradient-to-b from-maroon to-maroon-deep text-ivory text-sm font-semibold hover:brightness-110 transition-all"
                >
                  <Bi en={HOME_EXTRA_DICT.en.swipeIntro.ctaSwipe} hi={HOME_EXTRA_DICT.hi.swipeIntro.ctaSwipe} />
                </Link>
              </MagnetWrapper>
              <Link
                href="/compatibility-quiz"
                className="active:scale-[0.98] min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-cream border border-gold/45 text-maroon-deep text-sm font-semibold shadow-card hover:border-gold transition-all"
              >
                <Bi en={HOME_EXTRA_DICT.en.swipeIntro.ctaQuiz} hi={HOME_EXTRA_DICT.hi.swipeIntro.ctaQuiz} />
              </Link>
            </div>
          </RevealInView>

          <div className="lg:col-span-7">
            <SwipeDeck profiles={brideSwipeDeck} signedIn={signedIn} />
          </div>
        </div>
      </section>

      {/* 6. HOW JUSTSHADI WORKS — CLEAN EDITORIAL DIVIDE-X TRIPTYCH */}
      <section className="py-10 lg:py-12 bg-ivory">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-5">
          <div className="max-w-2xl">
            <h2 className="editorial-heading font-serif text-2xl sm:text-4xl font-semibold text-maroon-deep leading-tight">
              <Bi en={HOME_EXTRA_DICT.en.howItWorks.heading} hi={HOME_EXTRA_DICT.hi.howItWorks.heading} />
            </h2>
          </div>

          <ArchitecturalHairline className="hidden md:block" />

          <div data-fx-steps="true" className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {HOME_EXTRA_DICT.en.howItWorks.steps.map((step, idx) => {
              const hiStep = HOME_EXTRA_DICT.hi.howItWorks.steps[idx]!;
              return (
              <RevealInView
                key={step.num}
                delay={idx * 0.08}
                className="group"
              >
                <div
                  data-fx-step-idx={idx}
                  className="js-fx-step-card relative overflow-hidden h-full rounded-3xl bg-cream border border-gold/30 p-4 sm:p-5 shadow-card flex flex-col justify-between gap-4 transition-all duration-500"
                >
                  <div className={`absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r ${step.accent}`} aria-hidden="true" />
                  <div className="space-y-3 pt-1">
                    <div className="flex items-center justify-between gap-4">
                      <div className="font-serif text-3xl sm:text-4xl font-semibold text-gold-dark transition-colors leading-none tabular-nums">
                        {step.num}
                      </div>
                      <StepTriptychEmblem step={step.num} />
                    </div>
                    <div className="relative aspect-[16/9] w-full rounded-2xl overflow-hidden border border-gold/40 bg-ivory shadow-sm">
                      <Image
                        src={step.img}
                        alt={step.alt}
                        fill
                        sizes="(max-width: 768px) 92vw, 360px"
                        className="object-cover transition-transform duration-500 ease-out group-hover:scale-[1.02]"
                      />
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <h3 className="font-serif text-xl font-semibold text-maroon-deep">
                      <Bi en={step.title} hi={hiStep.title} />
                    </h3>
                    <p className="editorial-prose text-sm text-ink-muted leading-relaxed">
                      <Bi en={step.body} hi={hiStep.body} />
                    </p>
                  </div>
                </div>
              </RevealInView>
              );
            })}
          </div>
        </div>
      </section>

      {/* 7. FIND YOUR CIRCLE: GOTRA + 86 DIRECTORY TABS */}
      <section className="py-16 sm:py-20 bg-ivory-deep border-t border-maroon/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-8">
          <div>
            <h2 className="editorial-heading font-serif text-3xl sm:text-5xl font-semibold text-maroon-deep">
              <Bi en={HOME_EXTRA_DICT.en.circle.heading} hi={HOME_EXTRA_DICT.hi.circle.heading} />
            </h2>
            <p className="editorial-prose text-sm text-ink-muted mt-1.5 max-w-[64ch]">
              <Bi en={HOME_EXTRA_DICT.en.circle.subtitle} hi={HOME_EXTRA_DICT.hi.circle.subtitle} />
            </p>
          </div>
          <GotraInteractiveFinder />
        </div>
      </section>

      {/* 8. PRIVACY & PROCESS DARK STATEMENT BAND (SpotlightCard Glow) */}
      <section data-fx-dark="true" className="relative overflow-hidden py-16 sm:py-20 bg-maroon-deep jali text-ivory">
        <ScrollParallaxLayer
          offsetPx={18}
          rotateDeg={-10}
          className="pointer-events-none select-none hidden md:block absolute -bottom-24 -left-24 z-0"
        >
          <VedicMandalaMedallion tone="dark" className="w-80 h-80 opacity-[0.09]" animateSpin={false} />
        </ScrollParallaxLayer>
        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="flex items-center gap-3">
              <BlueShieldHeritageBadge size={28} />
              <h2 className="editorial-heading font-serif text-3xl sm:text-5xl font-semibold text-white">
                <Bi en={HOME_EXTRA_DICT.en.privacySection.heading} hi={HOME_EXTRA_DICT.hi.privacySection.heading} />
              </h2>
            </div>
            <Link href="/safety" className="text-xs font-bold text-gold-soft underline">
              <Bi en={HOME_EXTRA_DICT.en.privacySection.safetyLink} hi={HOME_EXTRA_DICT.hi.privacySection.safetyLink} />
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 mt-9">
            {HOME_EXTRA_DICT.en.privacySection.cards.map(([kind, title, body], idx) => {
              const [, hiTitle, hiBody] = HOME_EXTRA_DICT.hi.privacySection.cards[idx]!;
              return (
              <SpotlightCard
                key={title}
                delay={idx * 0.06}
                spotlightColor="rgba(231, 201, 131, 0.16)"
                className="group p-6 rounded-3xl bg-white/5 border border-gold/30 hover:border-gold/65"
              >
                <div className="space-y-3">
                  <div className="flex items-center gap-2.5">
                    <PrivacyPillarGlyph kind={kind} />
                    <h3 className="font-serif text-xl font-semibold text-gold-soft leading-tight">
                      <Bi en={title} hi={hiTitle} />
                    </h3>
                  </div>
                  <p className="text-sm text-ivory/95 leading-relaxed">
                    <Bi en={body} hi={hiBody} />
                  </p>
                </div>
              </SpotlightCard>
              );
            })}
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
                src="/images/vedic-kundli-brass.webp"
                alt="Traditional brass Vedic astrolabe, handmade parchment horoscope scroll, and diya"
                fill
                sizes="(max-width: 1024px) 92vw, 480px"
                className="object-cover"
              />
            </div>
            <div className="relative z-10 lg:col-span-7 space-y-4">
              <div className="inline-flex items-center gap-2.5 text-xs font-bold uppercase tracking-widest text-gold-dark">
                <NakshatraAstrolabeEmblem size={24} />
                <span>
                  <Bi
                    en={`${HOME_EXTRA_DICT.en.toolsSection.deskBadgePrefix} ${BRAND_INFO.foundedYear}`}
                    hi={`${HOME_EXTRA_DICT.hi.toolsSection.deskBadgePrefix} ${BRAND_INFO.foundedYear}`}
                  />
                </span>
              </div>
              <h2 className="editorial-heading font-serif text-3xl sm:text-4xl font-semibold text-maroon-deep leading-[1.35] sm:leading-[1.35]">
                <Bi en={HOME_EXTRA_DICT.en.toolsSection.headingBefore} hi={HOME_EXTRA_DICT.hi.toolsSection.headingBefore} />{" "}
                <span className="italic text-gold-dark">
                  <Bi
                    en={<>English &amp; <span className="font-dev not-italic">हिंदी</span>.</>}
                    hi={<span className="font-dev not-italic">हिंदी और English में।</span>}
                  />
                </span>
              </h2>
              <p className="editorial-prose text-[15px] sm:text-base text-ink-muted leading-relaxed">
                <Bi
                  en={
                    <>
                      Guided by <strong className="font-semibold text-maroon-deep">{BRAND_INFO.advisorName}</strong> at our Rohini centre. Run 36-Guna Ashtakoot checks, generate Janam Kundlis, build printable PDF marriage biodatas, and plan wedding budgets free.
                    </>
                  }
                  hi={
                    <>
                      रोहिणी केंद्र पर <strong className="font-semibold text-maroon-deep">{BRAND_INFO.advisorName}</strong> के मार्गदर्शन में निर्मित। 36-गुण अष्टकूट मिलान, जन्म कुंडली PDF, पारिवारिक बायोडाटा और विवाह बजट निःशुल्क उपयोग करें।
                    </>
                  }
                />
              </p>
              <div className="flex flex-wrap gap-3 pt-1">
                <Link
                  href="/kundli-matching"
                  className="btn-3d btn-shimmer active:scale-[0.98] min-h-[44px] px-5 py-2.5 rounded-full bg-gradient-to-b from-maroon to-maroon-deep text-ivory text-[13px] font-bold inline-flex items-center transition-all"
                >
                  <Bi en={HOME_EXTRA_DICT.en.toolsSection.ctaKundli} hi={HOME_EXTRA_DICT.hi.toolsSection.ctaKundli} />
                </Link>
                <Link
                  href="/pandit-ji"
                  className="active:scale-[0.98] min-h-[44px] px-5 py-2.5 rounded-full bg-ivory border border-gold/45 text-maroon-deep text-[13px] font-bold inline-flex items-center shadow-sm hover:border-gold transition-all"
                >
                  <Bi en={HOME_EXTRA_DICT.en.toolsSection.ctaPandit} hi={HOME_EXTRA_DICT.hi.toolsSection.ctaPandit} />
                </Link>
              </div>
            </div>
          </RevealInView>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {HOME_EXTRA_DICT.en.toolsSection.cards.map(([toolKey, title, desc, href, pillCls, pillLabel, barGrad], idx) => {
              const [, hiTitle, hiDesc, , , hiPillLabel] = HOME_EXTRA_DICT.hi.toolsSection.cards[idx]!;
              return (
              <SpotlightCard
                key={href}
                delay={idx * 0.05}
                className="group relative overflow-hidden rounded-3xl bg-cream border border-gold/25 hover:border-gold shadow-card"
              >
                <div className={`h-[3px] w-full bg-gradient-to-r ${barGrad}`} aria-hidden="true" />
                <Link href={href} className="p-6 h-full flex flex-col justify-between gap-4 block">
                  <div>
                    <div className="flex items-center justify-between gap-3 mb-3">
                      <FreeToolMedallionIcon tool={toolKey} />
                      <span className={`inline-block px-2.5 py-0.5 rounded-full border text-[11px] font-bold uppercase tracking-wider ${pillCls}`}>
                        <Bi en={pillLabel} hi={hiPillLabel} />
                      </span>
                    </div>
                    <h3 className="font-serif text-xl font-semibold text-maroon-deep"><Bi en={title} hi={hiTitle} /></h3>
                    <p className="text-[13.5px] sm:text-sm text-ink-muted mt-1.5 leading-relaxed"><Bi en={desc} hi={hiDesc} /></p>
                  </div>
                  <span className="inline-flex items-center gap-1.5 text-[13px] font-bold text-maroon-deep">
                    <span><Bi en={HOME_EXTRA_DICT.en.toolsSection.openTool} hi={HOME_EXTRA_DICT.hi.toolsSection.openTool} /></span>
                    <span className="text-saffron transition-transform duration-200 group-hover:translate-x-1">→</span>
                  </span>
                </Link>
              </SpotlightCard>
              );
            })}
          </div>
        </div>
      </section>

      {/* 10. CONCIERGE FAMILY LIFESTYLE + MEMBERSHIP MATRIX */}
      <section className="pt-14 pb-10 sm:pt-16 sm:pb-12 bg-ivory-deep border-t border-maroon/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-12">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
            <div className="lg:col-span-5 flex flex-col justify-between gap-4">
              <div className="space-y-4">
                <h2 className="editorial-heading font-serif text-3xl sm:text-4xl font-semibold text-maroon-deep leading-tight">
                  <Bi en={HOME_EXTRA_DICT.en.conciergeSection.heading} hi={HOME_EXTRA_DICT.hi.conciergeSection.heading} />
                </h2>
                <div className="relative aspect-[4/3] rounded-3xl overflow-hidden border border-gold/40 shadow-card">
                  <Image
                    src="/images/concierge-family.webp"
                    alt="Warm Indian family discussing matches over tea in a sunlit living room"
                    fill
                    sizes="(max-width: 1024px) 92vw, 480px"
                    className="object-cover"
                  />
                </div>
              </div>
              <div className="p-4 rounded-2xl bg-maroon-deep text-ivory flex items-center gap-3.5 text-xs">
                <Smartphone className="w-8 h-8 text-gold-soft shrink-0" />
                <div>
                  <div className="font-bold text-gold-soft"><Bi en={HOME_EXTRA_DICT.en.conciergeSection.appTitle} hi={HOME_EXTRA_DICT.hi.conciergeSection.appTitle} /></div>
                  <div className="text-ivory/80"><Bi en={HOME_EXTRA_DICT.en.conciergeSection.appDesc} hi={HOME_EXTRA_DICT.hi.conciergeSection.appDesc} /></div>
                </div>
              </div>
            </div>

            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {servicesList.slice(0, 8).map((svc, idx) => {
                const hiSvc = SERVICE_NAME_HI[svc.slug];
                return (
                <SpotlightCard
                  key={svc.slug}
                  delay={idx * 0.04}
                  className="group rounded-2xl bg-cream border border-maroon/10 hover:border-gold shadow-sm"
                >
                  <Link href={`/services/${svc.slug}`} className="p-5 h-full flex flex-col justify-between gap-2 block">
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span className="font-serif font-semibold text-xl text-maroon-deep">
                          <Bi en={svc.name} hi={hiSvc?.name ?? svc.name} />
                        </span>
                        <span className="text-[11px] font-bold text-gold-dark shrink-0">{svc.priceLabel}</span>
                      </div>
                      <p className="text-[13.5px] text-ink-muted leading-relaxed">
                        <Bi en={svc.tagline} hi={hiSvc?.tagline ?? svc.tagline} />
                      </p>
                    </div>
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-maroon-deep">
                      <span><Bi en={HOME_EXTRA_DICT.en.conciergeSection.viewDeliverables} hi={HOME_EXTRA_DICT.hi.conciergeSection.viewDeliverables} /></span>
                      <span className="text-saffron transition-transform duration-200 group-hover:translate-x-1">→</span>
                    </span>
                  </Link>
                </SpotlightCard>
                );
              })}
            </div>
          </div>

          {/* Highlighted 4-Tier Membership Matrix (live-synced with Studio billing config) */}
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
              <div className="flex items-center gap-3">
                <MangalKalashEmblem size={28} animateDraw={false} className="shrink-0" />
                <div>
                  <h2 className="editorial-heading font-serif text-3xl sm:text-4xl font-semibold text-maroon-deep">
                    <Bi en={HOME_EXTRA_DICT.en.conciergeSection.plansHeading} hi={HOME_EXTRA_DICT.hi.conciergeSection.plansHeading} />
                  </h2>
                  {siteData.pricingMode === "FREE_PROMO" && (
                    <p className="text-xs text-ink-muted mt-0.5">
                      <Bi en={HOME_EXTRA_DICT.en.conciergeSection.promoNote} hi={HOME_EXTRA_DICT.hi.conciergeSection.promoNote} />
                    </p>
                  )}
                </div>
              </div>
              <Link href="/membership" className="text-xs font-bold text-maroon-deep underline decoration-gold shrink-0">
                <Bi en={HOME_EXTRA_DICT.en.conciergeSection.comparePlansLink} hi={HOME_EXTRA_DICT.hi.conciergeSection.comparePlansLink} />
              </Link>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {siteData.plans.map((plan, idx) => {
                const isPopular = plan.code === "GOLD";
                const isFree = plan.monthlyInr === 0;
                return (
                  <RevealInView key={plan.code} delay={idx * 0.06} className="h-full">
                    <TiltedCard maxTilt={3} className="h-full">
                      <div
                        data-interactive-card="true"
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
                              <span className="px-2.5 py-0.5 rounded-full bg-gold text-maroon-deep text-[11px] font-extrabold">
                                <Bi en={HOME_EXTRA_DICT.en.conciergeSection.popularBadge} hi={HOME_EXTRA_DICT.hi.conciergeSection.popularBadge} />
                              </span>
                            )}
                          </div>
                          <div className={`font-serif text-3xl font-semibold mt-2 tabular-nums ${isPopular ? "text-white" : "text-maroon-deep"}`}>
                            ₹{plan.monthlyInr.toLocaleString("en-IN")}
                            <span className="text-xs font-sans font-normal opacity-75">
                              <Bi en={HOME_EXTRA_DICT.en.conciergeSection.perMonth} hi={HOME_EXTRA_DICT.hi.conciergeSection.perMonth} />
                            </span>
                          </div>
                          <ul className={`mt-4 space-y-2 text-[13px] ${isPopular ? "text-ivory/95" : "text-ink-muted"}`}>
                            {plan.features.map((f) => (
                              <li key={f} className="flex items-start gap-2">
                                <DiamondLotusTick /> <span>{f}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                        <Link
                          href={`/app/upgrade?plan=${plan.code.toLowerCase()}`}
                          className={`btn-3d active:scale-[0.98] min-h-[44px] w-full py-2.5 rounded-xl text-center text-[13px] font-bold flex items-center justify-center transition-all ${
                            isPopular
                              ? "btn-shimmer bg-gold text-maroon-deep hover:bg-gold-soft"
                              : isFree
                                ? "border border-gold/45 bg-ivory text-maroon-deep hover:border-gold hover:bg-ivory-deep"
                                : "btn-shimmer bg-gradient-to-b from-maroon to-maroon-deep text-ivory hover:brightness-110"
                          }`}
                        >
                          {isFree ? (
                            <>
                              <span data-member-only><Bi en={HOME_EXTRA_DICT.en.conciergeSection.ctaFreeMember} hi={HOME_EXTRA_DICT.hi.conciergeSection.ctaFreeMember} /></span>
                              <span data-guest-only><Bi en={HOME_EXTRA_DICT.en.conciergeSection.ctaFreeGuest} hi={HOME_EXTRA_DICT.hi.conciergeSection.ctaFreeGuest} /></span>
                            </>
                          ) : (
                            <Bi
                              en={`${HOME_EXTRA_DICT.en.conciergeSection.ctaSelectPrefix} ${plan.name} →`}
                              hi={`${HOME_EXTRA_DICT.hi.conciergeSection.ctaSelectPrefix} ${plan.name} →`}
                            />
                          )}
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

      {/* 11. BLESSED UNIONS & COUPLE STORIES VISUAL SHOWCASE (Default Haveli Image or Admin Auto-Compressed Video) */}
      <ShowcaseBottomSection showcaseMedia={siteData.deskConfig?.showcaseMedia} signedIn={signedIn} />

      {/* 12. FAQ SECTION */}
      <section className="py-8 sm:py-10 bg-ivory-deep border-t border-maroon/10">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 space-y-4">
          <div className="text-center space-y-1">
            <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-gold-dark">
              <MangalKalashEmblem size={20} />
              <span><Bi en={HOME_EXTRA_DICT.en.faqSection.kicker} hi={HOME_EXTRA_DICT.hi.faqSection.kicker} /></span>
            </div>
            <h2 className="editorial-heading font-serif text-2xl sm:text-4xl font-semibold text-maroon-deep">
              <Bi en={HOME_EXTRA_DICT.en.faqSection.heading} hi={HOME_EXTRA_DICT.hi.faqSection.heading} />
            </h2>
          </div>
          <FaqAccordion faqs={liveFaqs} hiFaqs={siteData.faqs.length === 0 ? HOME_EXTRA_DICT.hi.faqSection.faqs : undefined} />
        </div>
      </section>
    </div>
  );
}
