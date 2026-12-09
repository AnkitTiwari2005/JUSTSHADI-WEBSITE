import React from "react";
import { BRAND_INFO } from "@justshadi/shared";

export const metadata = {
  title: "Refund & Cancellation Policy | JustShadi",
};

export default function RefundsPage() {
  return (
    <div className="py-12 bg-ivory min-h-[82vh]">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 space-y-6">
        <span className="text-xs font-bold uppercase tracking-widest text-gold-dark">Billing Transparency</span>
        <h1 className="font-serif text-4xl font-bold text-maroon-deep">Refund &amp; Cancellation Policy</h1>

        <div className="bg-cream border border-gold/35 rounded-3xl p-7 sm:p-9 space-y-5 text-sm text-ink leading-relaxed shadow-card">
          <section className="space-y-1.5">
            <h2 className="font-serif text-2xl font-bold text-maroon-deep">1. Membership Plans (Silver, Gold, Platinum)</h2>
            <p className="text-ink-muted">
              No charges apply when the platform operates in Promotional Free Mode. For paid memberships purchased via Razorpay or Rohini Cash/UPI, unused full billing cycles may be requested for pro-rata refund within 7 calendar days if zero contact unlocks or relationship manager introductions have been consumed.
            </p>
          </section>
          <section className="space-y-1.5">
            <h2 className="font-serif text-2xl font-bold text-maroon-deep">2. Concierge &amp; Verification Services</h2>
            <p className="text-ink-muted">
              Once Personalised Matchmaking onboarding, Photography shoot bookings, or Background Verification field visits commence, third-party and RM allocation fees become non-refundable.
            </p>
          </section>
          <section className="space-y-1.5">
            <h2 className="font-serif text-2xl font-bold text-maroon-deep">3. Settlement Timeline</h2>
            <p className="text-ink-muted">
              Approved refunds are credited to the original UPI/card payment instrument within 5–7 working days. Write to {BRAND_INFO.supportEmail} with your GST invoice number.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
