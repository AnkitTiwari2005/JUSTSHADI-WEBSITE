"use client";

import React, { useId } from "react";
import { RASHIS } from "@justshadi/kundli";

export interface ChartPlanetToken {
  key: string;
  shortEn: string;
  shortHi: string;
  house: number; // 1..12
  signIndex: number; // 0..11
  retrograde?: boolean;
  combust?: boolean;
  degreeText?: string;
}

const HOUSE_BOXES: { x: number; y: number; sx: number; sy: number; maxPerRow: number }[] = [
  { x: 180, y: 88, sx: 180, sy: 158, maxPerRow: 3 },   // H1 Top center diamond
  { x: 92, y: 42, sx: 92, sy: 76, maxPerRow: 2 },     // H2 Top-left triangle
  { x: 44, y: 92, sx: 78, sy: 96, maxPerRow: 2 },     // H3 Upper-left triangle
  { x: 92, y: 180, sx: 158, sy: 184, maxPerRow: 3 },  // H4 Left center diamond
  { x: 44, y: 268, sx: 78, sy: 270, maxPerRow: 2 },   // H5 Lower-left triangle
  { x: 92, y: 320, sx: 92, sy: 290, maxPerRow: 2 },   // H6 Bottom-left triangle
  { x: 180, y: 274, sx: 180, sy: 210, maxPerRow: 3 }, // H7 Bottom center diamond
  { x: 268, y: 320, sx: 268, sy: 290, maxPerRow: 2 }, // H8 Bottom-right triangle
  { x: 316, y: 268, sx: 282, sy: 270, maxPerRow: 2 }, // H9 Lower-right triangle
  { x: 268, y: 180, sx: 202, sy: 184, maxPerRow: 3 }, // H10 Right center diamond
  { x: 316, y: 92, sx: 282, sy: 96, maxPerRow: 2 },   // H11 Upper-right triangle
  { x: 268, y: 42, sx: 268, sy: 76, maxPerRow: 2 },   // H12 Top-right triangle
];

const HOUSE_POLYGONS: string[] = [
  "180,10 265,95 180,180 95,95",     // H1
  "10,10 180,10 95,95",              // H2
  "10,10 95,95 10,180",              // H3
  "10,180 95,95 180,180 95,265",     // H4
  "10,180 95,265 10,350",            // H5
  "10,350 95,265 180,350",           // H6
  "180,350 95,265 180,180 265,265",  // H7
  "180,350 265,265 350,350",         // H8
  "350,350 265,265 350,180",         // H9
  "350,180 265,265 180,180 265,95",  // H10
  "350,180 265,95 350,10",           // H11
  "350,10 265,95 180,10",            // H12
];

function stackRows(labels: { text: string; highlight?: boolean; isAsc?: boolean }[], maxPerRow: number) {
  const rows: { text: string; highlight?: boolean; isAsc?: boolean }[][] = [];
  for (let i = 0; i < labels.length; i += maxPerRow) {
    rows.push(labels.slice(i, i + maxPerRow));
  }
  return rows;
}

