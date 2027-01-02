"use client";

import React from "react";
import { Info } from "lucide-react";

/**
 * Compact `(i)` hover + keyboard-focus tooltip marker shown inline beside each intake field heading.
 * Kept outside `<label>` so clicking/hovering the marker never steals focus into the associated input.
 */
export function FieldInfoBadge({
  tip,
  fieldLabel,
  align = "left",
}: {
  tip: string;
  fieldLabel: string;
  align?: "left" | "center" | "right";
}) {
  const posClass =
    align === "right"
      ? "right-0"
      : align === "center"
        ? "left-1/2 -translate-x-1/2"
        : "left-0";

  return (
    <span className="relative inline-flex items-center align-middle group/tip shrink-0">
      <button
        type="button"
        aria-label={`Help for ${fieldLabel}: ${tip}`}
        className="w-4 h-4 rounded-full inline-flex items-center justify-center border border-maroon/30 bg-ivory text-maroon-deep hover:bg-maroon-deep hover:text-ivory hover:border-maroon-deep focus:outline-none focus:bg-maroon-deep focus:text-ivory focus:ring-2 focus:ring-maroon/25 transition-colors cursor-help"
      >
        <Info className="w-2.5 h-2.5 stroke-[2.4]" aria-hidden="true" />
      </button>
      <span
        role="tooltip"
        className={`pointer-events-none invisible opacity-0 group-hover/tip:visible group-hover/tip:opacity-100 group-focus-within/tip:visible group-focus-within/tip:opacity-100 transition-all duration-150 absolute bottom-full ${posClass} mb-2 z-50 w-56 sm:w-64 whitespace-normal rounded-xl bg-maroon-deep text-ivory border border-gold/45 px-3 py-2 text-xs font-normal leading-relaxed shadow-lift`}
      >
        {tip}
      </span>
    </span>
  );
}

/**
 * Clean medium-sized intake field label heading row (`text-[13.5px]` + inline `(i)` marker + status badges).
 */
export function IntakeFieldLabel({
  htmlFor,
  label,
  required = false,
  tip,
  tipAlign = "left",
  badge,
  rightSlot,
}: {
  htmlFor: string;
  label: string;
  required?: boolean;
  tip: string;
  tipAlign?: "left" | "center" | "right";
  badge?: React.ReactNode;
  rightSlot?: React.ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-2 min-h-[22px]">
      <div className="inline-flex items-center flex-wrap gap-1.5 min-w-0">
        <label htmlFor={htmlFor} className="text-[13.5px] font-semibold text-maroon-deep leading-snug">
          {label}
          {required ? " *" : ""}
        </label>
        <FieldInfoBadge tip={tip} fieldLabel={label} align={tipAlign} />
        {badge}
      </div>
      {rightSlot}
    </div>
  );
}
