"use client";

/** Kundli charts drawn for paper: traditional colours and large planet names. */
import React from "react";
import type { PlanetPosition, SudarshanChakraReport } from "@justshadi/kundli";
import { getPlanetColor } from "../planetColors";
import { GOLD, RED, type PatrikaLang } from "./Patrika";

export interface ChartBody {
  key: string;
  label: string;
  color?: string;
}

/** Planet labels for a chart; retrograde planets carry a star (the nodes always move backwards). */
export function bodies(planets: PlanetPosition[], lang: PatrikaLang): ChartBody[] {
  return planets.map((p) => ({
    key: p.key,
    label: `${lang === "hi" ? p.shortHi : p.shortEn}${p.retrograde && p.key !== "Rahu" && p.key !== "Ketu" ? "*" : ""}`,
  }));
}

interface Token {
  text: string;
  color: string;
  /** Size relative to the planet names around it. */
  scale?: number;
}

function chunk<T>(list: T[], size: number): T[][] {
  const rows: T[][] = [];
  for (let i = 0; i < list.length; i += size) rows.push(list.slice(i, i + size));
  return rows;
}

function Rows({ rows, x, y, size }: { rows: Token[][]; x: number; y: number; size: number }) {
  const step = size * 1.08;
  const top = y - ((rows.length - 1) * step) / 2;
  return (
    <>
      {rows.map((row, r) => (
        <text key={r} x={x} y={top + r * step} textAnchor="middle" dominantBaseline="central" fontSize={size} fontWeight="800">
          {row.map((t, i) => (
            <tspan key={i} fill={t.color} fontSize={t.scale ? size * t.scale : undefined}>
              {i ? " " : ""}
              {t.text}
            </tspan>
          ))}
        </text>
      ))}
    </>
  );
}

/** North Indian diamond. `signIndexes[i]` is the sign of `items[i]`; `ascendant` is the sign of the 1st house. */
export function PatrikaNorthChart({
  items,
  signIndexes,
  ascendant,
  ascLabel,
  label,
  width,
}: {
  items: ChartBody[];
  signIndexes: number[];
  ascendant: number;
  /** Text marking the 1st house; omit on charts read from the Moon. */
  ascLabel?: string;
  label: string;
  width: number;
}) {
  // Slightly larger side-triangle inset on small charts keeps multi-planet stacks cleanly off diagonal legs.
  const base = width >= 420 ? 20 : width >= 320 ? 22 : width >= 220 ? 25 : 26;
  const houses: Token[][] = Array.from({ length: 12 }, () => []);
  if (ascLabel) houses[0]!.push({ text: ascLabel, color: RED, scale: 0.68 });
  items.forEach((item, i) => {
    const house = (signIndexes[i]! - ascendant + 12) % 12;
    houses[house]!.push({ text: item.label, color: item.color ?? getPlanetColor(item.key).ink });
  });

  // [label x, label y, sign-number x, sign-number y, kind]
  // Wide triangle bases sit near the outer edges (y=8/352 for flat, x=8/352 for side), narrowing to the inner corner.
  const spots: [number, number, number, number, "diamond" | "flat" | "side"][] = [
    [180, 86, 180, 156, "diamond"],
    [94, 34, 94, 78, "flat"],
    [36, 94, 79, 94, "side"],
    [90, 180, 156, 180, "diamond"],
    [36, 266, 79, 266, "side"],
    [94, 326, 94, 282, "flat"],
    [180, 274, 180, 204, "diamond"],
    [266, 326, 266, 282, "flat"],
    [324, 266, 281, 266, "side"],
    [270, 180, 204, 180, "diamond"],
    [324, 94, 281, 94, "side"],
    [266, 34, 266, 78, "flat"],
  ];

  return (
    <svg viewBox="0 0 360 360" width={width} height={width} role="img" aria-label={label} style={{ display: "block", margin: "0 auto" }}>
      <rect x="2" y="2" width="356" height="356" fill="#FFF3C9" stroke={RED} strokeWidth="4" />
      <polygon data-ink="house1" points="180,8 266,94 180,180 94,94" fill="#FFD98A" />
      <polygon points="94,94 180,180 94,266 8,180" fill="#FFE9B5" />
      <polygon points="180,180 266,266 180,352 94,266" fill="#FFE9B5" />
      <polygon points="266,94 352,180 266,266 180,180" fill="#FFE9B5" />
      <rect x="8" y="8" width="344" height="344" fill="none" stroke={GOLD} strokeWidth="2.5" />
      <g stroke={RED} strokeWidth="2" fill="none">
        <line x1="8" y1="8" x2="352" y2="352" />
        <line x1="352" y1="8" x2="8" y2="352" />
        <polygon points="180,8 352,180 180,352 8,180" />
      </g>
      {spots.map(([x, y, sx, sy, kind], house) => {
        const tokens = houses[house]!;
        const count = tokens.length;
        const perRow =
          kind === "side"
            ? count > 3
              ? 2
              : 1
            : kind === "flat"
            ? count >= 5
              ? 3
              : count >= 3
              ? 2
              : count
            : count > 4
            ? 3
            : 2;
        const size =
          kind === "side"
            ? base * (count >= 5 ? 0.54 : count === 4 ? 0.58 : count === 3 ? 0.64 : count === 2 ? 0.74 : 0.9)
            : kind === "flat"
            ? base * (count >= 5 ? 0.64 : count === 4 ? 0.68 : count === 3 ? 0.76 : count === 2 ? 0.86 : 0.95)
            : base * (count > 6 ? 0.64 : count > 4 ? 0.74 : count > 3 ? 0.84 : 1);
        const rows = chunk(tokens, Math.max(1, perRow));
        // For inverted bottom triangles with 2+ rows, anchor slightly lower toward the flat base edge.
        const adjY = kind === "flat" && count >= 3 ? (house === 1 || house === 11 ? 30 : 330) : y;
        const adjX = kind === "side" && count >= 4 ? (house === 2 || house === 4 ? 34 : 326) : x;
        return (
          <g key={house}>
            <text x={sx} y={sy} textAnchor="middle" dominantBaseline="central" fontSize={base * 0.68} fontWeight="800" fill={RED}>
              {((ascendant + house) % 12) + 1}
            </text>
            <Rows rows={rows} x={adjX} y={adjY} size={size} />
          </g>
        );
      })}
    </svg>
  );
}

