import type { Metadata } from "next";
import { BRAND_INFO } from "@justshadi/shared";
import { CompatibilityQuizClient } from "@/components/CompatibilityQuizClient";
import { JsonLd } from "@/components/JsonLd";

export const metadata: Metadata = {
  title: "Match DNA Relationship Compatibility Quiz",
  description:
    "Answer 6 quick family & lifestyle alignment questions to discover your relationship archetype and power JustShadi's 6-Matrix Compatibility Engine.",
  alternates: { canonical: "/compatibility-quiz" },
};

export default function CompatibilityQuizPage() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: "JustShadi Match DNA Compatibility Quiz",
    url: `${BRAND_INFO.siteUrl}/compatibility-quiz`,
    applicationCategory: "LifestyleApplication",
    operatingSystem: "Any",
    offers: { "@type": "Offer", price: "0", priceCurrency: "INR" },
    provider: { "@id": `${BRAND_INFO.siteUrl}/#organization` },
  };

  return (
    <>
      <JsonLd data={jsonLd} />
      <CompatibilityQuizClient />
    </>
  );
}
