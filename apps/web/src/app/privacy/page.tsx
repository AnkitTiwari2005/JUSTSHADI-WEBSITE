import type { Metadata } from "next";
import Link from "next/link";
import { BRAND_INFO } from "@justshadi/shared";
import { JsonLd } from "@/components/JsonLd";

export const metadata: Metadata = {
  title: "Privacy Policy & DPDP Act 2023 Disclosures",
  description:
    "How JustShadi & Bhagyodya Matrimonial collect, protect, gate, retain, and erase matrimonial member data under India's Digital Personal Data Protection Act, 2023.",
  alternates: { canonical: "/privacy" },
};

export default function PrivacyPage() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "WebPage",
    name: "JustShadi Privacy Policy (DPDP Act 2023)",
    url: `${BRAND_INFO.siteUrl}/privacy`,
    publisher: { "@id": `${BRAND_INFO.siteUrl}/#organization` },
    dateModified: "2026-12-23",
  };

  return (
    <div className="mx-auto max-w-[920px] px-4 sm:px-6 lg:px-8 py-12">
      <JsonLd data={jsonLd} />
      <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-maroon">
        Digital Personal Data Protection Act, 2023 · Data Fiduciary Notice
      </p>
      <h1 className="font-display text-3xl sm:text-4xl font-semibold text-maroon-deep mt-2">
        Privacy Policy &amp; Member Data Safeguards
      </h1>
      <p className="mt-2 text-xs text-muted">
        Effective Date: 23 December 2026 · Data Fiduciary: {BRAND_INFO.legalEntity} ({BRAND_INFO.officeAddress})
      </p>

      <div className="mt-8 space-y-6 bg-cream border border-line rounded-3xl p-6 sm:p-8 text-sm text-ink leading-relaxed">
        <section>
          <h2 className="font-display text-lg font-semibold text-maroon-deep">
            1. Data Fiduciary Identity &amp; Collection Purpose (DPDP Section 5 &amp; 6)
          </h2>
          <p className="mt-2 text-muted">
            {BRAND_INFO.legalEntity} (&ldquo;{BRAND_INFO.brandName}&rdquo;) acts as the Data Fiduciary for information
            submitted through <strong>{BRAND_INFO.siteUrl}</strong>, our mobile applications, and our Sector 15, Rohini
            matchmaking desk. Personal data is collected solely upon free, specific, informed, unconditional, and
            unambiguous consent for: (a) creating and moderating genuine matrimonial profiles; (b) computing compatibility,
            Gotra exclusions, and optional 36-Guna Ashtakoot Kundli matches; (c) identity and phone fraud prevention; and
            (d) GST-compliant billing when paid services or plans are opted for.
          </p>
        </section>

        <section>
          <h2 className="font-display text-lg font-semibold text-maroon-deep">
            2. Categories of Personal Data Processed
          </h2>
          <ul className="mt-2 list-disc pl-5 space-y-1.5 text-muted">
            <li>
              <strong>Identity &amp; Contact Data:</strong> Legal name (others see only your first initial and surname), phone number (OTP
              verified), email address, city/state, and optional Government Photo ID for Blue-Shield badge verification
              (verified documents stay off public profile pages and are reviewed solely by authorised staff).
            </li>
            <li>
              <strong>Matrimonial &amp; Cultural Attributes:</strong> Date of birth, age, height, weight range,
              education tier, occupation, income bracket, marital status, religion, caste/community, mother tongue, diet,
              own and maternal Gotra, and optional birth time/place for Kundli calculations.
            </li>
            <li>
              <strong>Media &amp; Parent Family Mode:</strong> Profile portraits (automatically EXIF-stripped and stamped
              with a diagonal watermark) and optional 60-second video introductions. Where parents or guardians co-manage a
              profile via Family Mode, parent delegate access logs are retained alongside primary member consent.
            </li>
            <li>
              <strong>Office-Assisted Profiles:</strong> Biodatas submitted physically or via WhatsApp to our Rohini desk
              are only activated after an explicit activation token and member/family consent verification; sensitive ID
              or raw contact details never go live without confirmation.
            </li>
          </ul>
        </section>

        <section>
          <h2 className="font-display text-lg font-semibold text-maroon-deep">
            3. Logged-Out Visibility vs. Member-Gated Safeguards
          </h2>
          <p className="mt-2 text-muted">
            Public visitors inspecting directories see only non-identifying highlights (first initial and surname, age, general height/city,
            broad profession category, and high-level community metadata). Full first names, employer organisation names,
            Gotra details, contact channels, direct messaging, and clear portraits of protected profiles remain strictly
            gated behind signed-in membership, mutual interest acceptance, or explicit photo-access approval. Direct phone
            calls or WhatsApp introductions with families happen only after authorised consent/plan verification.
          </p>
        </section>

        <section>
          <h2 className="font-display text-lg font-semibold text-maroon-deep">
            4. Children &amp; Minimum Legal Age Safeguards (DPDP Section 9 &amp; Hindu Marriage Act)
          </h2>
          <p className="mt-2 text-muted">
            JustShadi strictly prohibits accounts or profiles for minors under 18 years of age. Registration enforces a
            minimum age of <strong>18+ years for brides</strong> and <strong>21+ years for grooms</strong> consistent with
            Indian statutory marriageable age. Any profile suspected of belonging to a minor is immediately suspended and
            erased under our Safety Desk SLA.
          </p>
        </section>

        <section>
          <h2 className="font-display text-lg font-semibold text-maroon-deep">
            5. Third-Party Data Processors &amp; Cross-Border Controls
          </h2>
          <ul className="mt-2 list-disc pl-5 space-y-1.5 text-muted">
            <li>
              <strong>Database &amp; Application Hosting:</strong> Neon (PostgreSQL managed cloud database) and Vercel
              (HTTPS encrypted serverless compute and edge delivery).
            </li>
            <li>
              <strong>Payments &amp; Tax Compliance:</strong> Razorpay Software Pvt. Ltd. for UPI, card, and netbanking
              settlement. JustShadi never stores raw card numbers, CVVs, or UPI PINs on our servers.
            </li>
            <li>
              <strong>Notifications &amp; Optional Analytics:</strong> Transactional OTP/SMS/email gateways for account
              security. Optional GA4 telemetry runs only when you have not opted into Strictly Necessary Cookies on{" "}
              <Link href="/cookies" className="text-maroon underline">
                /cookies
              </Link>
              . We never sell or broker member contact lists to advertisers or third-party telemarketers.
            </li>
          </ul>
        </section>

        <section>
          <h2 className="font-display text-lg font-semibold text-maroon-deep">
            6. Explicit Data Retention &amp; Erasure Schedule
          </h2>
          <ul className="mt-2 list-disc pl-5 space-y-1.5 text-muted">
            <li>
              <strong>Active Profiles &amp; Uploaded Media:</strong> Retained until you pause or delete your account via{" "}
              <Link href="/app/settings" className="text-maroon underline">
                Member Settings
              </Link>
              . Deleting your profile immediately wipes portraits, video bytes, saved Kundlis, and personal fields from
              live search and de-activates all sessions.
            </li>
            <li>
              <strong>Unverified / Inactive Draft Accounts:</strong> Accounts that fail OTP completion or stay dormant for
              more than <strong>90 days</strong> without verification are automatically queued for archival removal.
            </li>
            <li>
              <strong>Backup &amp; Safety Logs:</strong> Operational database backups purge deleted identifiers within{" "}
              <strong>30 days</strong>, except fraud/harassment block hashes retained strictly for member safety.
            </li>
            <li>
              <strong>GST Tax Invoices (Statutory Obligation):</strong> Paid membership tax invoices and transaction
              references (decoupled from deleted personal profiles) are retained for <strong>8 years</strong> as mandated
              by the CGST Act, 2017 and Income Tax rules.
            </li>
          </ul>
        </section>

        <section>
          <h2 className="font-display text-lg font-semibold text-maroon-deep">
            7. Your Rights Under DPDP Act 2023 (Sections 11, 12, 13 &amp; 14)
          </h2>
          <ul className="mt-2 list-disc pl-5 space-y-1.5 text-muted">
            <li>
              <strong>Right to Access (Sec. 11):</strong> Request a summary of your personal profile data, consent history,
              and Family Mode delegates processed by JustShadi.
            </li>
            <li>
              <strong>Right to Correction &amp; Updating (Sec. 12):</strong> Edit or correct inaccurate profile details
              anytime via your Member Dashboard or email support.
            </li>
            <li>
              <strong>Right to Withdraw Consent &amp; Erasure (Sec. 6(4) &amp; 12(3)):</strong> Permanently delete your
              account in one click inside Settings or request erasure via email.
            </li>
            <li>
              <strong>Right to Nominate (Sec. 14):</strong> Designate a family member or nominee via email to exercise
              your data rights in case of incapacity.
            </li>
            <li>
              <strong>Right of Grievance Redressal (Sec. 13):</strong> Contact our Grievance Officer below before
              escalating unresolved matters to the Data Protection Board of India within statutory timelines.
            </li>
          </ul>
        </section>

        <section className="rounded-2xl bg-ivory-deep/50 border border-line p-5">
          <h2 className="font-display text-lg font-semibold text-maroon-deep">
            8. Grievance Officer &amp; Resolution Timelines
          </h2>
          <p className="mt-2 text-muted">
            <strong>Named Grievance Officer:</strong> {BRAND_INFO.advisorName} (authorised officer under IT Rules 2021
            &amp; DPDP Act 2023)
            <br />
            <strong>Email:</strong>{" "}
            <a href={`mailto:${BRAND_INFO.grievanceEmail}`} className="text-maroon underline">
              {BRAND_INFO.grievanceEmail}
            </a>{" "}
            · <strong>Phone:</strong>{" "}
            <a href={BRAND_INFO.phoneHref} className="text-maroon underline">
              {BRAND_INFO.phoneDisplay}
            </a>{" "}
            ({BRAND_INFO.hoursIst})
            <br />
            <strong>Address:</strong> {BRAND_INFO.officeAddress}
            <br />
            <strong>Resolution timelines:</strong> Acknowledgement within <strong>24 hours</strong>; intimate or morphed
            images and impersonation acted on within <strong>2 hours</strong>; other urgent complaints within{" "}
            <strong>36 hours</strong>; written resolution within <strong>7 days</strong>. Data-protection complaints we
            cannot resolve may be taken to the Data Protection Board.
          </p>
        </section>
      </div>
    </div>
  );
}
