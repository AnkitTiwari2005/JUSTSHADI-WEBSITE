import React from "react";
import { getSiteRuntimeData } from "@/lib/profile-service";
import { PanditJiClient } from "@/components/PanditJiClient";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Pt. Santosh Kumar Shastri | Senior Vedic Advisor",
  description: "Bilingual Hindi & English Kundli readings, Manglik analysis and vivah muhurat consultations since 2005.",
  alternates: { canonical: "/pandit-ji" },
};

export default async function PanditJiPage() {
  const site = await getSiteRuntimeData();
  return (
    <div className="py-12 bg-ivory min-h-[82vh]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        <PanditJiClient gallery={site.panditGallery} />
      </div>
    </div>
  );
}
