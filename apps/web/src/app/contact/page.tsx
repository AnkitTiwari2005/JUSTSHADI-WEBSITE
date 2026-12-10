import type { Metadata } from "next";
import { BRAND_INFO } from "@justshadi/shared";
import { ContactClient } from "@/components/ContactClient";
import { JsonLd } from "@/components/JsonLd";

export const metadata: Metadata = {
  title: "Contact JustShadi · Rohini New Delhi Desk",
  description:
    "Visit or contact Bhagyodya Matrimonial Centre in Rohini Sector 15, New Delhi on 011-41424098 or WhatsApp 92502 31375.",
  alternates: { canonical: "/contact" },
};

export default function ContactPage() {
  const localBiz = {
    "@context": "https://schema.org",
    "@type": "LocalBusiness",
    name: `${BRAND_INFO.brandName} · ${BRAND_INFO.legalEntity}`,
    url: "https://justshadi.in/contact",
    telephone: "+91-11-41424098",
    email: BRAND_INFO.supportEmail,
    address: {
      "@type": "PostalAddress",
      streetAddress: "Sector 15, Rohini",
      addressLocality: "New Delhi",
      addressRegion: "DL",
      postalCode: "110089",
      addressCountry: "IN",
    },
    openingHours: "Mo-Sa 10:00-19:00",
  };
  return (
    <>
      <JsonLd data={localBiz} />
      <ContactClient />
    </>
  );
}
