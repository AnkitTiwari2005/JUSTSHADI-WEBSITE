import React from "react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CONCIERGE_SERVICES, BRAND_INFO } from "@justshadi/shared";
import { getSiteRuntimeData } from "@/lib/profile-service";
import { CheckCircle2 } from "lucide-react";
import { LeadEnquiryInlineForm } from "@/components/LeadEnquiryInlineForm";
import { JsonLd } from "@/components/JsonLd";
import { Bi } from "@/components/Bilingual";
import { SERVICE_NAME_HI } from "@/lib/i18n-extended";

type ParamsPromise = Promise<{ slug?: string[] }>;

export async function generateStaticParams() {
  return [{ slug: [] }, ...CONCIERGE_SERVICES.map((s) => ({ slug: [s.slug] }))];
}

export async function generateMetadata({ params }: { params: ParamsPromise }): Promise<Metadata> {
  const { slug = [] } = await params;
  if (slug.length === 0) {
    return {
      title: "Concierge Matchmaking, Verification & Wedding Services",
      description:
        "Nine specialist advisory, background verification, portrait photography, NRI matchmaking & Vedic Pandit consultation services by JustShadi.",
      alternates: { canonical: "/services" },
    };
  }
  const site = await getSiteRuntimeData();
  const service = site.services.find((s) => s.slug === slug[0]) ?? CONCIERGE_SERVICES.find((s) => s.slug === slug[0]);
  if (!service) return {};
  return {
    title: `${service.name} (${service.priceLabel})`,
    description: service.tagline,
    alternates: { canonical: `/services/${service.slug}` },
  };
}

export default async function ServicesPage({ params }: { params: ParamsPromise }) {
  const { slug = [] } = await params;
  const site = await getSiteRuntimeData();
  const servicesList = site.services;

  if (slug.length === 0) {
    const indexJsonLd = {
      "@context": "https://schema.org",
      "@type": "CollectionPage",
      name: "JustShadi Concierge & Specialist Matrimony Services",
      url: `${BRAND_INFO.siteUrl}/services`,
      hasPart: servicesList.map((svc) => ({
        "@type": "Service",
        name: svc.name,
        description: svc.tagline,
        url: `${BRAND_INFO.siteUrl}/services/${svc.slug}`,
      })),
    };

    return (
      <div className="py-12 bg-ivory min-h-[82vh]">
        <JsonLd data={indexJsonLd} />
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-10">
          <div className="bg-maroon-deep jali text-ivory rounded-3xl p-8 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center shadow-lift">
            <div className="lg:col-span-7 space-y-3">
              <span className="text-xs font-bold uppercase tracking-widest text-gold-soft">
                <Bi en="Concierge & Specialist Services" hi="व्यक्तिगत व विशेषज्ञ विवाह सेवाएँ" />
              </span>
              <h1 className="font-serif text-3xl sm:text-5xl font-bold text-white">
                <Bi en="White-glove guidance from hello to vidaai." hi="पहले परिचय से शुभ विवाह तक संपूर्ण मार्गदर्शन।" />
              </h1>
              <p className="text-sm sm:text-base text-ivory/85 max-w-2xl leading-relaxed">
                <Bi
                  en={`Nine specialist advisory, background verification, photography, NRI & Vedic consultation desks backed by ${BRAND_INFO.legalEntity}.`}
                  hi={`${BRAND_INFO.legalEntity} द्वारा संचालित नौ विशेषज्ञ सलाहकार, सत्यापन, फ़ोटोग्राफ़ी, NRI एवं वैदिक ज्योतिष सेवाएँ।`}
                />
              </p>
            </div>
            <div className="lg:col-span-5 relative aspect-[4/3] rounded-2xl overflow-hidden border border-gold/45">
              <Image src="/images/concierge-family.webp" alt="Indian family meeting matchmaker" fill sizes="420px" className="object-cover" />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {servicesList.map((svc, idx) => {
              const hi = SERVICE_NAME_HI[svc.slug];
              return (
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
                  <h2 className="font-serif text-2xl font-bold text-maroon-deep"><Bi en={svc.name} hi={hi?.name ?? svc.name} /></h2>
                  <p className="text-xs sm:text-sm text-ink-muted leading-relaxed"><Bi en={svc.tagline} hi={hi?.tagline ?? svc.tagline} /></p>
                </div>
                <span className="text-xs font-bold text-maroon-deep underline"><Bi en="Explore & Book →" hi="विवरण देखें व बुक करें →" /></span>
              </Link>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  const service = servicesList.find((s) => s.slug === slug[0]);
  if (!service) notFound();

  const detailJsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Service",
        name: service.name,
        description: service.tagline,
        url: `${BRAND_INFO.siteUrl}/services/${service.slug}`,
        provider: { "@id": `${BRAND_INFO.siteUrl}/#organization` },
        areaServed: "IN",
        offers: {
          "@type": "Offer",
          price: String(service.priceInr),
          priceCurrency: "INR",
          availability: "https://schema.org/InStock",
        },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: BRAND_INFO.siteUrl },
          { "@type": "ListItem", position: 2, name: "Services", item: `${BRAND_INFO.siteUrl}/services` },
          { "@type": "ListItem", position: 3, name: service.name, item: `${BRAND_INFO.siteUrl}/services/${service.slug}` },
        ],
      },
    ],
  };

  return (
    <div className="py-12 bg-ivory min-h-[82vh]">
      <JsonLd data={detailJsonLd} />
      <div className="max-w-4xl mx-auto px-4 sm:px-6 space-y-8">
        <div className="bg-maroon-deep jali text-ivory rounded-3xl p-8 sm:p-10 space-y-4 shadow-lift">
          <div className="text-xs font-bold uppercase tracking-widest text-gold-soft">{service.priceLabel}</div>
          <h1 className="font-serif text-3xl sm:text-5xl font-bold text-white">
            <Bi en={service.name} hi={SERVICE_NAME_HI[service.slug]?.name ?? service.name} />
          </h1>
          <p className="text-base text-ivory/85 max-w-2xl leading-relaxed">
            <Bi en={service.tagline} hi={SERVICE_NAME_HI[service.slug]?.tagline ?? service.tagline} />
          </p>
        </div>

        <div className="bg-cream border border-gold/35 rounded-3xl p-8 space-y-5 shadow-card">
          <h2 className="font-serif text-2xl font-bold text-maroon-deep"><Bi en="What Is Included" hi="इस सेवा में क्या शामिल है" /></h2>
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
              <Bi en={`Call ${BRAND_INFO.phoneDisplay}`} hi={`कॉल ${BRAND_INFO.phoneDisplay}`} />
            </a>
            <Link href="/services" className="min-h-[44px] px-5 py-2.5 rounded-full bg-ivory-deep text-maroon-deep text-xs font-bold inline-flex items-center">
              <Bi en="← All 9 Services" hi="← सभी 9 सेवाएँ" />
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
