import type { Metadata } from "next";
import Link from "next/link";
import { BRAND_INFO } from "@justshadi/shared";
import { JsonLd } from "@/components/JsonLd";
import { FreeToolMedallionIcon, KalashCalligraphyDivider } from "@/components/BespokeSvgElements";
import { TOOLS_SUITE_ITEMS } from "@/components/ToolsQuickSwitch";

export const metadata: Metadata = {
  title: "Free Kundli, 36-Guna Match, Biodata Maker & Wedding Tools Suite",
  description:
    "Explore all 7 free JustShadi tools: Free Janam Kundli (D1/D9/D10 & 337 bindus), 36-Guna Ashtakoot Match, Manglik Dosha Checker, 22-Field Biodata PDF Maker, Wedding Budget Planner, Match DNA Quiz & Pandit Ji Desk.",
  alternates: { canonical: "/tools" },
  openGraph: {
    title: "Kundli & Family Planning Tools Suite | JustShadi",
    description:
      "All 7 free Vedic astrology calculators and Indian marriage planning tools—no blurred paywalls, bilingual EN/HI support, and crisp PDF prints.",
    url: "/tools",
  },
};

const TOOLS_FAQS = [
  {
    q: "Are all JustShadi Kundli, Biodata, and Budget tools completely free without paywalls?",
    a: "Yes. Every calculation—Ashtakoot 36-Guna scores, South Indian 10-Porutham, D1/D9/D10 charts, Ashtakavarga 337 bindus, Vimshottari Mahadasha, Manglik cancellations, 22-field Biodata PDFs, and the 10-category Wedding Budget Planner—is unlocked immediately with zero blurred gates or forced signups.",
  },
  {
    q: "Does the Vedic Kundli engine support both North Indian and South Indian chart styles?",
    a: "Yes. Switch effortlessly between North Indian diamond Lagna charts and South Indian fixed-sign grid charts, plus choose Lahiri (Chitrapaksha) or B.V. Raman Ayanamsa and True or Mean Rahu nodes across English and Hindi.",
  },
  {
    q: "Are my Biodata drafts or Match DNA quiz answers saved safely?",
    a: "Yes. The 22-field Biodata Studio saves drafts locally inside your browser so refreshing never erases your family details, and photos are compressed client-side inside your browser before generating crisp printable A4 stationery.",
  },
  {
    q: "When should families consult Pt. Santosh Kumar Shastri directly?",
    a: "If your report highlights low Nadi or Bhakoot points, non-cancelled Manglik Dosha, unclear birth time rectifications, or specific Muhurat auspicious dates, book a direct family consultation with Pt. Santosh Kumar Shastri at our Sector 15, Rohini desk.",
  },
];

