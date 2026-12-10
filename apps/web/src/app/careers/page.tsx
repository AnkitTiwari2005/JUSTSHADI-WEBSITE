import React from "react";
import { getSiteRuntimeData } from "@/lib/profile-service";
import { CareersApplyClient } from "@/components/CareersApplyClient";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Careers — Join Our Matchmaking & Tech Team",
  description: "Open roles in Senior Relationship Management, NRI Advisory & Engineering at Bhagyodya Matrimonial Centre.",
  alternates: { canonical: "/careers" },
};

export default async function CareersPage() {
  const site = await getSiteRuntimeData();
  const jobs = site.jobs;

  return (
    <div className="py-12 bg-ivory min-h-[82vh]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-8">
        <div className="bg-maroon-deep jali text-ivory rounded-3xl p-8 sm:p-10 shadow-lift space-y-2">
          <span className="text-xs font-bold uppercase tracking-widest text-gold-soft">Work With Us</span>
          <h1 className="font-serif text-3xl sm:text-5xl font-bold text-white">Do Work That Unites Families</h1>
          <p className="text-sm text-ivory/85 max-w-2xl">
            Zero broken counters — live open roles &amp; direct application intake synced cleanly to Studio HR Inbox.
          </p>
        </div>
        <CareersApplyClient jobs={jobs} />
      </div>
    </div>
  );
}
