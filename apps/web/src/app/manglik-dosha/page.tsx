import type { Metadata } from "next";
import { ManglikDoshaClient } from "@/components/ManglikDoshaClient";
import { JsonLd } from "@/components/JsonLd";

export const metadata: Metadata = {
  title: "Free Manglik Dosha & Kuja Exception Checker",
  description:
    "Check Mars (Kuja) Bhava placement across houses 1, 2, 4, 7, 8, and 12 with classical Parashari cancellation rules instantly.",
  alternates: { canonical: "/manglik-dosha" },
};

export default function ManglikDoshaPage() {
  const schema = {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: "JustShadi Manglik Dosha Checker",
    applicationCategory: "LifestyleApplication",
    operatingSystem: "Web",
    offers: { "@type": "Offer", price: "0", priceCurrency: "INR" },
    url: "https://justshadi.in/manglik-dosha",
  };
  return (
    <>
      <JsonLd data={schema} />
      <ManglikDoshaClient />
    </>
  );
}
