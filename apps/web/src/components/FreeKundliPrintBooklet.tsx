"use client";

/**
 * The printed Janam Patrika: 15 A4 sheets in large type, with North Indian charts and a four-page Falādesh.
 * Each sheet is a <PatrikaPage>, so the page count does not depend on the printer.
 */
import React, { useMemo } from "react";
import {
  buildFaladesh,
  HOUSE_THEMES,
  PLANET_NAMES,
  PLANET_REMEDY,
  RASHIS,
  type AyanamsaSystem,
  type FaladeshBlock,
  type FullPersonKundliReport,
  type PlanetKey,
  type RahuNodeMode,
} from "@justshadi/kundli";
import {
  FactGrid,
  Heading,
  Note,
  Passage,
  PatrikaCover,
  PatrikaDocument,
  PatrikaPage,
  PTable,
  RED,
  SAFFRON,
  Stack,
  type PatrikaLang,
} from "./print/Patrika";
import { bodies, PatrikaNorthChart, PatrikaSudarshan } from "./print/PatrikaCharts";
import { date, HINDI, SIGN_SHORT } from "./print/words";
import { getPlanetColor } from "./planetColors";

const TOTAL_PAGES = 15;

interface Props {
  report: FullPersonKundliReport;
  lang?: PatrikaLang;
  ayanamsa?: AyanamsaSystem;
  rahuMode?: RahuNodeMode;
}

