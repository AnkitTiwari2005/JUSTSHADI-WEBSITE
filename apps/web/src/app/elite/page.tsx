import React from "react";
import Image from "next/image";
import { ShieldCheck, Lock, Users, Crown } from "lucide-react";
import { BRAND_INFO } from "@justshadi/shared";
import { LeadEnquiryInlineForm } from "@/components/LeadEnquiryInlineForm";

export const metadata = {
  title: "JustShadi Elite | Confidential HNI Matchmaking",
  description: "Invitation-only off-directory family introductions guided personally from Sector 15, Rohini.",
  alternates: { canonical: "/elite" },
};

export default function ElitePage() {
  return (
    <div className="py-12 bg-ivory min-h-[82vh]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-10">
        <div data-fx-dark="true" className="relative overflow-hidden bg-maroon-deep jali text-ivory rounded-3xl p-8 sm:p-12 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center shadow-lift">
          <div className="lg:col-span-7 space-y-4">
            <span className="text-xs font-bold uppercase tracking-widest text-gold-soft inline-flex items-center gap-1.5">
              <Crown className="w-4 h-4" /> By Invitation · Bespoke Concierge
            </span>
            <h1 className="font-serif text-4xl sm:text-5xl font-bold text-white leading-tight">
              JustShadi Elite
            </h1>
            <p className="text-sm sm:text-base text-ivory/85 leading-relaxed">
              Off-directory confidential introductions curated personally by senior advisors at {BRAND_INFO.legalEntity} for industrialist families, senior medical consultants, chartered practitioners, and global NRIs.
            </p>
          </div>
          <div className="lg:col-span-5 relative aspect-[4/3] rounded-2xl overflow-hidden border-2 border-gold/45">
            <Image src="/images/concierge-family.webp" alt="Elite family advisory session" fill sizes="420px" className="object-cover" />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {[
            {
              icon: Lock,
              title: "Off-Directory Privacy",
              body: "Elite biodatas are never indexed in public search engines or open swipe feeds — shared strictly one family at a time.",
            },
            {
              icon: ShieldCheck,
              title: "Verified Pedigree & Background",
              body: "Includes personal family verification visits in Delhi NCR, education/qualification validation & discrete background checks.",
            },
            {
              icon: Users,
              title: "Senior Relationship Partner",
              body: "One dedicated senior RM coordinates calls, Jyotish Kundli comparison, and private family meetings on your schedule.",
            },
          ].map(({ icon: Icon, title, body }) => (
            <div key={title} className="bg-cream border border-gold/35 rounded-3xl p-6 space-y-2.5 shadow-card">
              <Icon className="w-6 h-6 text-gold-dark" />
              <h2 className="font-serif text-2xl font-bold text-maroon-deep">{title}</h2>
              <p className="text-xs sm:text-sm text-ink-muted leading-relaxed">{body}</p>
            </div>
          ))}
        </div>

        <LeadEnquiryInlineForm
          source="elite"
          serviceSlug="elite-matchmaking"
          heading="Request a Private JustShadi Elite Consultation"
          buttonLabel="Submit Confidential Elite Enquiry →"
        />
      </div>
    </div>
  );
}
