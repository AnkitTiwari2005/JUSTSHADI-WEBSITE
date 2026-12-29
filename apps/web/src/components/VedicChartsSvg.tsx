"use client";

import React, { useId } from "react";
import { RASHIS } from "@justshadi/kundli";
import { getPlanetColor } from "./planetColors";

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

interface ChartStackItem {
  text: string;
  planetKey?: string;
  highlight?: boolean;
  isAsc?: boolean;
}

function stackRows(labels: ChartStackItem[], maxPerRow: number) {
  const rows: ChartStackItem[][] = [];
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
  ascLabel,
  lang = "en",
  className = "w-full max-w-[330px] aspect-square mx-auto",
}: {
  title: string;
  lagnaIndex?: number;
  planets: ChartPlanetToken[];
  showAsc?: boolean;
  highlightHouses?: number[];
  highlightMars?: boolean;
  ascLabel?: string;
  lang?: "en" | "hi";
  className?: string;
}) {
  const uid = useId().replace(/:/g, "");
  const gradPaper = `${uid}-paper`;
  const gradAsc = `${uid}-asc`;
  const gradKendra = `${uid}-kendra`;
  const gradTrikona = `${uid}-trikona`;
  const gradWarn = `${uid}-warn`;

  const byHouse: Record<number, ChartStackItem[]> = {};
  for (let h = 1; h <= 12; h++) byHouse[h] = [];

  if (showAsc) {
    byHouse[1]!.push({
      text: ascLabel ?? (lang === "hi" ? "लग्न" : "Asc"),
      isAsc: true,
    });
  }

  for (const p of planets) {
    const label = `${lang === "hi" ? p.shortHi : p.shortEn}${p.retrograde && !["Ra", "Ke", "रा", "के"].includes(p.shortEn) ? "*" : ""}`;
    const isMarsHighlight = highlightMars && p.key === "Mars";
    byHouse[p.house]?.push({ text: label, planetKey: p.key, highlight: isMarsHighlight });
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
          <stop offset="55%" stopColor="#FCF4E4" />
          <stop offset="100%" stopColor="#F6E8CC" />
        </linearGradient>
        <linearGradient id={gradAsc} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FDE68A" stopOpacity="0.62" />
          <stop offset="100%" stopColor="#FCD34D" stopOpacity="0.28" />
        </linearGradient>
        <linearGradient id={gradKendra} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FEF3C7" stopOpacity="0.52" />
          <stop offset="100%" stopColor="#FDE68A" stopOpacity="0.2" />
        </linearGradient>
        <linearGradient id={gradTrikona} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#D1FAE5" stopOpacity="0.58" />
          <stop offset="100%" stopColor="#A7F3D0" stopOpacity="0.24" />
        </linearGradient>
        <linearGradient id={gradWarn} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FECACA" stopOpacity="0.76" />
          <stop offset="100%" stopColor="#FCA5A5" stopOpacity="0.4" />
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
        stroke="#B8860B"
        strokeWidth="2.2"
      />

      {/* Classic Illuminated House Palette (Kendras, Trikonas, Upachaya & Mystical Houses) */}
      {[1, 7, 11].map((mIdx) => (
        <polygon key={`m-${mIdx}`} points={HOUSE_POLYGONS[mIdx]} fill="#FDF2F8" fillOpacity="0.55" />
      ))}
      {[2, 5, 10].map((uIdx) => (
        <polygon key={`u-${uIdx}`} points={HOUSE_POLYGONS[uIdx]} fill="#EFF6FF" fillOpacity="0.55" />
      ))}
      {[3, 6, 9].map((kIdx) => (
        <polygon key={`k-${kIdx}`} points={HOUSE_POLYGONS[kIdx]} fill={`url(#${gradKendra})`} />
      ))}
      {[4, 8].map((tIdx) => (
        <polygon key={`t-${tIdx}`} points={HOUSE_POLYGONS[tIdx]} fill={`url(#${gradTrikona})`} />
      ))}

      {/* Ascendant / Highlighted Houses Accent Tint */}
      {showAsc && <polygon points={HOUSE_POLYGONS[0]} fill={`url(#${gradAsc})`} />}
      {highlightHouses.map((hh) => {
        const poly = HOUSE_POLYGONS[hh - 1];
        if (!poly) return null;
        return <polygon key={hh} points={poly} fill={`url(#${gradWarn})`} />;
      })}

      {/* Outer Heritage Double Frame, Corner Lotus Studs & Diamond Lines */}
      <g className="js-vedic-draw" stroke="#B8860B" strokeWidth="1.4" fill="none">
        <rect x="10" y="10" width="340" height="340" rx="4" />
        <rect x="14" y="14" width="332" height="332" rx="2" stroke="#8B1D24" strokeOpacity="0.5" strokeWidth="0.85" />
        <line x1="10" y1="10" x2="350" y2="350" />
        <line x1="350" y1="10" x2="10" y2="350" />
        <polygon points="180,10 350,180 180,350 10,180" stroke="#8B1D24" strokeOpacity="0.82" strokeWidth="1.5" />
      </g>
      {[[16,16],[344,16],[344,344],[16,344]].map(([cx, cy], idx) => (
        <circle key={idx} cx={cx} cy={cy} r="2.6" fill="#C96A10" stroke="#8B1D24" strokeWidth="0.8" />
      ))}

      {/* Sign Numbers & Vivid Stacked Planet Tokens */}
      {HOUSE_BOXES.map((box, idx) => {
        const houseNo = idx + 1;
        const signNo = ((lagnaIndex + idx) % 12) + 1;
        const list = byHouse[houseNo] ?? [];
        const side = [3, 5, 9, 11].includes(houseNo);
        const rows = stackRows(list, side && list.length <= 3 ? 1 : box.maxPerRow);
        const size = list.length > 6 ? 12.5 : list.length > 4 ? 14 : list.length > 3 ? 15.5 : 17.5;
        const startY = box.y - ((rows.length - 1) * (size + 1)) / 2;

        return (
          <g key={houseNo}>
            <text
              x={box.sx}
              y={box.sy}
              textAnchor="middle"
              dominantBaseline="middle"
              fontSize="14"
              fontWeight="800"
              fill="#8B1D24"
              style={{ fontVariantNumeric: "tabular-nums" }}
            >
              {signNo}
            </text>
            {rows.map((row, rIdx) => (
              <text
                key={rIdx}
                x={box.x}
                y={startY + rIdx * (size + 1)}
                textAnchor="middle"
                dominantBaseline="middle"
                fontSize={size}
                fontWeight="800"
              >
                {row.map((item, cIdx) => {
                  const pColor = item.isAsc
                    ? "#8B1D24"
                    : item.highlight
                    ? "#B91C1C"
                    : getPlanetColor(item.planetKey).ink;
                  return (
                    <tspan key={cIdx} fill={pColor}>
                      {cIdx > 0 ? " " : ""}
                      {item.text}
                    </tspan>
                  );
                })}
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
  ascLabel,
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
  ascLabel?: string;
  lang?: "en" | "hi";
  className?: string;
}) {
  const uid = useId().replace(/:/g, "");
  const gradPaper = `${uid}-sp`;
  const gradAsc = `${uid}-sa`;
  const gradSanctum = `${uid}-ss`;

  const bySign: Record<number, ChartStackItem[]> = {};
  for (let s = 0; s < 12; s++) bySign[s] = [];

  if (showAsc) {
    bySign[lagnaIndex]!.push({ text: ascLabel ?? (lang === "hi" ? "लग्न" : "Asc"), isAsc: true });
  }

  for (const p of planets) {
    const label = `${lang === "hi" ? p.shortHi : p.shortEn}${p.retrograde && !["Ra", "Ke", "रा", "के"].includes(p.shortEn) ? "*" : ""}`;
    bySign[p.signIndex]?.push({
      text: label,
      planetKey: p.key,
      highlight: highlightMars && p.key === "Mars",
    });
  }

  const kendraSigns = new Set([(lagnaIndex + 3) % 12, (lagnaIndex + 6) % 12, (lagnaIndex + 9) % 12]);
  const trikonaSigns = new Set([(lagnaIndex + 4) % 12, (lagnaIndex + 8) % 12]);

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
          <stop offset="100%" stopColor="#F6E8CC" />
        </linearGradient>
        <linearGradient id={gradAsc} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FDE68A" stopOpacity="0.65" />
          <stop offset="100%" stopColor="#FCD34D" stopOpacity="0.3" />
        </linearGradient>
        <linearGradient id={gradSanctum} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FFFDF9" />
          <stop offset="100%" stopColor="#F3E2C1" />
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
        stroke="#B8860B"
        strokeWidth="2.1"
      />

      {Object.entries(SOUTH_GRID_POS).map(([signStr, [gx, gy]]) => {
        const sIdx = Number(signStr);
        const cellX = 10 + gx * 85;
        const cellY = 10 + gy * 85;
        const isLagna = showAsc && sIdx === lagnaIndex;
        const isKendra = kendraSigns.has(sIdx);
        const isTrikona = trikonaSigns.has(sIdx);
        const cellFill = isLagna
          ? `url(#${gradAsc})`
          : isKendra
          ? "#FEF7E5"
          : isTrikona
          ? "#F0FBF6"
          : "transparent";
        const list = bySign[sIdx] ?? [];
        const rows = stackRows(list, 2);
        const size = list.length > 6 ? 12 : list.length > 4 ? 13.5 : 16.5;
        const startY = cellY + 50 - ((rows.length - 1) * (size + 1)) / 2;
        const rashiLabel = lang === "hi" ? RASHIS[sIdx]!.hi : RASHI_SHORT_EN[sIdx]!;

        return (
          <g key={sIdx}>
            <rect
              className="js-vedic-draw-cell"
              x={cellX}
              y={cellY}
              width="85"
              height="85"
              fill={cellFill}
              stroke="#B8860B"
              strokeWidth="1.2"
            />
            {isLagna && (
              <>
                <path
                  d={`M ${cellX} ${cellY + 20} L ${cellX + 20} ${cellY}`}
                  stroke="#8B1D24"
                  strokeWidth="1.6"
                />
                <path
                  d={`M ${cellX} ${cellY + 13} L ${cellX + 13} ${cellY}`}
                  stroke="#B8860B"
                  strokeWidth="1.1"
                />
              </>
            )}
            <text
              x={cellX + 79}
              y={cellY + 14}
              textAnchor="end"
              fontSize="12"
              fontWeight="700"
              fill="#85560F"
            >
              {rashiLabel}
            </text>
            {rows.map((row, rIdx) => (
              <text
                key={rIdx}
                x={cellX + 42.5}
                y={startY + rIdx * (size + 1)}
                textAnchor="middle"
                dominantBaseline="middle"
                fontSize={size}
                fontWeight="800"
              >
                {row.map((item, cIdx) => {
                  const pColor = item.isAsc
                    ? "#8B1D24"
                    : item.highlight
                    ? "#B91C1C"
                    : getPlanetColor(item.planetKey).ink;
                  return (
                    <tspan key={cIdx} fill={pColor}>
                      {cIdx > 0 ? " " : ""}
                      {item.text}
                    </tspan>
                  );
                })}
              </text>
            ))}
          </g>
        );
      })}

      {/* Center Heritage Sanctuary */}
      <rect className="js-vedic-draw" x="95" y="95" width="170" height="170" fill={`url(#${gradSanctum})`} stroke="#8B1D24" strokeOpacity="0.65" strokeWidth="1.35" />
      <rect x="101" y="101" width="158" height="158" fill="none" stroke="#C8963E" strokeOpacity="0.55" strokeWidth="0.9" strokeDasharray="3 3" />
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
          fontSize="10.5"
          fontWeight="600"
          fill="#85560F"
        >
          {centerSubtitle}
        </text>
      )}
    </svg>
  );
}
