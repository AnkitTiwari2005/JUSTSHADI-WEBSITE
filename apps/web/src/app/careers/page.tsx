import React from "react";
import { getSiteRuntimeData } from "@/lib/profile-service";
import { CareersApplyClient } from "@/components/CareersApplyClient";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Careers at JustShadi | Join Our Team",
  description: "Open roles in Senior Relationship Management, NRI Advisory & Engineering at Bhagyodya Matrimonial Centre.",
};

export default async function CareersPage() {
  const site = await getSiteRuntimeData();
  const jobs =
    site.jobs.length > 0
      ? site.jobs
      : [
          {
            id: "fallback-1",
            sortOrder: 1,
            title: "Senior Relationship Manager (Rohini Desk)",
            locationType: "Sector 15, Rohini, New Delhi · Full-time",
            description: "Lead curated family introductions and personal advisory for Elite clients.",
          },
        ];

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
