"use client";

import React, { useState } from "react";
import { VedicNorthChartSvg, VedicSouthChartSvg, type ChartPlanetToken } from "./VedicChartsSvg";

export function VedicChartCard({
  title,
  subtitle,
  lagnaIndex: givenLagna,
  planets: givenPlanets,
  showAsc: givenShowAsc = true,
  moonSignIndex,
  highlightHouses = [],
  highlightMars = false,
  centerDateLabel,
  ascLabel,
  hideLegend = false,
  lang = "en",
  defaultStyle = "north",
}: {
  title: string;
  subtitle?: string;
  lagnaIndex: number;
  planets: ChartPlanetToken[];
  showAsc?: boolean;
  /** Set when the birth time is unknown: the chart is then read from the Moon sign, without an ascendant. */
  moonSignIndex?: number;
  highlightHouses?: number[];
  highlightMars?: boolean;
  centerDateLabel?: string;
  ascLabel?: string;
  hideLegend?: boolean;
  lang?: "en" | "hi";
  defaultStyle?: "north" | "south";
}) {
  const [style, setStyle] = useState<"north" | "south">(defaultStyle);
  const fromMoon = moonSignIndex !== undefined;
  const lagnaIndex = fromMoon ? moonSignIndex : givenLagna;
  const showAsc = givenShowAsc && !fromMoon;
  const planets = fromMoon
    ? givenPlanets.map((p) => ({ ...p, house: ((p.signIndex - moonSignIndex + 12) % 12) + 1 }))
    : givenPlanets;

  return (
    <div className="rounded-3xl print:rounded-xl border border-gold/30 bg-cream print:bg-white p-5 print:p-3 shadow-card print:shadow-none flex flex-col print-avoid">
      <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
        <div>
          <h3 className="font-serif text-lg font-bold text-maroon-deep leading-snug">{title}</h3>
          {subtitle && <p className="text-xs font-medium text-ink-muted mt-0.5 tabular-nums">{subtitle}</p>}
        </div>

        <div
          className="inline-flex rounded-xl border border-gold/30 bg-ivory p-1 no-print"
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
                className={`px-2.5 py-1 text-[11px] font-semibold rounded-lg transition-all ${
                  active
                    ? "bg-maroon text-gold-soft shadow-sm"
                    : "text-maroon-mid/85 hover:text-maroon hover:bg-cream"
                }`}
              >
                {key === "north"
                  ? lang === "hi" ? "उत्तर भारतीय" : "North"
                  : lang === "hi" ? "दक्षिण भारतीय" : "South"}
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
            ascLabel={ascLabel}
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
            ascLabel={ascLabel}
            lang={lang}
          />
        )}
      </div>

      {!hideLegend && (
        <div className="mt-3 flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 text-[11px] font-medium text-ink-muted">
          <span className="inline-flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-[#B45309]" />{lang === "hi" ? "सू" : "Su"}</span>
          <span className="inline-flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-[#1D4ED8]" />{lang === "hi" ? "चं" : "Mo"}</span>
          <span className="inline-flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-[#B91C1C]" />{lang === "hi" ? "मं" : "Ma"}</span>
          <span className="inline-flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-[#047857]" />{lang === "hi" ? "बु" : "Me"}</span>
          <span className="inline-flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-[#92400E]" />{lang === "hi" ? "गु" : "Ju"}</span>
          <span className="inline-flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-[#9D174D]" />{lang === "hi" ? "शु" : "Ve"}</span>
          <span className="inline-flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-[#1E3A8A]" />{lang === "hi" ? "श" : "Sa"}</span>
          <span className="inline-flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-[#6D28D9]" />{lang === "hi" ? "रा/के" : "Ra/Ke"}</span>
          <span className="text-gold-dark">· {lang === "hi" ? "* वक्री" : "* Retrograde"}</span>
        </div>
      )}
    </div>
  );
}
