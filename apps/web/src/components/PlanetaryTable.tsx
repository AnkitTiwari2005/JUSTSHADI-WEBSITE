"use client";

import React from "react";
import type { PlanetPosition } from "@justshadi/kundli";

export function PlanetaryTable({
  caption,
  planets,
  lagnaSignEn,
  lagnaSignHi,
  lagnaDms,
  lang = "en",
}: {
  caption: string;
  planets: PlanetPosition[];
  lagnaSignEn: string;
  lagnaSignHi: string;
  lagnaDms: string;
  lang?: "en" | "hi";
}) {
  return (
    <div
      tabIndex={0}
      role="region"
      aria-label={caption}
      className="overflow-x-auto rounded-2xl border border-gold/25 bg-cream"
    >
      <table className="w-full min-w-[640px] border-separate border-spacing-0 text-left text-xs">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr className="bg-ivory/90 text-[11px] uppercase tracking-wider text-maroon/70">
            <th className="sticky left-0 z-10 bg-ivory/95 px-4 py-3 font-semibold border-b border-gold/20">
              {lang === "hi" ? "ग्रह" : "Planet"}
            </th>
            <th className="px-3 py-3 font-semibold border-b border-gold/20">
              {lang === "hi" ? "राशि" : "Sign"}
            </th>
            <th className="px-3 py-3 font-semibold border-b border-gold/20">
              {lang === "hi" ? "अंश" : "Degree"}
            </th>
            <th className="px-3 py-3 font-semibold border-b border-gold/20">
              {lang === "hi" ? "नक्षत्र (पद)" : "Nakshatra (Pada)"}
            </th>
            <th className="px-3 py-3 font-semibold border-b border-gold/20">
              {lang === "hi" ? "भाव" : "House"}
            </th>
            <th className="px-3 py-3 font-semibold border-b border-gold/20">
              {lang === "hi" ? "चलित" : "Chalit"}
            </th>
            <th className="px-3 py-3 font-semibold border-b border-gold/20">
              {lang === "hi" ? "स्थिति" : "Dignity / Status"}
            </th>
            <th className="px-3 py-3 font-semibold border-b border-gold/20">
              {lang === "hi" ? "सायन" : "Sayana"}
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gold/15">
          <tr className="bg-gold-soft/15">
            <th scope="row" className="sticky left-0 z-10 bg-[#FBF4E5] px-4 py-2.5 font-bold text-maroon border-b border-gold/10">
              {lang === "hi" ? "लग्न" : "Lagna (Asc)"}
            </th>
            <td className="px-3 py-2.5 font-medium text-maroon border-b border-gold/10">
              {lang === "hi" ? lagnaSignHi : lagnaSignEn}
            </td>
            <td className="px-3 py-2.5 font-mono tabular-nums text-maroon/80 border-b border-gold/10">{lagnaDms}</td>
            <td className="px-3 py-2.5 text-maroon/65 border-b border-gold/10">—</td>
            <td className="px-3 py-2.5 font-bold tabular-nums text-maroon border-b border-gold/10">1</td>
            <td className="px-3 py-2.5 tabular-nums text-maroon/65 border-b border-gold/10">1</td>
            <td className="px-3 py-2.5 text-maroon/65 border-b border-gold/10">
              {lang === "hi" ? "जन्म लग्न" : "Ascendant"}
            </td>
            <td className="px-3 py-2.5 text-maroon/55 border-b border-gold/10">—</td>
          </tr>

          {planets.map((p) => {
            const dignityCls =
              p.dignityEn === "Exalted"
                ? "bg-emerald-100 text-emerald-900"
                : p.dignityEn === "Debilitated"
                ? "bg-rose-100 text-rose-900"
                : p.dignityEn === "Own sign"
                ? "bg-amber-100 text-amber-900"
                : "bg-ivory text-maroon/80";

            return (
              <tr key={p.key} className="hover:bg-ivory/60 transition-colors">
                <th scope="row" className="sticky left-0 z-10 bg-cream px-4 py-2.5 font-semibold text-maroon border-b border-gold/10">
                  {lang === "hi" ? p.nameHi : p.nameEn}
                  {p.retrograde && p.id >= 2 && p.id <= 6 && (
                    <span className="ml-1.5 inline-block rounded bg-maroon/10 px-1 py-0.5 text-[10px] font-bold text-maroon">
                      {lang === "hi" ? "व" : "R"}
                    </span>
                  )}
                  {p.combust && (
                    <span className="ml-1 inline-block rounded bg-amber-100 px-1 py-0.5 text-[10px] font-bold text-amber-900">
                      {lang === "hi" ? "अस्त" : "C"}
                    </span>
                  )}
                </th>
                <td className="px-3 py-2.5 font-medium text-maroon border-b border-gold/10">
                  {lang === "hi" ? p.signNameHi : p.signNameEn}
                </td>
                <td className="px-3 py-2.5 font-mono tabular-nums text-maroon/85 border-b border-gold/10">
                  {p.dms}
                </td>
                <td className="px-3 py-2.5 text-maroon/80 border-b border-gold/10">
                  {lang === "hi" ? p.nakshatraNameHi : p.nakshatraNameEn}{" "}
                  <span className="font-semibold text-maroon tabular-nums">P-{p.pada}</span>
                </td>
                <td className="px-3 py-2.5 font-semibold tabular-nums text-maroon border-b border-gold/10">
                  {p.house}
                </td>
                <td className="px-3 py-2.5 tabular-nums text-maroon/75 border-b border-gold/10">
                  {p.chalitHouse !== p.house ? (
                    <span className="font-semibold text-amber-800">{p.chalitHouse}</span>
                  ) : (
                    p.chalitHouse
                  )}
                </td>
                <td className="px-3 py-2.5 border-b border-gold/10">
                  <span className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-semibold ${dignityCls}`}>
                    {lang === "hi" ? p.dignityHi : p.dignityEn}
                  </span>
                </td>
                <td className="px-3 py-2.5 font-mono text-[11px] tabular-nums text-maroon/65 border-b border-gold/10">
                  {p.tropicalSignEn.split(" ")[0]} {p.tropicalDms}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
