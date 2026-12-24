"use client";

import React from "react";
import { RASHIS, type AyanamsaSystem, type FullKundliMatchReport, type RahuNodeMode } from "@justshadi/kundli";
import { KundliPrintCover } from "./KundliPrintCover";
import { KundliPrintChapterShell } from "./KundliPrintLetterhead";
import { PlanetaryTable } from "./PlanetaryTable";
import { SudarshanChakraSvg } from "./SudarshanChakraSvg";
import { VedicNorthChartSvg, VedicSouthChartSvg } from "./VedicChartsSvg";
import { getPlanetColor } from "./planetColors";
import {
  ManglikHouseWheel,
  PanchangSkyGraphic,
  PlanetGlyphIcon,
  ShubhVivahBannerOrnament,
} from "./VedicPrintGraphics";

function MatchBanner({
  num,
  titleEn,
  titleHi,
  lang,
  subtitle,
}: {
  num: string;
  titleEn: string;
  titleHi: string;
  lang: "en" | "hi";
  subtitle?: string;
}) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-2xl border-2 border-[#C8963E] bg-gradient-to-r from-[#8B1D24] via-[#6D1323] to-[#2D0812] px-5 py-3 text-white">
      <div className="flex items-center gap-3">
        <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-[#FDE68A] to-[#C8963E] text-xs font-extrabold text-[#2D0812] shrink-0">
          {num}
        </span>
        <h3 className="font-serif text-base font-bold tracking-wide">
          {lang === "hi" ? titleHi : titleEn}
        </h3>
      </div>
      {subtitle && <span className="text-xs font-semibold text-[#F5D692] shrink-0">{subtitle}</span>}
    </div>
  );
}

function StaticScoreGauge({ score, max }: { score: number; max: number }) {
  const pct = Math.max(0, Math.min(1, score / max));
  const r = 46;
  const circ = 2 * Math.PI * r;
  const dash = circ * pct;
  return (
    <svg width="122" height="122" viewBox="0 0 116 116" role="img" aria-label={`${score} out of ${max}`}>
      <circle cx="58" cy="58" r={r} fill="#FFFDF9" stroke="#E5D8C0" strokeWidth="10" />
      <circle
        cx="58"
        cy="58"
        r={r}
        fill="none"
        stroke={score >= 24 ? "#047857" : score >= 18 ? "#B45309" : "#9E1B32"}
        strokeWidth="10"
        strokeLinecap="round"
        strokeDasharray={`${dash.toFixed(1)} ${circ.toFixed(1)}`}
        transform="rotate(-90 58 58)"
      />
      <text x="58" y="54" textAnchor="middle" fontSize="24" fontWeight="800" fill="#2D0812" fontFamily="serif">
        {score}
      </text>
      <text x="58" y="72" textAnchor="middle" fontSize="11.5" fontWeight="700" fill="#85560F">
        / {max}
      </text>
    </svg>
  );
}

