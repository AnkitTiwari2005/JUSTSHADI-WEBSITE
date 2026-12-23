import type { Metadata } from "next";
import Link from "next/link";
import { BRAND_INFO } from "@justshadi/shared";
import { JsonLd } from "@/components/JsonLd";

export const metadata: Metadata = {
  title: "Terms of Use & Member Code of Conduct",
  description:
    "Binding Terms of Use for JustShadi matrimonial portal, age eligibility, verified conduct, Family Mode responsibilities, and Indian jurisdiction.",
  alternates: { canonical: "/terms" },
};

export default function TermsPage() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "WebPage",
    name: "JustShadi Terms of Use",
    url: `${BRAND_INFO.siteUrl}/terms`,
    publisher: { "@id": `${BRAND_INFO.siteUrl}/#organization` },
  };

  return (
    <div className="mx-auto max-w-[920px] px-4 sm:px-6 lg:px-8 py-12">
      <JsonLd data={jsonLd} />
      <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-maroon">
        Service Agreement · Last Updated: 23 December 2026
      </p>
      <h1 className="font-display text-3xl sm:text-4xl font-semibold text-maroon-deep mt-2">
        Terms of Use &amp; Member Conduct
      </h1>
      <div className="mt-6 space-y-5 bg-cream border border-line rounded-3xl p-6 sm:p-8 text-sm text-muted leading-relaxed">
        <section>
          <h2 className="font-display text-lg font-semibold text-maroon-deep">1. Eligibility &amp; Lawful Intent</h2>
          <p className="mt-1.5">
            {BRAND_INFO.brandName}, operated by {BRAND_INFO.legalEntity}, is strictly a genuine matrimonial matchmaking
            service. Registrants must be legally eligible for marriage under applicable Indian law: at least{" "}
            <strong>18 years of age for brides</strong> and <strong>21 years of age for grooms</strong>, unmarried or
            legally divorced/widowed with truthful disclosure. Commercial solicitation, dating/hookup misuse, scraping, or
            multiple duplicate identities are strictly prohibited.
          </p>
        </section>

        <section>
          <h2 className="font-display text-lg font-semibold text-maroon-deep">
            2. Blue-Shield Verification &amp; Disclaimer
          </h2>
          <p className="mt-1.5">
            &ldquo;Blue-Shield Verified&rdquo; confirms OTP phone ownership plus staff review of a government photo ID
            matched against self-submitted profile basics. While our Rohini desk takes sincere care to reject fake
            submissions and offer optional Background Verification services, families are advised to perform independent
            in-person due diligence prior to formal engagement or marriage.
          </p>
        </section>

        <section>
          <h2 className="font-display text-lg font-semibold text-maroon-deep">
            3. Membership Modes, Free Access &amp; Paid Upgrades
          </h2>
          <p className="mt-1.5">
            JustShadi supports a platform Pricing Mode configured by management. Whenever an introductory Free mode is
            active, core connections may be unlocked at zero charge; paid Silver, Gold, Platinum, and Concierge plans apply
            clear upfront fees (inclusive of 18% GST) as published on{" "}
            <Link href="/membership" className="text-maroon underline">
              /membership
            </Link>{" "}
            and confirmed on Razorpay checkout prior to payment. Plan fees cover platform features or concierge effort and
            do not guarantee marriage outcomes.
          </p>
        </section>

        <section>
          <h2 className="font-display text-lg font-semibold text-maroon-deep">
            4. Family Mode Co-Management &amp; Acceptable Behaviour
          </h2>
          <p className="mt-1.5">
            When you invite parents or guardians as Family Mode delegates, you authorise them to inspect matches and send
            interests on your behalf (billing, account deletion, and delegate revocation remain exclusive to the primary
            account owner). Abusive messages, non-consensual screenshot redistribution, dowry demands, or impersonation
            result in immediate permanent termination and reporting where unlawful.
          </p>
        </section>

        <section>
          <h2 className="font-display text-lg font-semibold text-maroon-deep">
            5. Governing Law, Grievance &amp; Jurisdiction
          </h2>
          <p className="mt-1.5">
            These Terms are governed by the laws of India, including the Information Technology Act, 2000, Consumer
            Protection (E-Commerce) Rules, 2020, and the DPDP Act, 2023. Disputes are subject to the exclusive
            jurisdiction of competent courts in <strong>New Delhi, India</strong>. Contact{" "}
            <a href={`mailto:${BRAND_INFO.grievanceEmail}`} className="text-maroon underline">
              {BRAND_INFO.grievanceEmail}
            </a>{" "}
            for formal notices.
          </p>
        </section>
      </div>
    </div>
  );
}
