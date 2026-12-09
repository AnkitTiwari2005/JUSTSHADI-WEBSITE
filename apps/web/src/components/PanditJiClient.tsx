"use client";

import React, { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { BRAND_INFO } from "@justshadi/shared";
import { LeadEnquiryInlineForm } from "@/components/LeadEnquiryInlineForm";

export function PanditJiClient({
  gallery,
}: {
  gallery: { title: string; imageUrl: string; caption: string }[];
}) {
  const [lang, setLang] = useState<"en" | "hi">("en");

  return (
    <div className="space-y-10">
      <div className="bg-maroon-deep jali text-ivory rounded-3xl p-8 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center shadow-lift">
        <div className="lg:col-span-7 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs font-bold uppercase tracking-widest text-gold-soft">
              {lang === "en" ? `Chief Vedic Advisor · Since ${BRAND_INFO.foundedYear}` : "मुख्य वैदिक परामर्शदाता · २००५ से"}
            </span>
            <div role="group" aria-label="Language switch" className="inline-flex rounded-full bg-white/10 p-1 text-xs font-bold">
              <button type="button" onClick={() => setLang("en")} className={`px-3 py-1 rounded-full ${lang === "en" ? "bg-gold text-maroon-deep" : "text-ivory"}`}>
                English
              </button>
              <button type="button" onClick={() => setLang("hi")} className={`px-3 py-1 rounded-full font-dev ${lang === "hi" ? "bg-gold text-maroon-deep" : "text-ivory"}`}>
                हिन्दी
              </button>
            </div>
          </div>

          <h1 className="font-serif text-3xl sm:text-5xl font-bold text-white">
            {lang === "en" ? BRAND_INFO.advisorName : "पंडित संतोष कुमार शास्त्री"}
          </h1>
          <p className="text-sm sm:text-base text-ivory/85 leading-relaxed">
            {lang === "en"
              ? `Founder & Chief Jyotishacharya at ${BRAND_INFO.legalEntity}. Guiding Delhi NCR, Pan-India & NRI families with accurate 36-Guna Ashtakoot reviews, classical Manglik exception checks & Vivah Muhurat timings since 2005.`
              : "भाग्योदय मैट्रिमोनियल एवं एस्ट्रोलॉजी सेंटर (रोहिणी, नई दिल्ली) के संस्थापक व मुख्य ज्योतिषाचार्य। २००५ से परिवारों को ३६-गुण मिलान, मांगलिक दोष परिहार व शुभ विवाह मुहूर्त का प्रामाणिक मार्गदर्शन।"}
          </p>
          <div className="flex flex-wrap gap-3 pt-1">
            <Link href="/kundli-matching" className="min-h-[44px] px-6 rounded-full bg-gold text-maroon-deep text-xs font-bold inline-flex items-center">
              {lang === "en" ? "Run Free 36-Guna Kundli Match →" : "निःशुल्क ३६-गुण कुंडली मिलान करें →"}
            </Link>
            <a href={BRAND_INFO.whatsappHref} target="_blank" rel="noreferrer" className="min-h-[44px] px-5 rounded-full border border-ivory/35 text-ivory text-xs font-semibold inline-flex items-center">
              WhatsApp {BRAND_INFO.whatsappDisplay}
            </a>
          </div>
        </div>
        <div className="lg:col-span-5 relative aspect-[4/3] rounded-2xl overflow-hidden border-2 border-gold/50">
          <Image src="/images/vedic-kundli-brass.jpg" alt="Vedic Kundli consultation ledger" fill sizes="420px" className="object-cover" />
        </div>
      </div>

      {/* Specialisations & Office Desk Gallery */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
        {gallery.map((g) => (
          <div key={g.title} className="bg-cream border border-maroon/12 rounded-3xl overflow-hidden shadow-card flex flex-col">
            <div className="relative aspect-[4/3]">
              <Image src={g.imageUrl} alt={g.title} fill sizes="320px" className="object-cover" />
            </div>
            <div className="p-4 space-y-1 text-xs">
              <div className="font-serif text-lg font-bold text-maroon-deep">{g.title}</div>
              <p className="text-ink-muted leading-relaxed">{g.caption}</p>
            </div>
          </div>
        ))}
      </div>

      <LeadEnquiryInlineForm
        source="pandit_ji"
        heading={lang === "en" ? "Book a Private Kundli / Muhurat Consultation" : "पंडित जी से व्यक्तिगत कुंडली / मुहूर्त परामर्श बुक करें"}
        buttonLabel={lang === "en" ? "Request Consultation Slot →" : "परामर्श समय बुक करें →"}
      />
    </div>
  );
}