export default function ToolsHubPage() {
  const vedicTools = TOOLS_SUITE_ITEMS.filter((t) => t.category === "vedic");
  const planningTools = TOOLS_SUITE_ITEMS.filter((t) => t.category === "planning");

  const collectionJsonLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: "JustShadi Kundli & Marriage Planning Tools Suite",
    url: `${BRAND_INFO.siteUrl}/tools`,
    description: metadata.description,
    hasPart: [
      ...TOOLS_SUITE_ITEMS.map((item) => ({
        "@type": "WebApplication",
        name: item.title,
        url: `${BRAND_INFO.siteUrl}${item.href}`,
        applicationCategory: "UtilitiesApplication",
        offers: { "@type": "Offer", price: "0", priceCurrency: "INR" },
      })),
      {
        "@type": "Service",
        name: "Pandit Ji Vedic Consultation Desk",
        url: `${BRAND_INFO.siteUrl}/pandit-ji`,
      },
    ],
  };

  const faqSchema = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: TOOLS_FAQS.map((f) => ({
      "@type": "Question",
      name: f.q,
      acceptedAnswer: { "@type": "Answer", text: f.a },
    })),
  };

  return (
    <div className="bg-ivory min-h-[85vh] py-10 sm:py-14">
      <JsonLd data={collectionJsonLd} />
      <JsonLd data={faqSchema} />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-12">
        {/* Editorial Hero Header */}
        <header className="max-w-3xl space-y-3">
          <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.2em] text-gold-dark">
            <span>Free Vedic &amp; Family Studio · Zero Blurred Paywalls</span>
          </div>
          <h1 className="font-serif text-3xl sm:text-5xl font-bold text-maroon-deep leading-tight">
            Kundli, Horoscope &amp; Family Planning Tools
          </h1>
          <p className="text-sm sm:text-base text-ink-muted leading-relaxed">
            Every classical Jyotish calculator and Indian marriage planning utility engineered by JustShadi since{" "}
            {BRAND_INFO.foundedYear}—instant results in English or Hindi, multi-page print letterheads, and zero login
            required to try.
          </p>
          <div className="flex flex-wrap gap-2 pt-2 text-xs">
            <span className="px-3 py-1 rounded-full bg-cream border border-gold/40 font-semibold text-maroon-deep">
              6 Interactive Free Tools
            </span>
            <span className="px-3 py-1 rounded-full bg-cream border border-gold/40 font-semibold text-maroon-deep">
              Lahiri &amp; B.V. Raman Ayanamsa
            </span>
            <span className="px-3 py-1 rounded-full bg-cream border border-gold/40 font-semibold text-maroon-deep">
              EN + हिन्दी Print PDFs
            </span>
          </div>
        </header>

        {/* Section 1: Vedic Astrology & Kundli Suite */}
        <section aria-labelledby="vedic-suite-heading" className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
            <div>
              <span className="text-xs font-bold uppercase tracking-widest text-gold-dark">Part I · Sidereal Ephemeris</span>
              <h2 id="vedic-suite-heading" className="font-serif text-2xl sm:text-3xl font-semibold text-maroon-deep mt-0.5">
                Vedic Horoscope &amp; Kundli Calculators
              </h2>
            </div>
            <Link href="/pandit-ji" className="text-xs font-bold text-maroon-deep hover:underline decoration-gold">
              Need Pandit Ji to review your charts manually? →
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {vedicTools.map((tool) => (
              <Link
                key={tool.href}
                href={tool.href}
                className="group rounded-3xl bg-cream border border-maroon/12 hover:border-gold p-6 flex flex-col justify-between gap-5 shadow-card transition-all"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <FreeToolMedallionIcon tool={tool.toolKey} />
                    <span className="px-2.5 py-0.5 rounded-full bg-ivory-deep border border-gold/40 text-maroon-deep text-[10px] font-bold uppercase tracking-wider">
                      {tool.badge}
                    </span>
                  </div>
                  <h3 className="font-serif text-xl font-semibold text-maroon-deep group-hover:text-maroon transition-colors">
                    {tool.title}
                  </h3>
                  <p className="text-xs sm:text-sm text-ink-muted leading-relaxed">{tool.desc}</p>
                  <ul className="space-y-1 pt-1 text-xs text-maroon-deep/85">
                    {tool.highlights.map((h) => (
                      <li key={h} className="flex items-center gap-2">
                        <span className="w-1.5 h-1.5 rounded-full bg-gold shrink-0" aria-hidden="true" />
                        <span>{h}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-maroon-deep pt-2 border-t border-maroon/10">
                  <span>Open {tool.shortTitle}</span>
                  <span className="text-gold-dark transition-transform group-hover:translate-x-1">→</span>
                </span>
              </Link>
            ))}
          </div>
        </section>

        <KalashCalligraphyDivider />

        {/* Section 2: Family & Marriage Planning Studio */}
        <section aria-labelledby="planning-suite-heading" className="space-y-5">
          <div>
            <span className="text-xs font-bold uppercase tracking-widest text-gold-dark">Part II · Family Utilities</span>
            <h2 id="planning-suite-heading" className="font-serif text-2xl sm:text-3xl font-semibold text-maroon-deep mt-0.5">
              Biodata Stationery, Wedding Budget &amp; Compatibility
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {planningTools.map((tool) => (
              <Link
                key={tool.href}
                href={tool.href}
                className="group rounded-3xl bg-cream border border-maroon/12 hover:border-gold p-6 flex flex-col justify-between gap-5 shadow-card transition-all"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <FreeToolMedallionIcon tool={tool.toolKey} />
                    <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-[10px] font-bold uppercase tracking-wider">
                      {tool.badge}
                    </span>
                  </div>
                  <h3 className="font-serif text-xl font-semibold text-maroon-deep group-hover:text-maroon transition-colors">
                    {tool.title}
                  </h3>
                  <p className="text-xs sm:text-sm text-ink-muted leading-relaxed">{tool.desc}</p>
                  <ul className="space-y-1 pt-1 text-xs text-maroon-deep/85">
                    {tool.highlights.map((h) => (
                      <li key={h} className="flex items-center gap-2">
                        <span className="w-1.5 h-1.5 rounded-full bg-gold shrink-0" aria-hidden="true" />
                        <span>{h}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-maroon-deep pt-2 border-t border-maroon/10">
                  <span>Open {tool.shortTitle}</span>
                  <span className="text-gold-dark transition-transform group-hover:translate-x-1">→</span>
                </span>
              </Link>
            ))}
          </div>
        </section>

        {/* Section 3: Senior Astrologer Desk Feature Card */}
        <section className="rounded-3xl bg-maroon-deep text-ivory p-6 sm:p-8 border border-gold/40 flex flex-col md:flex-row md:items-center justify-between gap-6 shadow-card">
          <div className="space-y-2 max-w-2xl">
            <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-gold-soft">
              Personal Vedic Desk · Est. {BRAND_INFO.foundedYear}
            </span>
            <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-ivory">
              Manual Chart Verification with {BRAND_INFO.advisorName}
            </h2>
            <p className="text-xs sm:text-sm text-ivory/85 leading-relaxed">
              Need an experienced Acharya to double-check Nadi/Bhakoot Dosha cancellations, birth-time rectification,
              Vastu/Puja dates, or two family Janampatris side by side? Speak directly with our Rohini office desk.
            </p>
          </div>
          <div className="flex flex-wrap gap-3 shrink-0">
            <Link
              href="/pandit-ji"
              className="min-h-[44px] px-5 py-2.5 rounded-full bg-gold text-maroon-deep text-sm font-bold inline-flex items-center justify-center hover:bg-gold-soft transition-colors"
            >
              Book Pandit Ji Consultation →
            </Link>
            <a
              href="tel:01141424098"
              className="min-h-[44px] px-5 py-2.5 rounded-full border border-gold/50 text-ivory text-sm font-semibold inline-flex items-center justify-center hover:bg-white/10 transition-colors"
            >
              Call 011-41424098
            </a>
          </div>
        </section>

        {/* Section 4: Tools FAQ */}
        <section aria-labelledby="tools-faq-heading" className="max-w-4xl space-y-4">
          <h2 id="tools-faq-heading" className="font-serif text-2xl font-bold text-maroon-deep">
            Questions About JustShadi Tools
          </h2>
          <div className="space-y-2.5">
            {TOOLS_FAQS.map((f) => (
              <details key={f.q} className="group rounded-2xl bg-cream border border-gold/30 p-4 open:border-gold">
                <summary className="cursor-pointer list-none font-semibold text-sm text-maroon-deep flex items-center justify-between gap-3">
                  <span>{f.q}</span>
                  <span className="text-gold-dark text-lg leading-none group-open:rotate-45 transition-transform">+</span>
                </summary>
                <p className="mt-2.5 text-xs sm:text-sm text-ink-muted leading-relaxed">{f.a}</p>
              </details>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
