import React from "react";
import Image from "next/image";
import Link from "next/link";
import { BadgeCheck, EyeOff, MessageCircle, ShieldAlert, Users } from "lucide-react";

export const metadata = {
  title: "How JustShadi Works | Progressive Sign-Up, 6-Matrix Match & Family Mode",
  description:
    "Four clear steps from 45-second free sign-up and Blue-Shield verification to 6-Matrix matching, bilingual Kundli checks & Family Mode co-management.",
  alternates: { canonical: "/how-it-works" },
};

const STEPS = [
  {
    title: "Register in 45 seconds",
    body: "Start with seven core details and your consent. The legal ages (18 for brides, 21 for grooms) are checked for you.",
    detail: ["Free to create", "Confirm your mobile by OTP", "Add height, gotra and career when you are ready"],
    img: "/images/step-01-graphic.webp",
    alt: "A registration notebook, pen and pocket watch",
  },
  {
    title: "Discover with six kinds of fit",
    body: "Swipe through suggestions or filter by gotra, height, weight, city, career, diet and 36-Guna compatibility.",
    detail: ["Same-gotra matches can be excluded", "Each profile shows why it matches", "Shortlist to compare later"],
    img: "/images/step-02-graphic.webp",
    alt: "A blue verification shield with two rings",
  },
  {
    title: "Review together as a family",
    body: "Parents and siblings can join with their own login, shortlist with you and read the Kundli charts side by side.",
    detail: ["You choose what each person can do", "No shared passwords", "North and South Indian charts"],
    img: "/images/step-03-graphic.webp",
    alt: "A Kundli board and a small mandap arch",
  },
  {
    title: "Talk only after a yes",
    body: "Private chat opens once an interest is accepted. Our Rohini desk is there when you want help arranging a meeting.",
    detail: ["Contact details stay private until then", "Block or report at any time", "Phone and walk-in support"],
    img: "/images/hero-story-couple.webp",
    alt: "A couple in wedding dress",
  },
];

const PROMISES = [
  { icon: BadgeCheck, title: "Blue-Shield check", body: "Our team reviews ID documents before a profile carries the badge." },
  { icon: EyeOff, title: "Private by default", body: "Surnames are masked publicly and photos are watermarked." },
  { icon: Users, title: "Family included", body: "Separate logins for the people who decide with you." },
  { icon: MessageCircle, title: "Consent first", body: "No one can message you before an interest is accepted." },
  { icon: ShieldAlert, title: "Block and report", body: "One tap hides a profile and tells our safety desk." },
];

export default function HowItWorksPage() {
  return (
    <div className="bg-ivory min-h-[82vh]">
      <header className="max-w-3xl mx-auto px-4 sm:px-6 pt-12 pb-10 text-center">
        <span className="text-xs font-bold uppercase tracking-widest text-gold-dark">Four simple steps</span>
        <h1 className="font-serif text-4xl sm:text-5xl font-bold text-maroon-deep mt-2 text-balance">How JustShadi Unites Families</h1>
        <p className="text-sm sm:text-base text-ink-muted mt-3 leading-relaxed">
          From your first details to a meeting both families are happy with, you stay in control of what is shared and when.
        </p>
      </header>

      <ol className="max-w-5xl mx-auto px-4 sm:px-6 space-y-8 md:space-y-12">
        {STEPS.map((s, i) => (
          <li key={s.title} className="grid md:grid-cols-2 gap-6 md:gap-12 items-center">
            <div className={`relative aspect-[4/3] rounded-t-[999px] rounded-b-3xl overflow-hidden border border-gold/50 bg-cream shadow-card max-w-md w-full mx-auto ${i % 2 ? "md:order-2" : ""}`}>
              <Image src={s.img} alt={s.alt} fill sizes="(max-width: 768px) 92vw, 450px" className="object-cover" />
            </div>
            <div>
              <span aria-hidden="true" className="font-serif text-6xl font-bold text-gold-dark leading-none">0{i + 1}</span>
              <h2 className="font-serif text-3xl font-bold text-maroon-deep mt-2">{s.title}</h2>
              <p className="text-sm text-ink-muted mt-2 leading-relaxed">{s.body}</p>
              <ul className="mt-4 space-y-2 text-sm">
                {s.detail.map((d) => (
                  <li key={d} className="flex items-start gap-2.5">
                    <span aria-hidden="true" className="mt-2 w-1.5 h-1.5 rotate-45 bg-gold shrink-0" />
                    <span>{d}</span>
                  </li>
                ))}
              </ul>
            </div>
          </li>
        ))}
      </ol>

      <section aria-labelledby="promises" data-fx-dark="true" className="relative overflow-hidden bg-maroon-deep jali text-ivory mt-16 py-12">
        <div className="max-w-5xl mx-auto px-4 sm:px-6">
          <h2 id="promises" className="font-serif text-3xl font-bold text-white text-center">What protects you at every step</h2>
          <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {PROMISES.map(({ icon: Icon, title, body }) => (
              <li key={title} className="rounded-2xl border border-gold/30 bg-white/5 p-4">
                <Icon className="w-5 h-5 text-gold-soft" aria-hidden="true" />
                <h3 className="font-serif text-lg font-bold text-white mt-2">{title}</h3>
                <p className="text-xs text-ivory/80 mt-1 leading-relaxed">{body}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-14 text-center">
        <h2 className="font-serif text-3xl font-bold text-maroon-deep">Ready when your family is</h2>
        <div className="mt-5 flex flex-wrap justify-center gap-3 text-xs font-bold">
          <Link data-guest-only href="/register" className="min-h-[46px] px-7 rounded-full bg-maroon-deep text-ivory inline-flex items-center">
            Start Free Profile →
          </Link>
          <Link data-member-only href="/app" className="min-h-[46px] px-7 rounded-full bg-maroon-deep text-ivory inline-flex items-center">
            Open Your Matches →
          </Link>
          <Link href="/contact" className="min-h-[46px] px-7 rounded-full border border-maroon/25 bg-cream text-maroon-deep inline-flex items-center">
            Speak to our Rohini desk
          </Link>
        </div>
      </div>
    </div>
  );
}
