"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { motion } from "motion/react";
import { MEMBERSHIP_PLANS, BRAND_INFO } from "@justshadi/shared";
import { Star, ShieldCheck, Check, Minus } from "lucide-react";
import { SpotlightCard } from "@/components/ReactBitsMotion";

const COMPARISON_ROWS = [
  { feature: "Browse Verified Directory & Filters", free: true, silver: true, gold: true, platinum: true },
  { feature: "Daily Profile View Allowance", free: "50 / day", silver: "Unlimited", gold: "Unlimited", platinum: "Unlimited" },
  { feature: "Monthly Interest Requests", free: "5 / mo", silver: "Unlimited", gold: "Unlimited", platinum: "Unlimited + Priority" },
  { feature: "36-Guna Kundli & Gotra Exclusion", free: true, silver: true, gold: true, platinum: true },
  { feature: "Safe In-App Real-Time Chat", free: false, silver: true, gold: true, platinum: true },
  { feature: "Unlock Accepted Contact Numbers", free: false, silver: true, gold: true, platinum: true },
  { feature: "Who Viewed Your Profile & Saved Kundlis", free: false, silver: false, gold: true, platinum: true },
  { feature: "Monthly Profile Spotlight Boost (7-Day)", free: false, silver: false, gold: "1 / mo", platinum: "4 / mo" },
  { feature: "Dedicated RM Shortlist & Verification", free: false, silver: false, gold: false, platinum: true },
];

function CellBadge({ val }: { val: boolean | string }) {
  if (val === true) return <Check className="w-4 h-4 text-emerald-700 mx-auto" aria-label="Included" />;
  if (val === false) return <Minus className="w-4 h-4 text-ink-muted/45 mx-auto" aria-label="Not included" />;
  return <span className="font-semibold text-maroon-deep">{val}</span>;
}

