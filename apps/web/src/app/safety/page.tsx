import React from "react";
import Link from "next/link";
import { ShieldCheck, Lock, UserCheck, AlertTriangle, Users, MapPin, IndianRupee, Search } from "lucide-react";
import { BRAND_INFO } from "@justshadi/shared";

export const metadata = {
  title: "Trust, Safety & Privacy",
  description:
    "How JustShadi protects your photos and contact details, how to meet a match safely, and how to block or report someone.",
  alternates: { canonical: "/safety" },
};

const PROTECTIONS = [
  { icon: Lock, t: "Limited Public Details", d: "Visitors see only a surname initial. Employer names and contact numbers stay hidden until the privacy rules allow them." },
  { icon: UserCheck, t: "Verified Members", d: "Mobile OTP verification, plus a masked Aadhaar or passport check by our Rohini moderators for the Blue-Shield badge." },
  { icon: ShieldCheck, t: "Protected Photos", d: "Location data is removed from every upload, photos are watermarked, and private media cannot be opened without permission." },
  { icon: AlertTriangle, t: "Block, Report & 72h Takedown", d: "Block anyone in one tap, or report a profile or chat to our safety desk." },
];

const MEETING_TIPS = [
  { icon: IndianRupee, t: "Never send money", d: "No genuine match needs a loan, a customs fee, an investment or your OTP. Stop replying and report the profile." },
  { icon: Search, t: "Check before you commit", d: "Speak on video, ask to meet the family, and confirm the job, education and marital history independently." },
  { icon: MapPin, t: "Meet in a public place", d: "For a first meeting choose a busy venue, arrange your own transport and keep your home address private." },
  { icon: Users, t: "Tell someone you trust", d: "Share who you are meeting, where and when. Family Mode lets parents follow the journey with you." },
];

export default function SafetyPage() {
  return (
    <div className="py-12 bg-ivory min-h-[82vh]">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 space-y-10">
        <div className="bg-maroon-deep jali text-ivory rounded-3xl p-8 sm:p-10 shadow-lift space-y-3">
          <span className="text-xs font-bold uppercase tracking-widest text-gold-soft">Safety Standards</span>
          <h1 className="font-serif text-3xl sm:text-5xl font-bold text-white">Your Family&apos;s Safety Comes First</h1>
          <p className="text-sm sm:text-base text-ivory/85 max-w-2xl">
            How we protect your photos and contact details, and how to stay safe while you get to know someone.
          </p>
        </div>

        <section aria-labelledby="protect" className="space-y-4">
          <h2 id="protect" className="font-serif text-2xl sm:text-3xl font-bold text-maroon-deep">What we protect</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 text-sm">
            {PROTECTIONS.map(({ icon: Icon, t, d }) => (
              <div key={t} className="bg-cream border border-gold/35 rounded-3xl p-6 space-y-2 shadow-card">
                <Icon aria-hidden="true" className="w-6 h-6 text-gold-dark" />
                <h3 className="font-serif text-2xl font-bold text-maroon-deep">{t}</h3>
                <p className="text-ink-muted leading-relaxed">{d}</p>
              </div>
            ))}
          </div>
        </section>

        <section aria-labelledby="meet" className="space-y-4">
          <h2 id="meet" className="font-serif text-2xl sm:text-3xl font-bold text-maroon-deep">Getting to know someone safely</h2>
          <ul className="grid grid-cols-1 md:grid-cols-2 gap-5 text-sm">
            {MEETING_TIPS.map(({ icon: Icon, t, d }) => (
              <li key={t} className="flex gap-4 bg-cream border border-maroon/12 rounded-2xl p-5">
                <span aria-hidden="true" className="shrink-0 w-10 h-10 rounded-full bg-maroon-deep text-gold-soft inline-flex items-center justify-center">
                  <Icon className="w-5 h-5" />
                </span>
                <span>
                  <strong className="block font-serif text-lg text-maroon-deep">{t}</strong>
                  <span className="text-ink-muted leading-relaxed">{d}</span>
                </span>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="report" className="bg-maroon-deep jali text-ivory rounded-3xl p-7 sm:p-9 shadow-lift space-y-3">
          <h2 id="report" className="font-serif text-2xl sm:text-3xl font-bold text-white">Something feels wrong?</h2>
          <p className="text-sm text-ivory/85 max-w-2xl">
            Use Block or Report on the profile or chat, or write to our grievance officer at{" "}
            <a className="underline text-gold-soft" href={`mailto:${BRAND_INFO.grievanceEmail}`}>{BRAND_INFO.grievanceEmail}</a>. If you have lost
            money or feel unsafe, call 112, or 1930 for online fraud, without waiting for us.
          </p>
          <div className="flex flex-wrap gap-3 pt-1">
            <Link href="/legal" className="min-h-[44px] px-6 rounded-full bg-gold text-maroon-deep text-xs font-bold inline-flex items-center">
              Legal &amp; Grievance Desk
            </Link>
            <Link href="/contact" className="min-h-[44px] px-6 rounded-full border border-gold/60 text-ivory text-xs font-bold inline-flex items-center">
              Contact Us
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}
