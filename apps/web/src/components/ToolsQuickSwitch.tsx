"use client";

import React from "react";
import Link from "next/link";
import { useLanguage } from "@/components/LanguageContext";
import { EXTRA_UI_DICT } from "@/lib/i18n-extended";
import { TOOLS_SUITE_ITEMS, type ToolKey, type ToolSuiteEntry } from "@/lib/tools-suite";

export type { ToolKey, ToolSuiteEntry };
export { TOOLS_SUITE_ITEMS };

export function ToolsQuickSwitch({ currentPath }: { currentPath: string }) {
  const { lang } = useLanguage();
  const tq = EXTRA_UI_DICT[lang].toolsQuick;
  return (
    <nav
      aria-label="JustShadi Kundli and Marriage Tools Switcher"
      className="no-print print:hidden rounded-2xl bg-cream/90 border border-gold/35 px-2.5 py-2 shadow-xs"
    >
      <div className="flex flex-wrap items-center gap-1.5">
        <Link
          href="/tools"
          className={`min-h-[32px] px-2.5 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider transition-colors inline-flex items-center gap-1 whitespace-nowrap ${
            currentPath === "/tools"
              ? "bg-maroon-deep text-ivory border border-gold"
              : "bg-ivory-deep text-maroon-deep border border-maroon/15 hover:border-gold"
          }`}
        >
          <span>{tq.allTools}</span>
        </Link>

        <span aria-hidden="true" className="hidden sm:inline-block h-4 w-px bg-gold/40 mx-0.5" />

        {TOOLS_SUITE_ITEMS.map((item) => {
          const active = currentPath === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={`min-h-[32px] px-2.5 py-1 rounded-full text-xs font-semibold transition-all inline-flex items-center whitespace-nowrap ${
                active
                  ? "bg-maroon-deep text-ivory border border-gold shadow-xs"
                  : "bg-ivory text-ink hover:text-maroon-deep border border-maroon/12 hover:border-gold"
              }`}
            >
              {tq.shortTitles[item.href] ?? item.shortTitle}
            </Link>
          );
        })}

        <Link
          href="/pandit-ji"
          aria-current={currentPath === "/pandit-ji" ? "page" : undefined}
          className={`min-h-[32px] px-2.5 py-1 rounded-full text-xs font-semibold transition-all inline-flex items-center whitespace-nowrap ${
            currentPath === "/pandit-ji"
              ? "bg-maroon-deep text-ivory border border-gold"
              : "bg-gold/15 text-maroon-deep border border-gold/40 hover:bg-gold/25"
          }`}
        >
          {tq.panditJi}
        </Link>
      </div>
    </nav>
  );
}
