import React from "react";
import { BRAND_INFO } from "@justshadi/shared";

export const metadata = {
  title: "Terms of Use & Eligibility | JustShadi",
};

export default function TermsPage() {
  return (
    <div className="py-12 bg-ivory min-h-[82vh]">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 space-y-6">
        <span className="text-xs font-bold uppercase tracking-widest text-gold-dark">Platform Rules</span>
        <h1 className="font-serif text-4xl font-bold text-maroon-deep">Terms of Use</h1>

        <div className="bg-cream border border-gold/35 rounded-3xl p-7 sm:p-9 space-y-5 text-sm text-ink leading-relaxed shadow-card">
          <section className="space-y-1.5">
            <h2 className="font-serif text-2xl font-bold text-maroon-deep">1. Legal Marriage Eligibility (PCMA Compliance)</h2>
            <p className="text-ink-muted">
              JustShadi is restricted strictly to bonafide matrimonial alliances. Brides must be at least 18 completed years of age and grooms must be at least 21 completed years of age under Indian law. Search and registration forms enforce these thresholds automatically.
            </p>
          </section>
          <section className="space-y-1.5">
            <h2 className="font-serif text-2xl font-bold text-maroon-deep">2. Member Conduct &amp; Zero Commercial Misuse</h2>
            <p className="text-ink-muted">
              Automated scraping, copying photographs, impersonation, harassment, or commercial solicitation leads to immediate account suspension and session revocation.
            </p>
          </section>
          <section className="space-y-1.5">
            <h2 className="font-serif text-2xl font-bold text-maroon-deep">3. Verification Disclaimer</h2>
            <p className="text-ink-muted">
              Blue-Shield verification confirms mobile OTP ownership and visual government ID matching submitted documents. Families should exercise ordinary due diligence before finalising marriage commitments, or request our dedicated Background Verification service.
            </p>
          </section>
          <p className="text-xs text-ink-muted pt-2 border-t border-maroon/10">
            Governed by the laws of India · Jurisdiction: New Delhi courts · {BRAND_INFO.legalEntity}.
          </p>
        </div>
      </div>
    </div>
  );
}