export function MembershipClient({
  faqs = [],
}: {
  faqs?: { q: string; a: string }[];
}) {
  const [annual, setAnnual] = useState(false);
  const [livePlans, setLivePlans] = useState(MEMBERSHIP_PLANS);
  // null = not known yet (or the status call failed): show neutral wording instead of guessing "free promo".
  const [pricingMode, setPricingMode] = useState<"FREE_PROMO" | "PAID_ACTIVE" | null>(null);

  useEffect(() => {
    fetch("/api/billing/status", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then(
        (
          j: {
            pricingMode?: "FREE_PROMO" | "PAID_ACTIVE";
            plans?: {
              code: string;
              name?: string;
              monthlyInr: number;
              annualInr: number;
              dailyViewLimit?: number | null;
              monthlyInterestLimit?: number | null;
              monthlyBoosts?: number;
              features?: string[];
            }[];
          } | null
        ) => {
          if (j?.pricingMode) setPricingMode(j.pricingMode);
          if (Array.isArray(j?.plans) && j.plans.length > 0) {
            const byCode = new Map(j.plans.map((p) => [p.code, p]));
            setLivePlans(
              MEMBERSHIP_PLANS.map((base) => {
                const dbPlan = byCode.get(base.code);
                if (!dbPlan) return base;
                return {
                  ...base,
                  name: dbPlan.name || base.name,
                  monthlyInr: Number.isFinite(dbPlan.monthlyInr) ? dbPlan.monthlyInr : base.monthlyInr,
                  annualInr: Number.isFinite(dbPlan.annualInr) ? dbPlan.annualInr : base.annualInr,
                  dailyViewLimit:
                    dbPlan.dailyViewLimit === undefined ? base.dailyViewLimit : dbPlan.dailyViewLimit,
                  monthlyInterestLimit:
                    dbPlan.monthlyInterestLimit === undefined
                      ? base.monthlyInterestLimit
                      : dbPlan.monthlyInterestLimit,
                  monthlyBoosts:
                    typeof dbPlan.monthlyBoosts === "number" ? dbPlan.monthlyBoosts : base.monthlyBoosts,
                  features:
                    Array.isArray(dbPlan.features) && dbPlan.features.length > 0 ? dbPlan.features : base.features,
                };
              })
            );
          }
        }
      )
      .catch(() => {});
  }, []);

  const planByCode = new Map(livePlans.map((p) => [p.code, p]));
  const fmtLimit = (val: number | null | undefined, suffix: string, fallback: string) =>
    val === null ? "Unlimited" : typeof val === "number" ? `${val} ${suffix}` : fallback;
  const dynamicComparisonRows = COMPARISON_ROWS.map((row) => {
    if (row.feature === "Daily Profile View Allowance") {
      return {
        ...row,
        free: fmtLimit(planByCode.get("FREE")?.dailyViewLimit, "/ day", "50 / day"),
        silver: fmtLimit(planByCode.get("SILVER")?.dailyViewLimit, "/ day", "Unlimited"),
        gold: fmtLimit(planByCode.get("GOLD")?.dailyViewLimit, "/ day", "Unlimited"),
        platinum: fmtLimit(planByCode.get("PLATINUM")?.dailyViewLimit, "/ day", "Unlimited"),
      };
    }
    if (row.feature === "Monthly Interest Requests") {
      return {
        ...row,
        free: fmtLimit(planByCode.get("FREE")?.monthlyInterestLimit, "/ mo", "5 / mo"),
        silver: fmtLimit(planByCode.get("SILVER")?.monthlyInterestLimit, "/ mo", "Unlimited"),
        gold: fmtLimit(planByCode.get("GOLD")?.monthlyInterestLimit, "/ mo", "Unlimited"),
        platinum: fmtLimit(planByCode.get("PLATINUM")?.monthlyInterestLimit, "/ mo", "Unlimited + Priority"),
      };
    }
    if (row.feature === "Monthly Profile Spotlight Boost (7-Day)") {
      const boosts = (code: "FREE" | "SILVER" | "GOLD" | "PLATINUM" | "ELITE") => {
        const b = planByCode.get(code)?.monthlyBoosts ?? 0;
        return b > 0 ? `${b} / mo` : false;
      };
      return {
        ...row,
        free: boosts("FREE"),
        silver: boosts("SILVER"),
        gold: boosts("GOLD"),
        platinum: boosts("PLATINUM"),
      };
    }
    return row;
  });

  return (
    <div className="pt-12 sm:pt-16 pb-28 bg-ivory min-h-[82vh]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-12">
        <div className="text-center max-w-2xl mx-auto space-y-4">
          <span className="text-xs font-bold uppercase tracking-widest text-gold-dark">Transparent Membership Plans</span>
          <h1 className="font-serif editorial-heading text-4xl sm:text-5xl font-bold text-maroon-deep">Choose the plan that fits your search</h1>
          <p className="editorial-prose text-sm sm:text-base text-ink-muted leading-relaxed mx-auto">
            {pricingMode === "FREE_PROMO"
              ? "Promotional Free Mode Active: Core outreach, Interests & Safe Chat are currently unlocked free for verified members. Paid checkout activates only when switched on from Launch Mode."
              : pricingMode === "PAID_ACTIVE"
              ? "Secure checkout via Razorpay (UPI, Cards & Net Banking) with automatic GST invoices—or activate in person at our Rohini office desk."
              : "Compare the plans below. Paid plans use secure checkout via Razorpay with automatic GST invoices, or you can activate in person at our Rohini office desk."}
          </p>

          <div
            role="group"
            aria-label="Billing frequency"
            className="inline-flex items-center gap-1.5 bg-cream border border-gold/45 p-1.5 rounded-full text-xs font-bold shadow-sm"
          >
            <button
              type="button"
              aria-pressed={!annual}
              onClick={() => setAnnual(false)}
              className={`relative min-h-[40px] px-5 py-2 rounded-full transition-colors ${
                !annual ? "text-ivory" : "text-ink-muted hover:text-maroon"
              }`}
            >
              {!annual && (
                <motion.span
                  layoutId="membershipCyclePill"
                  transition={{ type: "spring", stiffness: 380, damping: 32 }}
                  className="absolute inset-0 rounded-full bg-maroon-deep"
                />
              )}
              <span className="relative z-10">Monthly Billing</span>
            </button>
            <button
              type="button"
              aria-pressed={annual}
              onClick={() => setAnnual(true)}
              className={`relative min-h-[40px] px-5 py-2 rounded-full transition-colors ${
                annual ? "text-ivory" : "text-ink-muted hover:text-maroon"
              }`}
            >
              {annual && (
                <motion.span
                  layoutId="membershipCyclePill"
                  transition={{ type: "spring", stiffness: 380, damping: 32 }}
                  className="absolute inset-0 rounded-full bg-maroon-deep"
                />
              )}
              <span className="relative z-10">
                Annual <span className={annual ? "text-gold-soft ml-1" : "text-gold-dark ml-1"}>Save up to 30%</span>
              </span>
            </button>
          </div>
        </div>

        {/* 4 Plan Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {livePlans.map((plan) => {
            const price = annual ? plan.annualInr : plan.monthlyInr;
            const isGold = plan.code === "GOLD";
            const isFree = plan.monthlyInr === 0;
            return (
              <SpotlightCard
                key={plan.code}
                spotlightColor={isGold ? "rgba(244,210,122,0.16)" : "rgba(107,18,37,0.08)"}
                contentClassName="h-full flex flex-col justify-between gap-6"
                className={`h-full rounded-3xl p-6 border shadow-card ${
                  isGold ? "bg-maroon-deep text-ivory border-gold shadow-lift" : "bg-cream text-ink border-maroon/12 hover:border-gold/55"
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className={`text-xs font-bold uppercase tracking-wider ${isGold ? "text-gold-soft" : "text-gold-dark"}`}>
                      {plan.name}
                    </span>
                    {isGold && (
                      <span className="px-2.5 py-0.5 rounded-full bg-gold text-maroon-deep text-[10px] font-extrabold">
                        MOST POPULAR
                      </span>
                    )}
                  </div>
                  <div className={`font-serif text-4xl font-bold mt-2 tabular-nums ${isGold ? "text-white" : "text-maroon-deep"}`}>
                    ₹{price.toLocaleString("en-IN")}
                    <span className="text-xs font-sans font-normal opacity-75">/{annual ? "year billed" : "month"}</span>
                  </div>
                  {price > 0 && (
                    <div className={`text-[11px] mt-1 ${isGold ? "text-gold-soft/85" : "text-ink-muted"}`}>
                      Inclusive of 18% GST · Tax invoice included
                    </div>
                  )}
                  <ul className={`mt-5 space-y-2.5 text-xs ${isGold ? "text-ivory/90" : "text-ink-muted"}`}>
                    {plan.features.map((f) => (
                      <li key={f} className="flex items-start gap-2">
                        <Star className="w-3.5 h-3.5 text-gold shrink-0 mt-0.5" />
                        <span>{f}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <Link
                  href={price === 0 ? "/register" : `/app/upgrade?plan=${plan.code.toLowerCase()}&cycle=${annual ? "annual" : "monthly"}`}
                  className={`active:scale-[0.98] min-h-[44px] w-full py-2.5 rounded-xl text-center text-xs font-bold flex items-center justify-center transition-colors ${
                    isGold
                      ? "btn-shimmer bg-gold text-maroon-deep hover:bg-gold-soft"
                      : isFree
                        ? "border border-maroon/25 bg-white text-maroon-deep hover:border-gold hover:bg-ivory"
                        : "btn-shimmer bg-maroon-deep text-ivory hover:bg-maroon"
                  }`}
                >
                  {price === 0 ? "Register Free" : `Select ${plan.name}`}
                </Link>
              </SpotlightCard>
            );
          })}
        </div>

        {/* Comparison Matrix: Semantic Table on Tablet/Desktop + Stacked Cards on Mobile */}
        <section className="bg-cream border border-maroon/12 rounded-3xl p-5 sm:p-8 shadow-card space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
            <div>
              <h2 className="font-serif text-2xl sm:text-3xl font-bold text-maroon-deep">Detailed Plan Comparison</h2>
              <p className="text-xs text-ink-muted mt-1">
                Core directory search &amp; 36-Guna Kundli calculations stay free for every family. Upgrades unlock outreach &amp; advisory.
              </p>
            </div>
            <Link href="/refunds" className="text-xs font-bold text-gold-dark underline">
              Refund &amp; Cancellation Policy →
            </Link>
          </div>

          <div className="md:hidden space-y-3">
            {dynamicComparisonRows.map((row) => (
              <div key={row.feature} className="p-4 rounded-2xl bg-ivory border border-maroon/10 space-y-2.5">
                <div className="font-semibold text-xs text-maroon-deep">{row.feature}</div>
                <div className="grid grid-cols-4 gap-1.5 text-center text-[11px]">
                  {(
                    [
                      ["Free", row.free],
                      ["Silver", row.silver],
                      ["Gold", row.gold],
                      ["Plat.", row.platinum],
                    ] as const
                  ).map(([tier, val]) => (
                    <div
                      key={tier}
                      className={`p-2 rounded-xl border ${
                        tier === "Gold" ? "bg-ivory-deep border-gold/50" : "bg-cream border-maroon/10"
                      }`}
                    >
                      <div className="text-[10px] font-bold uppercase text-ink-muted mb-1">{tier}</div>
                      <CellBadge val={val} />
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>

          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm border-collapse">
              <caption className="sr-only">JustShadi Membership tier feature comparison</caption>
              <thead>
                <tr className="border-b border-maroon/15 text-maroon-deep font-serif text-base">
                  <th scope="col" className="py-3 pr-4 font-bold">Included Feature</th>
                  <th scope="col" className="py-3 px-3 text-center font-bold">Free</th>
                  <th scope="col" className="py-3 px-3 text-center font-bold">Silver</th>
                  <th scope="col" className="py-3 px-3 text-center font-bold bg-ivory-deep rounded-t-xl">Gold</th>
                  <th scope="col" className="py-3 px-3 text-center font-bold">Platinum</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-maroon/10">
                {dynamicComparisonRows.map((row) => (
                  <tr key={row.feature} className="hover:bg-ivory/60">
                    <th scope="row" className="py-3.5 pr-4 font-medium text-ink">{row.feature}</th>
                    {(["free", "silver", "gold", "platinum"] as const).map((tier) => (
                      <td
                        key={tier}
                        className={`py-3.5 px-3 text-center text-xs ${tier === "gold" ? "bg-ivory-deep/65 font-semibold" : ""}`}
                      >
                        <CellBadge val={row[tier]} />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {faqs.length > 0 && (
          <section className="bg-cream border border-gold/35 rounded-3xl p-6 sm:p-8 shadow-card space-y-4">
            <h2 className="font-serif text-2xl sm:text-3xl font-bold text-maroon-deep">
              Membership, Billing &amp; GST FAQ
            </h2>
            <div className="divide-y divide-maroon/10">
              {faqs.map((item) => (
                <details key={item.q} className="group py-3.5">
                  <summary className="cursor-pointer font-semibold text-sm text-maroon-deep flex items-center justify-between gap-4 list-none">
                    <span>{item.q}</span>
                    <span className="text-gold-dark text-lg leading-none group-open:rotate-45 transition-transform">+</span>
                  </summary>
                  <p className="mt-2 text-xs sm:text-sm text-ink-muted leading-relaxed">{item.a}</p>
                </details>
              ))}
            </div>
          </section>
        )}

        <div className="bg-maroon-deep jali text-ivory border border-gold/40 rounded-3xl p-6 sm:p-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-5 shadow-card mb-6">
          <div className="flex items-start sm:items-center gap-4">
            <ShieldCheck className="w-9 h-9 text-gold-soft shrink-0" />
            <div>
              <h2 className="font-serif text-2xl font-bold text-white">Looking for Invite-Only JustShadi Elite?</h2>
              <p className="text-xs sm:text-sm text-ivory/80 mt-0.5">
                Confidential off-directory curation for industrialist, NRI &amp; business families · {BRAND_INFO.phoneDisplay}
              </p>
            </div>
          </div>
          <Link
            href="/services/elite-matchmaking"
            className="min-h-[44px] px-6 py-2.5 rounded-full bg-gold text-maroon-deep text-xs font-bold inline-flex items-center shrink-0 hover:bg-gold-soft md:mr-44"
          >
            Apply for Elite Desk →
          </Link>
        </div>
      </div>
    </div>
  );
}
