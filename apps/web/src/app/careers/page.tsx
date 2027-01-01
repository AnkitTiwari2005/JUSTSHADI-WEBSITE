import React from "react";
import { getSiteRuntimeData } from "@/lib/profile-service";
import { CareersApplyClient } from "@/components/CareersApplyClient";
import { Bi } from "@/components/Bilingual";

export const revalidate = 120;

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
          <span className="text-xs font-bold uppercase tracking-widest text-gold-soft"><Bi en="Work With Us" hi="हमारे साथ जुड़ें" /></span>
          <h1 className="font-serif text-3xl sm:text-5xl font-bold text-white"><Bi en="Do Work That Unites Families" hi="परिवारों को जोड़ने का सार्थक कार्य करें" /></h1>
          <p className="text-sm text-ivory/85 max-w-2xl">
            <Bi
              en="See our open roles and apply online. Your application goes straight to our hiring team."
              hi="खुले पदों की सूची देखें और ऑनलाइन आवेदन करें। आपका आवेदन सीधे हमारी चयन टीम तक पहुँचता है।"
            />
          </p>
        </div>
        <CareersApplyClient jobs={jobs} />
      </div>
    </div>
  );
}
