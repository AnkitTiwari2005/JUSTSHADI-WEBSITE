"use client";

import React, { useId, useState } from "react";
import Link from "next/link";
import { motion } from "motion/react";
import { BookOpenCheck, CalendarHeart, Compass, Hash, Hand, PhoneCall } from "lucide-react";
import { BRAND_INFO } from "@justshadi/shared";
import { useLanguage } from "@/components/LanguageContext";
import { PanditSlotBooking } from "@/components/PanditSlotBooking";

const DISCIPLINES = [
  {
    icon: BookOpenCheck,
    enTitle: "Vedic Jyotish & Kundli Milan",
    hiTitle: "वैदिक ज्योतिष एवं कुंडली मिलान",
    enPoints: [
      "Deep 36-Guna Ashtakoot & 10-Porutham review",
      "D9 Navamsa & Nadi/Bhakoot Parihara checks",
      "Manglik balance beyond algorithmic totals",
    ],
    hiPoints: [
      "36-गुण अष्टकूट व 10-पोरुथम का गहन मिलान",
      "नवांश (D9) व नाड़ी/भकूट परिहार विश्लेषण",
      "मांगलिक संतुलन का शास्त्रीय मूल्यांकन",
    ],
  },
  {
    icon: CalendarHeart,
    enTitle: "Karmkand & Vivah Sanskar",
    hiTitle: "कर्मकांड एवं विवाह संस्कार",
    enPoints: [
      "Panchang-based Roka, Sagai, Tilak & Haldi dates",
      "Saptapadi Vivah Muhurat selection",
      "Factored with Surya Bal and Guru Bal",
    ],
    hiPoints: [
      "रोका, सगाई, तिलक व हल्दी के शुभ मुहूर्त",
      "सप्तपदी विवाह हेतु पंचांग-आधारित लग्न निर्धारण",
      "सूर्य बल और गुरु बल का सटीक विचार",
    ],
  },
  {
    icon: Compass,
    enTitle: "Vastu Shastra Consultation",
    hiTitle: "वास्तु शास्त्र परामर्श",
    enPoints: [
      "Entrance & directional harmony reviews",
      "Kitchen and bedroom alignment for newlywed homes",
      "Practical remedies without structural demolition",
    ],
    hiPoints: [
      "नवदंपत्ति के घर में प्रवेश व दिशा संतुलन जांच",
      "रसोई और शयनकक्ष की वास्तु अनुकूलता समीक्षा",
      "बिना तोड़-फोड़ सुख-शांति हेतु व्यावहारिक मार्गदर्शन",
    ],
  },
  {
    icon: Hash,
    enTitle: "Numerology (Ank Jyotish)",
    hiTitle: "अंक ज्योतिष (न्यूमेरोलॉजी)",
    enPoints: [
      "Name spelling resonance checks",
      "Mulank–Bhagyank synergy analysis",
      "Auspicious engagement & registration dates",
    ],
    hiPoints: [
      "नामाक्षर व नाम की ध्वनि-अंक अनुकूलता",
      "मूलांक–भाग्यांक तालमेल विश्लेषण",
      "सगाई व विवाह पंजीकरण हेतु शुभ तिथि",
    ],
  },
  {
    icon: Hand,
    enTitle: "Samudrika & Palmistry",
    hiTitle: "सामुद्रिक एवं हस्तरेखा शास्त्र",
    enPoints: [
      "Hand-line vitality & mount strength assessments",
      "Vivah Rekha reading & marriage insights",
      "Helpful when exact birth time is uncertain",
    ],
    hiPoints: [
      "हस्तरेखा, जीवन ऊर्जा व पर्वत बल का आकलन",
      "विवाह रेखा द्वारा दांपत्य मार्गदर्शन",
      "जन्म समय अज्ञात होने पर उपयोगी विकल्प",
    ],
  },
];

export interface PanditGalleryItem {
  title: string;
  imageUrl: string;
  caption: string;
}

