import React from "react";
import Link from "next/link";
import { BRAND_INFO } from "@justshadi/shared";

export const metadata = {
  title: "Legal, Grievance Redressal & DPDP Compliance | JustShadi",
};

export default function LegalPage() {
  return (
    <div className="py-12 bg-ivory min-h-[82vh]">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 space-y-6">
        <span className="text-xs font-bold uppercase tracking-widest text-gold-dark">Statutory Hub</span>
        <h1 className="font-serif text-4xl font-bold text-maroon-deep">Legal &amp; Grievance Redressal</h1>

        <div className="bg-cream border border-gold/40 rounded-3xl p-7 sm:p-9 space-y-6 text-sm shadow-card">
          <div id="grievance" className="p-5 rounded-2xl bg-maroon-deep text-ivory space-y-2">
            <div className="text-xs font-bold uppercase tracking-widest text-gold-soft">Grievance Officer (IT Rules &amp; DPDP Act 2023)</div>
            <p className="text-sm font-semibold text-white">Grievance &amp; Safety Desk — {BRAND_INFO.legalEntity}</p>
            <p className="text-xs text-ivory/85">
              Address: {BRAND_INFO.officeAddress} · Grievance Email: {BRAND_INFO.grievanceEmail} · Tel: {BRAND_INFO.phoneDisplay}
            </p>
            <p className="text-xs text-gold-soft">
              Acknowledgement SLA: 24 hours · Safety / non-consensual media takedowns resolved within 72 hours.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <Link href="/privacy" className="p-4 rounded-2xl bg-white border border-maroon/12 hover:border-gold">
              <strong className="text-maroon-deep block text-sm">Privacy Policy (DPDP 2023) →</strong>
              <span className="text-ink-muted">Data collection, masked fields, photo security &amp; deletion rights.</span>
            </Link>
            <Link href="/terms" className="p-4 rounded-2xl bg-white border border-maroon/12 hover:border-gold">
              <strong className="text-maroon-deep block text-sm">Terms of Use →</strong>
              <span className="text-ink-muted">18+ / 21+ legal eligibility, member code of conduct &amp; verification scope.</span>
            </Link>
            <Link href="/refunds" className="p-4 rounded-2xl bg-white border border-maroon/12 hover:border-gold">
              <strong className="text-maroon-deep block text-sm">Refunds &amp; GST Policy →</strong>
              <span className="text-ink-muted">Pro-rata plan refunds, concierge billing &amp; 5–7 day Razorpay credit SLA.</span>
            </Link>
            <Link href="/cookies" className="p-4 rounded-2xl bg-white border border-maroon/12 hover:border-gold">
              <strong className="text-maroon-deep block text-sm">Cookie Settings &amp; Preferences →</strong>
              <span className="text-ink-muted">Inspect strictly necessary cookies and toggle optional telemetry live.</span>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
