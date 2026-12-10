import type { Metadata } from "next";
import Link from "next/link";
import { BRAND_INFO } from "@justshadi/shared";
import { JsonLd } from "@/components/JsonLd";

export const metadata: Metadata = {
  title: "Cancellation & Refund Policy",
  description:
    "Clear refund eligibility, duplicate-charge reversal, GST credit notes, and concierge cancellation SLAs for JustShadi memberships and services.",
  alternates: { canonical: "/refunds" },
};

export default function RefundsPage() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "WebPage",
    name: "JustShadi Cancellation & Refund Policy",
    url: `${BRAND_INFO.siteUrl}/refunds`,
    publisher: { "@id": `${BRAND_INFO.siteUrl}/#organization` },
  };

  return (
    <div className="mx-auto max-w-[920px] px-4 sm:px-6 lg:px-8 py-12">
      <JsonLd data={jsonLd} />
      <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-maroon">
        Billing Transparency · Consumer Protection Compliance
      </p>
      <h1 className="font-display text-3xl sm:text-4xl font-semibold text-maroon-deep mt-2">
        Cancellation &amp; Refund Policy
      </h1>
      <div className="mt-6 space-y-5 bg-cream border border-line rounded-3xl p-6 sm:p-8 text-sm text-muted leading-relaxed">
        <section>
          <h2 className="font-display text-lg font-semibold text-maroon-deep">1. Self-Serve Membership Subscriptions</h2>
          <p className="mt-1.5">
            Self-serve Silver, Gold, and Platinum memberships grant immediate access to verified contact views, higher
            daily caps, profile boosts, and priority matching upon payment confirmation. Consequently, memberships are
            non-refundable once plan benefits (contact unlocks, priority boosts, or verified profile views) have been
            utilised. You may cancel auto-renewal or delete your profile anytime in{" "}
            <Link href="/app/settings" className="text-maroon underline">
              Settings
            </Link>{" "}
            so no future charges occur.
          </p>
        </section>

        <section>
          <h2 className="font-display text-lg font-semibold text-maroon-deep">
            2. Exceptions Covered by 100% Refund Guarantee
          </h2>
          <ul className="mt-2 list-disc pl-5 space-y-1.5">
            <li>
              <strong>Duplicate or Accidental Double Charges:</strong> Verified duplicate Razorpay transactions are
              refunded in full to the original payment method.
            </li>
            <li>
              <strong>Payment Charged While Free Mode Active:</strong> If an account was erroneously billed while the
              platform operated in complimentary promotional mode or failed to activate plan entitlements within 24 hours,
              a full refund is processed.
            </li>
            <li>
              <strong>Unactivated 7-Day Cooling Window:</strong> If zero plan views, boosts, or contact unlocks were
              consumed and no Relationship Manager briefing began within 7 days of checkout, request a full review via{" "}
              <a href={`mailto:${BRAND_INFO.supportEmail}`} className="text-maroon underline">
                {BRAND_INFO.supportEmail}
              </a>
              .
            </li>
          </ul>
        </section>

        <section>
          <h2 className="font-display text-lg font-semibold text-maroon-deep">
            3. Personalised Matchmaking, Elite &amp; Background Verification
          </h2>
          <p className="mt-1.5">
            Concierge Relationship Manager retainers and Background Verification mandates begin offline human screening
            immediately after onboarding. Retainers cancelled within <strong>48 hours</strong> before field/family
            vetting commences qualify for refund after deducting flat ₹1,500 onboarding &amp; KYC processing costs; once
            the first curated shortlist or verification report is delivered, retainers are non-refundable.
          </p>
        </section>

        <section>
          <h2 className="font-display text-lg font-semibold text-maroon-deep">4. Refund SLA &amp; GST Credit Notes</h2>
          <p className="mt-1.5">
            Approved refunds are initiated within <strong>3 business days</strong> back to your original UPI, card, or
            bank source via Razorpay (settlement takes <strong>5–7 working days</strong> depending on your issuing bank)
            accompanied by an updated GST Credit Note where applicable. Support desk:{" "}
            <a href={`mailto:${BRAND_INFO.supportEmail}`} className="text-maroon underline">
              {BRAND_INFO.supportEmail}
            </a>{" "}
            · {BRAND_INFO.phoneDisplay}.
          </p>
        </section>
      </div>
    </div>
  );
}
