import React from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { getSiteRuntimeData } from "@/lib/profile-service";
import { JsonLd } from "@/components/JsonLd";

export const revalidate = 120;

export const metadata: Metadata = {
  title: "Frequently Asked Questions",
  description: "Answers on progressive 45s registration, Gotra exclusion, Blue-Shield ID checks, Family Mode & DPDP 2023 privacy.",
  alternates: { canonical: "/faq" },
};

const FALLBACK_FAQS = [
  {
    id: "faq-fallback-1",
    question: "How long does it take to register on JustShadi?",
    answer:
      "Stage 0 signup takes around 45 seconds using 7 core details and explicit DPDP 2023 consent. Physical, career, horoscope, and family details unlock progressively later only when you need them.",
  },
  {
    id: "faq-fallback-2",
    question: "How does JustShadi protect my phone number, surname, and employer name?",
    answer:
      "Unauthenticated visitors only see first name plus initial and a masked job sector. Full mobile contact, full surname, and employer identity stay locked until two verified members mutually accept an Interest.",
  },
  {
    id: "faq-fallback-3",
    question: "What is Family Mode co-management?",
    answer:
      "Parents or siblings receive their own Mobile OTP login. They can view your profile and matches, and you choose what else they may do: shortlist, answer interests, chat or edit your biodata. Privacy, payments and account deletion stay with you, and you can remove their access in one click.",
  },
  {
    id: "faq-fallback-4",
    question: "Is the 36-Guna Ashtakoot Kundli calculator accurate and free?",
    answer:
      "Yes. JustShadi uses Sidereal Lahiri Chitrapaksha planetary calculations with Nadi and Bhakoot cancellation checks in English and Hindi, completely free without registration.",
  },
];

export default async function FaqPage() {
  const site = await getSiteRuntimeData();
  const faqs = site.faqs.length > 0 ? site.faqs : FALLBACK_FAQS;

  const faqSchema = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((f) => ({
      "@type": "Question",
      name: f.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: f.answer,
      },
    })),
  };

  return (
    <div className="py-12 bg-ivory min-h-[82vh]">
      <JsonLd data={faqSchema} />
      <div className="max-w-4xl mx-auto px-4 sm:px-6 space-y-8">
        <div>
          <span className="text-xs font-bold uppercase tracking-widest text-gold-dark">Help &amp; Clarity</span>
          <h1 className="font-serif text-4xl sm:text-5xl font-bold text-maroon-deep mt-1">Frequently Asked Questions</h1>
        </div>

        <div className="space-y-4">
          {faqs.map((f) => (
            <details key={f.id} open className="bg-cream border border-gold/35 rounded-2xl p-5 sm:p-6 shadow-card">
              <summary className="font-serif text-xl font-bold text-maroon-deep cursor-pointer">{f.question}</summary>
              <p className="text-sm text-ink-muted leading-relaxed mt-3">{f.answer}</p>
            </details>
          ))}
        </div>

        <div className="text-center pt-4">
          <Link href="/contact" className="min-h-[44px] inline-flex items-center px-6 rounded-full bg-maroon-deep text-ivory text-xs font-bold">
            Ask Rohini Desk Directly →
          </Link>
        </div>
      </div>
    </div>
  );
}
