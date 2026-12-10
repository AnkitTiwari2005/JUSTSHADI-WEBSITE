"use client";

import React from "react";

export function KundliPrintLetterhead({
  reportTitle,
  lang = "en",
  ayanamsa = "lahiri",
  rahuMode = "true",
}: {
  reportTitle: string;
  lang?: "en" | "hi";
  ayanamsa?: "lahiri" | "raman";
  rahuMode?: "true" | "mean";
}) {
  const generatedOn = new Date().toLocaleDateString(lang === "hi" ? "hi-IN" : "en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

  return (
    <div className="hidden print:block mb-6 pb-4 border-b-2 border-[#B58934]">
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <img
            src="/images/justshadi-logo.png"
            alt="JustShadi Heritage Seal"
            className="h-14 w-14 rounded-xl object-contain"
          />
          <div>
            <p className="text-xs font-semibold tracking-widest uppercase text-[#8B1D24]">
              {lang === "hi" ? "॥ श्री गणेशाय नमः · शुभ विवाह ॥" : "JustShadi Vedic Jyotish & Matchmaking Desk"}
            </p>
            <h2 className="font-serif text-xl font-bold text-[#2D0812]">{reportTitle}</h2>
            <p className="text-[11px] text-[#5C3A21]">
              Est. 2005 · Sector 9 Rohini, New Delhi · {ayanamsa === "raman" ? "B.V. Raman" : "N.C. Lahiri"} Ayanamsa · {rahuMode === "mean" ? "Mean Node" : "True Node"}
            </p>
          </div>
        </div>
        <div className="text-right text-[11px] text-[#5C3A21]">
          <p className="font-semibold text-[#2D0812]">justshadi.in</p>
          <p>{lang === "hi" ? `प्रिंट तिथि: ${generatedOn}` : `Generated: ${generatedOn}`}</p>
          <p>{lang === "hi" ? "परामर्श: पं. संतोष कुमार शास्त्री" : "Advisory: Pt. Santosh Kumar Shastri"}</p>
        </div>
      </div>
    </div>
  );
}
