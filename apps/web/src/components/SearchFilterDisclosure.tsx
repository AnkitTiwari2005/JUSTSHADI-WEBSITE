"use client";

import React, { useState } from "react";
import { ChevronDown } from "lucide-react";
import { useLanguage } from "@/components/LanguageContext";

/**
 * On phones and tablets the filter list is long enough to push every result off screen, so it starts
 * closed behind a button. From the large breakpoint up it is the usual always-visible side rail.
 */
export function SearchFilterDisclosure({ activeCount, children }: { activeCount: number; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const { lang } = useLanguage();
  const isHi = lang === "hi";
  return (
    <>
      <button
        type="button"
        aria-expanded={open}
        aria-controls="search-filters"
        onClick={() => setOpen((v) => !v)}
        className="lg:hidden mt-3 w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-full bg-maroon-deep text-ivory text-xs font-bold"
      >
        {open
          ? isHi
            ? "फ़िल्टर छिपाएँ"
            : "Hide filters"
          : activeCount > 0
            ? isHi
              ? `फ़िल्टर बदलें (${activeCount} सक्रिय)`
              : `Change filters (${activeCount} on)`
            : isHi
              ? "फ़िल्टर दिखाएँ"
              : "Show filters"}
        <ChevronDown aria-hidden="true" className={`w-4 h-4 text-gold-soft transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      <div id="search-filters" className={`lg:flex lg:flex-col lg:min-h-0 lg:flex-1 ${open ? "" : "max-lg:hidden"}`}>
        {children}
      </div>
    </>
  );
}