export function VedicNorthChartSvg({
  title,
  lagnaIndex = 0,
  planets,
  showAsc = true,
  highlightHouses = [],
  highlightMars = false,
  lang = "en",
  className = "w-full max-w-[330px] aspect-square mx-auto",
}: {
  title: string;
  lagnaIndex?: number;
  planets: ChartPlanetToken[];
  showAsc?: boolean;
  highlightHouses?: number[];
  highlightMars?: boolean;
  lang?: "en" | "hi";
  className?: string;
}) {
  const uid = useId().replace(/:/g, "");
  const gradPaper = `${uid}-paper`;
  const gradAsc = `${uid}-asc`;
  const gradWarn = `${uid}-warn`;

  const byHouse: Record<number, { text: string; highlight?: boolean; isAsc?: boolean }[]> = {};
  for (let h = 1; h <= 12; h++) byHouse[h] = [];

  if (showAsc) {
    byHouse[1]!.push({
      text: lang === "hi" ? "लग्न" : "Asc",
      isAsc: true,
    });
  }

  for (const p of planets) {
    const label = `${lang === "hi" ? p.shortHi : p.shortEn}${p.retrograde && !["Ra", "Ke", "रा", "के"].includes(p.shortEn) ? "*" : ""}`;
    const isMarsHighlight = highlightMars && p.key === "Mars";
    byHouse[p.house]?.push({ text: label, highlight: isMarsHighlight });
  }

  return (
    <svg
      viewBox="0 0 360 360"
      role="img"
      aria-label={title}
      className={className}
    >
      <title>{title}</title>
      <defs>
        <linearGradient id={gradPaper} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FFFDF9" />
          <stop offset="100%" stopColor="#F8EFE2" />
        </linearGradient>
        <linearGradient id={gradAsc} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#F3E5CA" stopOpacity="0.85" />
          <stop offset="100%" stopColor="#E6CE9E" stopOpacity="0.4" />
        </linearGradient>
        <linearGradient id={gradWarn} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FADDD8" stopOpacity="0.85" />
          <stop offset="100%" stopColor="#F3B8B2" stopOpacity="0.45" />
        </linearGradient>
      </defs>

      <rect
        className="js-vedic-draw"
        x="10"
        y="10"
        width="340"
        height="340"
        rx="6"
        fill={`url(#${gradPaper})`}
        stroke="#B58934"
        strokeWidth="1.8"
      />

      {/* Ascendant / Highlighted Houses Subtle Tint */}
      {showAsc && <polygon points={HOUSE_POLYGONS[0]} fill={`url(#${gradAsc})`} />}
      {highlightHouses.map((hh) => {
        const poly = HOUSE_POLYGONS[hh - 1];
        if (!poly) return null;
        return <polygon key={hh} points={poly} fill={`url(#${gradWarn})`} />;
      })}

      {/* Outer Frame & Diamond Lines */}
      <g className="js-vedic-draw" stroke="#B58934" strokeWidth="1.25" fill="none">
        <rect x="10" y="10" width="340" height="340" rx="4" />
        <line x1="10" y1="10" x2="350" y2="350" />
        <line x1="350" y1="10" x2="10" y2="350" />
        <polygon points="180,10 350,180 180,350 10,180" />
      </g>

      {/* Sign Numbers & Stacked Planet Tokens */}
      {HOUSE_BOXES.map((box, idx) => {
        const houseNo = idx + 1;
        const signNo = ((lagnaIndex + idx) % 12) + 1;
        const list = byHouse[houseNo] ?? [];
        const rows = stackRows(list, box.maxPerRow);
        const startY = box.y - ((rows.length - 1) * 14) / 2;

        return (
          <g key={houseNo}>
            <text
              x={box.sx}
              y={box.sy}
              textAnchor="middle"
              dominantBaseline="middle"
              fontSize="10"
              fontWeight="600"
              fill="#9B752F"
              style={{ fontVariantNumeric: "tabular-nums" }}
            >
              {signNo}
            </text>
            {rows.map((row, rIdx) => (
              <text
                key={rIdx}
                x={box.x}
                y={startY + rIdx * 14}
                textAnchor="middle"
                dominantBaseline="middle"
                fontSize={list.length > 4 ? "10.5" : "11.5"}
                fontWeight="700"
              >
                {row.map((item, cIdx) => (
                  <tspan
                    key={cIdx}
                    fill={
                      item.isAsc
                        ? "#8B1D24"
                        : item.highlight
                        ? "#B91C1C"
                        : "#2D0812"
                    }
                  >
                    {cIdx > 0 ? " " : ""}
                    {item.text}
                  </tspan>
                ))}
              </text>
            ))}
          </g>
        );
      })}
    </svg>
  );
}

// Clockwise South-Indian 4x4 perimeter map by Rashi signIndex (0..11)
const SOUTH_GRID_POS: Record<number, [number, number]> = {
  11: [0, 0], // Meena
  0: [1, 0],  // Mesha
  1: [2, 0],  // Vrishabha
  2: [3, 0],  // Mithuna
  3: [3, 1],  // Karka
  4: [3, 2],  // Simha
  5: [3, 3],  // Kanya
  6: [2, 3],  // Tula
  7: [1, 3],  // Vrishchika
  8: [0, 3],  // Dhanu
  9: [0, 2],  // Makara
  10: [0, 1], // Kumbha
};

const RASHI_SHORT_EN = ["Ar", "Ta", "Ge", "Cn", "Le", "Vi", "Li", "Sc", "Sg", "Cp", "Aq", "Pi"];

