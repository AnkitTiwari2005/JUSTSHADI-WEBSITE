import type { Metadata } from "next";
import { MEMBERSHIP_PLANS } from "@justshadi/shared";
import { MembershipClient } from "@/components/MembershipClient";
import { JsonLd } from "@/components/JsonLd";

export const metadata: Metadata = {
  title: "Membership Plans & Transparent Pricing",
  description:
    "Compare JustShadi Free, Silver, Gold, and Platinum matrimony plans. Monthly & annual billing with 18% GST tax invoices via Razorpay or Rohini Desk.",
  alternates: { canonical: "/membership" },
  openGraph: {
    title: "Membership Plans | JustShadi Matrimony",
    description: "Transparent Free, Silver, Gold & Platinum plans for verified Indian families.",
    url: "/membership",
  },
};

export default function MembershipPage() {
  const offerCatalog = {
    "@context": "https://schema.org",
    "@type": "OfferCatalog",
    name: "JustShadi Matrimonial Membership Plans",
    itemListElement: MEMBERSHIP_PLANS.map((p) => ({
      "@type": "Offer",
      name: `${p.name} Plan`,
      price: String(p.monthlyInr),
      priceCurrency: "INR",
      description: p.features.join("; "),
      url: `https://justshadi.in/app/upgrade?plan=${p.code.toLowerCase()}`,
    })),
  };

  return (
    <>
      <JsonLd data={offerCatalog} />
      <MembershipClient />
    </>
  );
}
