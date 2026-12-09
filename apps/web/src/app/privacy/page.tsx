import React from "react";
import Link from "next/link";
import { BRAND_INFO } from "@justshadi/shared";

export const metadata = {
  title: "Privacy Policy (DPDP Act 2023) | JustShadi",
};

export default function PrivacyPage() {
  return (
    <div className="py-12 bg-ivory min-h-[82vh]">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 space-y-6">
        <span className="text-xs font-bold uppercase tracking-widest text-gold-dark">Effective Date: 1 December 2026</span>
        <h1 className="font-serif text-4xl font-bold text-maroon-deep">Privacy Policy &amp; DPDP Act 2023 Notice</h1>

        <div className="bg-cream border border-gold/35 rounded-3xl p-7 sm:p-9 space-y-5 text-sm text-ink leading-relaxed shadow-card">
          <section className="space-y-1.5">
            <h2 className="font-serif text-2xl font-bold text-maroon-deep">1. Data Fiduciary</h2>
            <p className="text-ink-muted">
              {BRAND_INFO.legalEntity}, {BRAND_INFO.officeAddress}, processes personal data solely for lawful matrimonial matchmaking and Jyotish services with affirmative user consent under India&apos;s Digital Personal Data Protection (DPDP) Act, 2023.
            </p>
          </section>
          <section className="space-y-1.5">
            <h2 className="font-serif text-2xl font-bold text-maroon-deep">2. Public Visibility vs Gated Access</h2>
            <p className="text-ink-muted">
              Logged-out visitors never see surnames in full, phone numbers, exact employer names, government IDs, or internal Member Codes. Photos are stored with location/EXIF metadata removed and gated behind member visibility settings (`ALL_SIGNED_IN`, `ACCEPTED_ONLY`, or `ON_REQUEST`).
            </p>
          </section>
          <section className="space-y-1.5">
            <h2 className="font-serif text-2xl font-bold text-maroon-deep">3. Office-Created &amp; Family Mode Profiles</h2>
            <p className="text-ink-muted">
              Parents submitting biodatas at our Rohini office receive a one-time 48-hour activation link so the bride/groom independently verifies details, sets a private password, and records DPDP consent. Family Mode parent delegates use separate role-scoped credentials.
            </p>
          </section>
          <section className="space-y-1.5">
            <h2 className="font-serif text-2xl font-bold text-maroon-deep">4. Retention, Correction &amp; Erasure</h2>
            <p className="text-ink-muted">
              Members may permanently erase their profile, chats, horoscopes, and stored photographs anytime from <Link href="/app/settings" className="underline text-maroon-deep font-semibold">/app/settings</Link> or by contacting our Grievance Officer. Dormant unverified accounts are purged periodically under our retention schedule.
            </p>
          </section>
          <section className="p-4 rounded-2xl bg-white border border-maroon/12 text-xs">
            <strong className="text-maroon-deep block">Data Protection &amp; Grievance Contact</strong>
            Email: {BRAND_INFO.grievanceEmail} · Support: {BRAND_INFO.supportEmail} · Phone: {BRAND_INFO.phoneDisplay} ({BRAND_INFO.hoursIst})
          </section>
        </div>
      </div>
    </div>
  );
}
