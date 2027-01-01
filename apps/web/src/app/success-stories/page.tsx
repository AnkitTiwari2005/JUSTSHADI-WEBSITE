import React from "react";
import Image from "next/image";
import Link from "next/link";
import { getSiteRuntimeData } from "@/lib/profile-service";
import { Bi } from "@/components/Bilingual";

export const revalidate = 120;

export const metadata = {
  title: "Couple Success Stories",
  description: "Wedding celebrations from JustShadi families, shared only with their written consent.",
  alternates: { canonical: "/success-stories" },
};

export default async function SuccessStoriesPage() {
  const site = await getSiteRuntimeData();

  return (
    <div className="py-12 sm:py-16 bg-ivory min-h-[82vh]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-10">
        <div data-fx-dark="true" className="relative overflow-hidden bg-maroon-deep jali text-ivory rounded-3xl p-8 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center shadow-lift">
          <div className="lg:col-span-7 space-y-3">
            <span className="text-xs font-bold uppercase tracking-widest text-gold-soft">
              <Bi en="Published Only With Written Consent" hi="केवल लिखित सहमति से प्रकाशित" />
            </span>
            <h1 className="font-serif text-3xl sm:text-5xl font-bold text-white">
              <Bi en="Real Families, Shared Celebrations" hi="सच्चे परिवार, मंगलमयी विवाह" />
            </h1>
            <p className="text-sm sm:text-base text-ivory/85 leading-relaxed">
              <Bi
                en={`${site.stories.length} couple celebration${site.stories.length === 1 ? "" : "s"}, each shared by the families themselves. We never publish a photograph without written consent.`}
                hi={`परिवारों द्वारा स्वयं साझा किए गए ${site.stories.length} मंगल विवाह। हम बिना लिखित अनुमति कभी किसी की तस्वीर प्रकाशित नहीं करते।`}
              />
            </p>
            <div className="pt-2">
              <Link href="/contact" className="min-h-[44px] inline-flex items-center px-6 py-2.5 rounded-full bg-gold text-maroon-deep text-xs font-bold hover:bg-gold-soft">
                <Bi en="Share Your Wedding Story →" hi="अपनी विवाह कहानी साझा करें →" />
              </Link>
            </div>
          </div>
          <div className="lg:col-span-5 grid grid-cols-2 gap-3">
            <div className="relative aspect-[3/4] arch overflow-hidden border-2 border-gold/50">
              <Image src="/images/hero-mandap.webp" alt="Mandap wedding portrait" fill sizes="260px" className="object-cover object-top" />
            </div>
            <div className="relative aspect-[3/4] arch overflow-hidden border-2 border-gold/50 mt-6">
              <Image src="/images/hero-story-couple.webp" alt="Couple celebration portrait" fill sizes="260px" className="object-cover object-top" />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {site.stories.map((st) => (
            <article key={st.id} className="bg-cream border border-gold/35 rounded-3xl overflow-hidden shadow-card flex flex-col sm:flex-row">
              <div className="relative sm:w-44 aspect-[4/3] sm:aspect-auto shrink-0">
                <Image src={st.photoStorageKey || "/images/hero-story-couple.webp"} alt={st.coupleNames} fill sizes="220px" className="object-cover object-top" />
              </div>
              <div className="p-6 space-y-2">
                <div className="text-[11px] font-bold uppercase tracking-wider text-gold-dark">
                  {st.marriedDateLabel} · {st.cityLabel}
                </div>
                <h2 className="font-serif text-2xl font-bold text-maroon-deep">{st.coupleNames}</h2>
                <p className="text-xs sm:text-sm text-ink-muted leading-relaxed italic">&ldquo;{st.quote}&rdquo;</p>
              </div>
            </article>
          ))}
        </div>
      </div>
    </div>
  );
}