export function VedicSouthChartSvg({
  title,
  centerTitle,
  centerSubtitle,
  lagnaIndex = 0,
  planets,
  showAsc = true,
  highlightMars = false,
  lang = "en",
  className = "w-full max-w-[330px] aspect-square mx-auto",
}: {
  title: string;
  centerTitle: string;
  centerSubtitle?: string;
  lagnaIndex?: number;
  planets: ChartPlanetToken[];
  showAsc?: boolean;
  highlightMars?: boolean;
  lang?: "en" | "hi";
  className?: string;
}) {
  const uid = useId().replace(/:/g, "");
  const gradPaper = `${uid}-sp`;
  const gradAsc = `${uid}-sa`;

  const bySign: Record<number, { text: string; isAsc?: boolean; highlight?: boolean }[]> = {};
  for (let s = 0; s < 12; s++) bySign[s] = [];

  if (showAsc) {
    bySign[lagnaIndex]!.push({ text: lang === "hi" ? "लग्न" : "Asc", isAsc: true });
  }

  for (const p of planets) {
    const label = `${lang === "hi" ? p.shortHi : p.shortEn}${p.retrograde && !["Ra", "Ke", "रा", "के"].includes(p.shortEn) ? "*" : ""}`;
    bySign[p.signIndex]?.push({
      text: label,
      highlight: highlightMars && p.key === "Mars",
    });
  }

  return (
    <svg
      viewBox="0 0 360 360"
      role="img"
      aria-label={title}
      className={className}
    >
      <title>{title}</title>
      <defs>
        <linearGradient id={gradPaper} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FFFDF9" />
          <stop offset="100%" stopColor="#F8EFE2" />
        </linearGradient>
        <linearGradient id={gradAsc} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#F5E8CD" stopOpacity="0.85" />
          <stop offset="100%" stopColor="#E6CE9E" stopOpacity="0.45" />
        </linearGradient>
      </defs>

      <rect
        className="js-vedic-draw"
        x="10"
        y="10"
        width="340"
        height="340"
        rx="6"
        fill={`url(#${gradPaper})`}
        stroke="#B58934"
        strokeWidth="1.8"
      />

      {Object.entries(SOUTH_GRID_POS).map(([signStr, [gx, gy]]) => {
        const sIdx = Number(signStr);
        const cellX = 10 + gx * 85;
        const cellY = 10 + gy * 85;
        const isLagna = showAsc && sIdx === lagnaIndex;
        const list = bySign[sIdx] ?? [];
        const rows = stackRows(list, 2);
        const startY = cellY + 48 - ((rows.length - 1) * 14) / 2;
        const rashiLabel = lang === "hi" ? RASHIS[sIdx]!.hi : RASHI_SHORT_EN[sIdx]!;

        return (
          <g key={sIdx}>
            <rect
              className="js-vedic-draw-cell"
              x={cellX}
              y={cellY}
              width="85"
              height="85"
              fill={isLagna ? `url(#${gradAsc})` : "transparent"}
              stroke="#B58934"
              strokeWidth="1.15"
            />
            {isLagna && (
              <path
                d={`M ${cellX} ${cellY + 18} L ${cellX + 18} ${cellY}`}
                stroke="#8B1D24"
                strokeWidth="1.4"
              />
            )}
            <text
              x={cellX + 79}
              y={cellY + 14}
              textAnchor="end"
              fontSize="9.5"
              fontWeight="600"
              fill="#9B752F"
            >
              {rashiLabel}
            </text>
            {rows.map((row, rIdx) => (
              <text
                key={rIdx}
                x={cellX + 42.5}
                y={startY + rIdx * 14}
                textAnchor="middle"
                dominantBaseline="middle"
                fontSize={list.length > 4 ? "10" : "11"}
                fontWeight="700"
              >
                {row.map((item, cIdx) => (
                  <tspan
                    key={cIdx}
                    fill={
                      item.isAsc
                        ? "#8B1D24"
                        : item.highlight
                        ? "#B91C1C"
                        : "#2D0812"
                    }
                  >
                    {cIdx > 0 ? " " : ""}
                    {item.text}
                  </tspan>
                ))}
              </text>
            ))}
          </g>
        );
      })}

      {/* Center Heritage Sanctuary */}
      <rect className="js-vedic-draw" x="95" y="95" width="170" height="170" fill="#FAF5EA" stroke="#B58934" strokeWidth="1.2" />
      <text
        x="180"
        y="168"
        textAnchor="middle"
        fontSize="13.5"
        fontWeight="700"
        fill="#2D0812"
        style={{ fontFamily: "var(--font-serif, serif)" }}
      >
        {centerTitle}
      </text>
      {centerSubtitle && (
        <text
          x="180"
          y="190"
          textAnchor="middle"
          fontSize="10"
          fontWeight="500"
          fill="#7D5C2B"
        >
          {centerSubtitle}
        </text>
      )}
    </svg>
  );
}
