import React from "react";
import Link from "next/link";

export const metadata = {
  title: "How JustShadi Works | Progressive Sign-Up, 6-Matrix Match & Family Mode",
  description:
    "Four clear steps from 45-second free sign-up and Blue-Shield verification to 6-Matrix matching, bilingual Kundli checks & Family Mode co-management.",
  alternates: { canonical: "/how-it-works" },
};

export default function HowItWorksPage() {
  return (
    <div className="py-12 bg-ivory min-h-[82vh]">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 space-y-8">
        <div>
          <span className="text-xs font-bold uppercase tracking-widest text-gold-dark">4 Simple Steps</span>
          <h1 className="font-serif text-4xl sm:text-5xl font-bold text-maroon-deep mt-1">How JustShadi Unites Families</h1>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {[
            { step: "1", title: "45-Second Free Registration", body: "Start with 7 core details + DPDP consent. Age 18+ Bride / 21+ Groom legal rules are enforced automatically." },
            { step: "2", title: "6-Matrix + Swipe Discovery", body: "Toggle between Left/Right Swipe mode and faceted search across Gotra, Height, Weight, City, Career, Diet & 36-Guna fit." },
            { step: "3", title: "Family Mode & Kundli Review", body: "Invite parents with separate OTP logins to shortlist together and audit 36-Guna Ashtakoot charts side-by-side." },
            { step: "4", title: "Safe Chat & Consented Meetings", body: "Mobile numbers and exact employer names unlock only after an interest is accepted — supported by our Rohini desk." },
          ].map((s) => (
            <div key={s.step} className="bg-cream border border-gold/35 rounded-3xl p-7 shadow-card space-y-2">
              <div className="w-9 h-9 rounded-full bg-maroon-deep text-gold-soft font-serif font-bold flex items-center justify-center">{s.step}</div>
              <h2 className="font-serif text-2xl font-bold text-maroon-deep">{s.title}</h2>
              <p className="text-sm text-ink-muted leading-relaxed">{s.body}</p>
            </div>
          ))}
        </div>

        <Link href="/register" className="min-h-[46px] px-7 rounded-full bg-maroon-deep text-ivory text-xs font-bold inline-flex items-center">
          Start Free Profile →
        </Link>
      </div>
    </div>
  );
}
