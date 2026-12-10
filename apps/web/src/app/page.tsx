import React from "react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Lock, Users, CheckCircle2, Smartphone, Star, ArrowRight } from "lucide-react";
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
  HeroAnimatedEntrance,
  TiltedCard,
  MagnetWrapper,
  CountUpMetric,
  SpotlightCard,
  RevealInView,
  MarqueeStrip,
  ScrollParallaxLayer,
} from "@/components/ReactBitsMotion";
import {
  BlueShieldHeritageBadge,
  KalashCalligraphyDivider,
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
      {/* 1. ARCHITECTURAL HERO ENGINEERED TO FIT ABOVE THE FOLD ALONGSIDE SEARCH BAR */}
      <section className="relative overflow-hidden bg-ivory jali-dark pt-4 pb-6 sm:pt-6 sm:pb-8 lg:pt-6 lg:pb-8">
        <ScrollParallaxLayer
          offsetPx={14}
          rotateDeg={8}
          className="pointer-events-none select-none hidden lg:block absolute -top-20 right-[3%] z-0"
        >
          <VedicMandalaMedallion className="w-[460px] h-[460px] opacity-[0.11]" animateSpin={false} />
        </ScrollParallaxLayer>
        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-center">
            {/* Left Copy & Primary Actions */}
            <div className="lg:col-span-7 space-y-3.5 sm:space-y-4 relative z-10">
              <HeroAnimatedEntrance delay={0}>
                <div className="inline-flex items-center gap-2.5 text-xs font-semibold tracking-wider text-maroon-deep">
                  <span className="font-dev text-gold-dark font-bold">शुभ विवाह</span>
                  <span aria-hidden="true" className="text-gold">·</span>
                  <span className="uppercase tracking-[0.2em] text-ink-muted">Est. {BRAND_INFO.foundedYear} · Rohini, New Delhi</span>
                </div>
              </HeroAnimatedEntrance>

              <HeroAnimatedEntrance delay={0.05}>
                <h1 className="editorial-heading font-serif text-[2.25rem] sm:text-5xl xl:text-[3.6rem] font-semibold text-maroon-deep leading-[1.04] tracking-tight">
                  Where family heritage meets{" "}
                  <em className="italic font-medium text-gold-dark">verified certainty.</em>
                </h1>
              </HeroAnimatedEntrance>

              <HeroAnimatedEntrance delay={0.1}>
                <p className="editorial-prose text-sm sm:text-base text-ink-muted max-w-[56ch] leading-relaxed">
                  India&apos;s family-first matrimony house with Blue-Shield ID verified profiles, bilingual{" "}
                  <strong className="font-semibold text-maroon-deep">36-Guna Kundlis</strong>, Own &amp; Maternal Gotra exclusion, and progressive privacy safeguards.
                </p>
              </HeroAnimatedEntrance>

              <HeroAnimatedEntrance delay={0.14}>
                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <MagnetWrapper strength={5}>
                    <Link
                      href="/register"
                      className="btn-shimmer min-h-[44px] px-6 py-2.5 rounded-full bg-maroon-deep text-ivory font-semibold text-sm inline-flex items-center gap-2 hover:bg-maroon transition-all shadow-lift"
                    >
                      <span>Register Free in 45s</span>
                      <ArrowRight className="w-4 h-4 text-gold-soft" />
                    </Link>
                  </MagnetWrapper>
                  <Link
                    href="/app/swipe"
                    className="min-h-[44px] px-5 py-2.5 rounded-full bg-cream border border-maroon/25 text-maroon-deep font-semibold text-sm inline-flex items-center gap-2 hover:border-gold transition-colors"
                  >
                    <span>Try Swipe Deck</span>
                  </Link>
                </div>
              </HeroAnimatedEntrance>

              <HeroAnimatedEntrance delay={0.18}>
                <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-2 border-t border-maroon/10 text-xs font-medium text-ink-muted">
                  <span className="inline-flex items-center gap-1.5">
                    <BlueShieldHeritageBadge size={16} />
                    <span>ID &amp; OTP verified</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Lock className="w-3.5 h-3.5 text-gold-dark shrink-0" />
                    <span>Watermarked portraits</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5 text-gold-dark shrink-0" />
                    <span>Parent co-login</span>
                  </span>
                </div>
              </HeroAnimatedEntrance>
            </div>

            {/* Right Clean Uncluttered Mandap Arch Portrait (Height calibrated to leave QuickHeroSearch in landing viewport) */}
            <div className="lg:col-span-5 flex justify-center lg:justify-end relative z-10">
              <TiltedCard maxTilt={3.5} className="w-full max-w-[230px] sm:max-w-[250px] xl:max-w-[280px]">
                <HeroAnimatedEntrance delay={0.08}>
                  <figure className="relative">
                    <div className="arch relative aspect-[5/5.8] overflow-hidden border-[3px] border-gold/60 shadow-lift bg-ivory-deep ring-1 ring-gold/25 ring-offset-2 ring-offset-ivory">
                      <Image
                        src="/images/hero-mandap.jpg"
                        alt="Indian bride and groom smiling beneath a sunlit floral mandap arch"
                        fill
                        priority
                        sizes="(max-width: 768px) 240px, 285px"
                        className="object-cover object-top"
                      />
                    </div>
                    <figcaption className="mt-2 flex items-center justify-between text-[11px] text-ink-muted px-1">
                      <span className="font-dev text-maroon-deep font-semibold">सा वरदा · सः पत्नी</span>
                      <span>Verified Family House</span>
                    </figcaption>
                  </figure>
                </HeroAnimatedEntrance>
              </TiltedCard>
            </div>
          </div>

          {/* Grounded Horizontal Search Dock — Sits completely INSIDE 1280x720 & 1366x768 Landing Viewport */}
          <HeroAnimatedEntrance delay={0.2} className="mt-4 lg:mt-5 relative z-20">
            <QuickHeroSearch />
          </HeroAnimatedEntrance>
        </div>
      </section>

      {/* 2. ROYAL MARQUEE TICKER (WCAG 2.2.2 Pause Control) */}
      <MarqueeStrip items={MARQUEE_ITEMS} />

      {/* 3. QUIET ARCHITECTURAL PROOF LEDGER (Divide-X Hairline Columns + CountUp) */}
      <section className="py-10 bg-ivory-deep border-b border-maroon/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-maroon/12">
          <div className="py-3 lg:py-1 lg:pr-6">
            <div className="font-serif text-3xl sm:text-4xl font-semibold text-maroon-deep">
              <CountUpMetric target={20} suffix="+ Years" />
            </div>
            <p className="text-xs text-ink-muted mt-1 leading-relaxed">
              Est. 2005 · Bhagyodya Matrimonial &amp; Astrology Centre, Rohini
            </p>
          </div>
          <div className="py-3 lg:py-1 lg:px-6">
            <div className="font-serif text-3xl sm:text-4xl font-semibold text-maroon-deep">
              <CountUpMetric target={86} suffix=" Portals" />
            </div>
            <p className="text-xs text-ink-muted mt-1 leading-relaxed">
              Indexed communities, NCR cities, professions &amp; NRI corridors
            </p>
          </div>
          <div className="py-3 lg:py-1 lg:px-6">
            <div className="font-serif text-3xl sm:text-4xl font-semibold text-maroon-deep">
              <CountUpMetric target={6} suffix="-Matrix Fit" />
            </div>
            <p className="text-xs text-ink-muted mt-1 leading-relaxed">
              Culture, Physical, Geo, Career, Lifestyle &amp; 36-Guna Astro
            </p>
          </div>
          <div className="py-3 lg:py-1 lg:pl-6">
            <div className="font-serif text-3xl sm:text-4xl font-semibold text-maroon-deep">
              Zero Exposure
            </div>
            <p className="text-xs text-ink-muted mt-1 leading-relaxed">
              Watermarked portraits &amp; family-gated employer/contact data
            </p>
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
            <span className="text-xs font-bold uppercase tracking-widest text-gold-dark">Swipe &amp; Match Engine</span>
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
                  <CheckCircle2 className="w-5 h-5 text-gold-dark shrink-0 mt-0.5" />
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
                  className="btn-shimmer min-h-[46px] inline-flex items-center gap-2 px-6 py-3 rounded-full bg-maroon-deep text-ivory text-sm font-semibold hover:bg-maroon transition-colors"
                >
                  Launch Full Swipe Deck →
                </Link>
              </MagnetWrapper>
              <Link
                href="/compatibility-quiz"
                className="min-h-[46px] inline-flex items-center gap-2 px-5 py-3 rounded-full bg-cream border border-maroon/20 text-maroon-deep text-sm font-semibold hover:border-gold"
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

          <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-maroon/12 border-y border-maroon/12">
            {[
              {
                num: "01",
                title: "Register in 45 Seconds",
                body: "Start with 7 core details instead of an exhausting 50-field form. Deeper details open only when you use Kundli, Gotra, or verified chat.",
              },
              {
                num: "02",
                title: "Verify & Filter Automatically",
                body: "Confirm your mobile via OTP and encrypted ID. Set Own/Maternal Gotra rules, physical preferences, and diet boundaries in one step.",
              },
              {
                num: "03",
                title: "Match, Co-Manage & Meet",
                body: "Swipe or filter across 6 matrices, inspect 36-Guna Ashtakoot scores in Hindi or English, and involve parents cleanly via Family Mode.",
              },
            ].map((step, idx) => (
              <RevealInView
                key={step.num}
                delay={idx * 0.08}
                className="py-7 md:py-9 md:px-8 first:md:pl-0 last:md:pr-0 flex flex-col justify-between gap-4"
              >
                <div className="font-serif text-5xl font-semibold text-gold/75 leading-none tabular-nums">{step.num}</div>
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
            {[
              ["45-Second Stage-0", "Only 7 basics upfront. Photos, height & horoscope open smoothly in context."],
              ["Blue-Shield Review", "OTP verification paired with encrypted government ID checks at our Rohini desk."],
              ["Signed Watermarks", "EXIF GPS stripped automatically; portraits never sit on public open endpoints."],
              ["Family Mode Access", "Dedicated guardian co-login so families review, shortlist & decide safely together."],
            ].map(([title, body]) => (
              <SpotlightCard
                key={title}
                spotlightColor="rgba(231, 201, 131, 0.16)"
                className="p-6 rounded-3xl bg-white/5 border border-gold/30"
              >
                <div className="space-y-2.5">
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
              <span className="text-xs font-bold uppercase tracking-widest text-gold-dark">
                Bilingual Vedic Desk · Since {BRAND_INFO.foundedYear}
              </span>
              <h2 className="editorial-heading font-serif text-3xl sm:text-4xl font-semibold text-maroon-deep">
                Kundli &amp; family planning tools built in <span className="italic text-gold-dark">English &amp; हिंदी.</span>
              </h2>
              <p className="editorial-prose text-sm sm:text-base text-ink-muted leading-relaxed">
                Guided by <strong className="font-semibold text-maroon-deep">{BRAND_INFO.advisorName}</strong> at our Rohini centre. Run 36-Guna Ashtakoot checks, generate Janam Kundlis, build printable PDF marriage biodatas, and plan wedding budgets free.
              </p>
              <div className="flex flex-wrap gap-3 pt-1">
                <Link
                  href="/kundli-matching"
                  className="btn-shimmer min-h-[44px] px-5 py-2.5 rounded-full bg-maroon-deep text-ivory text-xs font-bold inline-flex items-center"
                >
                  Launch 36-Guna Matcher →
                </Link>
                <Link
                  href="/pandit-ji"
                  className="min-h-[44px] px-5 py-2.5 rounded-full border border-maroon/25 text-maroon-deep text-xs font-bold inline-flex items-center hover:border-gold"
                >
                  Book Pandit Ji Consultation
                </Link>
              </div>
            </div>
          </RevealInView>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {[
              ["36-Guna Kundli Matcher", "English + Hindi · Birth Details & Name modes + complete 8-Koota & Manglik score.", "/kundli-matching"],
              ["Free Janam Kundli", "Instant personal Rashi, Nakshatra Pada, Lagna & Mars house analysis for any Indian city.", "/free-kundli"],
              ["Manglik Dosha Checker", "Interactive Kuja placement calculator with classical Vedic cancellations explained clearly.", "/manglik-dosha"],
              ["Marriage Biodata Maker", "Live royal letterhead studio downloadable as crisp A4 PDF or shared with families.", "/biodata-maker"],
              ["Match DNA Quiz (6 Qs)", "Discover your 6-pillar relationship archetype and calibrate Matrix 6 ranking.", "/compatibility-quiz"],
              ["Wedding Budget Planner", "Interactive guest & allocation sliders with printable category breakdown.", "/wedding-budget"],
            ].map(([title, desc, href]) => (
              <SpotlightCard
                key={href!}
                className="rounded-3xl bg-cream border border-maroon/12 hover:border-gold shadow-card transition-colors"
              >
                <Link href={href!} className="p-6 h-full flex flex-col justify-between gap-4 block">
                  <div>
                    <span className="inline-block px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-[10px] font-bold uppercase tracking-wider mb-2.5">
                      Free Tool
                    </span>
                    <h3 className="font-serif text-xl font-semibold text-maroon-deep">{title}</h3>
                    <p className="text-xs sm:text-sm text-ink-muted mt-1.5 leading-relaxed">{desc}</p>
                  </div>
                  <span className="text-xs font-bold text-maroon-deep">Open Tool →</span>
                </Link>
              </SpotlightCard>
            ))}
          </div>
        </div>
      </section>

      {/* 10. CONCIERGE FAMILY LIFESTYLE + MEMBERSHIP MATRIX */}
      <section className="py-16 sm:py-20 bg-ivory-deep border-t border-maroon/10">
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
              {servicesList.slice(0, 8).map((svc) => (
                <SpotlightCard
                  key={svc.slug}
                  className="rounded-2xl bg-cream border border-maroon/10 hover:border-gold transition-colors shadow-sm"
                >
                  <Link href={`/services/${svc.slug}`} className="p-5 h-full flex flex-col justify-between gap-2 block">
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span className="font-serif font-semibold text-xl text-maroon-deep">{svc.name}</span>
                        <span className="text-[11px] font-bold text-gold-dark shrink-0">{svc.priceLabel}</span>
                      </div>
                      <p className="text-xs text-ink-muted leading-relaxed">{svc.tagline}</p>
                    </div>
                    <span className="text-[11px] font-bold text-maroon-deep">View Deliverables →</span>
                  </Link>
                </SpotlightCard>
              ))}
            </div>
          </div>

          {/* Highlighted 4-Tier Membership Matrix */}
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
              <div>
                <span className="text-xs font-bold uppercase tracking-widest text-gold-dark">Membership Plans</span>
                <h2 className="editorial-heading font-serif text-3xl sm:text-4xl font-semibold text-maroon-deep mt-1">
                  Transparent digital plans with zero hidden fees
                </h2>
              </div>
              <Link href="/membership" className="text-xs font-bold text-maroon-deep underline decoration-gold">
                Compare Full Plan Matrix &amp; Annual Discounts →
              </Link>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {MEMBERSHIP_PLANS.map((plan) => {
                const isPopular = plan.code === "GOLD";
                return (
                  <TiltedCard key={plan.code} maxTilt={3} className="h-full">
                    <div
                      className={`h-full rounded-3xl p-6 border flex flex-col justify-between gap-5 shadow-card ${
                        isPopular
                          ? "bg-maroon-deep text-ivory border-gold shadow-lift"
                          : "bg-cream text-ink border-maroon/12"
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
                              <Star className="w-3.5 h-3.5 text-gold shrink-0 mt-0.5" /> <span>{f}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                      <Link
                        href={`/app/upgrade?plan=${plan.code.toLowerCase()}`}
                        className={`btn-shimmer min-h-[44px] w-full py-2.5 rounded-xl text-center text-xs font-bold flex items-center justify-center transition-colors ${
                          isPopular
                            ? "bg-gold text-maroon-deep hover:bg-gold-soft"
                            : "bg-maroon-deep text-ivory hover:bg-maroon"
                        }`}
                      >
                        {plan.monthlyInr === 0 ? "Join Free" : `Choose ${plan.name}`}
                      </Link>
                    </div>
                  </TiltedCard>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* 11. FAQ SECTION */}
      <section className="py-14 sm:py-20 bg-ivory">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 space-y-7">
          <KalashCalligraphyDivider className="pb-2" />
          <div className="text-center">
            <span className="text-xs font-bold uppercase tracking-widest text-gold-dark">Questions Answered</span>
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
