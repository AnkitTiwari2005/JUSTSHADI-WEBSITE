import React from "react";
import Image from "next/image";
import Link from "next/link";
import { BRAND_INFO } from "@justshadi/shared";
import { Bi } from "@/components/Bilingual";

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
            <span className="text-xs font-bold uppercase tracking-widest text-gold-soft">
              <Bi en={`Est. ${BRAND_INFO.foundedYear} · New Delhi`} hi={`स्था. ${BRAND_INFO.foundedYear} · नई दिल्ली`} />
            </span>
            <h1 className="font-serif text-3xl sm:text-5xl font-bold text-white">
              <Bi en="Modern Privacy, Twenty Years of Family Trust" hi="आधुनिक गोपनीयता, पारिवारिक विश्वास के बीस वर्ष" />
            </h1>
            <p className="text-sm sm:text-base text-ivory/85 leading-relaxed">
              <Bi
                en={`Operated by ${BRAND_INFO.legalEntity} in Sector 15, Rohini, Delhi (${BRAND_INFO.hoursIst}). We bridge experienced relationship advisors & Vedic Jyotish with transparent digital tools.`}
                hi={`सेक्टर 15, रोहिणी, दिल्ली स्थित ${BRAND_INFO.legalEntity} द्वारा संचालित (${BRAND_INFO.hoursIst})। हम अनुभवी पारिवारिक सलाहकारों व वैदिक ज्योतिष को पारदर्शी डिजिटल सुविधाओं से जोड़ते हैं।`}
              />
            </p>
          </div>
          <div className="lg:col-span-5 relative aspect-[4/3] rounded-2xl overflow-hidden border border-gold/45">
            <Image src="/images/hero-mandap.webp" alt="JustShadi Heritage" fill sizes="400px" className="object-cover object-top" />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-sm">
          <div className="bg-cream border border-maroon/12 rounded-3xl p-6 space-y-2 shadow-card">
            <h2 className="font-serif text-2xl font-bold text-maroon-deep"><Bi en="Rohini Advisory Desk" hi="रोहिणी परामर्श केंद्र" /></h2>
            <p className="text-ink-muted leading-relaxed">
              <Bi
                en={`Walk-in or phone family consultations led by ${BRAND_INFO.advisorName} and dedicated relationship managers.`}
                hi={`${BRAND_INFO.advisorName} एवं समर्पित रिलेशनशिप मैनेजर द्वारा कार्यालय व फ़ोन पर पारिवारिक मार्गदर्शन।`}
              />
            </p>
          </div>
          <div className="bg-cream border border-maroon/12 rounded-3xl p-6 space-y-2 shadow-card">
            <h2 className="font-serif text-2xl font-bold text-maroon-deep"><Bi en="Zero-Pressure Onboarding" hi="सहज व सरल पंजीकरण" /></h2>
            <p className="text-ink-muted leading-relaxed">
              <Bi
                en="Register with just 7 essential inputs in 45 seconds — extra height, Gotra, career & family matrices unlock naturally when needed."
                hi="केवल 7 बुनियादी जानकारियों से 45 सेकंड में शुरुआत करें — कद, गोत्र, करियर व कुंडली विवरण आवश्यकता अनुसार बाद में जुड़ते हैं।"
              />
            </p>
          </div>
          <div className="bg-cream border border-maroon/12 rounded-3xl p-6 space-y-2 shadow-card">
            <h2 className="font-serif text-2xl font-bold text-maroon-deep"><Bi en="Privacy-First Engineering" hi="गोपनीयता-प्रथम तकनीक" /></h2>
            <p className="text-ink-muted leading-relaxed">
              <Bi
                en="EXIF-stripped watermarked portraits, first names shortened to an initial, and no plaintext WhatsApp passwords ever."
                hi="EXIF-मुक्त वॉटरमार्क फ़ोटो, संक्षिप्त नाम प्रारूप (जैसे A. Tiwari), और पूर्णतः गोपनीय संपर्क सुरक्षा।"
              />
            </p>
          </div>
        </div>

        <section aria-labelledby="journey" className="grid lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-5 relative aspect-[4/3] rounded-t-[999px] rounded-b-3xl overflow-hidden border border-gold/50 shadow-card">
            <Image src="/images/concierge-family.webp" alt="A family talking together at home" fill sizes="(max-width: 1024px) 92vw, 400px" className="object-cover" />
          </div>
          <div className="lg:col-span-7">
            <h2 id="journey" className="font-serif text-3xl font-bold text-maroon-deep">
              <Bi en="The same desk, with better tools" hi="वही भरोसेमंद केंद्र, अब आधुनिक सुविधाओं के साथ" />
            </h2>
            <ol className="mt-5 space-y-5 border-l border-gold/50 pl-6">
              {[
                {
                  when: String(BRAND_INFO.foundedYear),
                  hiWhen: String(BRAND_INFO.foundedYear),
                  what: "The Rohini matrimonial and astrology centre opens its doors to families in Delhi NCR.",
                  hiWhat: "दिल्ली NCR के परिवारों की सेवा हेतु रोहिणी वैवाहिक एवं ज्योतिष केंद्र की स्थापना।",
                },
                {
                  when: "Kundli",
                  hiWhen: "कुंडली",
                  what: `Jyotish guidance from ${BRAND_INFO.advisorName} sits alongside every introduction for families who want it.`,
                  hiWhat: `${BRAND_INFO.advisorName} का प्रामाणिक ज्योतिष मार्गदर्शन हर पारिवारिक मिलान के साथ उपलब्ध।`,
                },
                {
                  when: "Online",
                  hiWhen: "ऑनलाइन",
                  what: "The same care, now with private profiles, gotra-aware search, family logins and chat that opens only by consent.",
                  hiWhat: "वही पारिवारिक संवेदनशीलता अब सुरक्षित प्रोफ़ाइल, गोत्र फ़िल्टर, फ़ैमिली मोड व सहमति-आधारित चैट के साथ।",
                },
              ].map((m) => (
                <li key={m.when} className="relative">
                  <span aria-hidden="true" className="absolute -left-[1.85rem] top-1.5 w-2.5 h-2.5 rotate-45 bg-gold" />
                  <h3 className="font-serif text-xl font-bold text-maroon-deep"><Bi en={m.when} hi={m.hiWhen} /></h3>
                  <p className="text-sm text-ink-muted leading-relaxed"><Bi en={m.what} hi={m.hiWhat} /></p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section aria-labelledby="visit" className="rounded-3xl border border-gold/45 bg-cream p-6 sm:p-8 shadow-card grid md:grid-cols-3 gap-6 text-sm">
          <div className="md:col-span-1">
            <h2 id="visit" className="font-serif text-3xl font-bold text-maroon-deep"><Bi en="Visit or call us" hi="मिलें या कॉल करें" /></h2>
            <p className="text-ink-muted mt-1">{BRAND_INFO.hoursIst}</p>
          </div>
          <address className="not-italic text-ink leading-relaxed">{BRAND_INFO.officeAddress}</address>
          <div className="space-y-2">
            <a href={BRAND_INFO.phoneHref} className="block font-bold text-maroon-deep underline">
              {BRAND_INFO.phoneDisplay}
            </a>
            <Link href="/contact" className="block font-bold text-maroon-deep underline">
              <Bi en="Send us an enquiry" hi="संदेश / पूछताछ भेजें" />
            </Link>
          </div>
        </section>

        <div className="flex flex-wrap gap-3">
          <Link data-guest-only href="/register" className="min-h-[44px] px-6 rounded-full bg-maroon-deep text-ivory text-xs font-bold inline-flex items-center">
            <Bi en="Register Free in 45s →" hi="45 सेकंड में निःशुल्क जुड़ें →" />
          </Link>
          <Link data-member-only href="/app" className="min-h-[44px] px-6 rounded-full bg-maroon-deep text-ivory text-xs font-bold inline-flex items-center">
            <Bi en="Open Your Matches →" hi="अपने रिश्ते देखें →" />
          </Link>
          <Link href="/pandit-ji" className="min-h-[44px] px-6 rounded-full border border-maroon/20 bg-cream text-maroon-deep text-xs font-bold inline-flex items-center">
            <Bi en={`Meet ${BRAND_INFO.advisorName}`} hi={`${BRAND_INFO.advisorName} से परामर्श`} />
          </Link>
        </div>
      </div>
    </div>
  );
}
