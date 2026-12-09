import React from "react";
import Link from "next/link";
import { getSiteRuntimeData } from "@/lib/profile-service";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Frequently Asked Questions | JustShadi",
  description: "Answers on progressive 45s registration, Gotra exclusion, Blue-Shield ID checks, Family Mode & DPDP privacy.",
};

export default async function FaqPage() {
  const site = await getSiteRuntimeData();

  return (
    <div className="py-12 bg-ivory min-h-[82vh]">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 space-y-8">
        <div>
          <span className="text-xs font-bold uppercase tracking-widest text-gold-dark">Help &amp; Clarity</span>
          <h1 className="font-serif text-4xl sm:text-5xl font-bold text-maroon-deep mt-1">Frequently Asked Questions</h1>
        </div>

        <div className="space-y-4">
          {site.faqs.map((f) => (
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
