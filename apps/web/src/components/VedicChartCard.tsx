"use client";

import React, { useId, useState } from "react";
import { motion } from "motion/react";
import { VedicNorthChartSvg, VedicSouthChartSvg, type ChartPlanetToken } from "./VedicChartsSvg";

export function VedicChartCard({
  title,
  subtitle,
  lagnaIndex,
  planets,
  showAsc = true,
  highlightHouses = [],
  highlightMars = false,
  centerDateLabel,
  lang = "en",
  defaultStyle = "north",
}: {
  title: string;
  subtitle?: string;
  lagnaIndex: number;
  planets: ChartPlanetToken[];
  showAsc?: boolean;
  highlightHouses?: number[];
  highlightMars?: boolean;
  centerDateLabel?: string;
  lang?: "en" | "hi";
  defaultStyle?: "north" | "south";
}) {
  const [style, setStyle] = useState<"north" | "south">(defaultStyle);
  const pillId = useId();

  return (
    <div className="rounded-3xl print:rounded-xl border border-gold/25 bg-cream print:bg-white p-5 print:p-3 shadow-sm flex flex-col print-avoid">
      <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
        <div>
          <h3 className="font-serif text-lg font-bold text-maroon leading-snug">{title}</h3>
          {subtitle && <p className="text-xs text-maroon/65 mt-0.5 tabular-nums">{subtitle}</p>}
        </div>

        <div
          className="inline-flex rounded-xl border border-gold/25 bg-ivory p-1 no-print"
          role="group"
          aria-label={lang === "hi" ? "कुंडली शैली" : "Chart style"}
        >
          {(["north", "south"] as const).map((key) => {
            const active = style === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setStyle(key)}
                aria-pressed={active}
                className={`relative px-2.5 py-1 text-[11px] font-semibold rounded-lg transition-colors ${
                  active ? "text-gold-soft" : "text-maroon/75 hover:text-maroon"
                }`}
              >
                {active && (
                  <motion.span
                    layoutId={`chart-pill-${pillId}`}
                    transition={{ type: "spring", stiffness: 380, damping: 32 }}
                    className="absolute inset-0 rounded-lg bg-maroon"
                  />
                )}
                <span className="relative z-10">
                  {key === "north"
                    ? lang === "hi" ? "उत्तर भारतीय" : "North"
                    : lang === "hi" ? "दक्षिण भारतीय" : "South"}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="my-auto">
        {style === "north" ? (
          <VedicNorthChartSvg
            title={title}
            lagnaIndex={lagnaIndex}
            planets={planets}
            showAsc={showAsc}
            highlightHouses={highlightHouses}
            highlightMars={highlightMars}
            lang={lang}
          />
        ) : (
          <VedicSouthChartSvg
            title={title}
            centerTitle={title}
            centerSubtitle={centerDateLabel}
            lagnaIndex={lagnaIndex}
            planets={planets}
            showAsc={showAsc}
            highlightMars={highlightMars}
            lang={lang}
          />
        )}
      </div>

      <p className="mt-3 text-center text-[11px] text-maroon/55">
        {lang === "hi" ? "* वक्री ग्रह (Retrograde)" : "* Retrograde · Numbers indicate Rashi (1=Mesha..12=Meena)"}
      </p>
    </div>
  );
}
