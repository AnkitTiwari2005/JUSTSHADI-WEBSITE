import type { Metadata } from "next";
import { BRAND_INFO } from "@justshadi/shared";
import { WeddingBudgetClient } from "@/components/WeddingBudgetClient";
import { JsonLd } from "@/components/JsonLd";

export const metadata: Metadata = {
  title: "Indian Wedding Budget & Guest Cost Planner (Free PDF)",
  description:
    "Plan your Indian wedding budget across venue, mandap, catering, jewellery, photography, and rituals per guest count and save as PDF free.",
  alternates: { canonical: "/wedding-budget" },
};

export default function WeddingBudgetPage() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: "JustShadi Indian Wedding Budget Planner",
    url: `${BRAND_INFO.siteUrl}/wedding-budget`,
    applicationCategory: "FinanceApplication",
    operatingSystem: "Any",
    offers: { "@type": "Offer", price: "0", priceCurrency: "INR" },
    provider: { "@id": `${BRAND_INFO.siteUrl}/#organization` },
  };

  return (
    <>
      <JsonLd data={jsonLd} />
      <WeddingBudgetClient />
    </>
  );
}
