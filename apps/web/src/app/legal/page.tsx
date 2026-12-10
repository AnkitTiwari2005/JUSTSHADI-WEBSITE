import type { Metadata } from "next";
import Link from "next/link";
import { BRAND_INFO } from "@justshadi/shared";
import { JsonLd } from "@/components/JsonLd";

export const metadata: Metadata = {
  title: "Legal Notice, Imprint & Safety Compliance",
  description:
    "Official corporate imprint, Rohini office registration disclosures, Grievance Officer details, and DPDP/IT Rules 2021 compliance hub for JustShadi.",
  alternates: { canonical: "/legal" },
};

export default function LegalPage() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "WebPage",
    name: "JustShadi Legal & Compliance Hub",
    url: `${BRAND_INFO.siteUrl}/legal`,
    publisher: { "@id": `${BRAND_INFO.siteUrl}/#organization` },
  };

  return (
    <div className="mx-auto max-w-[920px] px-4 sm:px-6 lg:px-8 py-12">
      <JsonLd data={jsonLd} />
      <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-maroon">
        Statutory Disclosures &amp; Governance
      </p>
      <h1 className="font-display text-3xl sm:text-4xl font-semibold text-maroon-deep mt-2">
        Legal Notice &amp; Compliance Hub
      </h1>
      <div className="mt-6 space-y-5 bg-cream border border-line rounded-3xl p-6 sm:p-8 text-sm text-muted leading-relaxed">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 rounded-2xl bg-ivory-deep/50 border border-line p-5">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-maroon">Operating Entity</p>
            <p className="font-semibold text-maroon-deep mt-1">{BRAND_INFO.legalEntity}</p>
            <p className="mt-1">Brand Name: {BRAND_INFO.brandName} (Est. {BRAND_INFO.foundedYear})</p>
            <p>Head Office: {BRAND_INFO.officeAddress}</p>
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-maroon">Official Desks</p>
            <p className="mt-1">Landline: {BRAND_INFO.phoneDisplay} ({BRAND_INFO.hoursIst})</p>
            <p>WhatsApp Concierge: +91 {BRAND_INFO.whatsappDisplay}</p>
            <p>Support: {BRAND_INFO.supportEmail}</p>
            <p>Grievance Officer: {BRAND_INFO.advisorName} ({BRAND_INFO.grievanceEmail})</p>
          </div>
        </div>

        <section>
          <h2 className="font-display text-lg font-semibold text-maroon-deep">
            IT (Intermediary Guidelines) Rules 2021 &amp; DPDP Act 2023 Notice
          </h2>
          <p className="mt-1.5">
            Member-uploaded biographies, preferences, and photos are verified for KYC integrity but originate from the
            respective families. Upon notice at{" "}
            <a href={`mailto:${BRAND_INFO.grievanceEmail}`} className="text-maroon underline">
              {BRAND_INFO.grievanceEmail}
            </a>{" "}
            or via in-app safety reporting, verified takedown requests for impersonation, non-consensual imagery, or
            inaccurate personal records are acted upon within 24–72 hours.
          </p>
        </section>

        <section>
          <h2 className="font-display text-lg font-semibold text-maroon-deep">
            GST &amp; E-Commerce Transparency
          </h2>
          <p className="mt-1.5">
            All paid membership prices listed on JustShadi display the applicable GST rate (18% GST added on self-serve
            plans and concierge retainers) prior to payment authorisation on Razorpay. Official B2B/B2C GST invoices are
            generated and stored in your account ledger.
          </p>
        </section>

        <div className="flex flex-wrap gap-3 pt-2">
          <Link href="/privacy" className="px-4 py-2 rounded-full border border-line bg-white text-maroon-deep font-semibold text-xs hover:bg-ivory">
            Privacy Policy (DPDP 2023)
          </Link>
          <Link href="/terms" className="px-4 py-2 rounded-full border border-line bg-white text-maroon-deep font-semibold text-xs hover:bg-ivory">
            Terms of Use
          </Link>
          <Link href="/refunds" className="px-4 py-2 rounded-full border border-line bg-white text-maroon-deep font-semibold text-xs hover:bg-ivory">
            Cancellation &amp; Refund Policy
          </Link>
          <Link href="/cookies" className="px-4 py-2 rounded-full border border-line bg-white text-maroon-deep font-semibold text-xs hover:bg-ivory">
            Cookie Preferences
          </Link>
          <Link href="/safety" className="px-4 py-2 rounded-full border border-line bg-white text-maroon-deep font-semibold text-xs hover:bg-ivory">
            Safety &amp; Verification Standards
          </Link>
        </div>
      </div>
    </div>
  );
}
