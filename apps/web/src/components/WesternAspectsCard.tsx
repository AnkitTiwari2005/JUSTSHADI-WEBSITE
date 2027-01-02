"use client";

import React, { useId, useState } from "react";
import { motion } from "motion/react";
import type { WesternAspectRow } from "@justshadi/kundli";

export function WesternAspectsCard({
  aspects,
  lang = "en",
}: {
  aspects: WesternAspectRow[];
  lang?: "en" | "hi";
}) {
  const pillId = useId();
  const [filter, setFilter] = useState<"all" | "harmonious" | "fusion" | "dynamic">("all");

  const visible = aspects.filter((a) => {
    if (filter === "all") return true;
    if (filter === "harmonious") return a.harmony === "harmonious";
    if (filter === "fusion") return a.harmony === "fusion";
    return a.harmony === "dynamic" || a.harmony === "challenging";
  });

  const harmonyStyle = (h: WesternAspectRow["harmony"]) => {
    if (h === "harmonious") return "bg-emerald-50 border-emerald-200 text-emerald-900";
    if (h === "fusion") return "bg-amber-50 border-amber-200 text-amber-900";
    if (h === "dynamic") return "bg-orange-50 border-orange-200 text-orange-900";
    return "bg-rose-50 border-rose-200 text-rose-900";
  };

  return (
    <div className="rounded-3xl border border-gold/25 bg-cream p-5 sm:p-6 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-widest text-gold-dark">
            {lang === "hi" ? "पाश्चात्य व ज्यामितीय ग्रह दृष्टि" : "Planetary Geometry · Angular Orbs"}
          </p>
          <h3 className="font-serif text-xl font-bold text-maroon-deep mt-0.5">
            {lang === "hi" ? "प्रमुख ग्रह कोणीय संबंध (०° / ६०° / ९०° / १२०° / १८०°)" : "Western Planetary Aspects (0° / 60° / 90° / 120° / 180°)"}
          </h3>
        </div>

        <div
          className="inline-flex flex-wrap rounded-xl border border-gold/25 bg-ivory p-1 no-print"
          role="group"
          aria-label={lang === "hi" ? "दृष्टि श्रेणी" : "Aspect filter"}
        >
          {(
            [
              ["all", lang === "hi" ? "सभी" : `All (${aspects.length})`],
              ["harmonious", lang === "hi" ? "शुभ (△/⚹)" : "Harmonious"],
              ["fusion", lang === "hi" ? "युति (☌)" : "Fusion"],
              ["dynamic", lang === "hi" ? "सक्रिय (□/☍)" : "Dynamic"],
            ] as const
          ).map(([key, label]) => {
            const active = filter === key;
            return (
              <button
                key={key}
                type="button"
                aria-pressed={active}
                onClick={() => setFilter(key)}
                className={`relative px-2.5 py-1 text-[11px] font-semibold rounded-lg transition-colors ${
                  active ? "text-gold-soft" : "text-maroon-mid/85 hover:text-maroon"
                }`}
              >
                {active && (
                  <motion.span
                    layoutId={`aspect-pill-${pillId}`}
                    transition={{ type: "spring", stiffness: 380, damping: 32 }}
                    className="absolute inset-0 rounded-lg bg-maroon-deep"
                  />
                )}
                <span className="relative z-10">{label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {visible.length === 0 ? (
        <p className="text-xs text-ink-muted py-3">
          {lang === "hi"
            ? "इस श्रेणी में मुख्य ग्रह कोणीय योग नहीं है।"
            : "No major planetary aspects fall within this orb category."}
        </p>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {visible.map((row, idx) => (
            <div
              key={`${row.planet1}-${row.planet2}-${row.aspect}-${idx}`}
              className="rounded-2xl border border-maroon/12 bg-ivory/70 p-3.5 space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="font-semibold text-xs sm:text-sm text-maroon-deep flex items-center gap-1.5">
                  <span>{lang === "hi" ? row.planet1Hi : row.planet1}</span>
                  <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-cream border border-gold/40 font-mono text-xs text-gold-dark">
                    {row.symbol}
                  </span>
                  <span>{lang === "hi" ? row.planet2Hi : row.planet2}</span>
                </div>
                <span className={`px-2 py-0.5 rounded-full border text-[10px] font-bold tabular-nums ${harmonyStyle(row.harmony)}`}>
                  {lang === "hi" ? row.nameHi.split(" ")[0] : row.nameEn.split(" ")[0]} · {row.orbText}
                </span>
              </div>

              <p className="text-[11px] text-ink-muted leading-relaxed">
                {lang === "hi" ? row.noteHi : row.noteEn}
              </p>

              <div className="flex items-center justify-between gap-2 pt-1 text-[10px] text-ink-muted tabular-nums">
                <span>
                  {lang === "hi" ? "अंश अंतर:" : "Separation:"} {row.actualSeparationDeg}°
                </span>
                <span className="font-semibold text-maroon-deep">
                  {row.strengthPct}% {lang === "hi" ? "प्रभाव" : "tightness"}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