/** Sudarshan Chakra: the houses read from Lagna (inner), Moon (middle) and Sun (outer). */
export function PatrikaSudarshan({
  report,
  lang,
  width,
}: {
  report: SudarshanChakraReport;
  lang: PatrikaLang;
  width: number;
}) {
  const c = 300;
  const hub = 40;
  const rings = [
    { from: hub, to: 144, pick: (i: number) => report.sectors[i]!.lagna, fill: "#FFE9B5" },
    { from: 144, to: 220, pick: (i: number) => report.sectors[i]!.moon, fill: "#E3EEFF" },
    { from: 220, to: 296, pick: (i: number) => report.sectors[i]!.sun, fill: "#FFE1D6" },
  ];
  const point = (r: number, deg: number) => [c + r * Math.cos((deg * Math.PI) / 180), c + r * Math.sin((deg * Math.PI) / 180)] as const;
  return (
    <svg viewBox="0 0 600 600" width={width} height={width} role="img" aria-label={lang === "hi" ? "सुदर्शन चक्र" : "Sudarshan Chakra"} style={{ display: "block", margin: "0 auto" }}>
      {[...rings].reverse().map((ring) => (
        <circle key={ring.to} cx={c} cy={c} r={ring.to} fill={ring.fill} stroke={RED} strokeWidth="2.5" />
      ))}
      {report.sectors.map((sector, i) => {
        // House 1 at the top, counted anticlockwise as in a North Indian chart.
        const mid = -90 - i * 30;
        const [x1, y1] = point(hub, mid + 15);
        const [x2, y2] = point(296, mid + 15);
        const upright = Math.abs(Math.sin((mid * Math.PI) / 180)) > 0.7;
        return (
          <g key={sector.houseNumber}>
            <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={RED} strokeWidth="1.6" />
            {rings.map((ring, level) => {
              const data = ring.pick(i);
              const inner = level === 0;
              const tokens: Token[] = bodies(data.planets, lang).map((b) => ({ text: b.label, color: getPlanetColor(b.key).ink }));
              const count = tokens.length;
              // Keep planet labels comfortably inside every wedge without crossing ring arcs.
              const perRow = !inner && upright && count > 4 ? 3 : count > 3 || (!inner && upright && count > 1) ? 2 : 1;
              const size = inner
                ? count > 6
                  ? 13
                  : count > 3
                  ? 14.5
                  : count > 2
                  ? 16
                  : 19
                : count > 6
                ? 13.5
                : count > 4
                ? 15
                : count >= 3
                ? 16.5
                : count === 2
                ? 17.5
                : 19.5;
              // The sign number keeps to the inner edge of its cell, the planets centered in the remaining radial band.
              const [nx, ny] = point(ring.from + (inner ? 18 : 13), mid);
              const [x, y] = point((ring.from + ring.to) / 2 + (inner ? 12 : 6), mid);
              return (
                <g key={ring.from}>
                  <Rows rows={[[{ text: String(data.signIndex + 1), color: "#6B4A12" }]]} x={nx} y={ny} size={16.5} />
                  {count ? <Rows rows={chunk(tokens, perRow)} x={x} y={y} size={size} /> : null}
                </g>
              );
            })}
          </g>
        );
      })}
      <circle cx={c} cy={c} r={hub} fill={RED} stroke={GOLD} strokeWidth="4" />
      <text x={c} y={c} textAnchor="middle" dominantBaseline="central" fontSize="40" fill="#FFF4D6">
        ॐ
      </text>
    </svg>
  );
}
