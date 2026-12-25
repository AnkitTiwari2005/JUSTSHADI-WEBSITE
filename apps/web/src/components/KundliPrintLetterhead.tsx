"use client";

import React from "react";

export function KundliPrintLetterhead({
  reportTitle,
  lang = "en",
  ayanamsa = "lahiri",
  rahuMode = "true",
  subtitle,
  advisoryText,
}: {
  reportTitle: string;
  lang?: "en" | "hi";
  ayanamsa?: "lahiri" | "raman";
  rahuMode?: "true" | "mean";
  subtitle?: string;
  advisoryText?: string;
}) {
  const generatedOn = new Date().toLocaleDateString(lang === "hi" ? "hi-IN" : "en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

  const subLine =
    subtitle ??
    `Est. 2005 · Sector 15 Rohini, New Delhi · ${ayanamsa === "raman" ? "B.V. Raman" : "N.C. Lahiri"} Ayanamsa · ${
      rahuMode === "mean" ? "Mean Node" : "True Node"
    }`;

  return (
    <div className="hidden print:block pb-3 border-b-2 border-[#C8963E]">
      <div className="flex items-center justify-between gap-4 pb-2 border-b border-[#C8963E]/35">
        <div className="flex items-center gap-3">
          <img
            src="/images/justshadi-logo.webp"
            alt="JustShadi Heritage Seal"
            className="h-12 w-12 rounded-xl object-contain border border-[#C8963E]/50"
          />
          <div>
            <p className="text-[10px] font-bold tracking-[0.2em] uppercase text-[#8B1D24]">
              {lang === "hi" ? "॥ श्री गणेशाय नमः · शुभ विवाह ॥" : "JustShadi · Bhagyodya Matrimonial & Jyotish House"}
            </p>
            <h2 className="font-serif text-lg font-bold text-[#2D0812] leading-snug">{reportTitle}</h2>
            <p className="text-[10.5px] text-[#5C3A21]">{subLine}</p>
          </div>
        </div>
        <div className="text-right text-[10.5px] text-[#5C3A21] shrink-0">
          <p className="font-bold text-[#2D0812]">justshadi.in</p>
          <p>{lang === "hi" ? `प्रिंट तिथि: ${generatedOn}` : `Generated: ${generatedOn}`}</p>
          <p>{advisoryText ?? (lang === "hi" ? "परामर्श: पं. संतोष कुमार शास्त्री" : "Advisory: Pt. Santosh Kumar Shastri")}</p>
        </div>
      </div>
    </div>
  );
}

/**
 * Repeats header letterhead and advisory footer cleanly on every printed PDF page
 * while behaving like a normal block container on screen (`block print:table`).
 */
export function KundliPrintShell({
  reportTitle,
  lang = "en",
  ayanamsa = "lahiri",
  rahuMode = "true",
  subtitle,
  advisoryText,
  footerRightText,
  children,
}: {
  reportTitle: string;
  lang?: "en" | "hi";
  ayanamsa?: "lahiri" | "raman";
  rahuMode?: "true" | "mean";
  subtitle?: string;
  advisoryText?: string;
  footerRightText?: string;
  children: React.ReactNode;
}) {
  return (
    <table className="w-full block print:table border-collapse">
      <thead className="hidden print:table-header-group">
        <tr>
          <td className="pb-3.5">
            <KundliPrintLetterhead
              reportTitle={reportTitle}
              lang={lang}
              ayanamsa={ayanamsa}
              rahuMode={rahuMode}
              subtitle={subtitle}
              advisoryText={advisoryText}
            />
          </td>
        </tr>
      </thead>
      <tbody className="block print:table-row-group">
        <tr className="block print:table-row">
          <td className="block print:table-cell">{children}</td>
        </tr>
      </tbody>
      <tfoot className="hidden print:table-footer-group">
        <tr>
          <td className="pt-3 border-t border-[#C8963E]/60 text-[9.5px] text-[#5C3A21]">
            <div className="flex items-center justify-between gap-4">
              <span>Bhagyodya Matrimonial &amp; Astrology Centre · Rohini Sec-15, New Delhi</span>
              <span>{footerRightText ?? "justshadi.in · +91-11-41424098 · Vedic Calculations Unlocked"}</span>
            </div>
          </td>
        </tr>
      </tfoot>
    </table>
  );
}

/**
 * Multi-chapter print wrapper that mounts each chapter in its own paginated <tbody>
 * so every page break works cleanly while repeating header & footer on Pages 2+.
 */
export function KundliPrintChapterShell({
  reportTitle,
  lang = "en",
  ayanamsa = "lahiri",
  rahuMode = "true",
  subtitle,
  advisoryText,
  footerRightText,
  chapters,
}: {
  reportTitle: string;
  lang?: "en" | "hi";
  ayanamsa?: "lahiri" | "raman";
  rahuMode?: "true" | "mean";
  subtitle?: string;
  advisoryText?: string;
  footerRightText?: string;
  chapters: React.ReactNode[];
}) {
  return (
    <table className="hidden print:table w-full border-collapse">
      <thead className="print:table-header-group">
        <tr>
          <td className="pb-3">
            <KundliPrintLetterhead
              reportTitle={reportTitle}
              lang={lang}
              ayanamsa={ayanamsa}
              rahuMode={rahuMode}
              subtitle={subtitle}
              advisoryText={advisoryText}
            />
          </td>
        </tr>
      </thead>
      {chapters.map((chapter, idx) => (
        <tbody
          key={idx}
          className={idx > 0 ? "print-break-before" : ""}
          style={idx > 0 ? { breakBefore: "page", pageBreakBefore: "always" } : undefined}
        >
          <tr>
            <td className="align-top pt-1">{chapter}</td>
          </tr>
        </tbody>
      ))}
      <tfoot className="print:table-footer-group">
        <tr>
          <td className="pt-2.5 border-t border-[#C8963E]/60 text-[9.5px] text-[#5C3A21]">
            <div className="flex items-center justify-between gap-4">
              <span>Bhagyodya Matrimonial &amp; Astrology Centre · Sector 15 Rohini, New Delhi</span>
              <span>{footerRightText ?? "justshadi.in · +91-11-41424098 · Heritage Vedic Janampatri"}</span>
            </div>
          </td>
        </tr>
      </tfoot>
    </table>
  );
}
