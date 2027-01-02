"use client";

import React, { useId, useState } from "react";
import { motion } from "motion/react";
import type { PlanetPosition, SudarshanChakraReport } from "@justshadi/kundli";
import { getPlanetColor } from "./planetColors";

function toRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

function polar(cx: number, cy: number, r: number, deg: number): { x: number; y: number } {
  const rad = toRad(deg);
  return {
    x: Number((cx + r * Math.cos(rad)).toFixed(2)),
    y: Number((cy + r * Math.sin(rad)).toFixed(2)),
  };
}

function sectorAnnulusPath(
  cx: number,
  cy: number,
  rInner: number,
  rOuter: number,
  startDeg: number,
  endDeg: number
): string {
  const p1Out = polar(cx, cy, rOuter, startDeg);
  const p2Out = polar(cx, cy, rOuter, endDeg);
  const p2In = polar(cx, cy, rInner, endDeg);
  const p1In = polar(cx, cy, rInner, startDeg);
  return [
    `M ${p1Out.x} ${p1Out.y}`,
    `A ${rOuter} ${rOuter} 0 0 1 ${p2Out.x} ${p2Out.y}`,
    `L ${p2In.x} ${p2In.y}`,
    `A ${rInner} ${rInner} 0 0 0 ${p1In.x} ${p1In.y}`,
    "Z",
  ].join(" ");
}

interface ColoredToken {
  text: string;
  key: string;
}

function formatPlanetRows(planets: PlanetPosition[], lang: "en" | "hi"): ColoredToken[][] {
  if (planets.length === 0) return [];
  const tokens: ColoredToken[] = planets.map((p) => ({
    key: p.key,
    text: `${lang === "hi" ? p.shortHi : p.shortEn}${p.retrograde && !["Ra", "Ke", "रा", "के"].includes(p.shortEn) ? "*" : ""}`,
  }));
  const rows: ColoredToken[][] = [];
  for (let i = 0; i < tokens.length; i += 2) {
    rows.push(tokens.slice(i, i + 2));
  }
  return rows.slice(0, 2);
}

