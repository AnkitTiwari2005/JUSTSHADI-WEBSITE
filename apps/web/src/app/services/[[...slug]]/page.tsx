import React from "react";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CONCIERGE_SERVICES, BRAND_INFO } from "@justshadi/shared";
import { getSiteRuntimeData } from "@/lib/profile-service";
import { CheckCircle2 } from "lucide-react";
import { LeadEnquiryInlineForm } from "@/components/LeadEnquiryInlineForm";

type ParamsPromise = Promise<{ slug?: string[] }>;

export async function generateStaticParams() {
  return [{ slug: [] }, ...CONCIERGE_SERVICES.map((s) => ({ slug: [s.slug] }))];
}

export default async function ServicesPage({ params }: { params: ParamsPromise }) {
  const { slug = [] } = await params;
  const site = await getSiteRuntimeData();
  const servicesList = site.services;

  if (slug.length === 0) {
    return (
      <div className="py-12 bg-ivory min-h-[82vh]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-10">
          <div className="bg-maroon-deep jali text-ivory rounded-3xl p-8 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center shadow-lift">
            <div className="lg:col-span-7 space-y-3">
              <span className="text-xs font-bold uppercase tracking-widest text-gold-soft">Concierge &amp; Specialist Services</span>
              <h1 className="font-serif text-3xl sm:text-5xl font-bold text-white">White-glove guidance from hello to vidaai.</h1>
              <p className="text-sm sm:text-base text-ivory/85 max-w-2xl leading-relaxed">
                Nine specialist advisory, background verification, photography, NRI &amp; Vedic consultation desks backed by {BRAND_INFO.legalEntity}.
              </p>
            </div>
            <div className="lg:col-span-5 relative aspect-[4/3] rounded-2xl overflow-hidden border border-gold/45">
              <Image src="/images/concierge-family.jpg" alt="Indian family meeting matchmaker" fill sizes="420px" className="object-cover" />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {servicesList.map((svc, idx) => (
              <Link
                key={svc.slug}
                href={`/services/${svc.slug}`}
                className="p-6 rounded-3xl bg-cream border border-maroon/12 hover:border-gold shadow-card hover:shadow-lift transition-all flex flex-col justify-between gap-4"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs font-bold">
                    <span className="text-maroon-deep tabular-nums">0{idx + 1}</span>
                    <span className="text-gold-dark">{svc.priceLabel}</span>
                  </div>
                  <h2 className="font-serif text-2xl font-bold text-maroon-deep">{svc.name}</h2>
                  <p className="text-xs sm:text-sm text-ink-muted leading-relaxed">{svc.tagline}</p>
                </div>
                <span className="text-xs font-bold text-maroon-deep underline">Explore &amp; Book →</span>
              </Link>
            ))}
          </div>
        </div>
      </div>
    );
  }

  const service = servicesList.find((s) => s.slug === slug[0]);
  if (!service) notFound();

  return (
    <div className="py-12 bg-ivory min-h-[82vh]">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 space-y-8">
        <div className="bg-maroon-deep jali text-ivory rounded-3xl p-8 sm:p-10 space-y-4 shadow-lift">
          <div className="text-xs font-bold uppercase tracking-widest text-gold-soft">{service.priceLabel}</div>
          <h1 className="font-serif text-3xl sm:text-5xl font-bold text-white">{service.name}</h1>
          <p className="text-base text-ivory/85 max-w-2xl leading-relaxed">{service.tagline}</p>
        </div>

        <div className="bg-cream border border-gold/35 rounded-3xl p-8 space-y-5 shadow-card">
          <h2 className="font-serif text-2xl font-bold text-maroon-deep">What Is Included</h2>
          <ul className="space-y-3 text-sm">
            {service.deliverables.map((d) => (
              <li key={d} className="flex items-center gap-2.5">
                <CheckCircle2 className="w-5 h-5 text-gold-dark shrink-0" />
                <span>{d}</span>
              </li>
            ))}
          </ul>
          <div className="pt-4 border-t border-maroon/10 flex flex-wrap gap-3">
            <a href={BRAND_INFO.phoneHref} className="min-h-[44px] px-6 py-2.5 rounded-full bg-maroon-deep text-ivory text-xs font-bold inline-flex items-center">
              Call {BRAND_INFO.phoneDisplay}
            </a>
            <Link href="/services" className="min-h-[44px] px-5 py-2.5 rounded-full bg-ivory-deep text-maroon-deep text-xs font-bold inline-flex items-center">
              ← All 9 Services
            </Link>
          </div>
        </div>

        <LeadEnquiryInlineForm
          source="service"
          serviceSlug={service.slug}
          heading={`Book / Enquire About ${service.name}`}
          buttonLabel="Send Service Enquiry →"
        />
      </div>
    </div>
  );
}
