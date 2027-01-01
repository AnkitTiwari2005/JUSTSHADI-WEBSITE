import type { Metadata } from "next";
import Link from "next/link";
import { BRAND_INFO } from "@justshadi/shared";
import { JsonLd } from "@/components/JsonLd";
import { FreeToolMedallionIcon, KalashCalligraphyDivider } from "@/components/BespokeSvgElements";
import { TOOLS_SUITE_ITEMS } from "@/lib/tools-suite";
import { Bi } from "@/components/Bilingual";

const TOOLS_HI: Record<string, { title: string; desc: string; badge: string; short: string }> = {
  "/free-kundli": {
    title: "निःशुल्क जन्म कुंडली व वैदिक पत्रिका",
    desc: "लग्न, नवांश (D9), दशमांश (D10), चंद्र व चलित उत्तर/दक्षिण चार्ट, विंशोत्तरी दशा, साढ़ेसाती एवं अष्टकवर्ग के 337 बिंदु।",
    badge: "D1 · D9 · D10 · 337 बिंदु",
    short: "जन्म कुंडली",
  },
  "/kundli-matching": {
    title: "36-गुण अष्टकूट व 10-पोरुथम मिलान",
    desc: "जन्म विवरण, नक्षत्र या नाम से पूर्ण वर-वधू मिलान, नाड़ी/भकूट परिहार तथा 24-माह के विवाह मुहूर्त।",
    badge: "8-कूट + विवाह मुहूर्त",
    short: "36-गुण मिलान",
  },
  "/manglik-dosha": {
    title: "मांगलिक दोष व शास्त्रीय परिहार जाँच",
    desc: "लग्न, चंद्र व शुक्र से भाव 1, 2, 4, 7, 8, 12 में मंगल की स्थिति और पाराशरी निवारण का सरल विश्लेषण।",
    badge: "लग्न · चंद्र · शुक्र",
    short: "मांगलिक जाँच",
  },
  "/biodata-maker": {
    title: "22-फ़ील्ड वैवाहिक बायोडाटा स्टूडियो",
    desc: "शाही पत्रिका प्रारूप में सुंदर पारिवारिक बायोडाटा बनाएँ, फ़ोटो जोड़ें और A4 PDF या WhatsApp पर साझा करें।",
    badge: "ऑटो-सेव PDF",
    short: "बायोडाटा मेकर",
  },
  "/wedding-budget": {
    title: "10-श्रेणी विवाह बजट व पारिवारिक विभाजन",
    desc: "विवाह स्थल, खान-पान, सजावट, आभूषण आदि 10 श्रेणियों का हिसाब और वधू-वर पक्ष विभाजन स्लाइडर।",
    badge: "वधू बनाम वर पक्ष",
    short: "विवाह बजट",
  },
  "/compatibility-quiz": {
    title: "6-प्रश्न मैच DNA अनुकूलता क्विज़",
    desc: "पारिवारिक मूल्यों, जीवनशैली व प्राथमिकता पर 6 प्रश्नों द्वारा अपनी अनुकूलता शैली पहचानें।",
    badge: "6-मैट्रिक्स मिलान",
    short: "मैच DNA क्विज़",
  },
};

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
            <span><Bi en="Free Vedic & Family Studio · Zero Blurred Paywalls" hi="निःशुल्क वैदिक एवं पारिवारिक स्टूडियो · बिना किसी छिपे शुल्क के" /></span>
          </div>
          <h1 className="font-serif text-3xl sm:text-5xl font-bold text-maroon-deep leading-tight">
            <Bi en="Kundli, Horoscope & Family Planning Tools" hi="कुंडली, ज्योतिष व पारिवारिक विवाह टूल्स" />
          </h1>
          <p className="text-sm sm:text-base text-ink-muted leading-relaxed">
            <Bi
              en={`Every classical Jyotish calculator and Indian marriage planning utility engineered by JustShadi since ${BRAND_INFO.foundedYear}—instant results in English or Hindi, multi-page print letterheads, and zero login required to try.`}
              hi={`सन् ${BRAND_INFO.foundedYear} से JustShadi द्वारा निर्मित सभी प्रमाणिक ज्योतिष गणक व विवाह योजना टूल्स — हिंदी व अंग्रेजी में तुरंत परिणाम, प्रिंट-योग्य PDF पत्रिका और बिना लॉगिन के उपयोग।`}
            />
          </p>
          <div className="flex flex-wrap gap-2 pt-2 text-xs">
            <span className="px-3 py-1 rounded-full bg-cream border border-gold/40 font-semibold text-maroon-deep">
              <Bi en="6 Interactive Free Tools" hi="6 निःशुल्क इंटरैक्टिव टूल्स" />
            </span>
            <span className="px-3 py-1 rounded-full bg-cream border border-gold/40 font-semibold text-maroon-deep">
              <Bi en="Lahiri & B.V. Raman Ayanamsa" hi="लाहिड़ी व बी.वी. रमन अयनांश" />
            </span>
            <span className="px-3 py-1 rounded-full bg-cream border border-gold/40 font-semibold text-maroon-deep">
              <Bi en="EN + हिन्दी Print PDFs" hi="हिंदी व English प्रिंट PDF" />
            </span>
          </div>
        </header>

        {/* Section 1: Vedic Astrology & Kundli Suite */}
        <section aria-labelledby="vedic-suite-heading" className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
            <div>
              <span className="text-xs font-bold uppercase tracking-widest text-gold-dark">
                <Bi en="Part I · Sidereal Ephemeris" hi="भाग I · निरयण ग्रह गणना" />
              </span>
              <h2 id="vedic-suite-heading" className="font-serif text-2xl sm:text-3xl font-semibold text-maroon-deep mt-0.5">
                <Bi en="Vedic Horoscope & Kundli Calculators" hi="वैदिक जन्म कुंडली एवं मिलान कैलकुलेटर" />
              </h2>
            </div>
            <Link href="/pandit-ji" className="text-xs font-bold text-maroon-deep hover:underline decoration-gold">
              <Bi en="Need Pandit Ji to review your charts manually? →" hi="पंडित जी से व्यक्तिगत कुंडली दिखवानी है? →" />
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {vedicTools.map((tool) => {
              const hi = TOOLS_HI[tool.href];
              return (
              <Link
                key={tool.href}
                href={tool.href}
                className="group rounded-3xl bg-cream border border-maroon/12 hover:border-gold p-6 flex flex-col justify-between gap-5 shadow-card transition-all"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <FreeToolMedallionIcon tool={tool.toolKey} />
                    <span className="px-2.5 py-0.5 rounded-full bg-ivory-deep border border-gold/40 text-maroon-deep text-[10px] font-bold uppercase tracking-wider">
                      <Bi en={tool.badge} hi={hi?.badge ?? tool.badge} />
                    </span>
                  </div>
                  <h3 className="font-serif text-xl font-semibold text-maroon-deep group-hover:text-maroon transition-colors">
                    <Bi en={tool.title} hi={hi?.title ?? tool.title} />
                  </h3>
                  <p className="text-xs sm:text-sm text-ink-muted leading-relaxed">
                    <Bi en={tool.desc} hi={hi?.desc ?? tool.desc} />
                  </p>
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
                  <span><Bi en={`Open ${tool.shortTitle}`} hi={`${hi?.short ?? tool.shortTitle} खोलें`} /></span>
                  <span className="text-gold-dark transition-transform group-hover:translate-x-1">→</span>
                </span>
              </Link>
              );
            })}
          </div>
        </section>

        <KalashCalligraphyDivider />

        {/* Section 2: Family & Marriage Planning Studio */}
        <section aria-labelledby="planning-suite-heading" className="space-y-5">
          <div>
            <span className="text-xs font-bold uppercase tracking-widest text-gold-dark">
              <Bi en="Part II · Family Utilities" hi="भाग II · पारिवारिक टूल्स" />
            </span>
            <h2 id="planning-suite-heading" className="font-serif text-2xl sm:text-3xl font-semibold text-maroon-deep mt-0.5">
              <Bi en="Biodata Stationery, Wedding Budget & Compatibility" hi="बायोडाटा स्टेशनरी, विवाह बजट व अनुकूलता" />
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {planningTools.map((tool) => {
              const hi = TOOLS_HI[tool.href];
              return (
              <Link
                key={tool.href}
                href={tool.href}
                className="group rounded-3xl bg-cream border border-maroon/12 hover:border-gold p-6 flex flex-col justify-between gap-5 shadow-card transition-all"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <FreeToolMedallionIcon tool={tool.toolKey} />
                    <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-[10px] font-bold uppercase tracking-wider">
                      <Bi en={tool.badge} hi={hi?.badge ?? tool.badge} />
                    </span>
                  </div>
                  <h3 className="font-serif text-xl font-semibold text-maroon-deep group-hover:text-maroon transition-colors">
                    <Bi en={tool.title} hi={hi?.title ?? tool.title} />
                  </h3>
                  <p className="text-xs sm:text-sm text-ink-muted leading-relaxed">
                    <Bi en={tool.desc} hi={hi?.desc ?? tool.desc} />
                  </p>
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
                  <span><Bi en={`Open ${tool.shortTitle}`} hi={`${hi?.short ?? tool.shortTitle} खोलें`} /></span>
                  <span className="text-gold-dark transition-transform group-hover:translate-x-1">→</span>
                </span>
              </Link>
              );
            })}
          </div>
        </section>

        {/* Section 3: Senior Astrologer Desk Feature Card */}
        <section className="rounded-3xl bg-maroon-deep text-ivory p-6 sm:p-8 border border-gold/40 flex flex-col md:flex-row md:items-center justify-between gap-6 shadow-card">
          <div className="space-y-2 max-w-2xl">
            <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-gold-soft">
              <Bi en={`Personal Vedic Desk · Est. ${BRAND_INFO.foundedYear}`} hi={`व्यक्तिगत वैदिक डेस्क · स्था. ${BRAND_INFO.foundedYear}`} />
            </span>
            <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-ivory">
              <Bi en={`Manual Chart Verification with ${BRAND_INFO.advisorName}`} hi={`${BRAND_INFO.advisorName} के साथ कुंडली सत्यापन`} />
            </h2>
            <p className="text-xs sm:text-sm text-ivory/85 leading-relaxed">
              <Bi
                en="Need an experienced Acharya to double-check Nadi/Bhakoot Dosha cancellations, birth-time rectification, Vastu/Puja dates, or two family Janampatris side by side? Speak directly with our Rohini office desk."
                hi="क्या आपको नाड़ी/भकूट दोष निवारण, जन्म-समय संशोधन, वास्तु/पूजा तिथि या दोनों परिवारों की जन्मपत्रियों के तुलनात्मक विश्लेषण की आवश्यकता है? सीधे हमारे रोहिणी केंद्र से संपर्क करें।"
              />
            </p>
          </div>
          <div className="flex flex-wrap gap-3 shrink-0">
            <Link
              href="/pandit-ji"
              className="min-h-[44px] px-5 py-2.5 rounded-full bg-gold text-maroon-deep text-sm font-bold inline-flex items-center justify-center hover:bg-gold-soft transition-colors"
            >
              <Bi en="Book Pandit Ji Consultation →" hi="पंडित जी परामर्श बुक करें →" />
            </Link>
            <a
              href="tel:01141424098"
              className="min-h-[44px] px-5 py-2.5 rounded-full border border-gold/50 text-ivory text-sm font-semibold inline-flex items-center justify-center hover:bg-white/10 transition-colors"
            >
              <Bi en="Call 011-41424098" hi="कॉल 011-41424098" />
            </a>
          </div>
        </section>

        {/* Section 4: Tools FAQ */}
        <section aria-labelledby="tools-faq-heading" className="max-w-4xl space-y-4">
          <h2 id="tools-faq-heading" className="font-serif text-2xl font-bold text-maroon-deep">
            <Bi en="Questions About JustShadi Tools" hi="JustShadi टूल्स से जुड़े प्रमुख प्रश्न" />
          </h2>
          <div className="space-y-2.5">
            {TOOLS_FAQS.map((f, idx) => (
              <details key={f.q} className="group rounded-2xl bg-cream border border-gold/30 p-4 open:border-gold">
                <summary className="cursor-pointer list-none font-semibold text-sm text-maroon-deep flex items-center justify-between gap-3">
                  <span>
                    <Bi
                      en={f.q}
                      hi={
                        idx === 0
                          ? "क्या JustShadi के सभी कुंडली, बायोडाटा व बजट टूल्स बिना किसी शुल्क के उपलब्ध हैं?"
                          : idx === 1
                            ? "क्या वैदिक कुंडली इंजन उत्तर और दक्षिण भारतीय दोनों चार्ट प्रारूपों का समर्थन करता है?"
                            : idx === 2
                              ? "क्या मेरे बायोडाटा ड्राफ्ट व मैच DNA क्विज़ उत्तर सुरक्षित रहते हैं?"
                              : "परिवारों को पं. संतोष कुमार शास्त्री से सीधे परामर्श कब लेना चाहिए?"
                      }
                    />
                  </span>
                  <span className="text-gold-dark text-lg leading-none group-open:rotate-45 transition-transform">+</span>
                </summary>
                <p className="mt-2.5 text-xs sm:text-sm text-ink-muted leading-relaxed">
                  <Bi
                    en={f.a}
                    hi={
                      idx === 0
                        ? "हाँ। अष्टकूट 36-गुण मिलान, दक्षिण भारतीय 10-पोरुथम, D1/D9/D10 चार्ट, अष्टकवर्ग 337 बिंदु, विंशोत्तरी महादशा, मांगलिक परिहार, 22-फ़ील्ड बायोडाटा PDF व 10-श्रेणी विवाह बजट प्लानर बिना किसी लॉगिन या भुगतान बाधा के तुरंत निःशुल्क उपलब्ध हैं।"
                        : idx === 1
                          ? "हाँ। आप आसानी से उत्तर भारतीय हीरा-शैली (लग्न) और दक्षिण भारतीय स्थिर-राशि चार्ट के बीच बदल सकते हैं, तथा लाहिड़ी या बी.वी. रमन अयनांश हिंदी व अंग्रेजी दोनों भाषाओं में चुन सकते हैं।"
                          : idx === 2
                            ? "हाँ। 22-फ़ील्ड बायोडाटा स्टूडियो आपके ब्राउज़र में स्वतः ड्राफ्ट सहेजता है और सुंदर A4 स्टेशनरी PDF बनाने से पहले चित्र को आपके डिवाइस पर ही संपीड़ित करता है।"
                            : "यदि रिपोर्ट में नाड़ी/भकूट दोष, बिना-परिहार मांगलिक स्थिति, जन्म समय संशय या सटीक विवाह मुहूर्त की जाँच करानी हो, तो हमारे सेक्टर 15, रोहिणी केंद्र पर पं. संतोष कुमार शास्त्री से परामर्श बुक करें।"
                    }
                  />
                </p>
              </details>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
