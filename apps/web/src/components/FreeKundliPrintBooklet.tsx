"use client";

import React from "react";
import { RASHIS, type AyanamsaSystem, type FullPersonKundliReport, type RahuNodeMode } from "@justshadi/kundli";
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
  RatnaGemstoneGraphic,
  ShubhVivahBannerOrnament,
} from "./VedicPrintGraphics";

function ChapterBanner({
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

function PlanetColorLegendStrip({
  report,
  lang,
}: {
  report: FullPersonKundliReport;
  lang: "en" | "hi";
}) {
  const hi = lang === "hi";
  return (
    <div className="rounded-xl border border-[#C8963E]/65 bg-[#FFFDF9] p-3 space-y-2">
      <div className="text-xs font-bold uppercase tracking-wider text-[#8B1D24]">
        {hi ? "नवग्रह रंग व प्रतीक कुंजी" : "Nine-Planet Color & Emblem Guide"}
      </div>
      <div className="flex flex-wrap gap-2">
        {report.planets.map((p) => {
          const col = getPlanetColor(p.key);
          return (
            <span
              key={p.key}
              style={{ backgroundColor: col.bg, borderColor: col.border, color: col.ink }}
              className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold"
            >
              <PlanetGlyphIcon planetKey={p.key} size={15} />
              {hi ? `${p.shortHi} (${p.nameHi})` : `${p.shortEn} · ${p.nameEn}`}
            </span>
          );
        })}
      </div>
    </div>
  );
}

function renderVargaPage(
  chNum: string,
  titleEn: string,
  titleHi: string,
  report: FullPersonKundliReport,
  pair: { code: string; focusEn: string; focusHi: string; tint: string }[],
  lang: "en" | "hi"
) {
  const hi = lang === "hi";
  const charts = pair
    .map((item) => {
      const v = report.vargas.find((x) => x.code === item.code);
      return v ? { v, ...item } : null;
    })
    .filter((x): x is NonNullable<typeof x> => Boolean(x));

  return (
    <div className="space-y-4">
      <ChapterBanner num={chNum} titleEn={titleEn} titleHi={titleHi} lang={lang} />

      <div className="grid grid-cols-1 gap-4">
        {charts.map(({ v, focusEn, focusHi, tint }) => {
          const vPlanets = report.planets.map((p, idx) => {
            const s = v.planetSignIndices[idx]!;
            return { ...p, signIndex: s, house: ((s - v.lagnaSignIndex + 12) % 12) + 1 };
          });
          return (
            <div
              key={v.code}
              className="rounded-2xl border-2 border-[#C8963E]/70 bg-white p-4 grid grid-cols-12 gap-4 items-center"
              style={{ backgroundColor: tint }}
            >
              <div className="col-span-6 text-center">
                <VedicNorthChartSvg
                  title={`${v.code} ${v.nameEn}`}
                  lagnaIndex={v.lagnaSignIndex}
                  planets={vPlanets}
                  lang={lang}
                  className="w-full max-w-[275px] mx-auto aspect-square"
                />
              </div>
              <div className="col-span-6 space-y-2.5">
                <div className="inline-block rounded-full bg-[#8B1D24] px-3 py-1 text-xs font-bold text-[#FDE68A]">
                  {v.code} Divisional Chart
                </div>
                <h4 className="font-serif text-lg font-bold text-[#2D0812]">
                  {hi ? v.nameHi : v.nameEn}
                </h4>
                <p className="text-xs font-semibold text-[#85560F]">
                  Lagna Sign: {hi ? RASHIS[v.lagnaSignIndex]!.hi : RASHIS[v.lagnaSignIndex]!.en}
                </p>
                <p className="text-xs text-[#2D0812] leading-relaxed">{hi ? focusHi : focusEn}</p>
                <div className="grid grid-cols-3 gap-1.5 pt-1">
                  {vPlanets.map((vp) => {
                    const col = getPlanetColor(vp.key);
                    return (
                      <div
                        key={vp.key}
                        style={{ backgroundColor: col.bg, borderColor: col.border }}
                        className="rounded-lg border px-2 py-1 text-[11px] flex items-center justify-between"
                      >
                        <span className="font-bold" style={{ color: col.ink }}>{vp.shortEn}</span>
                        <span className="font-mono text-[#2D0812]">H{vp.house}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function FreeKundliPrintBooklet({
  report,
  lang = "en",
  ayanamsa = "lahiri",
  rahuMode = "true",
}: {
  report: FullPersonKundliReport;
  lang?: "en" | "hi";
  ayanamsa?: AyanamsaSystem;
  rahuMode?: RahuNodeMode;
}) {
  const hi = lang === "hi";
  const d9 = report.vargas.find((v) => v.code === "D9");
  const shubhVivah = report.vivahWindows.filter((w) => w.verdict === "shubh");

  // Page 2: Chapter 01 — Birth Profile, 16-Point Avakahada Chakra & Planet Key
  const ch01 = (
    <div className="space-y-4">
      <ChapterBanner
        num="01"
        titleEn="Native Profile & 16-Point Avakahada Chakra"
        titleHi="जातक जन्म विवरण एवं षोडश अवकहड़ा चक्र"
        lang={lang}
        subtitle={`${report.dob} · ${report.timeUnknown ? "Time Unknown" : report.time}`}
      />

      <div className="rounded-2xl border-2 border-[#C8963E] bg-gradient-to-br from-[#FFFDF9] to-[#FAF1DE] p-5 flex items-center justify-between gap-4">
        <div className="space-y-1.5">
          <p className="text-xs font-bold uppercase tracking-widest text-[#9E1B32]">
            {hi ? "जन्म पत्रिका अभिलेख" : "Official Vedic Birth Ledger"}
          </p>
          <h2 className="font-serif text-3xl font-bold text-[#2D0812]">{report.name}</h2>
          <p className="text-sm font-medium text-[#423035]">
            <strong>{report.place}</strong> ({report.lat.toFixed(2)}°N, {report.lng.toFixed(2)}°E · UTC+{report.tzOffsetHours})
          </p>
          <p className="text-xs font-mono text-[#5C3A21] tabular-nums">
            Ayanamsa: {ayanamsa === "raman" ? "B.V. Raman" : "N.C. Lahiri"} ({report.ayanamsaDms}) ·{" "}
            {rahuMode === "mean" ? "Mean Node" : "True Node"}
          </p>
        </div>
        <PanchangSkyGraphic className="w-28 h-28 shrink-0" />
      </div>

      <div className="grid grid-cols-3 gap-3 text-xs">
        {[
          [hi ? "जन्म लग्न" : "Lagna (Ascendant)", `${hi ? report.lagnaSignHi : report.lagnaSignEn} (${report.lagnaDms})`, "#FFF7ED", "#FDBA74"],
          [hi ? "चंद्र राशि व स्वामी" : "Moon Sign & Lord", `${hi ? report.avakahada.rashiHi : report.avakahada.rashiEn} (${report.avakahada.rashiLordEn})`, "#EFF6FF", "#93C5FD"],
          [hi ? "जन्म नक्षत्र / पद" : "Birth Nakshatra", `${hi ? report.avakahada.nakshatraHi : report.avakahada.nakshatraEn} · Pada ${report.avakahada.pada}`, "#ECFDF5", "#6EE7B7"],
          [hi ? "नक्षत्र स्वामी" : "Nakshatra Lord", report.avakahada.nakshatraLord, "#FFFBEB", "#FCD34D"],
          [hi ? "वर्ण व वश्य" : "Varna & Vashya", `${report.avakahada.varnaEn} · ${report.avakahada.vashyaEn}`, "#FDF2F8", "#F9A8D4"],
          [hi ? "योनि व गण" : "Yoni & Gana", `${report.avakahada.yoniEn} · ${report.avakahada.ganaEn}`, "#F5F3FF", "#C4B5FD"],
          [hi ? "नाड़ी व रज्जु" : "Nadi & Rajju", `${report.avakahada.nadiEn} · ${report.avakahada.rajjuEn}`, "#FEF2F2", "#FCA5A5"],
          [hi ? "तत्व व पाया" : "Tatva & Paya", `${report.avakahada.tatvaEn} · ${report.avakahada.payaEn}`, "#ECFDF5", "#6EE7B7"],
          [hi ? "नामाक्षर" : "Lucky Syllables", report.avakahada.syllables.join(" · "), "#FFF7ED", "#FDBA74"],
          [hi ? "भाग्य रत्न" : "Lucky Ratna", hi ? report.avakahada.luckyGemHi : report.avakahada.luckyGemEn, "#EFF6FF", "#93C5FD"],
          [hi ? "इष्ट देव" : "Ishta Devata", hi ? report.avakahada.ishtaDevataHi : report.avakahada.ishtaDevataEn, "#FFFBEB", "#FCD34D"],
          [hi ? "मांगलिक स्थिति" : "Manglik Status", hi ? report.manglik.labelHi : report.manglik.labelEn, "#FEF2F2", "#FCA5A5"],
        ].map(([k, v, bg, border]) => (
          <div
            key={String(k)}
            style={{ backgroundColor: bg, borderColor: border }}
            className="rounded-xl border px-3.5 py-3 space-y-1"
          >
            <div className="text-[10.5px] font-bold uppercase tracking-wider text-[#5C3A21]">{k}</div>
            <div className="text-[13px] font-bold text-[#2D0812] leading-snug">{v}</div>
          </div>
        ))}
      </div>

      <PlanetColorLegendStrip report={report} lang={lang} />
    </div>
  );

  // Page 3: Chapter 02 — Complete Hindu Birth Panchang Ledger
  const ch02 = (
    <div className="space-y-4">
      <ChapterBanner
        num="02"
        titleEn="Complete Hindu Birth Panchang & Astronomical Era"
        titleHi="संपूर्ण जन्म पंचांग तालिका एवं संवत गणना"
        lang={lang}
        subtitle={`Vikram Samvat ${report.panchang.vikramSamvat}`}
      />

      <div className="rounded-2xl border-2 border-[#C8963E] bg-white p-5 space-y-4">
        <div className="flex items-center justify-between border-b border-[#E5D8C0] pb-3">
          <div>
            <h4 className="font-serif text-lg font-bold text-[#8B1D24]">
              {hi ? "पञ्चाङ्ग के पाँच अंग (तिथि, वार, नक्षत्र, योग, करण)" : "Five Sacred Limbs of Birth Panchang"}
            </h4>
            <p className="text-xs text-[#5C3A21] mt-0.5 font-mono">
              MC Midheaven: {report.chalit.mcDms} · Ishtakaal: {report.panchang.ishtakaal.ghati} Ghati {report.panchang.ishtakaal.pal} Pal {report.panchang.ishtakaal.vipal} Vipal
            </p>
          </div>
          <span className="rounded-full bg-[#FEF3C7] border border-[#C8963E] px-3 py-1 text-xs font-bold text-[#85560F]">
            Shaka {report.panchang.shakaSamvat}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-3 text-sm">
          {[
            [hi ? "वार (सप्ताह का दिन)" : "Vara (Vedic Weekday)", `${report.panchang.weekdayEn} (${report.panchang.weekdayHi})`, "#FFFBEB"],
            [hi ? "पक्ष एवं तिथि" : "Paksha & Tithi", `${report.panchang.pakshaEn} ${report.panchang.tithiNameEn} (#${report.panchang.tithiNumber})`, "#FFF1F2"],
            [hi ? "जन्म नक्षत्र" : "Birth Nakshatra & Pada", `${report.avakahada.nakshatraEn} · Pada ${report.avakahada.pada} (${report.avakahada.nakshatraHi})`, "#ECFDF5"],
            [hi ? "नित्य योग" : "Nitya Yoga", `${report.panchang.yogaNameEn} (${report.panchang.yogaNameHi})`, "#EFF6FF"],
            [hi ? "करण" : "Karana", `${report.panchang.karanaNameEn} (${report.panchang.karanaNameHi})`, "#F5F3FF"],
            [hi ? "हिन्दू मास (अमांत / पूर्णिमांत)" : "Lunar Months", `Amanta: ${report.panchang.masaAmantaEn} · Purnimanta: ${report.panchang.masaPurnimantaEn}`, "#FAF6EF"],
            [hi ? "स्थानीय सूर्योदय व सूर्यास्त" : "Local Sunrise & Sunset", `Sunrise ${report.panchang.sunrise} · Sunset ${report.panchang.sunset}`, "#FFF7ED"],
            [hi ? "साढ़ेसाती स्थिति" : "Shani Sade Sati at Reference", hi ? report.sadeSati.currentStatusHi : report.sadeSati.currentStatusEn, "#FEF2F2"],
          ].map(([k, v, bg]) => (
            <div key={String(k)} style={{ backgroundColor: bg }} className="rounded-xl border border-[#E5D8C0] p-3.5 space-y-1">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#8B1D24]">{k}</div>
              <div className="text-[13.5px] font-bold text-[#2D0812]">{v}</div>
            </div>
          ))}
        </div>
      </div>

      <ShubhVivahBannerOrnament />

      <div className="rounded-2xl border border-[#C8963E]/65 bg-[#FAF6EF] p-4 space-y-2 text-xs text-[#2D0812] leading-relaxed">
        <strong className="font-serif text-sm text-[#8B1D24]">Understanding Your Panchang &amp; Naming Syllables</strong>
        <p>
          In classical Sanatana Jyotish, the five Panchang limbs shape vitality (Vara), relationship sensitivity (Tithi),
          subconscious temperament (Nakshatra), karmic flow (Yoga), and practical execution (Karana). Traditional name
          syllables (<strong className="uppercase">{report.avakahada.syllables.join(" · ")}</strong>) harmonize vocal
          resonance with the native&apos;s Moon Nakshatra Pada {report.avakahada.pada}.
        </p>
      </div>
    </div>
  );

  // Page 4: Chapter 03 — Dedicated Lagna Chart (D1 North & South) Full Spotlight Page
  const ch03 = (
    <div className="space-y-4">
      <ChapterBanner
        num="03"
        titleEn="Janam Lagna Chart (D1) — North Indian & South Indian Styles"
        titleHi="लग्न कुंडली (D1) — उत्तर व दक्षिण भारतीय संपूर्ण चक्र"
        lang={lang}
        subtitle={`${report.lagnaSignEn} Ascendant · ${report.lagnaDms}`}
      />

      <div className="grid grid-cols-2 gap-4">
        <div className="rounded-2xl border-2 border-[#C8963E] bg-[#FFFDF9] p-4 text-center space-y-2">
          <div className="font-serif text-base font-bold text-[#8B1D24]">
            {hi ? "उत्तर भारतीय लग्न चक्र (D1)" : "North Indian Lagna Diamond (D1)"}
          </div>
          <p className="text-xs font-medium text-[#5C3A21]">Houses Fixed · Sign {report.lagnaSignIndex + 1} ({report.lagnaSignEn}) in House 1</p>
          <VedicNorthChartSvg
            title="Lagna D1 North"
            lagnaIndex={report.lagnaSignIndex}
            planets={report.planets}
            highlightMars={report.manglik.isManglik}
            lang={lang}
            className="w-full max-w-[300px] mx-auto aspect-square"
          />
        </div>

        <div className="rounded-2xl border-2 border-[#C8963E] bg-[#FFFDF9] p-4 text-center space-y-2">
          <div className="font-serif text-base font-bold text-[#0F6B5C]">
            {hi ? "दक्षिण भारतीय लग्न चक्र (D1)" : "South Indian Lagna Square (D1)"}
          </div>
          <p className="text-xs font-medium text-[#5C3A21]">Signs Fixed · Kendra (H1, H4, H7, H10) Highlighted</p>
          <VedicSouthChartSvg
            title="Lagna D1 South"
            centerTitle="Lagna D1"
            centerSubtitle={report.dob}
            lagnaIndex={report.lagnaSignIndex}
            planets={report.planets}
            highlightMars={report.manglik.isManglik}
            lang={lang}
            className="w-full max-w-[300px] mx-auto aspect-square"
          />
        </div>
      </div>

      <div className="rounded-2xl border border-[#C8963E]/65 bg-[#FAF6EF] p-4 space-y-2.5">
        <div className="font-serif text-sm font-bold text-[#8B1D24]">
          House-by-House D1 Graha Placement Summary
        </div>
        <div className="grid grid-cols-4 gap-2 text-xs">
          {report.planets.map((p) => {
            const col = getPlanetColor(p.key);
            return (
              <div
                key={p.key}
                style={{ backgroundColor: col.bg, borderColor: col.border }}
                className="rounded-xl border px-3 py-2 flex items-center justify-between"
              >
                <span className="inline-flex items-center gap-1.5 font-bold" style={{ color: col.ink }}>
                  <PlanetGlyphIcon planetKey={p.key} size={14} />
                  {p.nameEn}
                </span>
                <span className="font-bold text-[#2D0812]">H{p.house}</span>
              </div>
            );
          })}
        </div>
      </div>

      <PlanetColorLegendStrip report={report} lang={lang} />
    </div>
  );

  // Page 5: Chapter 04 — Dedicated Chandra Chart (Moon Kundli) Page
  const ch04 = (
    <div className="space-y-4">
      <ChapterBanner
        num="04"
        titleEn="Chandra Kundli (Moon Chart) — Emotional & Transit Baseline"
        titleHi="चंद्र कुंडली — मानसिक व गोचर आधार चक्र"
        lang={lang}
        subtitle={`Moon Rashi: ${report.avakahada.rashiEn} (${report.avakahada.nakshatraEn})`}
      />

      <div className="rounded-2xl border-2 border-[#0F6B5C]/45 bg-[#F0FDF9] p-6 grid grid-cols-12 gap-5 items-center">
        <div className="col-span-6 text-center">
          <VedicNorthChartSvg
            title="Chandra Kundli North"
            lagnaIndex={report.avakahada.rashiIndex}
            planets={report.planets.map((p) => ({
              ...p,
              house: ((p.signIndex - report.avakahada.rashiIndex + 12) % 12) + 1,
            }))}
            showAsc={false}
            lang={lang}
            className="w-full max-w-[330px] mx-auto aspect-square"
          />
        </div>
        <div className="col-span-6 space-y-3">
          <h4 className="font-serif text-xl font-bold text-[#0F6B5C]">
            {hi ? "चंद्र कुंडली महत्व" : "Significance of Chandra Kundli"}
          </h4>
          <p className="text-[13px] text-[#2D0812] leading-relaxed">
            In Vedic Parashari astrology, the Moon chart acts as the mirror of daily emotions, mental peace,
            social warmth, and the reference point for all <strong>Ashtakoot Gunas</strong> &amp; <strong>Gochar planetary transits</strong>.
          </p>
          <div className="space-y-2 text-xs">
            <div className="rounded-xl bg-white border border-[#93C5FD] p-3">
              <strong className="text-[#1D4ED8]">Birth Rashi &amp; Lord:</strong>{" "}
              {report.avakahada.rashiEn} ruled by {report.avakahada.rashiLordEn}
            </div>
            <div className="rounded-xl bg-white border border-[#6EE7B7] p-3">
              <strong className="text-[#047857]">Janam Nakshatra &amp; Pada:</strong>{" "}
              {report.avakahada.nakshatraEn} · Pada {report.avakahada.pada} (Lord: {report.avakahada.nakshatraLord})
            </div>
            <div className="rounded-xl bg-white border border-[#FCD34D] p-3">
              <strong className="text-[#92400E]">Temperament Trio:</strong>{" "}
              {report.avakahada.ganaEn} Gana · {report.avakahada.nadiEn} Nadi · {report.avakahada.yoniEn} Yoni
            </div>
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-[#C8963E]/65 bg-white p-4 grid grid-cols-2 gap-4 items-center">
        <div className="space-y-1.5 text-xs text-[#2D0812] leading-relaxed">
          <strong className="font-serif text-sm text-[#8B1D24]">South Indian Moon Rashi View</strong>
          <p className="text-[#5C3A21]">
            Shows fixed zodiac signs with Moon placed as the mental ascendant anchor. Notice Trikona houses (5th &amp; 9th from Moon) glow emerald for intuitive harmony.
          </p>
        </div>
        <VedicSouthChartSvg
          title="Chandra South View"
          centerTitle="Chandra"
          centerSubtitle={report.avakahada.rashiEn}
          lagnaIndex={report.avakahada.rashiIndex}
          planets={report.planets.map((p) => ({
            ...p,
            house: ((p.signIndex - report.avakahada.rashiIndex + 12) % 12) + 1,
          }))}
          showAsc={false}
          lang={lang}
          className="w-full max-w-[240px] mx-auto aspect-square"
        />
      </div>
    </div>
  );

  // Page 6: Chapter 05 — Dedicated Navamsa Chart (D9 Marriage & Spouse Strength) Page
  const ch05 = (
    <div className="space-y-4">
      <ChapterBanner
        num="05"
        titleEn="Navamsa Kundli (D9) — Marriage, Partner Nature & Inner Dharma"
        titleHi="नवांश कुंडली (D9) — विवाह, जीवनसाथी एवं भाग्य बल"
        lang={lang}
        subtitle={d9 ? `D9 Lagna: ${RASHIS[d9.lagnaSignIndex]!.en}` : "Divisional D9"}
      />

      {d9 && (
        <>
          <div className="rounded-2xl border-2 border-[#9E1B32]/45 bg-[#FFF5F7] p-6 grid grid-cols-12 gap-5 items-center">
            <div className="col-span-6 text-center">
              <VedicNorthChartSvg
                title="Navamsa D9 North"
                lagnaIndex={d9.lagnaSignIndex}
                planets={report.planets.map((p, idx) => {
                  const s = d9.planetSignIndices[idx]!;
                  return { ...p, signIndex: s, house: ((s - d9.lagnaSignIndex + 12) % 12) + 1 };
                })}
                lang={lang}
                className="w-full max-w-[330px] mx-auto aspect-square"
              />
            </div>
            <div className="col-span-6 space-y-3">
              <h4 className="font-serif text-xl font-bold text-[#9E1B32]">
                {hi ? "नवांश (D9) फलित महत्व" : "Why Navamsa (D9) Governs Marriage"}
              </h4>
              <p className="text-[13px] text-[#2D0812] leading-relaxed">
                Navamsa divides each Rashi into 9 fine parts (3°20&prime; each) to reveal the fruit of marital commitment,
                spouse qualities, spiritual depth, and long-term fortune in the second half of life.
              </p>
              <div className="grid grid-cols-1 gap-2 text-xs">
                <div className="rounded-xl bg-white border border-[#F9A8D4] p-3">
                  <strong className="text-[#9D174D]">Vargottama Planets (Same Rashi in D1 &amp; D9):</strong>{" "}
                  {report.planets
                    .filter((p, idx) => p.signIndex === d9.planetSignIndices[idx])
                    .map((p) => p.nameEn)
                    .join(", ") || "Balanced placement across divisional rashis"}
                </div>
                <div className="rounded-xl bg-white border border-[#C8963E]/60 p-3">
                  <strong className="text-[#85560F]">D9 Lagna Sign:</strong>{" "}
                  {hi ? RASHIS[d9.lagnaSignIndex]!.hi : RASHIS[d9.lagnaSignIndex]!.en}
                </div>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-[#C8963E]/65 bg-white p-4 grid grid-cols-2 gap-4 items-center">
            <VedicSouthChartSvg
              title="Navamsa D9 South"
              centerTitle="Navamsa D9"
              centerSubtitle={RASHIS[d9.lagnaSignIndex]!.en}
              lagnaIndex={d9.lagnaSignIndex}
              planets={report.planets.map((p, idx) => {
                const s = d9.planetSignIndices[idx]!;
                return { ...p, signIndex: s, house: ((s - d9.lagnaSignIndex + 12) % 12) + 1 };
              })}
              lang={lang}
              className="w-full max-w-[240px] mx-auto aspect-square"
            />
            <div className="space-y-2 text-xs">
              <strong className="font-serif text-sm text-[#8B1D24]">Navamsa Planetary Placement List</strong>
              <div className="grid grid-cols-3 gap-1.5">
                {report.planets.map((p, idx) => {
                  const sIdx = d9.planetSignIndices[idx]!;
                  const col = getPlanetColor(p.key);
                  return (
                    <div key={p.key} style={{ backgroundColor: col.bg, borderColor: col.border }} className="rounded-lg border px-2 py-1">
                      <span className="font-bold" style={{ color: col.ink }}>{p.shortEn}:</span>{" "}
                      <span className="font-mono">{RASHIS[sIdx]!.en.slice(0, 3)}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );

  // Page 7: Chapter 06 — Graha Spashta (9-Planet Sidereal Ephemeris)
  const ch06 = (
    <div className="space-y-4">
      <ChapterBanner
        num="06"
        titleEn="Graha Spashta — Complete 9-Planet Sidereal Ephemeris"
        titleHi="नवग्रह स्पष्ट — राशि, अंश, नक्षत्र, पद एवं बलाबल सारिणी"
        lang={lang}
        subtitle={`${ayanamsa === "raman" ? "B.V. Raman" : "N.C. Lahiri"} · ${report.ayanamsaDms}`}
      />

      <PlanetaryTable
        caption={`${report.name} Sidereal Planetary Table`}
        planets={report.planets}
        lagnaSignEn={report.lagnaSignEn}
        lagnaSignHi={report.lagnaSignHi}
        lagnaDms={report.lagnaDms}
        lang={lang}
      />

      <div className="rounded-2xl border border-[#C8963E]/65 bg-[#FAF6EF] p-4 space-y-2.5 text-xs text-[#2D0812]">
        <h4 className="font-serif text-sm font-bold text-[#8B1D24]">Planetary Dignity &amp; Status Indicators</h4>
        <div className="grid grid-cols-3 gap-3 leading-relaxed">
          <div className="rounded-xl bg-white border border-emerald-200 p-3">
            <strong className="text-emerald-900">Exalted / Own Sign:</strong> Radiates peak natural benevolence and strong supportive karaka results.
          </div>
          <div className="rounded-xl bg-white border border-amber-200 p-3">
            <strong className="text-amber-900">(R) Retrograde / (C) Combust:</strong> Deep inward karma or Sun-closeness modifying delivery timing.
          </div>
          <div className="rounded-xl bg-white border border-[#C8963E]/50 p-3">
            <strong className="text-[#8B1D24]">Chalit Shift:</strong> Planet sits in an adjacent cusp house for Sripati / Equal midheaven strength.
          </div>
        </div>
      </div>
    </div>
  );

  // Page 8: Chapter 07 — 12 Bhav Chalit House Midpoints & Planetary Angular Aspects
  const ch07 = (
    <div className="space-y-4">
      <ChapterBanner
        num="07"
        titleEn="Bhav Chalit (12 House Cusps) & Western Angular Aspects"
        titleHi="भाव चलित द्वादश मध्य बिंदु एवं कोणीय ग्रह दृष्टि"
        lang={lang}
      />

      <div className="rounded-2xl border border-[#C8963E]/70 bg-white p-4 space-y-3">
        <div className="flex items-center justify-between border-b border-[#E5D8C0] pb-2">
          <h4 className="font-serif text-base font-bold text-[#8B1D24]">12 Bhav Chalit House Midpoints ({report.chalit.system})</h4>
          <span className="font-mono text-xs text-[#5C3A21]">MC Midheaven: {report.chalit.mcDms}</span>
        </div>
        <div className="grid grid-cols-3 gap-2.5 text-xs">
          {report.chalit.cusps.map((c) => (
            <div key={c.house} className="rounded-xl bg-[#FAF6EF] border border-[#E5D8C0] px-3 py-2 flex items-center justify-between gap-2">
              <span className="font-bold text-[#8B1D24] shrink-0">H{c.house}</span>
              <span className="font-mono font-semibold text-[#2D0812] tabular-nums truncate">
                {c.midDms}
              </span>
            </div>
          ))}
        </div>
        <p className="text-xs font-medium text-[#5C3A21] pt-1">
          <strong>Shifted Planets:</strong>{" "}
          {report.chalit.shiftedPlanets.length > 0
            ? report.chalit.shiftedPlanets.map((sp) => `${sp.nameEn}: D1 H${sp.rashiHouse} → Chalit H${sp.chalitHouse}`).join(" · ")
            : "All 9 planets remain in their D1 Rashi houses without cusp boundary shift."}
        </p>
      </div>

      <div className="rounded-2xl border border-[#C8963E]/70 bg-white p-4 space-y-3">
        <h4 className="font-serif text-base font-bold text-[#8B1D24] border-b border-[#E5D8C0] pb-2">
          Planetary Geometry &amp; Exact Orbs (0° / 60° / 90° / 120° / 180°)
        </h4>
        <div className="grid grid-cols-2 gap-2.5 text-xs">
          {report.westernAspects.slice(0, 10).map((a, idx) => (
            <div key={idx} className="rounded-xl bg-[#FAF6EF] border border-[#E5D8C0] p-3 space-y-1">
              <div className="flex items-center justify-between">
                <span className="font-bold text-[#2D0812]">
                  {a.planet1} {a.symbol} {a.planet2} · {a.nameEn}
                </span>
                <span className="font-mono text-[#85560F] font-semibold">{a.orbText}</span>
              </div>
              <p className="text-[11px] text-[#5C3A21] leading-snug">{hi ? a.noteHi : a.noteEn}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );

  // Pages 9, 10, 11: Divided Shodashvarga Divisional Kundlis (2 Per Spacious Page instead of 6 on 1!)
  const ch08 = renderVargaPage(
    "08",
    "Divisional Charts Part I: Hora (D2 Wealth) & Drekkana (D3 Courage)",
    "षोडशवर्ग भाग १: होरा (D2 धन) एवं द्रेष्काण (D3 पराक्रम)",
    report,
    [
      {
        code: "D2",
        focusEn: "Hora reveals wealth accumulation capacity, liquidity balance, and whether prosperity flows smoothly through self-effort or family heritage.",
        focusHi: "होरा कुंडली धन संचय, आर्थिक संतुलन व समृद्धि के स्रोत दर्शाती है।",
        tint: "#FFFDF5",
      },
      {
        code: "D3",
        focusEn: "Drekkana governs willpower, courage under pressure, sibling camaraderie, and execution drive.",
        focusHi: "द्रेष्काण साहस, भाई-बहन संबंध व कार्य निष्पादन क्षमता को दर्शाता है।",
        tint: "#F5FBF9",
      },
    ],
    lang
  );

  const ch09 = renderVargaPage(
    "09",
    "Divisional Charts Part II: Chaturthamsa (D4 Home) & Saptamsa (D7 Progeny)",
    "षोडशवर्ग भाग २: चतुर्थांश (D4 सुख-संपत्ति) एवं सप्तांश (D7 संतान)",
    report,
    [
      {
        code: "D4",
        focusEn: "Chaturthamsa reflects residential real estate, domestic serenity, vehicle comforts, and ancestral property inheritance.",
        focusHi: "चतुर्थांश गृह-संपत्ति, भूमि सुख व घरेलू शांति का प्रतीक है।",
        tint: "#F8FAFF",
      },
      {
        code: "D7",
        focusEn: "Saptamsa examines progeny blessings, creative continuity, and warmth with younger family generations.",
        focusHi: "सप्तांश संतान सुख, रचनात्मकता व पारिवारिक वंश वृद्धि को दर्शाता है।",
        tint: "#FFF7FA",
      },
    ],
    lang
  );

  const ch10 = renderVargaPage(
    "10",
    "Divisional Charts Part III: Dasamsa (D10 Career) & Dwadasamsa (D12 Parents)",
    "षोडशवर्ग भाग ३: दशमांश (D10 कर्म) एवं द्वादशांश (D12 माता-पिता)",
    report,
    [
      {
        code: "D10",
        focusEn: "Dasamsa maps professional vocation, public stature, leadership promotions, and career authority.",
        focusHi: "दशमांश कार्यक्षेत्र, पदोन्नति व सामाजिक प्रतिष्ठा को स्पष्ट करता है।",
        tint: "#FFFDF5",
      },
      {
        code: "D12",
        focusEn: "Dwadasamsa honors parental longevity, family lineage values, and ancestral traditions passed forward.",
        focusHi: "द्वादशांश माता-पिता, कुल परंपरा एवं पैतृक संस्कारों को दर्शाता है।",
        tint: "#F8F6FF",
      },
    ],
    lang
  );

  // Page 12: Chapter 11 — Complete D1–D60 Shodashvarga Planetary Matrix
  const ch11 = (
    <div className="space-y-4">
      <ChapterBanner
        num="11"
        titleEn="Complete D1–D60 Shodashvarga Planetary Sign Matrix"
        titleHi="संपूर्ण D1–D60 षोडशवर्ग ग्रह राशि सारिणी"
        lang={lang}
      />

      <div className="rounded-2xl border-2 border-[#C8963E]/70 bg-white overflow-hidden">
        <table className="w-full border-collapse text-xs text-left">
          <thead>
            <tr className="bg-[#FAF6EF] border-b-2 border-[#C8963E] text-[#2D0812]">
              <th className="px-3 py-2.5 font-bold">Varga</th>
              <th className="px-3 py-2.5 font-bold">Lagna</th>
              {report.planets.map((p) => (
                <th key={p.key} className="px-2 py-2.5 font-bold text-center" style={{ color: getPlanetColor(p.key).ink }}>
                  {p.shortEn}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E5D8C0]">
            {report.vargas.map((v) => (
              <tr key={v.code}>
                <th scope="row" className="px-3 py-2 font-bold text-[#8B1D24]">
                  {v.code} · {v.nameEn.split(" ")[0]}
                </th>
                <td className="px-3 py-2 font-bold text-[#2D0812]">{RASHIS[v.lagnaSignIndex]!.en.slice(0, 3)}</td>
                {v.planetSignIndices.map((sIdx, i) => (
                  <td key={i} className="px-2 py-2 text-center text-[#5C3A21] font-mono">
                    {RASHIS[sIdx]!.en.slice(0, 3)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <PlanetColorLegendStrip report={report} lang={lang} />
    </div>
  );

  // Page 13: Chapter 12 — Sudarshan Chakra Triple Wheel Mandala
  const ch12 = (
    <div className="space-y-4">
      <ChapterBanner
        num="12"
        titleEn="Sudarshan Chakra — Lagna, Chandra & Surya Triple-Ring Mandala"
        titleHi="सुदर्शन चक्र — लग्न, चंद्र एवं सूर्य त्रिचक्र मंडल"
        lang={lang}
      />
      <div className="rounded-2xl border-2 border-[#C8963E]/70 bg-white p-5">
        <SudarshanChakraSvg report={report.sudarshan} timeUnknown={report.timeUnknown} lang={lang} />
      </div>
    </div>
  );

  // Page 14: Chapter 13 — Sudarshan 12-Sector House Table
  const ch13 = (
    <div className="space-y-4">
      <ChapterBanner
        num="13"
        titleEn="Sudarshan 12-House Triple Perspective Breakdown (H1–H12)"
        titleHi="सुदर्शन द्वादश भाव त्रि-दृष्टि तालिका (H1–H12)"
        lang={lang}
      />
      <div className="rounded-2xl border-2 border-[#C8963E]/70 bg-white overflow-hidden">
        <table className="w-full border-collapse text-xs text-left">
          <thead>
            <tr className="bg-[#FAF6EF] border-b-2 border-[#C8963E] text-[#2D0812]">
              <th className="px-3 py-2.5 font-bold">House &amp; Domain</th>
              <th className="px-3 py-2.5 font-bold text-[#92400E]">1. From Lagna</th>
              <th className="px-3 py-2.5 font-bold text-[#0F766E]">2. From Moon</th>
              <th className="px-3 py-2.5 font-bold text-[#8B1D24]">3. From Sun</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E5D8C0]">
            {report.sudarshan.sectors.map((sec) => (
              <tr key={sec.houseNumber}>
                <th scope="row" className="px-3 py-2 font-bold text-[#2D0812]">
                  H{sec.houseNumber} · {hi ? sec.houseThemeHi : sec.houseThemeEn}
                </th>
                <td className="px-3 py-2 text-[#5C3A21]">
                  <strong>{sec.lagna.signShortEn}:</strong>{" "}
                  {sec.lagna.planets.length > 0 ? sec.lagna.planets.map((p) => p.shortEn).join(" ") : "—"}
                </td>
                <td className="px-3 py-2 text-[#5C3A21]">
                  <strong>{sec.moon.signShortEn}:</strong>{" "}
                  {sec.moon.planets.length > 0 ? sec.moon.planets.map((p) => p.shortEn).join(" ") : "—"}
                </td>
                <td className="px-3 py-2 text-[#5C3A21]">
                  <strong>{sec.sun.signShortEn}:</strong>{" "}
                  {sec.sun.planets.length > 0 ? sec.sun.planets.map((p) => p.shortEn).join(" ") : "—"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );

  // Page 15: Chapter 14 — Sarvashtakavarga & Graha Maitri
  const ch14 = (
    <div className="space-y-4">
      <ChapterBanner
        num="14"
        titleEn="Sarvashtakavarga (337 Bindus) & Compound Graha Maitri"
        titleHi="सर्वाष्टकवर्ग (337 बिंदु) एवं पंचधा ग्रह मैत्री"
        lang={lang}
        subtitle={`Total Bindus: ${report.ashtakavarga.grandTotal}`}
      />

      <div className="rounded-2xl border-2 border-[#C8963E]/70 bg-white overflow-hidden">
        <table className="w-full border-collapse text-[11px] text-center">
          <thead>
            <tr className="bg-[#FAF6EF] border-b border-[#C8963E] text-[#2D0812]">
              <th className="px-3 py-2 text-left font-bold">Planet / Sign</th>
              {RASHIS.map((r) => (
                <th key={r.index} className="px-1.5 py-2 font-bold">{r.en.slice(0, 3)}</th>
              ))}
              <th className="px-2.5 py-2 font-bold text-[#8B1D24]">Sum</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E5D8C0]">
            {report.ashtakavarga.bav.map((row) => (
              <tr key={row.planet}>
                <th scope="row" className="px-3 py-1.5 text-left font-bold" style={{ color: getPlanetColor(row.planet).ink }}>
                  {row.planet}
                </th>
                {row.points.map((pt, i) => (
                  <td
                    key={i}
                    className={`px-1.5 py-1.5 tabular-nums ${
                      pt >= 5 ? "bg-emerald-50 font-bold text-emerald-900" : pt <= 2 ? "bg-rose-50/70 text-rose-900" : "text-[#5C3A21]"
                    }`}
                  >
                    {pt}
                  </td>
                ))}
                <td className="px-2.5 py-1.5 font-bold text-[#2D0812]">{row.total}</td>
              </tr>
            ))}
            <tr className="bg-[#FAF6EF] font-bold border-t-2 border-[#C8963E]">
              <th scope="row" className="px-3 py-2 text-left text-[#8B1D24]">SAV Total</th>
              {report.ashtakavarga.savTotals.map((s, i) => (
                <td key={i} className={`px-1.5 py-2 tabular-nums ${s >= 30 ? "bg-emerald-100 text-emerald-950" : s < 25 ? "bg-rose-100 text-rose-950" : ""}`}>
                  {s}
                </td>
              ))}
              <td className="px-2.5 py-2 text-[#8B1D24]">{report.ashtakavarga.grandTotal}</td>
            </tr>
          </tbody>
        </table>
      </div>

      <div className="rounded-2xl border-2 border-[#C8963E]/70 bg-white p-4 space-y-2.5">
        <h4 className="font-serif text-base font-bold text-[#8B1D24]">Panchadha Graha Maitri Matrix</h4>
        <table className="w-full border-collapse text-[11px] text-center">
          <thead>
            <tr className="bg-[#FAF6EF] border-b border-[#E5D8C0] text-[#2D0812]">
              <th className="px-2.5 py-1.5 text-left font-bold">From ↓ / To →</th>
              {report.grahaMaitri.planets.map((p) => (
                <th key={p} className="px-1.5 py-1.5 font-bold" style={{ color: getPlanetColor(p).ink }}>{p}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E5D8C0]">
            {report.grahaMaitri.compoundMatrix.map((row) => (
              <tr key={row.planet}>
                <th scope="row" className="px-2.5 py-1.5 text-left font-bold" style={{ color: getPlanetColor(row.planet).ink }}>
                  {row.planet}
                </th>
                {row.relations.map((rel, i) => (
                  <td
                    key={i}
                    className={`px-1.5 py-1.5 font-semibold border border-white ${
                      rel.includes("Best") || rel.includes("Friend")
                        ? "bg-emerald-50 text-emerald-900"
                        : rel.includes("Enemy")
                        ? "bg-rose-50 text-rose-900"
                        : "bg-[#FAF6EF] text-[#5C3A21]"
                    }`}
                  >
                    {rel}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );

  // Page 16: Chapter 15 — Vimshottari Mahadasha 120-Yr Cycle (Large Cards)
  const currentMd = report.vimshottari.periods.find((m) => m.isCurrent) ?? report.vimshottari.periods[0]!;
  const ch15 = (
    <div className="space-y-4">
      <ChapterBanner
        num="15"
        titleEn="Vimshottari Mahadasha 120-Year Progression & Current Antardasha"
        titleHi="विंशोत्तरी महादशा एवं वर्तमान अंतर्दशा समय सारिणी"
        lang={lang}
        subtitle={`Birth Balance: ${report.vimshottari.balanceLord} ${report.vimshottari.balanceYears}y ${report.vimshottari.balanceMonths}m ${report.vimshottari.balanceDays}d`}
      />

      <div className="rounded-2xl border-2 border-[#8B1D24] bg-[#FFFBEB] p-4 space-y-2.5">
        <div className="flex items-center justify-between">
          <h4 className="font-serif text-base font-bold text-[#8B1D24]">
            Active Planetary Period: {currentMd.lord} Mahadasha ({currentMd.years} Years)
          </h4>
          <span className="font-mono text-xs font-bold text-[#2D0812]">
            {currentMd.startDate} – {currentMd.endDate}
          </span>
        </div>
        <div className="grid grid-cols-3 gap-2 text-xs">
          {currentMd.antardashas.map((ad) => (
            <div
              key={ad.lord}
              className={`rounded-xl border px-3 py-2 flex items-center justify-between ${
                ad.isCurrent ? "bg-[#8B1D24] text-[#FDE68A] border-[#8B1D24] font-bold" : "bg-white border-[#E5D8C0] text-[#2D0812]"
              }`}
            >
              <span>{currentMd.lord.slice(0, 3)} / {ad.lord.slice(0, 3)}</span>
              <span className="font-mono text-[11px]">{ad.startDate.slice(0, 7)}–{ad.endDate.slice(0, 7)}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-3 gap-3 text-xs">
        {report.vimshottari.periods.map((md) => {
          const pCol = getPlanetColor(md.lord);
          return (
            <div
              key={md.lord}
              style={{ backgroundColor: md.isCurrent ? "#FFFBEB" : "#FFFFFF", borderColor: md.isCurrent ? "#8B1D24" : pCol.border }}
              className="rounded-xl border-2 p-3 space-y-1.5"
            >
              <div className="flex items-center justify-between">
                <span className="font-serif text-sm font-bold inline-flex items-center gap-1.5" style={{ color: pCol.ink }}>
                  <PlanetGlyphIcon planetKey={md.lord} size={15} />
                  {md.lord} ({md.years}y)
                </span>
                {md.isCurrent && <span className="text-[10px] font-bold uppercase text-[#8B1D24]">★ Active</span>}
              </div>
              <div className="font-mono text-[11px] font-semibold text-[#5C3A21]">
                {md.startDate} – {md.endDate}
              </div>
              <div className="text-[10.5px] text-[#423035] leading-snug">
                Sub-lords: {md.antardashas.map((a) => a.lord.slice(0, 2)).join(" → ")}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );

  // Page 17: Chapter 16 — Yogini Dasha (36 Yrs) & Jaimini Chara Dasha
  const ch16 = (
    <div className="space-y-4">
      <ChapterBanner
        num="16"
        titleEn="Yogini Dasha (36-Year Cycle) & Jaimini Chara Dasha"
        titleHi="योगिनी दशा (36 वर्ष) एवं जैमिनी चर दशा"
        lang={lang}
        subtitle={`Balance Yogini: ${report.yogini.balanceYogini}`}
      />

      <div className="grid grid-cols-2 gap-4 text-xs">
        <div className="rounded-2xl border-2 border-[#C8963E]/70 bg-white p-4 space-y-2.5">
          <h4 className="font-serif text-base font-bold text-[#8B1D24] border-b border-[#E5D8C0] pb-1.5">
            8 Yogini Mahadashas
          </h4>
          {report.yogini.periods.slice(0, 8).map((y, idx) => (
            <div
              key={`${y.yogini}-${idx}`}
              className={`rounded-xl border px-3 py-2 flex items-center justify-between ${
                y.isCurrent ? "bg-[#FFFBEB] border-[#8B1D24] font-bold" : "bg-[#FAF6EF] border-[#E5D8C0]"
              }`}
            >
              <span className="text-[#2D0812]">{y.yogini} ({y.lord} · {y.years}y)</span>
              <span className="font-mono text-[#5C3A21]">{y.startDate} – {y.endDate}</span>
            </div>
          ))}
        </div>

        <div className="rounded-2xl border-2 border-[#C8963E]/70 bg-white p-4 space-y-2">
          <h4 className="font-serif text-base font-bold text-[#0F6B5C] border-b border-[#E5D8C0] pb-1.5">
            Jaimini Chara Dasha (12 Signs)
          </h4>
          {report.charaDasha.periods.map((c, idx) => (
            <div
              key={`${c.signEn}-${idx}`}
              className={`rounded-lg border px-3 py-1.5 flex items-center justify-between ${
                c.isCurrent ? "bg-[#0F6B5C] text-white border-[#0F6B5C] font-bold" : "bg-[#F0FDF9] border-[#A7F3D0] text-[#2D0812]"
              }`}
            >
              <span>{hi ? c.signHi : c.signEn} ({c.lord} · {c.years}y)</span>
              <span className="font-mono">{c.startDate} – {c.endDate}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );

  // Page 18: Chapter 17 — Kuja / Manglik Radar & Classical Yogas
  const ch17 = (
    <div className="space-y-4">
      <ChapterBanner
        num="17"
        titleEn="Kuja (Manglik) Dosha Radar & Classical Parashari Yogas"
        titleHi="मंगल / कुज दोष चक्र एवं शास्त्रीय राजयोग"
        lang={lang}
      />

      <div className="rounded-2xl border-2 border-[#C8963E] bg-[#FAF6EF] p-4 flex items-center gap-5">
        <ManglikHouseWheel marsHouseLagna={report.manglik.marsHouseLagna} isManglik={report.manglik.isManglik} />
        <div className="space-y-2 text-xs flex-1">
          <h4 className="font-serif text-lg font-bold text-[#8B1D24]">
            {hi ? report.manglik.labelHi : report.manglik.labelEn}
          </h4>
          <p className="text-[13px] text-[#2D0812] leading-relaxed">
            {hi ? report.manglik.summaryHi : report.manglik.summaryEn}
          </p>
          {(hi ? report.manglik.remediesHi : report.manglik.remediesEn).length > 0 && (
            <p className="rounded-lg bg-white border border-[#E5D8C0] px-3 py-2 text-[#5C3A21]">
              <strong className="text-[#8B1D24]">Remedies: </strong>
              {(hi ? report.manglik.remediesHi : report.manglik.remediesEn).join(" · ")}
            </p>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 text-xs">
        {report.yogas.map((y, idx) => (
          <div
            key={`${y.nameEn}-${idx}`}
            className={`rounded-xl border p-3.5 space-y-1.5 ${
              y.present
                ? y.category === "benefic"
                  ? "border-emerald-300 bg-emerald-50/70"
                  : "border-rose-300 bg-rose-50/70"
                : "border-[#E5D8C0] bg-white opacity-75"
            }`}
          >
            <div className="flex items-center justify-between">
              <strong className="font-serif text-sm text-[#2D0812]">{hi ? y.nameHi : y.nameEn}</strong>
              <span
                className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                  y.present ? "bg-[#8B1D24] text-[#FDE68A]" : "bg-[#FAF6EF] text-[#5C3A21]"
                }`}
              >
                {y.present ? "Active" : "Absent"}
              </span>
            </div>
            <p className="text-[#423035] leading-relaxed">{hi ? y.summaryHi : y.summaryEn}</p>
          </div>
        ))}
      </div>
    </div>
  );

  // Page 19: Chapter 18 — Life Domain Predictions, Gemstone Seal & Spiritual Counsel
  const ch18 = (
    <div className="space-y-4">
      <ChapterBanner
        num="18"
        titleEn="Life Domain Interpretation & Lucky Ratna Counsel"
        titleHi="जीवन क्षेत्र फलित, भाग्य रत्न एवं आध्यात्मिक मार्गदर्शन"
        lang={lang}
      />

      <div className="space-y-3">
        {report.predictions.map((card, idx) => (
          <div key={idx} className="rounded-2xl border border-[#C8963E]/70 bg-white p-4 space-y-1.5">
            <div className="flex items-center justify-between">
              <h4 className="font-serif text-base font-bold text-[#8B1D24]">
                {hi ? card.titleHi : card.titleEn}
              </h4>
              <span className="rounded-full bg-[#FEF3C7] border border-[#FCD34D] px-3 py-0.5 text-[10.5px] font-bold uppercase text-[#92400E]">
                {card.tone}
              </span>
            </div>
            <p className="text-[13px] text-[#2D0812] leading-relaxed">{hi ? card.textHi : card.textEn}</p>
          </div>
        ))}
      </div>

      <div className="rounded-2xl border-2 border-[#C8963E] bg-gradient-to-r from-[#FAF6EF] to-[#FFFDF9] p-4 flex items-center gap-4">
        <RatnaGemstoneGraphic className="w-20 h-20 shrink-0" />
        <div className="grid grid-cols-3 gap-3 flex-1 text-xs">
          <div>
            <div className="font-bold uppercase text-[#8B1D24]">Lucky Ratna</div>
            <div className="font-serif text-base font-bold text-[#2D0812] mt-0.5">{report.avakahada.luckyGemEn}</div>
          </div>
          <div>
            <div className="font-bold uppercase text-[#0F6B5C]">Ishta Devata</div>
            <div className="font-serif text-base font-bold text-[#2D0812] mt-0.5">{report.avakahada.ishtaDevataEn}</div>
          </div>
          <div>
            <div className="font-bold uppercase text-[#92400E]">Syllables</div>
            <div className="font-serif text-base font-bold text-[#2D0812] mt-0.5 uppercase">{report.avakahada.syllables.join(" · ")}</div>
          </div>
        </div>
      </div>
    </div>
  );

  // Page 20: Chapter 19 — Shani Sade Sati & Personal Gochar Transits
  const ch19 = (
    <div className="space-y-4">
      <ChapterBanner
        num="19"
        titleEn="Shani Sade Sati Cycles & Current Personal Gochar Transits"
        titleHi="शनि साढ़ेसाती एवं वर्तमान व्यक्तिगत गोचर फल"
        lang={lang}
        subtitle={`Transit Sky Date: ${report.personalGochar.skyDate}`}
      />

      <div className="rounded-2xl border border-[#C8963E]/70 bg-white overflow-hidden">
        <table className="w-full border-collapse text-xs text-left">
          <thead>
            <tr className="bg-[#FAF6EF] border-b-2 border-[#C8963E] text-[#2D0812]">
              <th className="px-3 py-2.5 font-bold">Planet</th>
              <th className="px-2.5 py-2.5 font-bold">Sky Rashi</th>
              <th className="px-2.5 py-2.5 font-bold">Moon / Lagna</th>
              <th className="px-2.5 py-2.5 font-bold">Verdict</th>
              <th className="px-3 py-2.5 font-bold">Interpretation</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E5D8C0]">
            {report.personalGochar.rows.map((g) => {
              const col = getPlanetColor(g.planetKey);
              return (
                <tr key={g.planetKey}>
                  <th scope="row" className="px-3 py-2 font-bold" style={{ color: col.ink }}>
                    {hi ? g.planetNameHi : g.planetNameEn}
                  </th>
                  <td className="px-2.5 py-2 text-[#2D0812]">{g.signNameEn.split(" ")[0]} ({g.dms})</td>
                  <td className="px-2.5 py-2 font-mono text-[#5C3A21]">M-H{g.fromMoonHouse}{g.fromLagnaHouse ? ` / L-H${g.fromLagnaHouse}` : ""}</td>
                  <td className="px-2.5 py-2 font-bold uppercase">{g.verdict}</td>
                  <td className="px-3 py-2 text-[#423035]">{hi ? g.summaryHi : g.summaryEn}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="grid grid-cols-3 gap-3 text-xs">
        {report.sadeSati.cycles.slice(0, 3).map((cyc) => (
          <div key={cyc.cycleNumber} className={`rounded-xl border p-3 space-y-1.5 ${cyc.isCurrent ? "border-[#8B1D24] bg-[#FFFBEB]" : "border-[#E5D8C0] bg-white"}`}>
            <div className="font-bold text-[#8B1D24]">Cycle {cyc.cycleNumber} {cyc.isCurrent ? "★ Current" : ""}</div>
            <div className="font-mono text-[#5C3A21]">{cyc.startDate} – {cyc.endDate}</div>
            {cyc.phases.map((ph, i) => (
              <div key={i} className={ph.isCurrent ? "font-bold text-[#2D0812]" : "text-[#423035]"}>
                {ph.phaseEn} ({ph.signEn}): {ph.startDate}–{ph.endDate}
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );

  // Page 21: Chapter 20 — 24-Month Vivah Muhurat Calendar & Heritage Closing
  const ch20 = (
    <div className="space-y-4">
      <ChapterBanner
        num="20"
        titleEn="24-Month Shubh Vivah Muhurat Calendar & Studio Blessing"
        titleHi="24-माह शुभ विवाह मुहूर्त एवं आशीर्वाद समापन"
        lang={lang}
        subtitle={`${shubhVivah.length} Auspicious Windows`}
      />

      <div className="rounded-2xl border border-[#C8963E]/70 bg-white overflow-hidden">
        <table className="w-full border-collapse text-xs text-left">
          <thead>
            <tr className="bg-[#FAF6EF] border-b-2 border-[#C8963E] text-[#2D0812]">
              <th className="px-3 py-2 font-bold">Date Window</th>
              <th className="px-2.5 py-2 font-bold">Sun &amp; Guru Sky</th>
              <th className="px-2.5 py-2 font-bold">Notes</th>
              <th className="px-3 py-2 font-bold text-right">Verdict</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E5D8C0]">
            {report.vivahWindows.slice(0, 15).map((w, idx) => (
              <tr key={idx} className={w.verdict === "shubh" ? "bg-emerald-50/50" : ""}>
                <th scope="row" className="px-3 py-1.5 font-mono font-bold text-[#2D0812] whitespace-nowrap">
                  {w.startDate} → {w.endDate}
                </th>
                <td className="px-2.5 py-1.5 text-[#423035]">
                  Sun: {w.sunSignEn.split(" ")[0]} · Jup: {w.jupSignEn.split(" ")[0]}
                </td>
                <td className="px-2.5 py-1.5 text-[#5C3A21]">
                  {w.restrictionsEn.length > 0 ? w.restrictionsEn.join(", ") : "Clear Vedic sky"}
                </td>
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
            {hi
              ? "पं. संतोष कुमार शास्त्री एवं जस्टशादी परिवार की ओर से मंगलकामनाएं"
              : "Personal Matchmaking & Muhurat Advisory — Pt. Santosh Kumar Shastri"}
          </h4>
          <p className="text-xs text-[#423035] leading-relaxed">
            For personalized Ashtakoot verification, Lagnasandhi review, or wedding muhurat dates, visit{" "}
            <strong>justshadi.in/pandit-ji</strong> or our Rohini Sector 15 Heritage Desk (+91-11-41424098).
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
        reportTitle={hi ? "संपूर्ण वैदिक जन्म पत्रिका" : "Complete Vedic Janam Patrika"}
        recipientTitle={report.name}
        subtitle={hi ? "परिवार-केंद्रित शास्त्रीय कुंडली संस्करण" : "Sacred Heritage Horoscope Edition"}
        lang={lang}
      />

      <KundliPrintChapterShell
        reportTitle={hi ? `संपूर्ण जन्म कुंडली — ${report.name}` : `Complete Janam Kundli — ${report.name}`}
        lang={lang}
        ayanamsa={ayanamsa}
        rahuMode={rahuMode}
        chapters={[
          ch01, ch02, ch03, ch04, ch05, ch06, ch07, ch08, ch09, ch10,
          ch11, ch12, ch13, ch14, ch15, ch16, ch17, ch18, ch19, ch20,
        ]}
      />
    </>
  );
}
