"use client";

import React, { useRef } from "react";
import { motion } from "motion/react";

export interface ReportTabDef<T extends string> {
  id: T;
  label: string;
  badge?: string;
}

export function VedicReportTabs<T extends string>({
  tabs,
  activeId,
  onSelect,
  ariaLabel,
  layoutIdPrefix = "vedic-tab",
}: {
  tabs: ReportTabDef<T>[];
  activeId: T;
  onSelect: (id: T) => void;
  ariaLabel: string;
  layoutIdPrefix?: string;
}) {
  const listRef = useRef<HTMLDivElement>(null);

  function handleKeyDown(e: React.KeyboardEvent, idx: number) {
    let nextIdx = idx;
    if (e.key === "ArrowRight") nextIdx = (idx + 1) % tabs.length;
    else if (e.key === "ArrowLeft") nextIdx = (idx - 1 + tabs.length) % tabs.length;
    else if (e.key === "Home") nextIdx = 0;
    else if (e.key === "End") nextIdx = tabs.length - 1;
    else return;

    e.preventDefault();
    const nextTab = tabs[nextIdx];
    if (nextTab) {
      onSelect(nextTab.id);
      const btn = listRef.current?.querySelectorAll<HTMLButtonElement>('[role="tab"]')[nextIdx];
      btn?.focus();
      btn?.scrollIntoView({ block: "nearest", inline: "center" });
    }
  }

  return (
    <div className="no-print border-b border-gold/25">
      <div
        ref={listRef}
        role="tablist"
        aria-label={ariaLabel}
        className="flex items-center gap-1 overflow-x-auto pb-px scroll-smooth [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {tabs.map((tab, i) => {
          const selected = tab.id === activeId;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={selected}
              tabIndex={selected ? 0 : -1}
              onClick={(e) => {
                onSelect(tab.id);
                e.currentTarget.scrollIntoView({ block: "nearest", inline: "nearest" });
              }}
              onKeyDown={(e) => handleKeyDown(e, i)}
              className={`relative shrink-0 min-h-[44px] px-3.5 py-2.5 text-xs sm:text-sm font-semibold whitespace-nowrap transition-colors ${
                selected ? "text-maroon" : "text-maroon-mid/85 hover:text-maroon"
              }`}
            >
              <span className="inline-flex items-center gap-1.5">
                <span>{tab.label}</span>
                {tab.badge && (
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold tabular-nums ${
                      selected
                        ? "bg-maroon text-gold-soft"
                        : "bg-ivory text-maroon-mid/85 border border-gold/25"
                    }`}
                  >
                    {tab.badge}
                  </span>
                )}
              </span>

              {selected && (
                <motion.span
                  layoutId={layoutIdPrefix}
                  transition={{ type: "spring", stiffness: 420, damping: 34 }}
                  className="absolute inset-x-0 bottom-0 h-[3px] bg-maroon rounded-t-full"
                />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
