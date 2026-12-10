import type { Metadata } from "next";
import { FreeKundliClient } from "@/components/FreeKundliClient";
import { JsonLd } from "@/components/JsonLd";

export const metadata: Metadata = {
  title: "Free Janam Kundli Calculator & Lagna Chart",
  description:
    "Compute free Sidereal Lahiri Moon Rashi, Nakshatra Pada, Lagna Ascendant and North-Indian Bhava chart online with city timezone accuracy.",
  alternates: { canonical: "/free-kundli" },
};

export default function FreeKundliPage() {
  const schema = {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: "JustShadi Free Janam Kundli Calculator",
    applicationCategory: "LifestyleApplication",
    operatingSystem: "Web",
    offers: { "@type": "Offer", price: "0", priceCurrency: "INR" },
    url: "https://justshadi.in/free-kundli",
  };
  return (
    <>
      <JsonLd data={schema} />
      <FreeKundliClient />
    </>
  );
}