export function SudarshanChakraSvg({
  report,
  timeUnknown = false,
  lang = "en",
}: {
  report: SudarshanChakraReport;
  timeUnknown?: boolean;
  lang?: "en" | "hi";
}) {
  const uid = useId().replace(/:/g, "");
  const gradDial = `${uid}-dial`;
  const gradCore = `${uid}-core`;
  const gradGoldRing = `${uid}-gold`;

  const [selectedHouse, setSelectedHouse] = useState<number>(7);
  const activeSector = report.sectors.find((s) => s.houseNumber === selectedHouse) ?? report.sectors[0]!;

  const cx = 250;
  const cy = 250;
  const rCore = 68;
  const rLagnaOut = 124;
  const rMoonOut = 179;
  const rSunOut = 234;

  return (
    <div className="space-y-5">
      {timeUnknown && (
        <div className="rounded-2xl border border-amber-300 bg-amber-50/90 px-4 py-3 text-xs text-amber-950">
          {lang === "hi"
            ? "नोट: सटीक जन्म समय न होने से आंतरिक 'लग्न चक्र' मध्याह्न (12:00) पर आधारित है, जबकि मध्य 'चंद्र' व बाह्य 'सूर्य' चक्र पूर्णतः सटीक हैं।"
            : "Note: Because exact birth time is marked unknown, the inner Lagna ring uses a Noon reference, while middle Chandra (Moon) & outer Surya (Sun) rings remain exact."}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 print:grid-cols-12 gap-6 print:gap-3 items-center print:items-start">
        {/* Left: Concentric Bespoke Interactive Dial */}
        <div className="lg:col-span-7 print:col-span-6 flex flex-col items-center">
          <div className="w-full max-w-[440px] print:max-w-[320px]">
            <svg
              viewBox="0 0 500 500"
              role="img"
              aria-label={
                lang === "hi"
                  ? "सुदर्शन चक्र — लग्न, चंद्र और सूर्य तीन-चक्र कुंडली"
                  : "Sudarshan Chakra — Triple-perspective wheel combining Lagna, Moon, and Sun"
              }
              className="w-full h-auto select-none drop-shadow-sm"
            >
              <title>
                {lang === "hi"
                  ? "सुदर्शन चक्र (आंतरिक: लग्न, मध्य: चंद्र, बाह्य: सूर्य)"
                  : "Sudarshan Chakra (Inner: Lagna, Middle: Moon, Outer: Sun)"}
              </title>
              <defs>
                <radialGradient id={gradDial} cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stopColor="#FFFDFC" />
                  <stop offset="68%" stopColor="#FFF9F6" />
                  <stop offset="100%" stopColor="#F2E7D3" />
                </radialGradient>
                <radialGradient id={gradCore} cx="45%" cy="40%" r="60%">
                  <stop offset="0%" stopColor="#6C152B" />
                  <stop offset="100%" stopColor="#480622" />
                </radialGradient>
                <linearGradient id={gradGoldRing} x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#F5C672" />
                  <stop offset="50%" stopColor="#EE9D0C" />
                  <stop offset="100%" stopColor="#8C5E14" />
                </linearGradient>
              </defs>

              {/* Concentric Colored Dharma Bands for Lagna, Chandra, Surya Rings */}
              <circle cx={cx} cy={cy} r={rSunOut} fill="#FFF5F7" fillOpacity="0.65" />
              <circle cx={cx} cy={cy} r={rMoonOut} fill="#EFF8FF" fillOpacity="0.85" />
              <circle cx={cx} cy={cy} r={rLagnaOut} fill="#FFFBEB" fillOpacity="0.92" />

              {/* Outer Ornamental Halo */}
              <circle cx={cx} cy={cy} r={244} fill="none" stroke={`url(#${gradGoldRing})`} strokeWidth="1.6" strokeDasharray="3 4" opacity="0.72" />
              <circle cx={cx} cy={cy} r={rSunOut} fill="none" stroke={`url(#${gradGoldRing})`} strokeWidth="2.5" />

              {/* Animated Ring Boundary Guides */}
              <motion.circle
                cx={cx}
                cy={cy}
                r={rMoonOut}
                fill="none"
                stroke="#0F766E"
                strokeOpacity="0.6"
                strokeWidth="1.5"
                className="js-vedic-ring"
                initial={{ pathLength: 0.7, opacity: 0.6 }}
                animate={{ pathLength: 1, opacity: 0.9 }}
                transition={{ duration: 0.55, ease: "easeOut" }}
              />
              <motion.circle
                cx={cx}
                cy={cy}
                r={rLagnaOut}
                fill="none"
                stroke="#B45309"
                strokeOpacity="0.65"
                strokeWidth="1.4"
                className="js-vedic-ring"
                initial={{ pathLength: 0.7, opacity: 0.5 }}
                animate={{ pathLength: 1, opacity: 0.85 }}
                transition={{ duration: 0.5, ease: "easeOut" }}
              />

              {/* 12 Counter-Clockwise Sectors (H1 top 12-o'clock, H7 bottom 6-o'clock) */}
              {report.sectors.map((sec, idx) => {
                const centerDeg = -90 - idx * 30;
                const startDeg = centerDeg - 15;
                const endDeg = centerDeg + 15;
                const isSelected = sec.houseNumber === selectedHouse;
                const isMarriageAxis = sec.houseNumber === 7 || sec.houseNumber === 1;

                const wedgePath = sectorAnnulusPath(cx, cy, rCore, rSunOut, startDeg, endDeg);
                const innerSlot = polar(cx, cy, (rCore + rLagnaOut) / 2, centerDeg);
                const midSlot = polar(cx, cy, (rLagnaOut + rMoonOut) / 2, centerDeg);
                const outerSlot = polar(cx, cy, (rMoonOut + rSunOut) / 2, centerDeg);
                const houseBadgePos = polar(cx, cy, 242, centerDeg);

                const lTokens = formatPlanetRows(sec.lagna.planets, lang);
                const mTokens = formatPlanetRows(sec.moon.planets, lang);
                const sTokens = formatPlanetRows(sec.sun.planets, lang);

                return (
                  <g
                    key={sec.houseNumber}
                    role="button"
                    tabIndex={0}
                    aria-pressed={isSelected}
                    aria-label={`${lang === "hi" ? "भाव" : "House"} ${sec.houseNumber}: ${lang === "hi" ? sec.houseThemeHi : sec.houseThemeEn}`}
                    onClick={() => setSelectedHouse(sec.houseNumber)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        setSelectedHouse(sec.houseNumber);
                      }
                    }}
                    className="cursor-pointer focus:outline-none"
                  >
                    <path
                      d={wedgePath}
                      fill={isSelected ? "#D97706" : isMarriageAxis ? "#F59E0B" : "transparent"}
                      fillOpacity={isSelected ? 0.22 : isMarriageAxis ? 0.08 : 0}
                      stroke="#A50F50"
                      strokeOpacity={isSelected ? 0.85 : 0.28}
                      strokeWidth={isSelected ? 1.6 : 0.9}
                      vectorEffect="non-scaling-stroke"
                    />

                    {/* House Index Outside Ring */}
                    <text
                      x={houseBadgePos.x}
                      y={houseBadgePos.y}
                      textAnchor="middle"
                      dominantBaseline="middle"
                      fontSize="9.5"
                      paintOrder="stroke"
                      stroke="#fffdfc"
                      strokeWidth="3.5"
                      strokeLinejoin="round"
                      fontWeight={isSelected ? "800" : "700"}
                      fill={isSelected ? "#A50F50" : "#875000"}
                    >
                      H{sec.houseNumber}
                    </text>

                    {/* Inner Ring (Lagna - Saffron Gold Ring) */}
                    <text
                      x={innerSlot.x}
                      y={innerSlot.y - (lTokens.length > 0 ? 5.5 : 0)}
                      textAnchor="middle"
                      dominantBaseline="middle"
                      fontSize="8.5"
                      fontWeight="700"
                      fill="#92400E"
                      style={{ fontVariantNumeric: "tabular-nums" }}
                    >
                      {sec.lagna.signIndex + 1}
                    </text>
                    {lTokens.map((row, li) => (
                      <text
                        key={`l-${li}`}
                        x={innerSlot.x}
                        y={innerSlot.y + 5.5 + li * 9}
                        textAnchor="middle"
                        dominantBaseline="middle"
                        fontSize="8.5"
                        fontWeight="800"
                      >
                        {row.map((tk, ci) => (
                          <tspan key={ci} fill={getPlanetColor(tk.key).ink}>
                            {ci > 0 ? " " : ""}
                            {tk.text}
                          </tspan>
                        ))}
                      </text>
                    ))}

                    {/* Middle Ring (Chandra / Moon - Peacock Sky Ring) */}
                    <text
                      x={midSlot.x}
                      y={midSlot.y - (mTokens.length > 0 ? 6 : 0)}
                      textAnchor="middle"
                      dominantBaseline="middle"
                      fontSize="8.5"
                      fontWeight="700"
                      fill="#0F766E"
                      style={{ fontVariantNumeric: "tabular-nums" }}
                    >
                      {sec.moon.signIndex + 1}
                    </text>
                    {mTokens.map((row, li) => (
                      <text
                        key={`m-${li}`}
                        x={midSlot.x}
                        y={midSlot.y + 5.5 + li * 9}
                        textAnchor="middle"
                        dominantBaseline="middle"
                        fontSize="8.5"
                        fontWeight="800"
                      >
                        {row.map((tk, ci) => (
                          <tspan key={ci} fill={getPlanetColor(tk.key).ink}>
                            {ci > 0 ? " " : ""}
                            {tk.text}
                          </tspan>
                        ))}
                      </text>
                    ))}

                    {/* Outer Ring (Surya / Sun - Kumkum Rose Ring) */}
                    <text
                      x={outerSlot.x}
                      y={outerSlot.y - (sTokens.length > 0 ? 6 : 0)}
                      textAnchor="middle"
                      dominantBaseline="middle"
                      fontSize="8.5"
                      fontWeight="700"
                      fill="#A50F50"
                      style={{ fontVariantNumeric: "tabular-nums" }}
                    >
                      {sec.sun.signIndex + 1}
                    </text>
                    {sTokens.map((row, li) => (
                      <text
                        key={`s-${li}`}
                        x={outerSlot.x}
                        y={outerSlot.y + 5.5 + li * 9}
                        textAnchor="middle"
                        dominantBaseline="middle"
                        fontSize="8.5"
                        fontWeight="800"
                      >
                        {row.map((tk, ci) => (
                          <tspan key={ci} fill={getPlanetColor(tk.key).ink}>
                            {ci > 0 ? " " : ""}
                            {tk.text}
                          </tspan>
                        ))}
                      </text>
                    ))}
                  </g>
                );
              })}

              {/* Center Royal Seal */}
              <circle cx={cx} cy={cy} r={rCore} fill={`url(#${gradCore})`} stroke={`url(#${gradGoldRing})`} strokeWidth="2.5" />
              <circle cx={cx} cy={cy} r={rCore - 6} fill="none" stroke="#F5C672" strokeOpacity="0.45" strokeWidth="0.9" strokeDasharray="2 3" />
              <text x={cx} y={cy - 14} textAnchor="middle" dominantBaseline="middle" fontSize="9" fontWeight="700" fill="#F5C672" letterSpacing="1.8">
                {lang === "hi" ? "सुदर्शन" : "SUDARSHAN"}
              </text>
              <text x={cx} y={cy + 3} textAnchor="middle" dominantBaseline="middle" fontSize="13.5" fontWeight="700" fill="#FFFDFC" fontFamily="serif">
                {lang === "hi" ? `भाव ${selectedHouse}` : `House ${selectedHouse}`}
              </text>
              <text x={cx} y={cy + 19} textAnchor="middle" dominantBaseline="middle" fontSize="8" fill="#F5C672">
                {lang === "hi" ? "लग्न · चंद्र · सूर्य" : "Lagna · Moon · Sun"}
              </text>
            </svg>
          </div>

          <div className="mt-2.5 flex flex-wrap items-center justify-center gap-4 text-[11px] font-medium text-ink-muted">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-full bg-[#FEF3C7] border border-[#B45309]" /> {lang === "hi" ? "आंतरिक: लग्न" : "Inner: Lagna"}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-full bg-[#E0F2FE] border border-[#0F766E]" /> {lang === "hi" ? "मध्य: चंद्र" : "Middle: Moon"}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-full bg-[#FFE4E6] border border-[#A50F50]" /> {lang === "hi" ? "बाह्य: सूर्य" : "Outer: Sun"}
            </span>
          </div>
        </div>

        {/* Right: Sector Triple-Ring Inspector & Marriage Highlights */}
        <div className="lg:col-span-5 print:col-span-6 space-y-4 print:space-y-2.5">
          <div className="rounded-3xl print:rounded-xl bg-cream print:bg-white border border-gold/40 p-5 sm:p-6 print:p-3 shadow-card space-y-4 print:space-y-2">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-widest text-gold-dark">
                  {lang === "hi" ? `चयनित भाव · ${activeSector.houseNumber}वां स्थान` : `Selected Sector · House ${activeSector.houseNumber}`}
                </p>
                <h3 className="font-serif text-xl sm:text-2xl font-bold text-maroon-deep mt-0.5">
                  {lang === "hi" ? activeSector.houseThemeHi : activeSector.houseThemeEn}
                </h3>
              </div>
              {activeSector.beneficOverlapCount > 0 && (
                <span className="px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-900 text-[10px] font-bold">
                  {activeSector.beneficOverlapCount} {lang === "hi" ? "शुभ योग" : "Benefic(s)"}
                </span>
              )}
            </div>

            <div className="space-y-2.5 text-xs">
              {[
                {
                  ring: lang === "hi" ? "१. लग्न से (आंतरिक चक्र)" : "1. From Lagna (Inner Ring)",
                  slot: activeSector.lagna,
                },
                {
                  ring: lang === "hi" ? "२. चंद्र से (मध्य चक्र)" : "2. From Moon (Middle Ring)",
                  slot: activeSector.moon,
                },
                {
                  ring: lang === "hi" ? "३. सूर्य से (बाह्य चक्र)" : "3. From Sun (Outer Ring)",
                  slot: activeSector.sun,
                },
              ].map(({ ring, slot }) => (
                <div key={ring} className="rounded-2xl bg-ivory border border-maroon/10 p-3 flex items-center justify-between gap-2">
                  <div>
                    <div className="text-[10px] font-bold uppercase tracking-wider text-ink-muted">{ring}</div>
                    <div className="font-semibold text-maroon-deep mt-0.5">
                      {lang === "hi" ? slot.signHi : slot.signShortEn} ({lang === "hi" ? `राशि ${slot.signIndex + 1}` : `Sign ${slot.signIndex + 1}`})
                    </div>
                  </div>
                  <div className="flex flex-wrap justify-end gap-1">
                    {slot.planets.length === 0 ? (
                      <span className="text-[11px] text-ink-muted italic">{lang === "hi" ? "रिक्त" : "Vacant"}</span>
                    ) : (
                      slot.planets.map((p) => {
                        const c = getPlanetColor(p.key);
                        return (
                          <span
                            key={p.key}
                            style={{ backgroundColor: c.bg, borderColor: c.border, color: c.ink }}
                            className="px-2 py-0.5 rounded-full border font-bold"
                          >
                            {lang === "hi" ? p.nameHi : p.nameEn}
                          </span>
                        );
                      })
                    )}
                  </div>
                </div>
              ))}
            </div>

            <p className="text-[11px] text-ink-muted no-print">
              {lang === "hi"
                ? "किसी भी भाव H1–H12 पर क्लिक करें ताकि लग्न, चंद्र और सूर्य से समान भाव की तुलना देख सकें।"
                : "Click any sector H1–H12 on the wheel to compare Lagna, Chandra, and Surya perspectives simultaneously."}
            </p>
          </div>

          <div className="rounded-3xl print:rounded-xl bg-ivory-deep/75 print:bg-[#FAF6EF] border border-gold/30 p-5 print:p-3 space-y-2.5 print:space-y-1.5">
            <h4 className="font-serif text-base font-bold text-maroon-deep">
              {lang === "hi" ? "सुदर्शन चक्र वैवाहिक व भाग्य निष्कर्ष" : "Sudarshan Marriage & Destiny Reading"}
            </h4>
            <ul className="space-y-2 text-xs text-maroon/85 leading-relaxed">
              {(lang === "hi" ? report.marriageAxisHighlightsHi : report.marriageAxisHighlightsEn).map((line, i) => (
                <li key={i} className="flex items-start gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-gold-dark mt-1.5 shrink-0" />
                  <span>{line}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