export function FreeKundliPrintBooklet({ report, lang = "en", ayanamsa = "lahiri", rahuMode = "true" }: Props) {
  const reading = useMemo(() => buildFaladesh(report), [report]);
  const hi = lang === "hi";
  const t = (en: string, hindi: string) => (hi ? hindi : en);
  /** Names that the calculation gives only in English. */
  const word = (value: string) => (hi ? HINDI[value] ?? value : value);
  const a = report.avakahada;
  const p = report.panchang;
  const unknown = report.timeUnknown;
  const sign = (i: number) => (hi ? RASHIS[i]!.hi : RASHIS[i]!.en.split(" ")[0]!);
  const planetName = (key: PlanetKey) => (hi ? PLANET_NAMES[key].hi : PLANET_NAMES[key].en);
  const dot = (key: PlanetKey) => <span style={{ color: getPlanetColor(key).ink, fontWeight: 800 }}>{planetName(key)}</span>;

  const birthLine = `${date(report.dob)} · ${unknown ? t("Time not known", "समय अज्ञात") : report.time} · ${report.place}`;
  const fitKey = `${lang}|${report.name}|${report.dob}|${report.time}|${report.place}|${ayanamsa}|${rahuMode}|${unknown}|${report.mode}`;

  const coverTitle = t("Janam Patrika", "जन्म पत्रिका");

  // Without birth date and time only the Moon sign and star are known, so planets must not be printed.
  if (report.mode !== "birth") {
    return (
      <PatrikaDocument label={coverTitle}>
        <PatrikaCover
          lang={lang}
          title={t("Rashi and Nakshatra Patrika", "राशि एवं नक्षत्र पत्रिका")}
          name={report.name}
          lines={[`${t("Moon sign", "चंद्र राशि")}: ${hi ? a.rashiHi : a.rashiEn}`, `${t("Nakshatra", "नक्षत्र")}: ${hi ? a.nakshatraHi : a.nakshatraEn} (${a.pada})`]}
        />
        <PatrikaPage lang={lang} page={2} total={2} fitKey={fitKey} title={t("Your Rashi and Nakshatra", "आपकी राशि और नक्षत्र")}>
          <Stack>
            <FactGrid items={avakahadaItems()} />
            {reading.nature.slice(1, 3).map((block) => (
              <Passage key={block.title.en} title={block.title[lang]}>
                {block.text[lang]}
              </Passage>
            ))}
            <Note tone="warn">
              {t(
                "The full 15-page Janam Kundli, with planetary positions, divisional charts, dashas and Falādesh, needs the date, time and place of birth.",
                "ग्रह स्थिति, वर्ग कुंडली, दशा और फलादेश सहित 15 पृष्ठ की पूर्ण जन्म कुंडली के लिए जन्म तिथि, समय और स्थान आवश्यक हैं।",
              )}
            </Note>
          </Stack>
        </PatrikaPage>
      </PatrikaDocument>
    );
  }

  function avakahadaItems(): [string, React.ReactNode][] {
    return [
      [t("Moon sign", "चंद्र राशि"), hi ? a.rashiHi : a.rashiEn],
      [t("Sign lord", "राशि स्वामी"), hi ? a.rashiLordHi : a.rashiLordEn],
      [t("Nakshatra and pada", "नक्षत्र व चरण"), `${hi ? a.nakshatraHi : a.nakshatraEn} (${a.pada})`],
      [t("Nakshatra lord", "नक्षत्र स्वामी"), word(a.nakshatraLord)],
      [t("Varna", "वर्ण"), hi ? a.varnaHi : a.varnaEn],
      [t("Vashya", "वश्य"), hi ? a.vashyaHi : a.vashyaEn],
      [t("Gana", "गण"), word(a.ganaEn)],
      [t("Nadi", "नाड़ी"), word(a.nadiEn)],
      [t("Yoni", "योनि"), word(a.yoniEn)],
      [t("Element", "तत्व"), hi ? a.tatvaHi : a.tatvaEn],
      [t("Paya", "पाया"), hi ? a.payaHi : a.payaEn],
      [t("Rajju", "रज्जु"), hi ? a.rajjuHi : a.rajjuEn],
    ];
  }

  // With no birth time the ascendant is unknown, so charts are drawn from the Moon.
  const asc = unknown ? a.rashiIndex : report.lagnaSignIndex;
  const ascLabel = unknown ? undefined : t("Asc", "लग्न");
  const items = bodies(report.planets, lang);
  const signs = report.planets.map((x) => x.signIndex);
  const moonNote = unknown ? (
    <Note tone="warn">
      {t(
        "Birth time is not known: charts and houses are drawn from the Moon sign, and degrees are for 12:00 noon.",
        "जन्म समय ज्ञात नहीं है: कुंडली व भाव चंद्र राशि से बनाए गए हैं और अंश दोपहर 12 बजे के हैं।",
      )}
    </Note>
  ) : null;

  const varga = (code: string) => report.vargas.find((v) => v.code === code)!;
  const vargaAsc = (code: string) => (unknown ? varga(code).planetSignIndices[1]! : varga(code).lagnaSignIndex);
  const vargaChart = (code: string, width: number) => {
    const v = varga(code);
    const title = `${code} · ${hi ? v.nameHi.replace(/\s*\(D1\)/, "") : v.nameEn}`;
    return (
      <div key={code}>
        <p style={{ textAlign: "center", fontSize: 15.5, fontWeight: 800, color: RED, lineHeight: 1.35 }}>{title}</p>
        <PatrikaNorthChart items={items} signIndexes={v.planetSignIndices} ascendant={vargaAsc(code)} ascLabel={ascLabel} label={title} width={width} />
      </div>
    );
  };

  const lagnaLordKey = (["Mars", "Venus", "Mercury", "Moon", "Sun", "Mercury", "Venus", "Mars", "Jupiter", "Saturn", "Saturn", "Jupiter"] as PlanetKey[])[asc]!;
  const houseFrom = (signIndex: number) => ((signIndex - asc + 12) % 12) + 1;
  const d9 = varga("D9");

  const md = report.vimshottari.periods;
  const currentMd = md.find((m) => m.isCurrent) ?? md[0]!;
  const yoginiAt = Math.max(0, report.yogini.periods.findIndex((y) => y.isCurrent));
  const yogini = report.yogini.periods.slice(Math.max(0, yoginiAt - 2), Math.max(0, yoginiAt - 2) + 9);
  const chara = report.charaDasha.periods;

  const VERDICT: Record<string, string> = {
    good: t("Favourable", "शुभ"),
    eased: t("Eased", "सामान्य"),
    blocked: t("Mixed", "मिश्रित"),
    hard: t("Needs care", "सावधानी"),
    shubh: t("Auspicious", "शुभ"),
    madhyam: t("Fair", "मध्यम"),
    weak: t("Weak", "निर्बल"),
    stop: t("Avoid", "वर्जित"),
  };
  const vivah = report.vivahWindows.filter((w) => w.verdict === "shubh" || w.verdict === "madhyam").slice(0, 5);
  const aspects = [...report.westernAspects].sort((x, y) => y.strengthPct - x.strengthPct).slice(0, 4);

  const passages = (blocks: FaladeshBlock[], size?: number) =>
    blocks.map((block) => (
      <Passage key={block.title.en} title={block.title[lang]} size={size} color={block.planet ? getPlanetColor(block.planet).ink : RED}>
        {block.text[lang]}
      </Passage>
    ));

  let page = 1;
  const next = () => ({ lang, page: ++page, total: TOTAL_PAGES, fitKey });

  return (
    <PatrikaDocument label={coverTitle}>
      <PatrikaCover lang={lang} title={coverTitle} name={report.name} lines={[birthLine, `${t("Lagna", "लग्न")}: ${unknown ? "—" : sign(report.lagnaSignIndex)} · ${t("Rashi", "राशि")}: ${hi ? a.rashiHi : a.rashiEn} · ${hi ? a.nakshatraHi : a.nakshatraEn}`]} />

      <PatrikaPage {...next()} title={t("Birth Details, Avakahada and Panchang", "जन्म विवरण, अवकहड़ा व पंचांग")}>
        <Stack gap={9}>
          <FactGrid
            size={19}
            items={[
              [t("Name", "नाम"), report.name],
              [t("Date of birth", "जन्म तिथि"), `${date(report.dob)} (${hi ? p.weekdayHi : p.weekdayEn})`],
              [t("Time of birth", "जन्म समय"), unknown ? t("Not known", "अज्ञात") : report.time],
              [t("Place of birth", "जन्म स्थान"), report.place],
              [t("Latitude, longitude", "अक्षांश, रेखांश"), `${report.lat.toFixed(2)}, ${report.lng.toFixed(2)}`],
              [t("Ayanamsa", "अयनांश"), `${ayanamsa === "raman" ? t("Raman", "रमन") : t("Lahiri", "लाहिरी")} ${report.ayanamsaDms}`],
            ]}
          />
          <Heading>{t("Avakahada Chakra", "अवकहड़ा चक्र")}</Heading>
          <FactGrid size={19} items={avakahadaItems()} />
          <Heading>{t("Panchang at birth", "जन्मकालीन पंचांग")}</Heading>
          <FactGrid
            size={19}
            items={[
              [t("Tithi", "तिथि"), `${hi ? p.pakshaHi : p.pakshaEn} ${hi ? p.tithiNameHi : p.tithiNameEn}`],
              [t("Yoga", "योग"), hi ? p.yogaNameHi : p.yogaNameEn],
              [t("Karana", "करण"), hi ? p.karanaNameHi : p.karanaNameEn],
              [t("Sunrise and sunset", "सूर्योदय व सूर्यास्त"), `${p.sunrise} · ${p.sunset}`],
              [t("Lunar month", "चंद्र मास"), hi ? p.masaAmantaHi : p.masaAmantaEn],
              [t("Samvat", "संवत"), `${t("Vikram", "विक्रम")} ${p.vikramSamvat} · ${t("Shaka", "शक")} ${p.shakaSamvat}`],
              [t("Ishtakaal", "इष्टकाल"), unknown ? "—" : `${p.ishtakaal.ghati}-${p.ishtakaal.pal}-${p.ishtakaal.vipal}`],
              [t("Name letters", "नामाक्षर"), a.syllables.join(", ")],
              [t("Gem and deity", "रत्न व इष्टदेव"), `${hi ? a.luckyGemHi : a.luckyGemEn} · ${hi ? a.ishtaDevataHi : a.ishtaDevataEn}`],
            ]}
          />
        </Stack>
      </PatrikaPage>

      <PatrikaPage
        {...next()}
        title={unknown ? t("Chandra Lagna Kundli", "चंद्र लग्न कुंडली") : t("Lagna Kundli (D1)", "लग्न कुंडली (D1)")}
        subtitle={unknown ? undefined : `${t("Ascendant", "लग्न")}: ${sign(report.lagnaSignIndex)} ${report.lagnaDms}`}
      >
        <Stack gap={8}>
          {moonNote}
          <PatrikaNorthChart items={items} signIndexes={signs} ascendant={asc} ascLabel={ascLabel} label={t("Lagna chart", "लग्न कुंडली")} width={unknown ? 500 : 560} />
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 6 }}>
            {report.planets.map((x, i) => (
              <p key={x.key} style={{ fontSize: 16, fontWeight: 600, background: "#FFF6DF", border: `1.5px solid ${getPlanetColor(x.key).border}`, borderRadius: 8, padding: "3px 8px" }}>
                <b style={{ color: getPlanetColor(x.key).ink, fontSize: 18 }}>{items[i]!.label}</b> {planetName(x.key)} · {t("house", "भाव")} {houseFrom(x.signIndex)}
              </p>
            ))}
          </div>
          <p style={{ fontSize: 14, textAlign: "center" }}>
            {t("Numbers are signs (1 = Aries … 12 = Pisces). * marks a retrograde planet.", "अंक राशि के हैं (1 = मेष … 12 = मीन)। * वक्री ग्रह का चिह्न है।")}
          </p>
        </Stack>
      </PatrikaPage>

      <PatrikaPage {...next()} title={t("Chandra and Navamsa Kundli", "चंद्र एवं नवांश कुंडली")}>
        <Stack gap={8}>
          <Heading>{t("Chandra Kundli (from the Moon)", "चंद्र कुंडली")}</Heading>
          <PatrikaNorthChart items={items} signIndexes={signs} ascendant={a.rashiIndex} label={t("Moon chart", "चंद्र कुंडली")} width={388} />
          <Heading>{t("Navamsa (D9): marriage and fortune", "नवांश (D9): विवाह व भाग्य")}</Heading>
          <PatrikaNorthChart items={items} signIndexes={d9.planetSignIndices} ascendant={vargaAsc("D9")} ascLabel={ascLabel} label={t("Navamsa chart", "नवांश कुंडली")} width={388} />
        </Stack>
      </PatrikaPage>

      <PatrikaPage {...next()} title={t("Planetary Positions", "ग्रह स्पष्ट")}>
        <Stack gap={9}>
          <PTable
            size={15.5}
            head={[t("Planet", "ग्रह"), t("Sign", "राशि"), t("Degree", "अंश"), t("Nakshatra (pada)", "नक्षत्र (चरण)"), t("House", "भाव"), t("Dignity", "अवस्था")]}
            rows={[
              ...(unknown ? [] : [[t("Ascendant", "लग्न"), sign(report.lagnaSignIndex), report.lagnaDms, "—", "1", "—"]]),
              ...report.planets.map((x) => [
                <span key="n">
                  {dot(x.key)}
                  {x.retrograde && x.key !== "Rahu" && x.key !== "Ketu" ? " *" : ""}
                  {x.combust ? t(" (combust)", " (अस्त)") : ""}
                </span>,
                hi ? x.signNameHi : x.signNameEn,
                x.dms,
                `${hi ? x.nakshatraNameHi : x.nakshatraNameEn} (${x.pada})`,
                String(houseFrom(x.signIndex)),
                hi ? x.dignityHi : x.dignityEn,
              ]),
            ]}
          />
          {!unknown && (
            <>
              <Heading>{t("Bhav Chalit: middle of each house", "भाव चलित: भाव मध्य")}</Heading>
              <FactGrid
                columns={4}
                items={report.chalit.cusps.map((c) => [`${t("House", "भाव")} ${c.house}`, `${sign(c.signIndex)} ${c.midDms.slice(c.midDms.indexOf(" ") + 1)}`])}
              />
              <Note>
                {report.chalit.shiftedPlanets.length
                  ? `${t("Planets that change house in Chalit", "चलित में भाव बदलने वाले ग्रह")}: ${report.chalit.shiftedPlanets
                      .map((s) => `${planetName(s.key)} ${s.rashiHouse} → ${s.chalitHouse}`)
                      .join(", ")}`
                  : t("No planet changes house in the Chalit chart.", "चलित कुंडली में कोई ग्रह भाव नहीं बदलता।")}
              </Note>
            </>
          )}
          {aspects.length > 0 && (
            <>
              <Heading>{t("Strongest aspects between planets", "प्रमुख ग्रह दृष्टि")}</Heading>
              <PTable
                size={15}
                head={[t("Planets", "ग्रह"), t("Aspect", "दृष्टि"), t("Orb", "अंतर")]}
                rows={aspects.map((x) => [`${planetName(x.planet1)} – ${planetName(x.planet2)}`, hi ? x.nameHi : x.nameEn, x.orbText])}
              />
            </>
          )}
        </Stack>
      </PatrikaPage>

      <PatrikaPage {...next()} title={t("Divisional Charts (1)", "षोडशवर्ग कुंडली (1)")}>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "6px 12px" }}>{["D2", "D3", "D4", "D7", "D10", "D12"].map((c) => vargaChart(c, 262))}</div>
      </PatrikaPage>

      <PatrikaPage {...next()} title={t("Divisional Charts (2)", "षोडशवर्ग कुंडली (2)")}>
        <Stack gap={8}>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "6px 12px" }}>{["D16", "D24", "D30", "D60"].map((c) => vargaChart(c, 232))}</div>
          <Heading>{t("Sign of each planet in every chart", "सभी वर्गों में ग्रहों की राशि")}</Heading>
          <PTable
            size={13.5}
            head={[t("Planet", "ग्रह"), ...report.vargas.map((v) => v.code)]}
            rows={[
              ...(unknown ? [] : [[t("Asc", "लग्न"), ...report.vargas.map((v) => SIGN_SHORT[lang][v.lagnaSignIndex]!)]]),
              ...report.planets.map((x, i) => [planetName(x.key), ...report.vargas.map((v) => SIGN_SHORT[lang][v.planetSignIndices[i]!]!)]),
            ]}
          />
        </Stack>
      </PatrikaPage>

      <PatrikaPage {...next()} title={t("Ashtakavarga and Graha Maitri", "अष्टकवर्ग एवं ग्रह मैत्री")}>
        <Stack>
          <Heading>{t("Ashtakavarga (28 or more in total is supportive)", "अष्टकवर्ग (कुल 28 या अधिक अनुकूल)")}</Heading>
          <PTable
            size={14.5}
            head={[t("Planet", "ग्रह"), ...SIGN_SHORT[lang], t("Total", "योग")]}
            highlight={(r) => r === report.ashtakavarga.bav.length}
            rows={[
              ...report.ashtakavarga.bav.map((row) => [planetName(row.planet), ...row.points.map(String), String(row.total)]),
              [t("All (SAV)", "सर्वाष्टक"), ...report.ashtakavarga.savTotals.map(String), String(report.ashtakavarga.grandTotal)],
            ]}
          />
          <Heading>{t("Five-fold friendship of planets", "पंचधा ग्रह मैत्री")}</Heading>
          <PTable
            size={14.5}
            head={[t("Planet", "ग्रह"), ...report.grahaMaitri.planets.map(planetName)]}
            rows={report.grahaMaitri.compoundMatrix.map((row) => [planetName(row.planet), ...row.relations.map(word)])}
          />
          <Heading>{t("What each house stands for", "बारह भावों के विषय")}</Heading>
          <PTable
            size={14}
            align="left"
            head={[t("House and sign", "भाव व राशि"), t("Matters", "विषय"), t("House and sign", "भाव व राशि"), t("Matters", "विषय")]}
            rows={[0, 1, 2, 3, 4, 5].map((i) => [i, i + 6].flatMap((h) => [`${h + 1} · ${sign((asc + h) % 12)}`, HOUSE_THEMES[h]![lang]]))}
          />
        </Stack>
      </PatrikaPage>

      <PatrikaPage
        {...next()}
        title={t("Dasha: Planetary Periods", "दशा फल समय")}
        subtitle={`${t("Balance at birth", "जन्म समय भोग्य दशा")}: ${word(report.vimshottari.balanceLord)} ${report.vimshottari.balanceYears}${t("y", " वर्ष")} ${report.vimshottari.balanceMonths}${t("m", " माह")} ${report.vimshottari.balanceDays}${t("d", " दिन")} · ${t("shaded row: running now", "रंगीन पंक्ति: वर्तमान")}`}
      >
        <Stack gap={8}>
          <Heading>{t("Vimshottari Mahadasha", "विंशोत्तरी महादशा")}</Heading>
          <PTable
            size={15}
            head={[t("Mahadasha", "महादशा"), t("Years", "वर्ष"), t("From", "से"), t("To", "तक")]}
            highlight={(r) => Boolean(md[r]?.isCurrent)}
            rows={md.map((m) => [word(m.lord), String(m.years), date(m.startDate), date(m.endDate)])}
          />
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
            <div>
              <Heading>{`${word(currentMd.lord)}: ${t("sub-periods", "अंतर्दशा")}`}</Heading>
              <PTable
                size={14.5}
                head={[t("Lord", "स्वामी"), t("Until", "तक")]}
                highlight={(r) => Boolean(currentMd.antardashas[r]?.isCurrent)}
                rows={currentMd.antardashas.map((x) => [word(x.lord), date(x.endDate)])}
              />
            </div>
            <div>
              <Heading>{t("Yogini Dasha", "योगिनी दशा")}</Heading>
              <PTable
                size={14.5}
                head={[t("Yogini", "योगिनी"), t("Until", "तक")]}
                highlight={(r) => Boolean(yogini[r]?.isCurrent)}
                rows={yogini.map((y) => [word(y.yogini), date(y.endDate)])}
              />
            </div>
          </div>
          <Heading>{t("Jaimini Chara Dasha", "जैमिनी चर दशा")}</Heading>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
            {[chara.slice(0, 6), chara.slice(6, 12)].map((half, n) => (
              <PTable
                key={n}
                size={14.5}
                head={[t("Sign", "राशि"), t("Until", "तक")]}
                highlight={(r) => Boolean(half[r]?.isCurrent)}
                rows={half.map((c) => [hi ? c.signHi : c.signEn, date(c.endDate)])}
              />
            ))}
          </div>
        </Stack>
      </PatrikaPage>

      <PatrikaPage {...next()} title={t("Manglik, Yogas, Sade Sati and Gochar", "मांगलिक, योग, साढ़ेसाती व गोचर")}>
        <Stack gap={8}>
          <Passage title={`${hi ? report.manglik.labelHi : report.manglik.labelEn}${report.manglik.cancelled ? t(" (cancelled)", " (निरस्त)") : ""}`} size={17}>
            {hi ? report.manglik.summaryHi : report.manglik.summaryEn}
            {report.manglik.isManglik && !report.manglik.cancelled
              ? ` ${t("Remedies", "उपाय")}: ${(hi ? report.manglik.remediesHi : report.manglik.remediesEn).slice(0, 2).join(" ")}`
              : ""}
          </Passage>
          <Heading>{t("Yogas in this chart", "कुंडली के योग")}</Heading>
          {report.yogas
            .filter((y) => y.present)
            .map((y) => (
              <p key={y.nameEn} style={{ fontSize: 17, lineHeight: 1.4 }}>
                <b style={{ color: y.category === "dosha" ? SAFFRON : "#166534" }}>✔ {hi ? y.nameHi : y.nameEn}:</b> {hi ? y.summaryHi : y.summaryEn}
              </p>
            ))}
          {report.yogas.some((y) => !y.present) && (
            <p style={{ fontSize: 15.5, lineHeight: 1.4 }}>
              <b>{t("Not formed in this chart", "इस कुंडली में नहीं")}:</b>{" "}
              {report.yogas
                .filter((y) => !y.present)
                .map((y) => (hi ? y.nameHi : y.nameEn))
                .join(", ")}
            </p>
          )}
          <Heading>{t("Shani Sade Sati", "शनि साढ़ेसाती")}</Heading>
          <Note>
            {hi ? report.sadeSati.currentStatusHi : report.sadeSati.currentStatusEn}
            {report.sadeSati.cycles.length
              ? ` · ${t("Cycles", "चक्र")}: ${report.sadeSati.cycles
                  .slice(0, 3)
                  .map((c) => `${c.startDate.slice(0, 4)}–${c.endDate.slice(0, 4)}`)
                  .join(", ")}`
              : ""}
          </Note>
          <Heading>{`${t("Planets in the sky on", "गोचर")} ${date(report.personalGochar.skyDate)}`}</Heading>
          <PTable
            size={16}
            head={[t("Planet", "ग्रह"), t("Now in", "वर्तमान राशि"), t("House from Moon", "चंद्र से भाव"), t("Effect", "फल")]}
            rows={report.personalGochar.rows.map((r) => [hi ? r.planetNameHi : r.planetNameEn, hi ? r.signNameHi : r.signNameEn, String(r.fromMoonHouse), VERDICT[r.verdict]])}
          />
        </Stack>
      </PatrikaPage>

      <PatrikaPage {...next()} title={t("Sudarshan Chakra and Vivah Muhurat", "सुदर्शन चक्र व विवाह मुहूर्त")}>
        <Stack gap={8}>
          <PatrikaSudarshan report={report.sudarshan} lang={lang} width={500} />
          <p style={{ fontSize: 15, textAlign: "center", fontWeight: 600 }}>
            {t("Inner ring: from Lagna · middle: from Moon · outer: from Sun", "भीतरी वृत्त: लग्न से · मध्य: चंद्र से · बाहरी: सूर्य से")}
          </p>
          {vivah.length > 0 && (
            <>
              <Heading>{t("Coming periods favourable for marriage", "विवाह हेतु आगामी अनुकूल समय")}</Heading>
              <PTable
                size={15}
                head={[t("From", "से"), t("To", "तक"), t("Sun in", "सूर्य"), t("Jupiter in", "गुरु"), t("Grade", "श्रेणी")]}
                rows={vivah.map((w) => [date(w.startDate), date(w.endDate), hi ? w.sunSignHi : w.sunSignEn, hi ? w.jupSignHi : w.jupSignEn, VERDICT[w.verdict]])}
              />
              <p style={{ fontSize: 14 }}>{t("Fix the exact muhurat with Pandit Ji.", "सटीक मुहूर्त पंडित जी से निश्चित करें।")}</p>
            </>
          )}
        </Stack>
      </PatrikaPage>

      <PatrikaPage {...next()} title={t("Falādesh 1: Nature and Mind", "फलादेश 1: स्वभाव और मन")} subtitle={reading.basis[lang]}>
        <Stack>{passages([...reading.nature, ...reading.lifeAreas.slice(0, 2)], 18)}</Stack>
      </PatrikaPage>

      <PatrikaPage {...next()} title={t("Falādesh 2: Planet by Planet", "फलादेश 2: ग्रह फल")}>
        <Stack gap={7}>{passages(reading.grahaPhal, 17.5)}</Stack>
      </PatrikaPage>

      <PatrikaPage {...next()} title={t("Falādesh 3: Wealth, Home and Marriage", "फलादेश 3: धन, गृह और विवाह")}>
        <Stack>{passages([...reading.lifeAreas.slice(2), reading.wellbeing[1]!], 18)}</Stack>
      </PatrikaPage>

      <PatrikaPage {...next()} title={t("Falādesh 4: Health, Dasha and Remedies", "फलादेश 4: स्वास्थ्य, दशा फल और उपाय")}>
        <Stack gap={8}>
          {passages([reading.wellbeing[0]!, reading.wellbeing[2]!, ...reading.dasha], 17.5)}
          <Heading>{t("Simple traditional remedies", "सरल पारंपरिक उपाय")}</Heading>
          <PTable
            size={15.5}
            head={[t("Planet", "ग्रह"), t("Day", "वार"), t("Mantra (108 times)", "मंत्र (108 बार)"), t("Charity", "दान")]}
            rows={[...new Set<PlanetKey>([lagnaLordKey, currentMd.lord as PlanetKey, "Jupiter"])].map((key) => [
              planetName(key),
              PLANET_REMEDY[key].day[lang],
              PLANET_REMEDY[key].mantra,
              PLANET_REMEDY[key].daan[lang],
            ])}
          />
          <Note>
            {t(
              "Falādesh is a traditional reading of the chart, not a certainty. Please have Pandit Ji confirm it before any important decision, and before wearing a gemstone.",
              "फलादेश कुंडली का पारंपरिक पठन है, निश्चित भविष्यवाणी नहीं। कोई महत्वपूर्ण निर्णय लेने या रत्न धारण करने से पहले पंडित जी से पुष्टि अवश्य करें।",
            )}
          </Note>
        </Stack>
      </PatrikaPage>
    </PatrikaDocument>
  );
}
