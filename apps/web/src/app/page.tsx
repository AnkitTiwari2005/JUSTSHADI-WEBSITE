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
                bar: "from-vermilion to-gold",
                pad: "lg:pr-6",
              },
              {
                title: "86 Portals",
                desc: "Indexed communities, NCR cities, professions & NRI corridors",
                bar: "from-saffron to-gold",
                pad: "lg:px-6",
              },
              {
                title: "6-Matrix Fit",
                desc: "Culture, Physical, Geo, Career, Lifestyle & 36-Guna Astro",
                bar: "from-peacock to-gold",
                pad: "lg:px-6",
              },
              {
                title: "Zero Exposure",
                desc: "Watermarked portraits & family-gated employer/contact data",
                bar: "from-maroon to-gold",
                pad: "lg:pl-6",
              },
            ].map((item, idx) => (
              <RevealInView key={item.title} delay={idx * 0.06} className={`py-3 lg:py-1 ${item.pad}`}>
                <div className={`w-10 h-[3px] rounded-full bg-gradient-to-r ${item.bar} mb-2.5`} aria-hidden="true" />
                <div className="font-serif text-3xl sm:text-4xl font-semibold text-maroon-deep tabular-nums">
                  {item.title}
                </div>
                <p className="text-[13.5px] font-medium text-ink-muted mt-1.5 leading-relaxed">{item.desc}</p>
              </RevealInView>
            ))}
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
                Swipe right on <span className="whitespace-nowrap text-gold-dark italic">6-Matrix</span>{" "}
                <span className="text-gold-dark italic">certainty.</span>
              </h2>
            </div>
            <p className="editorial-prose text-[15px] text-ink-muted leading-relaxed">
              Fast gesture-driven discovery backed by a 100-point compatibility scorer built for Indian families.
            </p>
            <ul className="space-y-3 text-sm text-ink">
              {[
                ["Cultural & Gotra Gate", "Enforces 18+/21+ legal age, Marital & Own/Maternal Gotra rules"],
                ["Physical, Geo & Career", "Bidirectional Height, Weight, Blood Group, NCR clustering & Relocation"],
                ["Lifestyle, Kundli & DNA", "Diet strictness, Family Values, 36-Guna score & Undo Swipe learning"],
              ].map(([title, sub]) => (
                <li key={title} className="flex items-start gap-2.5">
                  <DiamondLotusTick className="mt-1" />
                  <div>
                    <div className="font-semibold text-maroon-deep text-[14.5px]">{title}</div>
                    <div className="text-[13.5px] text-ink-muted leading-relaxed">{sub}</div>
                  </div>
                </li>
              ))}
            </ul>
            <div className="pt-1 flex flex-wrap gap-3">
              <MagnetWrapper strength={4}>
                <Link
                  href="/app/swipe"
                  className="btn-3d btn-shimmer active:scale-[0.98] min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-gradient-to-b from-maroon to-maroon-deep text-ivory text-sm font-semibold hover:brightness-110 transition-all"
                >
                  Launch Full Swipe Deck →
                </Link>
              </MagnetWrapper>
              <Link
                href="/compatibility-quiz"
                className="active:scale-[0.98] min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-cream border border-gold/45 text-maroon-deep text-sm font-semibold shadow-card hover:border-gold transition-all"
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
      <section className="py-10 lg:py-12 bg-ivory">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-5">
          <div className="max-w-2xl">
            <h2 className="editorial-heading font-serif text-2xl sm:text-4xl font-semibold text-maroon-deep leading-tight">
              How It Works: from first greeting to shubh&nbsp;vivah.
            </h2>
          </div>

          <ArchitecturalHairline className="hidden md:block" />

          <div data-fx-steps="true" className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {[
              {
                num: "01" as const,
                title: "Register in 45 Seconds",
                accent: "from-vermilion via-saffron to-gold",
                img: "/images/step-01-graphic.webp",
                alt: "Heirloom cream marriage ledger with burgundy fountain pen and antique gold chronometer on warm ivory",
                body: "Start with 7 core details instead of an exhausting 50-field form. Deeper details open only when you use Kundli, Gotra, or verified chat.",
              },
              {
                num: "02" as const,
                title: "Verify & Filter Automatically",
                accent: "from-peacock via-gold to-peacock",
                img: "/images/step-02-graphic.webp",
                alt: "Faceted royal sapphire-blue Blue-Shield crest beside interlocking matte gold Gotra rings on warm ivory",
                body: "Confirm your mobile via OTP and encrypted ID. Set Own/Maternal Gotra rules, physical preferences, and diet boundaries in one step.",
              },
              {
                num: "03" as const,
                title: "Match, Co-Manage & Meet",
                accent: "from-gold via-vermilion to-gold",
                img: "/images/step-03-graphic.webp",
                alt: "North-Indian geometric Kundli chart plaque beside sculpted gold wedding bands and carved jali arch on warm ivory",
                body: "Swipe or filter across 6 matrices, inspect 36-Guna Ashtakoot scores in Hindi or English, and involve parents cleanly via Family Mode.",
              },
            ].map((step, idx) => (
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
                    <h3 className="font-serif text-xl font-semibold text-maroon-deep">{step.title}</h3>
                    <p className="editorial-prose text-sm text-ink-muted leading-relaxed">{step.body}</p>
                  </div>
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
            <h2 className="editorial-heading font-serif text-3xl sm:text-5xl font-semibold text-maroon-deep">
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
                Privacy is our core standard.
              </h2>
            </div>
            <Link href="/safety" className="text-xs font-bold text-gold-soft underline">
              Safety &amp; DPDP Architecture →
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 mt-9">
            {(
              [
                ["progressive", "45-Second Stage-0", "Only 7 basics upfront. Photos, height & horoscope open smoothly inside the portal."],
                ["shield", "Blue-Shield Review", "OTP verification paired with encrypted government ID checks at our Rohini desk."],
                ["watermark", "Signed Watermarks", "EXIF GPS stripped automatically; portraits never sit on open public URLs."],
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
                  <div className="flex items-center gap-2.5">
                    <PrivacyPillarGlyph kind={kind} />
                    <h3 className="font-serif text-xl font-semibold text-gold-soft leading-tight">{title}</h3>
                  </div>
                  <p className="text-sm text-ivory/95 leading-relaxed">{body}</p>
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
                <span>Bilingual Vedic Desk · Since {BRAND_INFO.foundedYear}</span>
              </div>
              <h2 className="editorial-heading font-serif text-3xl sm:text-4xl font-semibold text-maroon-deep leading-[1.35] sm:leading-[1.35]">
                Kundli &amp; family planning tools built in{" "}
                <span className="italic text-gold-dark">
                  English &amp; <span className="font-dev not-italic">हिंदी</span>.
                </span>
              </h2>
              <p className="editorial-prose text-[15px] sm:text-base text-ink-muted leading-relaxed">
                Guided by <strong className="font-semibold text-maroon-deep">{BRAND_INFO.advisorName}</strong> at our Rohini centre. Run 36-Guna Ashtakoot checks, generate Janam Kundlis, build printable PDF marriage biodatas, and plan wedding budgets free.
              </p>
              <div className="flex flex-wrap gap-3 pt-1">
                <Link
                  href="/kundli-matching"
                  className="btn-3d btn-shimmer active:scale-[0.98] min-h-[44px] px-5 py-2.5 rounded-full bg-gradient-to-b from-maroon to-maroon-deep text-ivory text-[13px] font-bold inline-flex items-center transition-all"
                >
                  Launch 36-Guna Matcher →
                </Link>
                <Link
                  href="/pandit-ji"
                  className="active:scale-[0.98] min-h-[44px] px-5 py-2.5 rounded-full bg-ivory border border-gold/45 text-maroon-deep text-[13px] font-bold inline-flex items-center shadow-sm hover:border-gold transition-all"
                >
                  Book Pandit Ji Consultation
                </Link>
              </div>
            </div>
          </RevealInView>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {(
              [
                ["kundli", "36-Guna Kundli Matcher", "English + Hindi · Birth Details & Name modes + complete 8-Koota & Manglik score.", "/kundli-matching", "bg-amber-50 border-amber-300 text-amber-900", "Sacred Match", "from-saffron to-gold"],
                ["janam", "Free Janam Kundli", "Instant personal Rashi, Nakshatra Pada, Lagna & Mars house analysis for any Indian city.", "/free-kundli", "bg-rose-50 border-rose-300 text-rose-900", "13-Page PDF", "from-vermilion to-gold"],
                ["manglik", "Manglik Dosha Checker", "Interactive Kuja placement calculator with classical Vedic cancellations explained clearly.", "/manglik-dosha", "bg-red-50 border-red-300 text-red-900", "Dosha Audit", "from-vermilion to-saffron"],
                ["biodata", "Marriage Biodata Maker", "Live royal letterhead studio downloadable as crisp A4 PDF or shared with families.", "/biodata-maker", "bg-indigo-50 border-indigo-300 text-indigo-900", "Studio Tool", "from-blue-700 to-gold"],
                ["dna", "Match DNA Quiz (6 Qs)", "Discover your 6-pillar relationship archetype and calibrate Matrix 6 ranking.", "/compatibility-quiz", "bg-violet-50 border-violet-300 text-violet-900", "6-Matrix AI", "from-violet-700 to-gold"],
                ["budget", "Wedding Budget Planner", "Interactive guest & allocation sliders with printable category breakdown.", "/wedding-budget", "bg-emerald-50 border-emerald-300 text-emerald-900", "Free Planner", "from-peacock to-gold"],
              ] as const
            ).map(([toolKey, title, desc, href, pillCls, pillLabel, barGrad], idx) => (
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
                        {pillLabel}
                      </span>
                    </div>
                    <h3 className="font-serif text-xl font-semibold text-maroon-deep">{title}</h3>
                    <p className="text-[13.5px] sm:text-sm text-ink-muted mt-1.5 leading-relaxed">{desc}</p>
                  </div>
                  <span className="inline-flex items-center gap-1.5 text-[13px] font-bold text-maroon-deep">
                    <span>Open Tool</span>
                    <span className="text-saffron transition-transform duration-200 group-hover:translate-x-1">→</span>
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
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
            <div className="lg:col-span-5 flex flex-col justify-between gap-4">
              <div className="space-y-4">
                <h2 className="editorial-heading font-serif text-3xl sm:text-4xl font-semibold text-maroon-deep leading-tight">
                  Personal family advisory alongside Android &amp; iOS apps.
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
                      <p className="text-[13.5px] text-ink-muted leading-relaxed">{svc.tagline}</p>
                    </div>
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-maroon-deep">
                      <span>View Deliverables</span>
                      <span className="text-saffron transition-transform duration-200 group-hover:translate-x-1">→</span>
                    </span>
                  </Link>
                </SpotlightCard>
              ))}
            </div>
          </div>

          {/* Highlighted 4-Tier Membership Matrix (live-synced with Studio billing config) */}
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
              <div className="flex items-center gap-3">
                <MangalKalashEmblem size={28} animateDraw={false} className="shrink-0" />
                <div>
                  <h2 className="editorial-heading font-serif text-3xl sm:text-4xl font-semibold text-maroon-deep">
                    Transparent digital plans with zero hidden fees
                  </h2>
                  {siteData.pricingMode === "FREE_PROMO" && (
                    <p className="text-xs text-ink-muted mt-0.5">
                      Promotional Free Mode active — core outreach &amp; Safe Chat are unlocked for verified members.
                    </p>
                  )}
                </div>
              </div>
              <Link href="/membership" className="text-xs font-bold text-maroon-deep underline decoration-gold shrink-0">
                Compare Full Plan Matrix &amp; Annual Discounts →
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
                                MOST POPULAR
                              </span>
                            )}
                          </div>
                          <div className={`font-serif text-3xl font-semibold mt-2 tabular-nums ${isPopular ? "text-white" : "text-maroon-deep"}`}>
                            ₹{plan.monthlyInr.toLocaleString("en-IN")}
                            <span className="text-xs font-sans font-normal opacity-75">/mo</span>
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
                              <span data-guest-only>Join Free</span>
                              <span data-member-only>Included for You</span>
                            </>
                          ) : (
                            `Choose ${plan.name}`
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

      {/* 11. BLESSED UNIONS & COUPLE STORIES VISUAL SHOWCASE */}
      <section className="pt-8 pb-14 sm:pt-10 sm:pb-16 bg-ivory border-t border-maroon/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-5">
          <RoyalToranArchBanner />
          <RevealInView className="bg-cream border border-gold/40 rounded-3xl p-6 sm:p-10 shadow-card grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-6 relative aspect-[16/10] rounded-2xl overflow-hidden border border-gold/45 shadow-sm">
              <Image
                src="/images/story-haveli-couple.webp"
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
              <blockquote className="editorial-prose text-[15px] sm:text-base text-ink-muted leading-relaxed border-l-[3px] border-saffron pl-4">
                &ldquo;From setting Mama-Gotra filters cleanly to checking a 29/36 Ashtakoot Milan with Pandit Ji in Pitampura, both families felt calm and respected from day one.&rdquo;
              </blockquote>
              <div className="text-[13px] font-semibold text-maroon-deep">
                Published only with signed couple release · Rohini &amp; South Delhi families
              </div>
              <div className="flex flex-wrap gap-3 pt-1">
                <Link
                  href="/success-stories"
                  className="btn-3d btn-shimmer active:scale-[0.98] min-h-[44px] px-6 py-2.5 rounded-full bg-gradient-to-b from-maroon to-maroon-deep text-ivory text-[13px] font-bold inline-flex items-center gap-2 transition-all"
                >
                  Explore Verified Couple Stories →
                </Link>
                <Link data-guest-only
                  href="/register"
                  className="active:scale-[0.98] min-h-[44px] px-5 py-2.5 rounded-full bg-ivory border border-gold/45 text-maroon-deep text-[13px] font-bold inline-flex items-center shadow-sm hover:border-gold transition-all"
                >
                  Begin Your Family Story
                </Link>
                <Link data-member-only href="/app" className="active:scale-[0.98] min-h-[44px] px-5 py-2.5 rounded-full bg-ivory border border-gold/45 text-maroon-deep text-[13px] font-bold inline-flex items-center shadow-sm hover:border-gold transition-all">
                  Open Your Matches →
                </Link>
              </div>
            </div>
          </RevealInView>
        </div>
      </section>

      {/* 12. FAQ SECTION */}
      <section className="py-8 sm:py-10 bg-ivory-deep border-t border-maroon/10">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 space-y-4">
          <div className="text-center space-y-1">
            <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-gold-dark">
              <MangalKalashEmblem size={20} />
              <span>Questions Answered</span>
            </div>
            <h2 className="editorial-heading font-serif text-2xl sm:text-4xl font-semibold text-maroon-deep">
              Everything families ask first
            </h2>
          </div>
          <FaqAccordion faqs={liveFaqs} />
        </div>
      </section>
    </div>
  );
}
