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

const MEMBERSHIP_FAQS = [
  {
    q: "Which payment methods do you accept?",
    a: "All major UPI apps, Visa/Mastercard/RuPay debit and credit cards, net banking via Razorpay, or direct UPI/cash payment at our Sector 9 Rohini office desk.",
  },
  {
    q: "Do plans auto-renew automatically without notice?",
    a: "No. Plans never auto-renew silently unless you explicitly opt in—your family retains complete billing control.",
  },
  {
    q: "Can I upgrade mid-cycle and receive a GST invoice?",
    a: "Yes. Unused balance is adjusted on upgrades, and every paid order automatically generates a downloadable 18% GST tax invoice inside your Member Portal.",
  },
  {
    q: "What is JustShadi's Promotional Free Mode?",
    a: "When the master Free Mode is active, verified members can send interests and chat without checkout gates; switch toggles dynamically without locking existing conversations.",
  },
  {
    q: "What is your refund policy?",
    a: "Unactivated membership purchases or duplicate billing errors are reviewed within 7 days cleanly under our published Refund Policy.",
  },
];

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

  const faqSchema = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: MEMBERSHIP_FAQS.map((f) => ({
      "@type": "Question",
      name: f.q,
      acceptedAnswer: { "@type": "Answer", text: f.a },
    })),
  };

  return (
    <>
      <JsonLd data={offerCatalog} />
      <JsonLd data={faqSchema} />
      <MembershipClient faqs={MEMBERSHIP_FAQS} />
    </>
  );
}