export function KundliMatchPrintBooklet({
  report,
  lang = "en",
  ayanamsa = "lahiri",
  rahuMode = "true",
}: {
  report: FullKundliMatchReport;
  lang?: "en" | "hi";
  ayanamsa?: AyanamsaSystem;
  rahuMode?: RahuNodeMode;
}) {
  const hi = lang === "hi";
  const gD9 = report.groom.vargas.find((v) => v.code === "D9");
  const bD9 = report.bride.vargas.find((v) => v.code === "D9");

  // Page 2: Chapter 01 — Match Verdict Hero & 4 Harmony Meters
  const ch01 = (
    <div className="space-y-5">
      <MatchBanner
        num="01"
        titleEn="36-Guna Ashtakoot Match Verdict & Four Harmony Pillars"
        titleHi="36-गुण अष्टकूट मिलान निष्कर्ष एवं सामंजस्य स्तंभ"
        lang={lang}
        subtitle={`${report.baseMatch.totalScore} / 36 Gunas`}
      />

      <div className="rounded-2xl border-2 border-[#C8963E] bg-gradient-to-br from-[#FFFDF9] to-[#FAF1DE] p-6 space-y-5">
        <div className="flex items-center gap-6">
          <StaticScoreGauge score={report.baseMatch.totalScore} max={36} />
          <div className="space-y-2 flex-1">
            <p className="text-xs font-bold uppercase tracking-widest text-[#9E1B32]">
              {report.groom.name} &amp; {report.bride.name}
            </p>
            <h2 className="font-serif text-3xl font-bold text-[#2D0812]">
              {hi ? report.baseMatch.verdict.titleHi : report.baseMatch.verdict.titleEn}
            </h2>
            <p className="text-sm text-[#423035] leading-relaxed">
              {hi ? report.baseMatch.verdict.summaryHi : report.baseMatch.verdict.summaryEn}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3.5 pt-3 border-t border-[#C8963E]/45 text-xs">
          {[
            { label: hi ? "प्रेम व आकर्षण" : "Love & Warmth Alignment", val: report.baseMatch.strengths.loveRomancePct, bar: "#9E1B32", bg: "#FFF1F2" },
            { label: hi ? "वैचारिक तालमेल" : "Mind & Speech Rhythm", val: report.baseMatch.strengths.mindCommunicationPct, bar: "#0F6B5C", bg: "#F0FDF9" },
            { label: hi ? "स्वभाव सामंजस्य" : "Daily Temperament Balance", val: report.baseMatch.strengths.temperamentPct, bar: "#C96A10", bg: "#FFF7ED" },
            { label: hi ? "स्वास्थ्य व वंश" : "Health & Family Lineage", val: report.baseMatch.strengths.healthFamilyPct, bar: "#1D4ED8", bg: "#EFF6FF" },
          ].map((st) => (
            <div key={st.label} style={{ backgroundColor: st.bg }} className="rounded-xl border border-[#E5D8C0] p-3.5 space-y-2">
              <div className="flex justify-between text-sm font-bold text-[#2D0812]">
                <span>{st.label}</span>
                <span className="tabular-nums">{st.val}%</span>
              </div>
              <div className="h-2.5 rounded-full bg-white border border-[#E5D8C0] overflow-hidden">
                <div className="h-full rounded-full" style={{ width: `${st.val}%`, backgroundColor: st.bar }} />
              </div>
            </div>
          ))}
        </div>
      </div>

      <ShubhVivahBannerOrnament />

      <div className="rounded-2xl border border-[#C8963E]/65 bg-white p-4 flex items-center justify-between gap-4">
        <div className="space-y-1 text-xs text-[#423035]">
          <strong className="font-serif text-base text-[#8B1D24]">Dual System Calculation Standard</strong>
          <p>
            Evaluates both North-Indian 8-Koota Ashtakoot ({report.baseMatch.totalScore}/36) &amp; South-Indian
            10-Porutham ({report.porutham.score}/10) using {ayanamsa === "raman" ? "B.V. Raman" : "N.C. Lahiri"} Ayanamsa.
          </p>
        </div>
        <PanchangSkyGraphic className="w-20 h-20 shrink-0" />
      </div>
    </div>
  );

  // Page 3: Chapter 02 — Side-by-Side Native Particulars & Avakahada Table
  const ch02 = (
    <div className="space-y-4">
      <MatchBanner
        num="02"
        titleEn="Groom & Bride Birth Details + Side-by-Side Avakahada"
        titleHi="वर-वधू जन्म विवरण एवं अवकहड़ा तुलना"
        lang={lang}
      />

      <div className="rounded-2xl border-2 border-[#C8963E]/70 bg-white overflow-hidden">
        <table className="w-full border-collapse text-xs text-left">
          <thead>
            <tr className="bg-[#FAF6EF] border-b-2 border-[#C8963E] text-[#2D0812]">
              <th className="px-4 py-3 font-bold">Attribute</th>
              <th className="px-4 py-3 font-bold text-[#1E3A8A]">Groom ({report.groom.name})</th>
              <th className="px-4 py-3 font-bold text-[#9D174D]">Bride ({report.bride.name})</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E5D8C0]">
            {[
              ["Birth Date & Time", `${report.groom.dob} · ${report.groom.timeUnknown ? "Time Unknown" : report.groom.time}`, `${report.bride.dob} · ${report.bride.timeUnknown ? "Time Unknown" : report.bride.time}`],
              ["Birth City", report.groom.place, report.bride.place],
              ["Lagna (Ascendant)", `${report.groom.lagnaSignEn} (${report.groom.lagnaDms})`, `${report.bride.lagnaSignEn} (${report.bride.lagnaDms})`],
              ["Moon Sign (Rashi)", `${report.groom.avakahada.rashiEn} (Lord: ${report.groom.avakahada.rashiLordEn})`, `${report.bride.avakahada.rashiEn} (Lord: ${report.bride.avakahada.rashiLordEn})`],
              ["Nakshatra & Pada", `${report.groom.avakahada.nakshatraEn} · P-${report.groom.avakahada.pada}`, `${report.bride.avakahada.nakshatraEn} · P-${report.bride.avakahada.pada}`],
              ["Varna & Vashya", `${report.groom.avakahada.varnaEn} · ${report.groom.avakahada.vashyaEn}`, `${report.bride.avakahada.varnaEn} · ${report.bride.avakahada.vashyaEn}`],
              ["Gana & Yoni", `${report.groom.avakahada.ganaEn} · ${report.groom.avakahada.yoniEn}`, `${report.bride.avakahada.ganaEn} · ${report.bride.avakahada.yoniEn}`],
              ["Nadi & Rajju", `${report.groom.avakahada.nadiEn} · ${report.groom.avakahada.rajjuEn}`, `${report.bride.avakahada.nadiEn} · ${report.bride.avakahada.rajjuEn}`],
              ["Kuja / Manglik", report.groom.manglik.labelEn, report.bride.manglik.labelEn],
              ["Lucky Ratna", report.groom.avakahada.luckyGemEn, report.bride.avakahada.luckyGemEn],
              ["Ishta Devata", report.groom.avakahada.ishtaDevataEn, report.bride.avakahada.ishtaDevataEn],
            ].map(([label, gVal, bVal]) => (
              <tr key={label}>
                <th scope="row" className="px-4 py-2.5 font-bold text-[#85560F] bg-[#FFFDF9]">{label}</th>
                <td className="px-4 py-2.5 font-semibold text-[#2D0812]">{gVal}</td>
                <td className="px-4 py-2.5 font-semibold text-[#2D0812]">{bVal}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );

  // Page 4: Chapter 03 — Complete 8-Koota Ashtakoot Scorecard
  const ch03 = (
    <div className="space-y-4">
      <MatchBanner
        num="03"
        titleEn="8-Koota Ashtakoot Scorecard & Relationship Foundations"
        titleHi="अष्टकूट विस्तृत गुण तालिका एवं पारिवारिक संवाद"
        lang={lang}
        subtitle={`${report.baseMatch.totalScore} / 36 Points`}
      />

      <div className="rounded-2xl border-2 border-[#C8963E]/70 bg-white overflow-hidden">
        <table className="w-full border-collapse text-left text-xs">
          <thead>
            <tr className="bg-[#FAF6EF] border-b-2 border-[#C8963E] text-[#2D0812]">
              <th className="px-3.5 py-2.5 font-bold">Koota</th>
              <th className="px-3.5 py-2.5 font-bold">Classical Meaning</th>
              <th className="px-3.5 py-2.5 font-bold w-36">Score Bar</th>
              <th className="px-3.5 py-2.5 font-bold text-right">Points</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E5D8C0]">
            {report.baseMatch.kootas.map((k) => {
              const ratio = k.max > 0 ? k.score / k.max : 0;
              return (
                <tr key={k.key}>
                  <th scope="row" className="px-3.5 py-2.5 font-bold text-[#8B1D24]">{hi ? k.labelHi : k.labelEn}</th>
                  <td className="px-3.5 py-2.5 text-[#423035]">{hi ? k.noteHi ?? k.note : k.note}</td>
                  <td className="px-3.5 py-2.5">
                    <div className="h-2.5 rounded-full bg-[#FAF6EF] overflow-hidden border border-[#E5D8C0]">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${Math.round(ratio * 100)}%`,
                          backgroundColor: ratio >= 0.7 ? "#047857" : ratio >= 0.4 ? "#B45309" : "#B91C1C",
                        }}
                      />
                    </div>
                  </td>
                  <td className="px-3.5 py-2.5 text-right font-serif text-sm font-bold text-[#2D0812] tabular-nums">
                    {k.score} / {k.max}
                  </td>
                </tr>
              );
            })}
          </tbody>
          <tfoot>
            <tr className="bg-[#FAF6EF] border-t-2 border-[#C8963E] font-bold text-[#2D0812]">
              <td colSpan={3} className="px-3.5 py-2.5 text-sm">Aggregate Ashtakoot Score</td>
              <td className="px-3.5 py-2.5 text-right font-serif text-base tabular-nums">{report.baseMatch.totalScore} / 36</td>
            </tr>
          </tfoot>
        </table>
      </div>

      <div className="grid grid-cols-2 gap-3.5 text-xs">
        <div className="rounded-2xl border border-emerald-300 bg-emerald-50/55 p-4 space-y-2">
          <h4 className="font-serif text-base font-bold text-emerald-950">Strong Foundations</h4>
          <ul className="space-y-1.5 text-emerald-950 leading-relaxed">
            {(hi ? report.strengthsNarrativeHi : report.strengthsNarrativeEn).map((item, idx) => (
              <li key={idx}>• <strong>{item.title}:</strong> {item.body}</li>
            ))}
          </ul>
        </div>
        <div className="rounded-2xl border border-amber-300 bg-amber-50/55 p-4 space-y-2">
          <h4 className="font-serif text-base font-bold text-amber-950">Thoughtful Topics</h4>
          {(hi ? report.watchoutsNarrativeHi : report.watchoutsNarrativeEn).length > 0 ? (
            <ul className="space-y-1.5 text-amber-950 leading-relaxed">
              {(hi ? report.watchoutsNarrativeHi : report.watchoutsNarrativeEn).map((item, idx) => (
                <li key={idx}>• <strong>{item.title}:</strong> {item.body}</li>
              ))}
            </ul>
          ) : (
            <p className="text-emerald-900 font-semibold">Balanced harmony across all 8 Kootas.</p>
          )}
        </div>
      </div>
    </div>
  );

  // Page 5: Chapter 04 — South Indian 10-Porutham Matrix
  const ch04 = (
    <div className="space-y-4">
      <MatchBanner
        num="04"
        titleEn="South Indian 10-Porutham Compatibility Matrix"
        titleHi="दक्षिण भारतीय दश पोरुथम मिलान तालिका"
        lang={lang}
        subtitle={`${report.porutham.score} / ${report.porutham.maxScore} · Critical Trio ${report.porutham.criticalOk ? "Clear" : "Review"}`}
      />

      <div className="grid grid-cols-2 gap-3">
        {report.porutham.items.map((item) => (
          <div
            key={item.key}
            className={`rounded-2xl border p-3.5 space-y-1.5 text-xs ${
              item.ok ? "border-emerald-300 bg-emerald-50/50" : item.critical ? "border-rose-300 bg-rose-50/60" : "border-amber-200 bg-amber-50/45"
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <strong className="font-serif text-sm text-[#2D0812]">{hi ? item.nameHi : item.nameEn}</strong>
              <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${item.ok ? "bg-emerald-100 text-emerald-900" : item.critical ? "bg-rose-100 text-rose-900" : "bg-amber-100 text-amber-900"}`}>
                {item.ok ? "✓ Match" : item.critical ? "✕ Key" : "• Neutral"}
              </span>
            </div>
            <p className="text-[#423035] leading-relaxed">{hi ? item.summaryHi : item.summaryEn}</p>
          </div>
        ))}
      </div>
    </div>
  );

  // Pages 6 & 7: Dedicated Groom Charts (Page 6 = D1 North & South; Page 7 = Chandra & D9)
  const ch05 = (
    <div className="space-y-4">
      <MatchBanner
        num="05"
        titleEn={`Groom Birth Chart D1 (${report.groom.name}) — North & South Views`}
        titleHi={`वर लग्न कुंडली (D1) — ${report.groom.name}`}
        lang={lang}
        subtitle={`${report.groom.lagnaSignEn} Lagna (${report.groom.lagnaDms})`}
      />
      <div className="grid grid-cols-2 gap-4">
        <div className="rounded-2xl border-2 border-[#1E3A8A]/40 bg-[#F8FAFF] p-4 text-center space-y-2">
          <div className="font-serif text-base font-bold text-[#1E3A8A]">Groom Lagna D1 (North Diamond)</div>
          <VedicNorthChartSvg
            title={`${report.groom.name} D1 North`}
            lagnaIndex={report.groom.lagnaSignIndex}
            planets={report.groom.planets}
            highlightMars={report.groom.manglik.isManglik}
            lang={lang}
            className="w-full max-w-[300px] mx-auto aspect-square"
          />
        </div>
        <div className="rounded-2xl border-2 border-[#1E3A8A]/40 bg-[#F8FAFF] p-4 text-center space-y-2">
          <div className="font-serif text-base font-bold text-[#1E3A8A]">Groom Lagna D1 (South Square)</div>
          <VedicSouthChartSvg
            title={`${report.groom.name} D1 South`}
            centerTitle={report.groom.name}
            centerSubtitle={report.groom.dob}
            lagnaIndex={report.groom.lagnaSignIndex}
            planets={report.groom.planets}
            highlightMars={report.groom.manglik.isManglik}
            lang={lang}
            className="w-full max-w-[300px] mx-auto aspect-square"
          />
        </div>
      </div>
      <div className="rounded-2xl border border-[#C8963E]/65 bg-white p-4 grid grid-cols-3 gap-2 text-xs">
        {report.groom.planets.map((p) => {
          const col = getPlanetColor(p.key);
          return (
            <div key={p.key} style={{ backgroundColor: col.bg, borderColor: col.border }} className="rounded-xl border px-3 py-2 flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 font-bold" style={{ color: col.ink }}>
                <PlanetGlyphIcon planetKey={p.key} size={14} /> {p.nameEn}
              </span>
              <span className="font-bold text-[#2D0812]">H{p.house}</span>
            </div>
          );
        })}
      </div>
    </div>
  );

  const ch06 = (
    <div className="space-y-4">
      <MatchBanner
        num="06"
        titleEn={`Groom Chandra (Moon) & Navamsa (D9 Marriage) Charts — ${report.groom.name}`}
        titleHi={`वर चंद्र व नवांश (D9) कुंडली — ${report.groom.name}`}
        lang={lang}
      />
      <div className="grid grid-cols-2 gap-4">
        <div className="rounded-2xl border-2 border-[#0F6B5C]/40 bg-[#F0FDF9] p-4 text-center space-y-2">
          <div className="font-serif text-base font-bold text-[#0F6B5C]">Groom Chandra (Moon Sign)</div>
          <p className="text-xs text-[#5C3A21]">{report.groom.avakahada.rashiEn} ({report.groom.avakahada.nakshatraEn})</p>
          <VedicNorthChartSvg
            title={`${report.groom.name} Chandra`}
            lagnaIndex={report.groom.avakahada.rashiIndex}
            planets={report.groom.planets.map((p) => ({
              ...p,
              house: ((p.signIndex - report.groom.avakahada.rashiIndex + 12) % 12) + 1,
            }))}
            showAsc={false}
            lang={lang}
            className="w-full max-w-[300px] mx-auto aspect-square"
          />
        </div>
        {gD9 && (
          <div className="rounded-2xl border-2 border-[#9E1B32]/40 bg-[#FFF5F7] p-4 text-center space-y-2">
            <div className="font-serif text-base font-bold text-[#9E1B32]">Groom Navamsa (D9)</div>
            <p className="text-xs text-[#5C3A21]">D9 Lagna: {RASHIS[gD9.lagnaSignIndex]!.en}</p>
            <VedicNorthChartSvg
              title={`${report.groom.name} D9`}
              lagnaIndex={gD9.lagnaSignIndex}
              planets={report.groom.planets.map((p, idx) => {
                const s = gD9.planetSignIndices[idx]!;
                return { ...p, signIndex: s, house: ((s - gD9.lagnaSignIndex + 12) % 12) + 1 };
              })}
              lang={lang}
              className="w-full max-w-[300px] mx-auto aspect-square"
            />
          </div>
        )}
      </div>
    </div>
  );

  // Pages 8 & 9: Dedicated Bride Charts (Page 8 = D1 North & South; Page 9 = Chandra & D9)
  const ch07 = (
    <div className="space-y-4">
      <MatchBanner
        num="07"
        titleEn={`Bride Birth Chart D1 (${report.bride.name}) — North & South Views`}
        titleHi={`वधू लग्न कुंडली (D1) — ${report.bride.name}`}
        lang={lang}
        subtitle={`${report.bride.lagnaSignEn} Lagna (${report.bride.lagnaDms})`}
      />
      <div className="grid grid-cols-2 gap-4">
        <div className="rounded-2xl border-2 border-[#9D174D]/40 bg-[#FFF5F7] p-4 text-center space-y-2">
          <div className="font-serif text-base font-bold text-[#9D174D]">Bride Lagna D1 (North Diamond)</div>
          <VedicNorthChartSvg
            title={`${report.bride.name} D1 North`}
            lagnaIndex={report.bride.lagnaSignIndex}
            planets={report.bride.planets}
            highlightMars={report.bride.manglik.isManglik}
            lang={lang}
            className="w-full max-w-[300px] mx-auto aspect-square"
          />
        </div>
        <div className="rounded-2xl border-2 border-[#9D174D]/40 bg-[#FFF5F7] p-4 text-center space-y-2">
          <div className="font-serif text-base font-bold text-[#9D174D]">Bride Lagna D1 (South Square)</div>
          <VedicSouthChartSvg
            title={`${report.bride.name} D1 South`}
            centerTitle={report.bride.name}
            centerSubtitle={report.bride.dob}
            lagnaIndex={report.bride.lagnaSignIndex}
            planets={report.bride.planets}
            highlightMars={report.bride.manglik.isManglik}
            lang={lang}
            className="w-full max-w-[300px] mx-auto aspect-square"
          />
        </div>
      </div>
      <div className="rounded-2xl border border-[#C8963E]/65 bg-white p-4 grid grid-cols-3 gap-2 text-xs">
        {report.bride.planets.map((p) => {
          const col = getPlanetColor(p.key);
          return (
            <div key={p.key} style={{ backgroundColor: col.bg, borderColor: col.border }} className="rounded-xl border px-3 py-2 flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 font-bold" style={{ color: col.ink }}>
                <PlanetGlyphIcon planetKey={p.key} size={14} /> {p.nameEn}
              </span>
              <span className="font-bold text-[#2D0812]">H{p.house}</span>
            </div>
          );
        })}
      </div>
    </div>
  );

  const ch08 = (
    <div className="space-y-4">
      <MatchBanner
        num="08"
        titleEn={`Bride Chandra (Moon) & Navamsa (D9 Marriage) Charts — ${report.bride.name}`}
        titleHi={`वधू चंद्र व नवांश (D9) कुंडली — ${report.bride.name}`}
        lang={lang}
      />
      <div className="grid grid-cols-2 gap-4">
        <div className="rounded-2xl border-2 border-[#0F6B5C]/40 bg-[#F0FDF9] p-4 text-center space-y-2">
          <div className="font-serif text-base font-bold text-[#0F6B5C]">Bride Chandra (Moon Sign)</div>
          <p className="text-xs text-[#5C3A21]">{report.bride.avakahada.rashiEn} ({report.bride.avakahada.nakshatraEn})</p>
          <VedicNorthChartSvg
            title={`${report.bride.name} Chandra`}
            lagnaIndex={report.bride.avakahada.rashiIndex}
            planets={report.bride.planets.map((p) => ({
              ...p,
              house: ((p.signIndex - report.bride.avakahada.rashiIndex + 12) % 12) + 1,
            }))}
            showAsc={false}
            lang={lang}
            className="w-full max-w-[300px] mx-auto aspect-square"
          />
        </div>
        {bD9 && (
          <div className="rounded-2xl border-2 border-[#9E1B32]/40 bg-[#FFF5F7] p-4 text-center space-y-2">
            <div className="font-serif text-base font-bold text-[#9E1B32]">Bride Navamsa (D9)</div>
            <p className="text-xs text-[#5C3A21]">D9 Lagna: {RASHIS[bD9.lagnaSignIndex]!.en}</p>
            <VedicNorthChartSvg
              title={`${report.bride.name} D9`}
              lagnaIndex={bD9.lagnaSignIndex}
              planets={report.bride.planets.map((p, idx) => {
                const s = bD9.planetSignIndices[idx]!;
                return { ...p, signIndex: s, house: ((s - bD9.lagnaSignIndex + 12) % 12) + 1 };
              })}
              lang={lang}
              className="w-full max-w-[300px] mx-auto aspect-square"
            />
          </div>
        )}
      </div>
    </div>
  );

  // Page 10 & 11: Groom & Bride Full Planetary Tables + Yogas
  const ch09 = (
    <div className="space-y-4">
      <MatchBanner
        num="09"
        titleEn={`Groom (${report.groom.name}) — 9-Planet Degrees & Active Yogas`}
        titleHi={`वर (${report.groom.name}) — नवग्रह स्पष्ट व राजयोग`}
        lang={lang}
      />
      <PlanetaryTable
        caption={`${report.groom.name} Planetary Degrees`}
        planets={report.groom.planets}
        lagnaSignEn={report.groom.lagnaSignEn}
        lagnaSignHi={report.groom.lagnaSignHi}
        lagnaDms={report.groom.lagnaDms}
        lang={lang}
      />
      <div className="grid grid-cols-2 gap-3 text-xs">
        {report.groom.yogas.filter((y) => y.present).slice(0, 4).map((y, idx) => (
          <div key={idx} className="rounded-xl bg-[#FAF6EF] border border-[#C8963E]/60 p-3">
            <strong className="text-[#8B1D24]">{y.nameEn}:</strong> {y.summaryEn}
          </div>
        ))}
      </div>
    </div>
  );

  const ch10 = (
    <div className="space-y-4">
      <MatchBanner
        num="10"
        titleEn={`Bride (${report.bride.name}) — 9-Planet Degrees & Active Yogas`}
        titleHi={`वधू (${report.bride.name}) — नवग्रह स्पष्ट व राजयोग`}
        lang={lang}
      />
      <PlanetaryTable
        caption={`${report.bride.name} Planetary Degrees`}
        planets={report.bride.planets}
        lagnaSignEn={report.bride.lagnaSignEn}
        lagnaSignHi={report.bride.lagnaSignHi}
        lagnaDms={report.bride.lagnaDms}
        lang={lang}
      />
      <div className="grid grid-cols-2 gap-3 text-xs">
        {report.bride.yogas.filter((y) => y.present).slice(0, 4).map((y, idx) => (
          <div key={idx} className="rounded-xl bg-[#FAF6EF] border border-[#C8963E]/60 p-3">
            <strong className="text-[#9D174D]">{y.nameEn}:</strong> {y.summaryEn}
          </div>
        ))}
      </div>
    </div>
  );

  // Page 12: Triple Dosha Audit + Dual Kuja Wheel Graphics + Remedies
  const ch11 = (
    <div className="space-y-4">
      <MatchBanner
        num="11"
        titleEn="Manglik, Nadi & Bhakoot Dosha Evaluation + Classical Remedies"
        titleHi="मंगल, नाड़ी व भकूट दोष विचार एवं शास्त्रीय उपाय"
        lang={lang}
      />

      <div className="grid grid-cols-2 gap-4">
        <div className="rounded-2xl border border-[#1E3A8A]/40 bg-[#F8FAFF] p-3.5 flex items-center gap-3 text-xs">
          <ManglikHouseWheel marsHouseLagna={report.groom.manglik.marsHouseLagna} isManglik={report.groom.manglik.isManglik} />
          <div className="space-y-1">
            <strong className="text-sm text-[#1E3A8A]">Groom Kuja Placement</strong>
            <p className="font-bold text-[#2D0812]">{report.groom.manglik.labelEn}</p>
            <p className="text-[#423035]">{report.groom.sadeSati.currentStatusEn}</p>
          </div>
        </div>
        <div className="rounded-2xl border border-[#9D174D]/40 bg-[#FFF5F7] p-3.5 flex items-center gap-3 text-xs">
          <ManglikHouseWheel marsHouseLagna={report.bride.manglik.marsHouseLagna} isManglik={report.bride.manglik.isManglik} />
          <div className="space-y-1">
            <strong className="text-sm text-[#9D174D]">Bride Kuja Placement</strong>
            <p className="font-bold text-[#2D0812]">{report.bride.manglik.labelEn}</p>
            <p className="text-[#423035]">{report.bride.sadeSati.currentStatusEn}</p>
          </div>
        </div>
      </div>

      <div className="space-y-3">
        {report.doshaCards.map((dc) => {
          const isClear = !dc.present || dc.cancelled;
          const parihara = hi ? dc.pariharaHi : dc.pariharaEn;
          const remedies = hi ? dc.remediesHi : dc.remediesEn;
          return (
            <div key={dc.key} className={`rounded-2xl border p-4 space-y-1.5 text-xs ${isClear ? "border-emerald-300 bg-emerald-50/45" : "border-rose-300 bg-rose-50/55"}`}>
              <div className="flex items-center justify-between">
                <h4 className="font-serif text-base font-bold text-[#2D0812]">{hi ? dc.nameHi : dc.nameEn}</h4>
                <span className="rounded-full bg-white border border-[#C8963E] px-2.5 py-0.5 text-[10.5px] font-bold uppercase text-[#8B1D24]">
                  {!dc.present ? "No Dosha" : dc.cancelled ? "Cancelled (Parihara)" : "Needs Attention"}
                </span>
              </div>
              <p className="text-[13px] text-[#2D0812]">{hi ? dc.summaryHi : dc.summaryEn}</p>
              {parihara.length > 0 && <p className="text-[#5C3A21]"><strong>Parihara: </strong>{parihara.join(" · ")}</p>}
              {remedies.length > 0 && <p className="text-emerald-950"><strong>Remedies: </strong>{remedies.join(" · ")}</p>}
            </div>
          );
        })}
      </div>
    </div>
  );

  // Page 13: Couple Vimshottari Mahadasha Synastry
  const ch12 = (
    <div className="space-y-4">
      <MatchBanner
        num="12"
        titleEn="Couple Vimshottari Dasha & Planetary Timing Synastry"
        titleHi="वर-वधू विंशोत्तरी महादशा व समय समन्वय"
        lang={lang}
      />
      <div className="grid grid-cols-2 gap-4 text-xs">
        {[
          { label: `Groom · ${report.groom.name}`, color: "#1E3A8A", data: report.groom.vimshottari },
          { label: `Bride · ${report.bride.name}`, color: "#9D174D", data: report.bride.vimshottari },
        ].map((person) => (
          <div key={person.label} className="rounded-2xl border-2 border-[#C8963E]/70 bg-white p-4 space-y-2.5">
            <h4 className="font-serif text-base font-bold border-b border-[#E5D8C0] pb-1.5" style={{ color: person.color }}>
              {person.label}
            </h4>
            {person.data.periods.map((md) => {
              const activeAd = md.antardashas.find((a) => a.isCurrent);
              return (
                <div key={md.lord} className={`rounded-xl border px-3 py-2 ${md.isCurrent ? "border-[#8B1D24] bg-[#FFFBEB]" : "border-[#E5D8C0] bg-[#FAF6EF]/50"}`}>
                  <div className="flex justify-between font-bold text-[#2D0812]">
                    <span>{md.lord} ({md.years}y) {md.isCurrent ? "★" : ""}</span>
                    <span className="font-mono">{md.startDate} – {md.endDate}</span>
                  </div>
                  {activeAd && <div className="text-[11px] font-semibold text-[#8B1D24] mt-0.5">Active: {md.lord}/{activeAd.lord}</div>}
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );

  // Page 14: Sudarshan Wheel + Dual Current Gochar Transits
  const ch13 = (
    <div className="space-y-4">
      <MatchBanner
        num="13"
        titleEn="Sudarshan Chakra Marriage Axis & Dual SAV Strength"
        titleHi="सुदर्शन चक्र विवाह भाव एवं सर्वाष्टकवर्ग बल तुलना"
        lang={lang}
      />
      <div className="rounded-2xl border-2 border-[#C8963E]/70 bg-white p-4">
        <SudarshanChakraSvg report={report.groom.sudarshan} timeUnknown={report.groom.timeUnknown} lang={lang} />
      </div>
      <div className="rounded-2xl border border-[#C8963E]/70 bg-white overflow-hidden">
        <table className="w-full border-collapse text-[11px] text-center">
          <thead>
            <tr className="bg-[#FAF6EF] border-b border-[#C8963E] text-[#2D0812]">
              <th className="px-2.5 py-2 text-left font-bold">SAV Total</th>
              {RASHIS.map((r) => (<th key={r.index} className="px-1 py-2 font-bold">{r.en.slice(0, 3)}</th>))}
              <th className="px-2 py-2 font-bold">Sum</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E5D8C0]">
            <tr>
              <th scope="row" className="px-2.5 py-2 text-left font-bold text-[#1E3A8A]">Groom</th>
              {report.groom.ashtakavarga.savTotals.map((s, i) => (<td key={i} className={`px-1 py-2 ${s >= 30 ? "bg-emerald-50 font-bold" : ""}`}>{s}</td>))}
              <td className="px-2 py-2 font-bold">{report.groom.ashtakavarga.grandTotal}</td>
            </tr>
            <tr>
              <th scope="row" className="px-2.5 py-2 text-left font-bold text-[#9D174D]">Bride</th>
              {report.bride.ashtakavarga.savTotals.map((s, i) => (<td key={i} className={`px-1 py-2 ${s >= 30 ? "bg-emerald-50 font-bold" : ""}`}>{s}</td>))}
              <td className="px-2 py-2 font-bold">{report.bride.ashtakavarga.grandTotal}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );

  const ch14 = (
    <div className="space-y-4">
      <MatchBanner
        num="14"
        titleEn="Current Planetary Gochar Transits — Groom vs Bride"
        titleHi="वर्तमान ग्रह गोचर तुलना — वर बनाम वधू"
        lang={lang}
        subtitle={`Sky Date: ${report.gocharSky.date}`}
      />
      <div className="rounded-2xl border-2 border-[#C8963E]/70 bg-white overflow-hidden">
        <table className="w-full border-collapse text-xs text-left">
          <thead>
            <tr className="bg-[#FAF6EF] border-b-2 border-[#C8963E] text-[#2D0812]">
              <th className="px-3 py-2.5 font-bold">Planet</th>
              <th className="px-2.5 py-2.5 font-bold">Sky Sign</th>
              <th className="px-3 py-2.5 font-bold text-[#1E3A8A]">Groom Transit</th>
              <th className="px-3 py-2.5 font-bold text-[#9D174D]">Bride Transit</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E5D8C0]">
            {report.groomGochar.rows.map((gr, idx) => {
              const br = report.brideGochar.rows[idx]!;
              return (
                <tr key={gr.planetKey}>
                  <th scope="row" className="px-3 py-2 font-bold" style={{ color: getPlanetColor(gr.planetKey).ink }}>{gr.planetNameEn}</th>
                  <td className="px-2.5 py-2 font-mono text-[#5C3A21]">{gr.signNameEn.split(" ")[0]} ({gr.dms})</td>
                  <td className="px-3 py-2 text-[#2D0812]">Moon H{gr.fromMoonHouse} ({gr.verdict})</td>
                  <td className="px-3 py-2 text-[#2D0812]">Moon H{br.fromMoonHouse} ({br.verdict})</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );

  // Page 16: Joint 24-Month Vivah Muhurat Calendar + Closing Blessing
  const ch15 = (
    <div className="space-y-4">
      <MatchBanner
        num="15"
        titleEn="Joint 24-Month Shubh Vivah Muhurat Calendar & Heritage Seal"
        titleHi="संयुक्त 24-माह विवाह मुहूर्त सारिणी एवं समापन"
        lang={lang}
      />

      <div className="rounded-2xl border border-[#C8963E]/70 bg-white overflow-hidden">
        <table className="w-full border-collapse text-xs text-left">
          <thead>
            <tr className="bg-[#FAF6EF] border-b-2 border-[#C8963E] text-[#2D0812]">
              <th className="px-3 py-2 font-bold">Date Window</th>
              <th className="px-2.5 py-2 font-bold">Sun / Guru Rashi</th>
              <th className="px-2.5 py-2 font-bold">Astronomical Purity</th>
              <th className="px-3 py-2 font-bold text-right">Verdict</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E5D8C0]">
            {report.vivahWindows.slice(0, 15).map((w, idx) => (
              <tr key={idx} className={w.verdict === "shubh" ? "bg-emerald-50/45" : ""}>
                <th scope="row" className="px-3 py-1.5 font-mono font-bold text-[#2D0812] whitespace-nowrap">
                  {w.startDate} → {w.endDate}
                </th>
                <td className="px-2.5 py-1.5 text-[#423035]">Sun: {w.sunSignEn.split(" ")[0]} · Guru: {w.jupSignEn.split(" ")[0]}</td>
                <td className="px-2.5 py-1.5 text-[#5C3A21]">{w.restrictionsEn.length > 0 ? w.restrictionsEn.join(", ") : "Clear Vedic sky"}</td>
                <td className="px-3 py-1.5 text-right font-bold uppercase">
                  <span className={`rounded-full px-2.5 py-0.5 text-[10.5px] ${w.verdict === "shubh" ? "bg-emerald-100 text-emerald-900" : w.verdict === "madhyam" ? "bg-amber-100 text-amber-900" : "bg-rose-100 text-rose-900"}`}>
                    {w.verdict}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ShubhVivahBannerOrnament />

      <div className="rounded-2xl border-2 border-[#C8963E] bg-gradient-to-br from-[#FAF6EF] to-[#F5E8CD] p-5 flex items-center justify-between gap-4">
        <div className="space-y-1.5">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#8B1D24]">
            Bhagyodya Matrimonial &amp; Vedic Jyotish House · Est. 2005
          </p>
          <h4 className="font-serif text-lg font-bold text-[#2D0812]">
            Final Family Blessing — Pt. Santosh Kumar Shastri ({report.baseMatch.totalScore}/36 Gunas)
          </h4>
          <p className="text-xs text-[#423035] leading-relaxed">
            Confirm final wedding Muhurat lagna and Lagnasandhi verification with our Rohini Heritage Desk at{" "}
            <strong>justshadi.in/pandit-ji</strong>.
          </p>
        </div>
        <img
          src="/images/justshadi-logo.webp"
          alt="JustShadi Heritage Seal"
          className="h-16 w-16 rounded-2xl object-contain border border-[#C8963E] bg-white p-1 shrink-0"
        />
      </div>
    </div>
  );

  return (
    <>
      <KundliPrintCover
        reportTitle={hi ? "36-गुण वैदिक विवाह मिलान पत्रिका" : "36-Guna Vivah Milan Patrika"}
        recipientTitle={`${report.groom.name}  &  ${report.bride.name}`}
        subtitle={hi ? "शास्त्रीय अष्टकूट व पोरुथम संस्करण" : "Sacred Ashtakoot & Porutham Edition"}
        lang={lang}
      />

      <KundliPrintChapterShell
        reportTitle={
          hi
            ? `अष्टकूट व पोरुथम गुण मिलान — ${report.groom.name} एवं ${report.bride.name}`
            : `Ashtakoot & Porutham Milan — ${report.groom.name} & ${report.bride.name}`
        }
        lang={lang}
        ayanamsa={ayanamsa}
        rahuMode={rahuMode}
        chapters={[
          ch01, ch02, ch03, ch04, ch05, ch06, ch07, ch08, ch09, ch10,
          ch11, ch12, ch13, ch14, ch15,
        ]}
      />
    </>
  );
}
