import type { Metadata } from "next";
import { BRAND_INFO } from "@justshadi/shared";
import { KundliMatchingClient } from "@/components/KundliMatchingClient";
import { JsonLd } from "@/components/JsonLd";

export const metadata: Metadata = {
  title: "Free 36-Guna Ashtakoot Kundli Matching (English & हिंदी)",
  description:
    "Instant Sidereal Lahiri 36-Guna Ashtakoot Kundli Milan, Nadi & Bhakoot checks, and Manglik comparison in English and Hindi with zero login required.",
  alternates: { canonical: "/kundli-matching" },
};

export default function KundliMatchingPage() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: "JustShadi 36-Guna Ashtakoot Kundli Matcher",
    url: `${BRAND_INFO.siteUrl}/kundli-matching`,
    applicationCategory: "LifestyleApplication",
    operatingSystem: "Any",
    inLanguage: ["en-IN", "hi-IN"],
    offers: { "@type": "Offer", price: "0", priceCurrency: "INR" },
    provider: { "@id": `${BRAND_INFO.siteUrl}/#organization` },
  };

  return (
    <>
      <JsonLd data={jsonLd} />
      <KundliMatchingClient />
    </>
  );
}
