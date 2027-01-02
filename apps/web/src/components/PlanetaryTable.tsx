"use client";

import React from "react";
import { PLANET_NAMES, RASHIS, RASHI_LORDS, type OuterPlanetRow, type PlanetKey, type PlanetPosition } from "@justshadi/kundli";
import { HINDI } from "./print/words";
import { getPlanetColor } from "./planetColors";
import { PlanetGlyphIcon } from "./VedicPrintGraphics";

export function PlanetaryTable({
  caption,
  planets,
  outerPlanets = [],
  lagnaSignIndex,
  lagnaSignEn,
  lagnaSignHi,
  lagnaDms,
  timeUnknown = false,
  lang = "en",
}: {
  caption: string;
  planets: PlanetPosition[];
  outerPlanets?: OuterPlanetRow[];
  lagnaSignIndex?: number;
  lagnaSignEn: string;
  lagnaSignHi: string;
  lagnaDms: string;
  /** Without a birth time there is no ascendant and no houses. */
  timeUnknown?: boolean;
  lang?: "en" | "hi";
}) {
  const hi = lang === "hi";
  const planetLabel = (name: string) => (hi ? PLANET_NAMES[name as PlanetKey]?.hi ?? HINDI[name] ?? name : name);
  const tropicalLabel = (raw: string) => {
    const first = raw.split(" ")[0] ?? raw;
    if (!hi) return first;
    const hit = RASHIS.find((r) => r.en.toLowerCase().startsWith(first.toLowerCase()));
    return hit ? hit.hi : HINDI[first] ?? first;
  };
  return (
    <div
      tabIndex={0}
      role="region"
      aria-label={caption}
      className="overflow-x-auto rounded-2xl border border-gold/25 bg-cream"
    >
      <table className="w-full min-w-[640px] border-separate border-spacing-0 text-left text-[13px] print:text-[12px]">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr className="bg-ivory/95 text-[11.5px] print:text-[11px] uppercase tracking-wider text-maroon font-bold">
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
              {lang === "hi" ? "नक्षत्र (चरण)" : "Nakshatra (Pada)"}
            </th>
            <th className="px-3 py-3 font-semibold border-b border-gold/20">
              {lang === "hi" ? "रा.स्वा." : "R.Lord"}
            </th>
            <th className="px-3 py-3 font-semibold border-b border-gold/20">
              {lang === "hi" ? "न.स्वा." : "N.Lord"}
            </th>
            <th className="px-3 py-3 font-semibold border-b border-gold/20">
              {lang === "hi" ? "भाव" : "House"}
            </th>
            <th className="px-3 py-3 font-semibold border-b border-gold/20">
              {lang === "hi" ? "चलित" : "Chalit"}
            </th>
            <th className="px-3 py-3 font-semibold border-b border-gold/20">
              {lang === "hi" ? "मित्र / शत्रु" : "Relation"}
            </th>
            <th className="px-3 py-3 font-semibold border-b border-gold/20">
              {lang === "hi" ? "अवस्था" : "Avastha"}
            </th>
            <th className="px-3 py-3 font-semibold border-b border-gold/20">
              {lang === "hi" ? "सायन" : "Sayana"}
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gold/15">
          {!timeUnknown && (
          <tr className="bg-gold-soft/15">
            <th scope="row" className="sticky left-0 z-10 bg-[#FBF4E5] px-4 py-2.5 font-bold text-maroon border-b border-gold/10">
              {lang === "hi" ? "लग्न" : "Lagna (Asc)"}
            </th>
            <td className="px-3 py-2.5 font-medium text-maroon border-b border-gold/10">
              {lang === "hi" ? lagnaSignHi : lagnaSignEn}
            </td>
            <td className="px-3 py-2.5 font-mono tabular-nums text-maroon-mid/85 border-b border-gold/10">{lagnaDms}</td>
            <td className="px-3 py-2.5 text-maroon-mid/85 border-b border-gold/10">—</td>
            <td className="px-3 py-2.5 text-maroon-mid/85 border-b border-gold/10">
              {lagnaSignIndex !== undefined ? planetLabel(RASHI_LORDS[lagnaSignIndex]!) : "—"}
            </td>
            <td className="px-3 py-2.5 text-maroon-mid/85 border-b border-gold/10">—</td>
            <td className="px-3 py-2.5 font-bold tabular-nums text-maroon border-b border-gold/10">1</td>
            <td className="px-3 py-2.5 tabular-nums text-maroon-mid/85 border-b border-gold/10">1</td>
            <td className="px-3 py-2.5 text-maroon-mid/85 border-b border-gold/10">
              {lang === "hi" ? "जन्म लग्न" : "Ascendant"}
            </td>
            <td className="px-3 py-2.5 text-maroon-mid/85 border-b border-gold/10">—</td>
            <td className="px-3 py-2.5 text-maroon-mid/85 border-b border-gold/10">—</td>
          </tr>
          )}

          {planets.map((p) => {
            const pCol = getPlanetColor(p.key);
            const dignityCls =
              p.dignityEn === "Exalted"
                ? "bg-emerald-100 text-emerald-900 border border-emerald-300"
                : p.dignityEn === "Debilitated"
                ? "bg-rose-100 text-rose-900 border border-rose-300"
                : p.dignityEn === "Own sign"
                ? "bg-amber-100 text-amber-900 border border-amber-300"
                : "bg-ivory text-maroon border border-gold/25";

            return (
              <tr key={p.key} className="hover:bg-ivory/60 transition-colors">
                <th scope="row" className="sticky left-0 z-10 bg-cream px-4 py-2.5 font-semibold border-b border-gold/10">
                  <span className="inline-flex items-center gap-2">
                    <PlanetGlyphIcon planetKey={p.key} size={18} />
                    <span style={{ color: pCol.ink }} className="font-bold">
                      {lang === "hi" ? p.nameHi : p.nameEn}
                    </span>
                  </span>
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
                <td className="px-3 py-2.5 text-maroon-mid/85 border-b border-gold/10 whitespace-nowrap">
                  {lang === "hi" ? p.nakshatraNameHi : p.nakshatraNameEn}{" "}
                  <span className="font-semibold text-maroon tabular-nums">({p.pada})</span>
                </td>
                <td className="px-3 py-2.5 font-medium text-maroon/85 border-b border-gold/10 whitespace-nowrap">
                  {planetLabel(RASHI_LORDS[p.signIndex]!)}
                </td>
                <td className="px-3 py-2.5 font-medium text-maroon/85 border-b border-gold/10 whitespace-nowrap">
                  {planetLabel(p.nakshatraLord)}
                </td>
                <td className="px-3 py-2.5 font-semibold tabular-nums text-maroon border-b border-gold/10">
                  {timeUnknown ? "—" : p.house}
                </td>
                <td className="px-3 py-2.5 tabular-nums text-maroon-mid/85 border-b border-gold/10">
                  {timeUnknown ? (
                    "—"
                  ) : p.chalitHouse !== p.house ? (
                    <span className="font-semibold text-amber-800">{p.chalitHouse}</span>
                  ) : (
                    p.chalitHouse
                  )}
                </td>
                <td className="px-3 py-2.5 border-b border-gold/10">
                  <span className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-bold ${dignityCls}`}>
                    {lang === "hi" ? p.dignityHi : p.dignityEn}
                  </span>
                </td>
                <td className="px-3 py-2.5 font-semibold text-maroon border-b border-gold/10">
                  {lang === "hi" ? p.avasthaHi : p.avasthaEn}
                </td>
                <td className="px-3 py-2.5 font-mono text-[12px] tabular-nums text-maroon-mid/85 border-b border-gold/10 whitespace-nowrap">
                  {tropicalLabel(p.tropicalSignEn)} {p.tropicalDms}
                </td>
              </tr>
            );
          })}

          {outerPlanets.map((op) => (
            <tr key={op.key} className="bg-ivory/40 hover:bg-ivory/65 transition-colors">
              <th scope="row" className="sticky left-0 z-10 bg-ivory/75 px-4 py-2.5 font-semibold text-maroon border-b border-gold/10">
                <span>{hi ? op.nameHi : op.nameEn}</span>
                {op.retrograde && (
                  <span className="ml-1.5 inline-block rounded bg-maroon/10 px-1 py-0.5 text-[10px] font-bold text-maroon">
                    {hi ? "व" : "R"}
                  </span>
                )}
              </th>
              <td className="px-3 py-2.5 font-medium text-maroon border-b border-gold/10">
                {hi ? op.signNameHi : op.signNameEn}
              </td>
              <td className="px-3 py-2.5 font-mono tabular-nums text-maroon/85 border-b border-gold/10">
                {op.dms}
              </td>
              <td className="px-3 py-2.5 text-maroon-mid/85 border-b border-gold/10 whitespace-nowrap">
                {hi ? op.nakshatraNameHi : op.nakshatraNameEn}{" "}
                <span className="font-semibold text-maroon tabular-nums">({op.pada})</span>
              </td>
              <td className="px-3 py-2.5 font-medium text-maroon/85 border-b border-gold/10 whitespace-nowrap">
                {planetLabel(op.signLord)}
              </td>
              <td className="px-3 py-2.5 font-medium text-maroon/85 border-b border-gold/10 whitespace-nowrap">
                {planetLabel(op.nakshatraLord)}
              </td>
              <td className="px-3 py-2.5 font-semibold tabular-nums text-maroon border-b border-gold/10">
                {timeUnknown ? "—" : op.house}
              </td>
              <td className="px-3 py-2.5 text-maroon-mid/85 border-b border-gold/10">—</td>
              <td className="px-3 py-2.5 border-b border-gold/10">
                <span className="inline-block rounded-full px-2.5 py-0.5 text-[11px] font-bold bg-stone-100 text-stone-800 border border-stone-300">
                  {hi ? "बाह्य ग्रह" : "Outer"}
                </span>
              </td>
              <td className="px-3 py-2.5 font-semibold text-maroon border-b border-gold/10">
                {hi ? op.avasthaHi : op.avasthaEn}
              </td>
              <td className="px-3 py-2.5 text-maroon-mid/85 border-b border-gold/10">—</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
