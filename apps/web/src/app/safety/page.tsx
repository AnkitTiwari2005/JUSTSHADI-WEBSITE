import React from "react";
import Link from "next/link";
import { ShieldCheck, Lock, UserCheck, AlertTriangle } from "lucide-react";

export const metadata = {
  title: "Trust, Safety & Privacy Architecture",
  description:
    "How JustShadi protects photos with EXIF scrubbing & watermarks, gates member contact details, verifies Blue-Shield IDs, and honours DPDP Act 2023 safety SLAs.",
  alternates: { canonical: "/safety" },
};

export default function SafetyPage() {
  return (
    <div className="py-12 bg-ivory min-h-[82vh]">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 space-y-8">
        <div className="bg-maroon-deep jali text-ivory rounded-3xl p-8 sm:p-10 shadow-lift space-y-3">
          <span className="text-xs font-bold uppercase tracking-widest text-gold-soft">Safety Standards</span>
          <h1 className="font-serif text-3xl sm:text-5xl font-bold text-white">Safety Built Into Code, Not Slogans</h1>
          <p className="text-sm sm:text-base text-ivory/85 max-w-2xl">
            Every photograph, phone number, employer name, and ID upload is gated on the server under DPDP Act 2023.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-sm">
          {[
            { icon: Lock, t: "Masked Public Cards", d: "Surnames show initial-only, employer names stay hidden, and public sequential Member IDs are never used as login usernames." },
            { icon: UserCheck, t: "Blue-Shield ID & OTP", d: "Mobile OTP verification + masked Aadhaar/Passport review queued exclusively for Rohini moderators." },
            { icon: ShieldCheck, t: "Private Watermarked Media", d: "EXIF GPS tags are stripped automatically and unauthenticated direct requests to `/api/media/[id]` receive 401 Unauthorized." },
            { icon: AlertTriangle, t: "Block, Report & 72h Takedown", d: "Instant 1-click user blocking + safety report desk inside profiles, chats, and both mobile apps." },
          ].map(({ icon: Icon, t, d }) => (
            <div key={t} className="bg-cream border border-gold/35 rounded-3xl p-6 space-y-2 shadow-card">
              <Icon className="w-6 h-6 text-gold-dark" />
              <h2 className="font-serif text-2xl font-bold text-maroon-deep">{t}</h2>
              <p className="text-ink-muted leading-relaxed">{d}</p>
            </div>
          ))}
        </div>

        <Link href="/legal" className="min-h-[44px] px-6 rounded-full bg-maroon-deep text-ivory text-xs font-bold inline-flex items-center">
          View DPDP Legal &amp; Grievance Desk →
        </Link>
      </div>
    </div>
  );
}
