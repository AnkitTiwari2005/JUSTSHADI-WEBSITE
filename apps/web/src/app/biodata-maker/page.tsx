import type { Metadata } from "next";
import { BRAND_INFO } from "@justshadi/shared";
import { BiodataMakerClient } from "@/components/BiodataMakerClient";
import { JsonLd } from "@/components/JsonLd";

export const metadata: Metadata = {
  title: "Free Indian Marriage Biodata Maker (PDF & WhatsApp)",
  description:
    "Design a respectful Indian marriage biodata in seconds with choice of royal ivory, wine burgundy, or classic theme, portrait upload, A4 PDF download & WhatsApp share.",
  alternates: { canonical: "/biodata-maker" },
};

export default function BiodataMakerPage() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: "JustShadi Marriage Biodata Studio",
    url: `${BRAND_INFO.siteUrl}/biodata-maker`,
    applicationCategory: "UtilitiesApplication",
    operatingSystem: "Any",
    offers: { "@type": "Offer", price: "0", priceCurrency: "INR" },
    provider: { "@id": `${BRAND_INFO.siteUrl}/#organization` },
  };

  return (
    <>
      <JsonLd data={jsonLd} />
      <BiodataMakerClient />
    </>
  );
}