export function PanditJiClient({
  gallery = [],
}: {
  gallery?: PanditGalleryItem[];
}) {
  const langPillId = useId();
  const { lang, setLang } = useLanguage();
  const [activePhotoIdx, setActivePhotoIdx] = useState(0);
  const heroPhoto = gallery[activePhotoIdx] ?? gallery[0];

  return (
    <div className="space-y-12">
      {/* Hero */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        <div className="lg:col-span-7 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-gold-dark">
              {lang === "hi" ? "वरिष्ठ ज्योतिषाचार्य डेस्क · वर्ष 2005 से" : "Chief Vedic Advisory Desk · Est. 2005 Rohini Delhi"}
            </p>
            <div className="inline-flex rounded-xl border border-gold/30 bg-cream p-1">
              {(["en", "hi"] as const).map((l) => {
                const active = lang === l;
                return (
                  <button
                    key={l}
                    type="button"
                    onClick={() => setLang(l)}
                    className={`relative px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
                      active ? "text-gold-soft" : "text-maroon-mid/85 hover:text-maroon"
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId={`pj-lang-${langPillId}`}
                        transition={{ type: "spring", stiffness: 380, damping: 32 }}
                        className="absolute inset-0 rounded-lg bg-maroon"
                      />
                    )}
                    <span className="relative z-10">{l === "en" ? "English" : "हिन्दी"}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <h1 className="font-serif text-3xl sm:text-5xl font-bold text-maroon-deep leading-tight tracking-tight">
            {lang === "hi" ? "पं. संतोष कुमार शास्त्री" : "Pt. Santosh Kumar Shastri"}
          </h1>

          <p className="text-base sm:text-lg text-maroon-mid/85 leading-relaxed max-w-2xl">
            {lang === "hi"
              ? "20 वर्षों से अधिक अनुभव के साथ दिल्ली एनसीआर एवं प्रवासी भारतीय परिवारों के लिए प्रमाणित अष्टकूट कुंडली मिलान, मांगलिक परिहार, शुभ विवाह मुहूर्त एवं वास्तु परामर्श।"
              : "For over two decades from Sector 15 Rohini, New Delhi, Pt. Santosh Kumar Shastri has guided Indian and NRI families with unhurried, non-fearmongering Jyotish reviews, Muhurat fixing, and Parashari Parihara."}
          </p>

          <div className="flex flex-wrap gap-3 pt-1">
            <a
              href={BRAND_INFO.phoneHref}
              className="inline-flex items-center gap-2 rounded-xl bg-maroon px-5 py-3 text-sm font-semibold text-gold-soft hover:bg-maroon-deep transition-colors"
            >
              <PhoneCall className="h-4 w-4" />
              <span>{BRAND_INFO.phoneDisplay}</span>
            </a>
            <Link
              href="/kundli-matching"
              className="inline-flex items-center rounded-xl border border-gold/35 bg-cream px-5 py-3 text-sm font-semibold text-maroon hover:bg-ivory transition-colors"
            >
              {lang === "hi" ? "36-गुण कुंडली मिलान करें →" : "Open 36-Guna Matchmaker →"}
            </Link>
          </div>
        </div>

        <div className="lg:col-span-5">
          <div className="overflow-hidden rounded-3xl border border-gold/30 bg-cream p-3 shadow-md">
            <img
              src={heroPhoto?.imageUrl ?? "/images/vedic-kundli-brass.webp"}
              alt={heroPhoto?.title ?? (lang === "hi" ? "वैदिक ज्योतिष और कुंडली परामर्श डेस्क" : "Traditional Vedic Patrika & Jyotish Advisory Desk")}
              className="w-full h-72 sm:h-80 rounded-2xl object-cover object-[50%_18%]"
            />
            <div className="px-2 pt-3 pb-1 flex flex-wrap items-center justify-between gap-2 text-xs text-maroon-mid/85">
              <span>{heroPhoto?.title ?? "Sector 15, Rohini · New Delhi"}</span>
              {gallery.length > 1 ? (
                <div className="flex items-center gap-1.5" role="group" aria-label={lang === "hi" ? "पंडित जी गैलरी चयन" : "Pandit Ji gallery selector"}>
                  {gallery.map((g, idx) => (
                    <button
                      key={`${g.imageUrl}-${idx}`}
                      type="button"
                      onClick={() => setActivePhotoIdx(idx)}
                      aria-label={g.title || `Photo ${idx + 1}`}
                      aria-pressed={idx === activePhotoIdx}
                      className={`h-8 w-8 rounded-full overflow-hidden border-2 transition-transform ${
                        idx === activePhotoIdx ? "border-maroon scale-110 ring-2 ring-gold/50" : "border-gold/40 opacity-80 hover:opacity-100"
                      }`}
                    >
                      <img src={g.imageUrl} alt="" className="h-full w-full object-cover object-[50%_18%]" />
                    </button>
                  ))}
                </div>
              ) : (
                <span className="font-semibold text-maroon">Kashi Parampara · Hindi &amp; English</span>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* 5 Vedic Disciplines */}
      <section className="space-y-6">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-gold-dark">
            {lang === "hi" ? "पाँच शास्त्रीय विशेषज्ञताएँ" : "Five Classical Disciplines"}
          </p>
          <h2 className="mt-1 font-serif text-2xl sm:text-3xl font-bold text-maroon-deep">
            {lang === "hi" ? "व्यक्तिगत परामर्श क्षेत्र" : "Advisory Scope & Services"}
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {DISCIPLINES.map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.enTitle} className="rounded-3xl border border-gold/25 bg-cream p-6 space-y-3 shadow-sm">
                <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-maroon/10 text-maroon">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="font-serif text-lg font-bold text-maroon-deep">
                  {lang === "hi" ? item.hiTitle : item.enTitle}
                </h3>
                <ul className="space-y-2 text-xs sm:text-sm text-maroon-mid/85 leading-snug">
                  {(lang === "hi" ? item.hiPoints : item.enPoints).map((point) => (
                    <li key={point} className="flex items-start gap-2.5">
                      <span
                        aria-hidden="true"
                        className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-gold-dark"
                      />
                      <span>{point}</span>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      </section>

      {/* Free Self-Service Tools Strip */}
      <section className="rounded-3xl border border-gold/25 bg-ivory/80 p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-2 max-w-xl">
          <h2 className="font-serif text-2xl font-bold text-maroon-deep">
            {lang === "hi" ? "परामर्श से पहले निःशुल्क रिपोर्ट देखें" : "Prepare Your Charts Free Before Booking"}
          </h2>
          <p className="text-sm text-maroon-mid/85">
            {lang === "hi"
              ? "हमारे सभी 36-गुण, 10 पोरुथम, दशमांश व विवाह मुहूर्त उपकरण बिना किसी शुल्क के सीधे ऑनलाइन उपलब्ध हैं।"
              : "Generate 36-Guna Ashtakoot, 10-Porutham, D9 Navamsa, Ashtakavarga and 24-month Vivah Muhurat PDFs completely free right on our site."}
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Link href="/free-kundli" className="rounded-xl border border-gold/30 bg-cream px-4 py-2.5 text-xs font-semibold text-maroon hover:bg-white">
            {lang === "hi" ? "निःशुल्क जन्म कुंडली" : "Free Janam Kundli"}
          </Link>
          <Link href="/manglik-dosha" className="rounded-xl border border-gold/30 bg-cream px-4 py-2.5 text-xs font-semibold text-maroon hover:bg-white">
            {lang === "hi" ? "मांगलिक दोष जांच" : "Manglik Checker"}
          </Link>
          <Link href="/kundli-matching" className="rounded-xl bg-maroon px-4 py-2.5 text-xs font-semibold text-gold-soft hover:bg-maroon-deep">
            {lang === "hi" ? "36-गुण मिलान" : "36-Guna Matching"}
          </Link>
        </div>
      </section>

      {gallery.length > 0 && (
        <section className="space-y-4">
          <h2 className="font-serif text-2xl font-bold text-maroon-deep">
            {lang === "hi" ? "कार्यालय एवं परामर्श झलकियाँ" : "Rohini Desk & Advisory Gallery"}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {gallery.map((g, i) => (
              <div key={i} className="overflow-hidden rounded-2xl border border-gold/25 bg-cream">
                <img src={g.imageUrl} alt={g.title} className="w-full h-56 object-cover object-[50%_18%]" />
                <div className="p-3">
                  <p className="font-serif text-sm font-bold text-maroon-deep">{g.title}</p>
                  <p className="text-xs text-maroon-mid/85 mt-0.5">{g.caption}</p>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Consultation Booking Form */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-5 space-y-4">
          <h2 className="font-serif text-2xl font-bold text-maroon-deep">
            {lang === "hi" ? "व्यक्तिगत परामर्श बुक करें" : "Book a Private Family Session"}
          </h2>
          <p className="text-sm text-maroon-mid/85 leading-relaxed">
            {lang === "hi"
              ? "रोहिणी सेक्टर-15 कार्यालय में व्यक्तिगत भेंट अथवा ज़ूम/फ़ोन द्वारा परिवार के साथ सुरक्षित परामर्श। जन्म तिथि, समय व स्थान की जानकारी भेजें।"
              : "Meet in person at Sector 15 Rohini, New Delhi, or connect over Video / Phone with both families present. Share birth details for your session request below."}
          </p>
          <img
            src="/images/concierge-family.webp"
            alt="JustShadi family matchmaking consultation desk"
            className="w-full h-56 rounded-2xl object-cover border border-gold/25"
          />
        </div>
        <div className="lg:col-span-7">
          <PanditSlotBooking
            id="pj-slot-booking"
            source="pandit_ji"
            overrideLang={lang}
          />
        </div>
      </section>
    </div>
  );
}
