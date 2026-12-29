"use client";

/**
 * The printed Janam Patrika: 36 A4 sheets in large type, with North Indian charts, Ghat Chakra, Deep Panchang, Bhav Chalit, Chara Karakas, 120 years of dasha, 4-page Pratyantar, full Yogini/Chara Antardashas, 6+ Sade Sati cycles, five-page Falādesh and two pages of remedies.
 * Each sheet is a <PatrikaPage>, so the page count does not depend on the printer.
 */
import React, { useMemo } from "react";
import {
  ANTARDASHA_FOCUS,
  buildFaladesh,
  computeAvakahadaExtras,
  computeDeepPanchang,
  computeExtraFaladesh,
  computeJaiminiKarakas,
  computeOuterPlanets,
  computeShubhVichar,
  DASHA_MEANING,
  formatDashaIst,
  formatDashaSpan,
  getCurrentFiveLevelDasha,
  getPratyantarDashas,
  HOUSE_THEMES,
  PLANET_NAMES,
  PLANET_PRACTICE,
  PLANET_REMEDY,
  RASHIS,
  RASHI_LORDS,
  type AyanamsaSystem,
  type FaladeshBlock,
  type FullPersonKundliReport,
  type PlanetKey,
  type RahuNodeMode,
} from "@justshadi/kundli";
import {
  FactGrid,
  GOLD,
  Heading,
  INK,
  Note,
  Passage,
  PatrikaCover,
  PatrikaDocument,
  PatrikaPage,
  PTable,
  RED,
  SAFFRON,
  Stack,
  TINTS,
  type PatrikaBorderStyle,
  type PatrikaLang,
} from "./print/Patrika";
import { bodies, PatrikaNorthChart, PatrikaSudarshan } from "./print/PatrikaCharts";
import { getGhatChakraForRashi } from "./print/ghat-chakra";
import { date, HINDI, localizeSyllablesInText, localizeTimeForPatrika, primarySyllable, SIGN_SHORT, stripLatinParens, VARGA_SHORT_HI } from "./print/words";
import { getPlanetColor } from "./planetColors";
import type { KundliPatrikaMeta } from "@/lib/patrika-meta";

const TOTAL_PAGES = 36;

interface Props {
  report: FullPersonKundliReport;
  lang?: PatrikaLang;
  gender?: "male" | "female";
  ayanamsa?: AyanamsaSystem;
  rahuMode?: RahuNodeMode;
  patrikaMeta?: KundliPatrikaMeta;
  borderStyle?: PatrikaBorderStyle;
}
export type { KundliPatrikaMeta };

export function FreeKundliPrintBooklet({ report, lang = "en", gender = "male", ayanamsa = "lahiri", rahuMode = "true", patrikaMeta, borderStyle = "classic" }: Props) {
  const reading = useMemo(() => buildFaladesh(report), [report]);
  const fiveLevel = useMemo(() => getCurrentFiveLevelDasha(report.vimshottari.periods), [report.vimshottari.periods]);
  const outerPlanets = useMemo(() => (report.mode === "birth" ? computeOuterPlanets(report) : []), [report]);
  const karakaReport = useMemo(() => (report.mode === "birth" ? computeJaiminiKarakas(report) : null), [report]);
  const avExtras = useMemo(() => computeAvakahadaExtras(report), [report]);
  const deepPanchang = useMemo(() => (report.mode === "birth" ? computeDeepPanchang(report, lang, gender) : null), [report, lang, gender]);
  const shubh = useMemo(() => computeShubhVichar(report), [report]);
  const extraFaladesh = useMemo(() => (report.mode === "birth" ? computeExtraFaladesh(report) : []), [report]);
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

  const birthLine = `${date(report.dob)} · ${unknown ? t("Time not known", "समय अज्ञात") : localizeTimeForPatrika(report.time, lang)} · ${report.place}`;
  const metaKey = patrikaMeta
    ? `${patrikaMeta.fatherName ?? ""}|${patrikaMeta.motherName ?? ""}|${patrikaMeta.grandfatherName ?? ""}|${patrikaMeta.gotra ?? ""}|${patrikaMeta.panditName ?? ""}|${patrikaMeta.panditPhone ?? ""}|${patrikaMeta.panditAddress ?? ""}`
    : "";
  const fitKey = `${lang}|${borderStyle}|${report.name}|${report.dob}|${report.time}|${report.place}|${ayanamsa}|${rahuMode}|${unknown}|${report.mode}|${metaKey}`;

  const coverTitle = t("Janam Patrika", "जन्म पत्रिका");

  // Without birth date and time only the Moon sign and star are known, so planets must not be printed.
  if (report.mode !== "birth") {
    return (
      <PatrikaDocument label={coverTitle} plainFooter borderStyle={borderStyle}>
        <PatrikaCover
          lang={lang}
          notesBox
          title={t("Rashi and Nakshatra Patrika", "राशि एवं नक्षत्र पत्रिका")}
          name={report.name}
          lines={[`${t("Moon sign", "चंद्र राशि")}: ${hi ? a.rashiHi : a.rashiEn}`, `${t("Nakshatra", "नक्षत्र")}: ${hi ? a.nakshatraHi : a.nakshatraEn} (${a.pada})`]}
          preparedBy={patrikaMeta?.panditName}
          preparedPhone={patrikaMeta?.panditPhone}
          preparedAddress={patrikaMeta?.panditAddress}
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
                "The full 36-page Janam Kundli, with planetary positions, divisional charts, dashas and Falādesh, needs the date, time and place of birth.",
                "ग्रह स्थिति, वर्ग कुंडली, दशा और फलादेश सहित 36 पृष्ठ की पूर्ण जन्म कुंडली के लिए जन्म तिथि, समय और स्थान आवश्यक हैं।",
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
  const vargaLabel = (code: string) => (hi ? VARGA_SHORT_HI[code] ?? code : code);
  const vargaChart = (code: string, width: number) => {
    const v = varga(code);
    const title = `${vargaLabel(code)} · ${hi ? stripLatinParens(v.nameHi, lang) : v.nameEn}`;
    return (
      <div key={code}>
        <p style={{ textAlign: "center", fontSize: 15.5, fontWeight: 800, color: RED, lineHeight: 1.35 }}>{title}</p>
        <PatrikaNorthChart items={items} signIndexes={v.planetSignIndices} ascendant={vargaAsc(code)} ascLabel={ascLabel} label={title} width={width} />
      </div>
    );
  };

  const chartName = (name: string) => (
    <p className="font-serif" style={{ textAlign: "center", fontSize: 22, fontWeight: 700, color: RED, lineHeight: 1.3 }}>
      {name}
    </p>
  );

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
  };
  const aspects = [...report.westernAspects].sort((x, y) => y.strengthPct - x.strengthPct).slice(0, 4);

  /** A ruled space to be filled in by hand — or pre-filled crisply when entered in Admin Studio. */
  const blank = (label: string, salutation?: string, value?: string, tintIndex = 0) => {
    const clean = value?.trim() || "";
    const bg = TINTS[tintIndex % TINTS.length];
    return (
      <div key={label} style={{ border: `1.5px solid ${GOLD}`, borderRadius: 9, padding: "5px 10px 7px", background: bg }}>
        <p style={{ fontSize: 15.5, fontWeight: 700, color: RED, lineHeight: 1.3 }}>{label}</p>
        <div style={{ display: "flex", alignItems: "flex-end", gap: 8, minHeight: 36 }}>
          {salutation ? <span style={{ fontSize: 19, fontWeight: 700 }}>{salutation}</span> : null}
          {clean ? (
            <span style={{ flex: 1, fontSize: 19, fontWeight: 700, color: INK, borderBottom: `1.5px solid ${GOLD}`, paddingBottom: 2, overflowWrap: "anywhere" }}>
              {clean}
            </span>
          ) : (
            <span style={{ flex: 1, borderBottom: `2px dotted ${INK}`, marginBottom: 4 }} />
          )}
        </div>
      </div>
    );
  };

  // The whole 120-year Vimshottari life: nine Mahadashas, then the first lord again up to the 120th birthday.
  const life = [...md, report.vimshottari.returning];
  const ageAt = (iso: string) => Math.floor((Date.parse(iso) - Date.parse(report.dob)) / (365.2425 * 86400000) + 0.005);
  const spanDays = (startIso: string, endIso: string) => Math.max(0, (Date.parse(endIso) - Date.parse(startIso)) / 86400000);
  const mahadashaBlock = (m: (typeof life)[number], n: number) => {
    const key = m.lord as PlanetKey;
    const placed = reading.grahaPhal.find((g) => g.planet === key);
    const mdName = planetName(key);
    const mdColor = getPlanetColor(key).ink;
    const mdHeading = `${mdName} ${t("Mahadasha", "महादशा")}${n === 9 ? t(" again", " पुनः") : ""}`;
    const mdSpan = formatDashaSpan(spanDays(m.startDate, m.endDate), lang);
    return (
      <Stack key={n} gap={5}>
        <Passage
          size={15.5}
          color={mdColor}
          title={`${mdHeading} (${mdSpan}) · ${date(m.startDate)} – ${date(m.endDate)} · ${t("age", "आयु")} ${ageAt(m.startDate)}–${ageAt(m.endDate)}`}
        >
          {DASHA_MEANING[key][lang]}
          {placed ? (
            <>
              <br />
              <b>{`${t("In your chart", "आपकी कुंडली में")}, ${placed.title[lang]}: `}</b>
              {placed.text[lang]}
            </>
          ) : null}
        </Passage>
        <table className="js-table" style={{ fontSize: 13.5 }}>
          <thead>
            <tr>
              <th colSpan={6} style={{ textAlign: "left", background: "#FFF3DA", color: mdColor, borderBottom: `2px solid ${GOLD}`, padding: "4px 8px", fontSize: 14.5 }}>
                {`${mdHeading} (${mdSpan}) · ${date(m.startDate)} – ${date(m.endDate)}${m.isCurrent ? ` · ★ ${t("RUNNING NOW", "वर्तमान महादशा")}` : ""}`}
              </th>
            </tr>
            <tr>
              <th style={{ textAlign: "left" }}>{t("MD / Antardasha", "महादशा / अंतर्दशा")}</th>
              <th style={{ textAlign: "center" }}>{t("Period", "अवधि")}</th>
              <th style={{ textAlign: "center" }}>{t("From", "से")}</th>
              <th style={{ textAlign: "center" }}>{t("To", "तक")}</th>
              <th style={{ textAlign: "center" }}>{t("Age", "आयु")}</th>
              <th style={{ textAlign: "left" }}>{t("Matters in focus", "मुख्य विषय")}</th>
            </tr>
          </thead>
          <tbody>
            {m.antardashas.map((x, r) => {
              const adKey = x.lord as PlanetKey;
              const isNow = Boolean(x.isCurrent);
              return (
                <tr key={`${n}-${adKey}-${r}`} data-ink={isNow ? "mark" : undefined} style={{ background: isNow ? "#FFE08A" : r % 2 ? "#FFF3DA" : "#FFFCF4" }}>
                  <td style={{ textAlign: "left", fontWeight: 700, whiteSpace: "nowrap" }}>
                    <span style={{ color: mdColor }}>{mdName}</span>
                    <span style={{ color: "#7A5612" }}> / </span>
                    <span style={{ color: getPlanetColor(adKey).ink }}>{planetName(adKey)}</span>
                  </td>
                  <td style={{ textAlign: "center", fontWeight: isNow ? 800 : 600, whiteSpace: "nowrap" }}>
                    {formatDashaSpan(spanDays(x.startDate, x.endDate), lang)}
                  </td>
                  <td style={{ textAlign: "center", fontWeight: isNow ? 700 : 500, whiteSpace: "nowrap" }}>{date(x.startDate)}</td>
                  <td style={{ textAlign: "center", fontWeight: isNow ? 700 : 500, whiteSpace: "nowrap" }}>{date(x.endDate)}</td>
                  <td style={{ textAlign: "center", fontWeight: isNow ? 700 : 500 }}>{ageAt(x.startDate)}</td>
                  <td style={{ textAlign: "left", fontWeight: isNow ? 700 : 500 }}>{ANTARDASHA_FOCUS[adKey][lang]}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </Stack>
    );
  };

  // Planets in a difficult sign or house: their remedies come first.
  const needsCare = report.planets.filter((x) => x.dignityEn === "Debilitated" || x.dignityEn === "Enemy sign" || [6, 8, 12].includes(houseFrom(x.signIndex)));
  const careKeys = needsCare.length ? needsCare.map((x) => x.key) : [lagnaLordKey];
  const allPlanets: PlanetKey[] = ["Sun", "Moon", "Mars", "Mercury", "Jupiter", "Venus", "Saturn", "Rahu", "Ketu"];
  const remedyLine = (key: PlanetKey) =>
    t(
      `On ${PLANET_REMEDY[key].day.en}, recite “${PLANET_REMEDY[key].mantra}” 108 times and give ${PLANET_REMEDY[key].daan.en}. ${PLANET_PRACTICE[key].practice.en}`,
      `${PLANET_REMEDY[key].day.hi} को “${PLANET_REMEDY[key].mantra}” का 108 बार जप करें और ${PLANET_REMEDY[key].daan.hi} का दान करें। ${PLANET_PRACTICE[key].practice.hi}`,
    );
  const doshaRemedies: [string, string][] = [];
  if (report.sadeSati.inSadeSati || report.sadeSati.currentStatusEn.includes("Dhaiya Active")) {
    doshaRemedies.push([
      hi ? report.sadeSati.currentStatusHi : report.sadeSati.currentStatusEn,
      t(
        "On Saturdays light a mustard-oil lamp under a peepal tree, recite the Hanuman Chalisa and help an elderly person.",
        "शनिवार को पीपल के नीचे सरसों के तेल का दीपक जलाएँ, हनुमान चालीसा पढ़ें और किसी वृद्ध की सहायता करें।",
      ),
    ]);
  }
  if (report.manglik.isManglik && !report.manglik.cancelled) {
    doshaRemedies.push([hi ? report.manglik.labelHi : report.manglik.labelEn, (hi ? report.manglik.remediesHi : report.manglik.remediesEn).slice(0, 2).join(" ")]);
  }
  if (report.yogas.some((y) => y.present && y.nameEn === "Kaal Sarp Alignment")) {
    doshaRemedies.push([
      t("Kaal Sarp alignment", "काल सर्प योग"),
      t(
        "Recite the Maha Mrityunjaya mantra, offer water to Lord Shiva on Mondays and observe Nag Panchami.",
        "महामृत्युंजय मंत्र का जप करें, सोमवार को शिव जी पर जल चढ़ाएँ और नाग पंचमी का पालन करें।",
      ),
    ]);
  }

  const passages = (blocks: FaladeshBlock[], size?: number) =>
    blocks.map((block) => (
      <Passage key={block.title.en} title={block.title[lang]} size={size} color={block.planet ? getPlanetColor(block.planet).ink : RED}>
        {localizeSyllablesInText(block.text[lang], a.nakshatraEn, a.syllables, lang)}
      </Passage>
    ));

  let page = 1;
  const next = () => ({ lang, page: ++page, total: TOTAL_PAGES, fitKey });

  return (
    <PatrikaDocument label={coverTitle} plainFooter borderStyle={borderStyle}>
      <PatrikaCover
        lang={lang}
        notesBox
        title={coverTitle}
        name={report.name}
        lines={[birthLine, `${t("Lagna", "लग्न")}: ${unknown ? "—" : sign(report.lagnaSignIndex)} · ${t("Rashi", "राशि")}: ${hi ? a.rashiHi : a.rashiEn} · ${hi ? a.nakshatraHi : a.nakshatraEn}`]}
        preparedBy={patrikaMeta?.panditName}
        preparedPhone={patrikaMeta?.panditPhone}
        preparedAddress={patrikaMeta?.panditAddress}
      />

      <PatrikaPage {...next()} title={t("Birth Details, Avakahada and Ghat Chakra", "जन्म विवरण, अवकहड़ा व घात चक्र")}>
        <Stack gap={7}>
          <FactGrid
            columns={3}
            size={15}
            items={[
              [t("Name", "नाम"), report.name],
              [t("Date of birth", "जन्म तिथि"), `${date(report.dob)} (${hi ? p.weekdayHi : p.weekdayEn})`],
              [t("Time of birth", "जन्म समय"), unknown ? t("Not known", "अज्ञात") : localizeTimeForPatrika(report.time, lang)],
              [t("Place of birth", "जन्म स्थान"), report.place],
              [t("Latitude, longitude", "अक्षांश, रेखांश"), `${report.lat.toFixed(2)}, ${report.lng.toFixed(2)}`],
              [t("Ayanamsa", "अयनांश"), `${ayanamsa === "raman" ? t("Raman", "रमन") : t("Lahiri", "लाहिरी")} ${report.ayanamsaDms}`],
            ]}
          />
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 }}>
            {blank(t("Father's name", "पिता का नाम"), t("Shree", "श्री"), patrikaMeta?.fatherName, 0)}
            {blank(t("Mother's name", "माता का नाम"), t("Smt.", "श्रीमती"), patrikaMeta?.motherName, 1)}
            {blank(t("Grandfather's name", "दादा का नाम"), t("Shree", "श्री"), patrikaMeta?.grandfatherName, 2)}
            {blank(t("Gotra", "गोत्र"), undefined, patrikaMeta?.gotra, 3)}
          </div>
          {(() => {
            const gc = getGhatChakraForRashi(a.rashiIndex);
            const kvRows = (pairs: [string, string][]) =>
              pairs.map(([k, v], i) => [
                <span key={`k-${i}`} style={{ fontWeight: 700, color: RED }}>{k}</span>,
                <span key={`v-${i}`} style={{ fontWeight: 600 }}>{v}</span>,
              ]);
            return (
              <div style={{ display: "grid", gridTemplateColumns: "1.03fr 1.05fr", gap: 9, alignItems: "start" }}>
                <div>
                  <Heading>{t("Avakahada Chakra", "अवकहड़ा चक्र")}</Heading>
                  <div style={{ marginTop: 4 }}>
                    <PTable
                      size={12.0}
                      align="left"
                      colWidths={["39%", "61%"]}
                      rows={kvRows([
                        [t("Moon sign & lord", "राशि व स्वामी"), `${hi ? a.rashiHi : a.rashiEn} · ${hi ? a.rashiLordHi : a.rashiLordEn}`],
                        [t("Nakshatra & pada", "नक्षत्र व चरण"), `${hi ? a.nakshatraHi : a.nakshatraEn} (${a.pada})`],
                        [t("Nakshatra lord", "नक्षत्र स्वामी"), word(a.nakshatraLord)],
                        [t("Yoga", "योग"), hi ? stripLatinParens(p.yogaNameHi, lang) : p.yogaNameEn],
                        [t("Karana", "करण"), hi ? stripLatinParens(p.karanaNameHi, lang) : p.karanaNameEn],
                        [t("Name letter", "नामाक्षर"), primarySyllable(a.nakshatraEn, a.syllables, a.pada, lang)],
                        [t("Gana / Nadi", "गण / नाड़ी"), `${word(a.ganaEn)} · ${word(a.nadiEn)}`],
                        [t("Yoni / Varna", "योनि / वर्ण"), `${word(a.yoniEn)} · ${hi ? a.varnaHi : a.varnaEn}`],
                        [t("Vashya / Varga", "वश्य / वर्ग"), `${hi ? a.vashyaHi : a.vashyaEn} · ${hi ? avExtras.vargaHi : avExtras.vargaEn}`],
                        [t("Yunja / Hansak", "युंज / हंसक"), `${hi ? avExtras.yunjaHi : avExtras.yunjaEn} · ${hi ? avExtras.hansakHi : avExtras.hansakEn}`],
                        [t("Element / Rajju", "तत्व / रज्जु"), `${hi ? a.tatvaHi : a.tatvaEn} · ${hi ? a.rajjuHi : a.rajjuEn}`],
                        [t("Paya (Rashi / Nak.)", "पाया (राशि / नक्षत्र)"), `${hi ? avExtras.rashiPayaHi : avExtras.rashiPayaEn} / ${hi ? avExtras.nakshatraPayaHi : avExtras.nakshatraPayaEn}`],
                        [t("Gem & deity", "रत्न व इष्टदेव"), `${hi ? stripLatinParens(a.luckyGemHi, lang) : a.luckyGemEn} · ${hi ? stripLatinParens(a.ishtaDevataHi, lang) : a.ishtaDevataEn}`],
                      ])}
                      head={[t("Attribute", "तत्व"), t("Value", "विवरण")]}
                    />
                  </div>
                </div>
                <div>
                  <Heading>{t("Ghat Chakra", "घात चक्र")}</Heading>
                  <div style={{ marginTop: 4 }}>
                    <PTable
                      size={12.0}
                      align="left"
                      colWidths={["35%", "65%"]}
                      firstColNoWrap
                      head={[t("Factor", "अंग"), t(`Caution (${gc.rashiEn})`, `घात (${gc.rashiHi})`)]}
                      rows={kvRows([
                        [t("Ghat month", "मास"), hi ? gc.monthHi : gc.monthEn],
                        [t("Ghat tithi", "तिथि"), hi ? gc.tithiHi : gc.tithiEn],
                        [t("Ghat day", "वार"), hi ? gc.dayHi : gc.dayEn],
                        [t("Ghat nakshatra", "नक्षत्र"), hi ? gc.nakshatraHi : gc.nakshatraEn],
                        [t("Ghat yoga", "योग"), hi ? gc.yogaHi : gc.yogaEn],
                        [t("Ghat karana", "करण"), hi ? gc.karanaHi : gc.karanaEn],
                        [t("Ghat prahar", "प्रहर"), gc.prahar],
                        [t("Ghat varga", "वर्ग"), hi ? gc.vargaHi : gc.vargaEn],
                        [t("Ghat lagna", "लग्न"), hi ? gc.lagnaHi : gc.lagnaEn],
                        [t("Ghat moon", "चंद्र"), hi ? gc.moonHi : gc.moonEn],
                        [t("Ghat planets", "घात ग्रह"), hi ? gc.planetsHi : gc.planetsEn],
                      ])}
                    />
                  </div>
                </div>
              </div>
            );
          })()}
          <Note tone="warn">
            {t(
              "Ghat Chakra marks cautions for everyday new ventures & travel; classical texts exempt Vivaha, Yagna, Upanayana & pilgrimage.",
              "घात चक्र सामान्य नए कार्यों व यात्रा में सावधानी दर्शाता है; विवाह, यज्ञ, उपनयन व तीर्थयात्रा में शास्त्रीय परिहार लागू होता है।"
            )}
          </Note>
        </Stack>
      </PatrikaPage>

      {deepPanchang && (
        <PatrikaPage
          {...next()}
          title={t("Deep Panchang & Time Corrections", "सूक्ष्म पंचांग एवं समय संस्कार")}
          subtitle={t("Local vs Standard astronomical timings, longitudes & ending times", "स्थानीय व मानक सूर्योदय, ग्रह अंश, वेलांतर एवं पंचांग समाप्ति काल")}
        >
          <Stack gap={9}>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
              <PTable
                size={13}
                align="left"
                head={[t("Time Correction", "समय संस्कार"), t("Value", "मान")]}
                rows={[
                  [t("Country / Region", "देश / विभाग"), hi ? deepPanchang.countryHi : deepPanchang.countryEn],
                  [t("Gender", "लिंग"), hi ? deepPanchang.genderHi : deepPanchang.genderEn],
                  [t("Standard Meridian", "मानक रेखांश"), deepPanchang.stdMeridian],
                  [t("Local Time Correction (LMT)", "स्थानीय समय संस्कार"), deepPanchang.lmtCorrection],
                  [t("DST / War Time Correction", "ग्रीष्म / युद्ध समय संस्कार"), deepPanchang.dstCorrection],
                  [t("Standard Birth Time", "जन्म समय (मानक)"), unknown ? t("Not known", "अज्ञात") : deepPanchang.standardBirthTime],
                  [t("Local Mean Birth Time", "स्थानीय जन्म समय"), unknown ? t("Not known", "अज्ञात") : deepPanchang.localBirthTime],
                  [t("Equation of Time", "वेलांतर"), deepPanchang.equationOfTime],
                  [t("Local Sidereal Time (LST)", "साम्पातिक काल"), unknown ? "—" : deepPanchang.localSiderealTime],
                ]}
              />
              <PTable
                size={13}
                align="left"
                head={[t("Solar & Lunar Data", "सूर्य व चंद्र मान"), t("Value", "मान")]}
                rows={[
                  [t("Sunrise (Local / Standard)", "सूर्योदय (स्थानीय / मानक)"), `${deepPanchang.sunriseLocal} / ${deepPanchang.sunriseStandard}`],
                  [t("Sunset (Local / Standard)", "सूर्यास्त (स्थानीय / मानक)"), `${deepPanchang.sunsetLocal} / ${deepPanchang.sunsetStandard}`],
                  [t("Day Length (Local / Std)", "दिनमान (स्थानीय / मानक)"), `${deepPanchang.dayLengthLocal} / ${deepPanchang.dayLengthStandard}`],
                  [t("Sun at Sunrise", "सूर्योदय कालीन सूर्य"), deepPanchang.sunAtSunrise],
                  [t("Moon at Sunrise", "सूर्योदय कालीन चंद्र"), deepPanchang.moonAtSunrise],
                  [t("Sun at Birth", "जन्म कालीन सूर्य"), deepPanchang.sunAtBirth],
                  [t("Moon at Birth", "जन्म कालीन चंद्र"), deepPanchang.moonAtBirth],
                  [t("Ayana / Gola", "अयन / गोल"), `${hi ? deepPanchang.ayanaHi : deepPanchang.ayanaEn} · ${hi ? deepPanchang.golaHi : deepPanchang.golaEn}`],
                  [t("Season (Ritu)", "ऋतु"), hi ? deepPanchang.rituHi : deepPanchang.rituEn],
                ]}
              />
            </div>
            <Heading>{t("Panchang Elements & Ending Times (Samapti Kaal)", "पंचांग तत्व एवं समाप्ति काल")}</Heading>
            <PTable
              size={14}
              head={[t("Element", "अंग"), t("At Sunrise", "सूर्योदय कालीन"), t("Ending Time (IST)", "समाप्ति काल"), t("At Birth Time", "जन्म समय पर उदित")]}
              rows={[
                [t("Tithi", "तिथि"), deepPanchang.tithiAtSunrise, deepPanchang.tithiEnd, deepPanchang.tithiAtBirth],
                [t("Nakshatra", "नक्षत्र"), deepPanchang.nakshatraAtSunrise, deepPanchang.nakshatraEnd, deepPanchang.nakshatraAtBirth],
                [t("Yoga", "योग"), deepPanchang.yogaAtSunrise, deepPanchang.yogaEnd, deepPanchang.yogaAtBirth],
                [t("Karana", "करण"), deepPanchang.karanaAtSunrise, deepPanchang.karanaEnd, deepPanchang.karanaAtBirth],
              ]}
            />
            <Heading>{t("Samvat, Lunar Month & Ishtakaal", "संवत, चंद्र मास व इष्टकाल")}</Heading>
            <FactGrid
              columns={3}
              size={15.5}
              items={[
                [t("Vikram Samvat", "विक्रम संवत"), String(p.vikramSamvat)],
                [t("Shaka Samvat", "शक संवत"), String(p.shakaSamvat)],
                [t("Ishtakaal (Gh-Pa-Vi)", "इष्टकाल (घटी-पल-विपल)"), unknown ? "—" : `${p.ishtakaal.ghati}:${String(p.ishtakaal.pal).padStart(2, "0")}:${String(p.ishtakaal.vipal).padStart(2, "0")}`],
                [t("Lunar Month (Amanta)", "चंद्र मास (अमांत)"), hi ? stripLatinParens(p.masaAmantaHi, lang) : p.masaAmantaEn],
                [t("Lunar Month (Purnimanta)", "चंद्र मास (पूर्णिमांत)"), hi ? stripLatinParens(p.masaPurnimantaHi, lang) : p.masaPurnimantaEn],
                [t("Weekday", "वार"), hi ? p.weekdayHi : p.weekdayEn],
              ]}
            />
            <Note>
              {t(
                "Hours above 24:00 indicate completion after midnight of the birth date (traditional Panchang convention). LMT correction uses 4 minutes per degree from the standard meridian.",
                "24:00 से अधिक समय का अर्थ जन्म तिथि की मध्यरात्रि के बाद समाप्ति काल है (पारंपरिक पंचांग पद्धति)। स्थानीय समय संस्कार मानक रेखांश से 4 मिनट प्रति अंश के अनुसार है।"
              )}
            </Note>
          </Stack>
        </PatrikaPage>
      )}

      <PatrikaPage
        {...next()}
        title={unknown ? t("Chandra Lagna Kundli", "चंद्र लग्न कुंडली") : t("Lagna Kundli (D1)", "लग्न कुंडली")}
        subtitle={unknown ? undefined : `${t("Ascendant", "लग्न")}: ${sign(report.lagnaSignIndex)} ${report.lagnaDms}`}
      >
        <Stack gap={8}>
          {moonNote}
          <PatrikaNorthChart items={items} signIndexes={signs} ascendant={asc} ascLabel={ascLabel} label={t("Lagna chart", "लग्न कुंडली")} width={unknown ? 500 : 560} />
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 6 }}>
            {report.planets.map((x, i) => (
              <div key={x.key} style={{ fontSize: 16, fontWeight: 600, background: "#FFF6DF", border: `1.5px solid ${getPlanetColor(x.key).border}`, borderRadius: 8, padding: "3px 8px", textAlign: "center" }}>
                <p>
                  <b style={{ color: getPlanetColor(x.key).ink, fontSize: 18 }}>{items[i]!.label}</b> {planetName(x.key)} · {t("house", "भाव")} {houseFrom(x.signIndex)}
                </p>
                {/* Degrees within the sign, to the minute; the planet table gives seconds. */}
                <p style={{ fontSize: 18, fontWeight: 800 }}>{x.dms.slice(0, x.dms.indexOf("'") + 1)}</p>
              </div>
            ))}
          </div>
          <p style={{ fontSize: 14, textAlign: "center" }}>
            {t("Numbers are signs (1 = Aries … 12 = Pisces). * marks a retrograde planet.", "अंक राशि के हैं (1 = मेष … 12 = मीन)। * वक्री ग्रह का चिह्न है।")}
          </p>
        </Stack>
      </PatrikaPage>

      <PatrikaPage
        {...next()}
        title={`${t("Gochar Kundli (Transit Chart)", "गोचर कुंडली")} · ${date(report.personalGochar.skyDate)}`}
        subtitle={`${t("Current planetary transit from natal Moon sign", "जन्म चंद्र राशि से वर्तमान ग्रह गोचर स्थिति")} · ${report.personalGochar.skyTime} ${t("IST", "भा.मा.स.")} · ${rahuMode === "mean" ? t("Mean Node", "मध्यम राहु") : t("True Node", "स्पष्ट राहु")}`}
      >
        <Stack gap={8}>
          <PatrikaNorthChart
            items={report.personalGochar.rows.map((r) => ({
              key: r.planetKey,
              label: `${hi ? (report.planets.find((pl) => pl.key === r.planetKey)?.shortHi ?? r.planetNameHi) : (report.planets.find((pl) => pl.key === r.planetKey)?.shortEn ?? r.planetNameEn.slice(0, 2))}${r.retrograde && r.planetKey !== "Rahu" && r.planetKey !== "Ketu" ? "*" : ""}`,
            }))}
            signIndexes={report.personalGochar.rows.map((r) => r.signIndex)}
            ascendant={a.rashiIndex}
            label={t("Gochar (Transit) Kundli", "गोचर कुंडली")}
            width={490}
          />
          <FactGrid
            columns={3}
            size={15.5}
            items={[
              [t("Transit Date & Time", "गोचर तिथि व समय"), `${date(report.personalGochar.skyDate)} · ${report.personalGochar.skyTime}`],
              [t("Tara Bal", "तारा बल"), `${hi ? stripLatinParens(report.personalGochar.taraBal.nameHi, lang) : report.personalGochar.taraBal.nameEn} (${report.personalGochar.taraBal.count})`],
              [t("Chandra Bal", "चंद्र बल"), `${t("House", "भाव")} ${report.personalGochar.chandraBal.house}`],
            ]}
          />
          <PTable
            size={14.5}
            head={[t("Planet", "ग्रह"), t("Transit Sign", "गोचर राशि"), t("Degree", "अंश"), t("From Moon", "चंद्र से भाव"), t("Effect", "फल")]}
            rows={report.personalGochar.rows.map((r) => [
              <span key={r.planetKey} style={{ color: getPlanetColor(r.planetKey).ink, fontWeight: 700 }}>
                {`${hi ? r.planetNameHi : r.planetNameEn}${r.retrograde && r.planetKey !== "Rahu" && r.planetKey !== "Ketu" ? " *" : ""}`}
              </span>,
              hi ? r.signNameHi : r.signNameEn,
              r.dms.slice(0, r.dms.indexOf("'") + 1) || r.dms,
              String(r.fromMoonHouse),
              VERDICT[r.verdict],
            ])}
          />
          <p style={{ fontSize: 13.5, textAlign: "center" }}>
            {t(
              "Drawn from your natal Moon sign (Chandra Rashi). * marks a retrograde transiting planet.",
              "यह कुंडली आपकी जन्म चंद्र राशि से बनाई गई है। * वक्री गोचर ग्रह का चिह्न है।"
            )}
          </p>
        </Stack>
      </PatrikaPage>

      <PatrikaPage {...next()} title={t("Navamsa Kundli", "नवांश कुंडली")}>
        <Stack gap={8}>
          <PatrikaNorthChart items={items} signIndexes={signs} ascendant={a.rashiIndex} label={t("Moon chart", "चंद्र कुंडली")} width={388} />
          {chartName(t("Chandra Kundli (from the Moon)", "चंद्र कुंडली (चंद्रमा से)"))}
          <PatrikaNorthChart items={items} signIndexes={d9.planetSignIndices} ascendant={vargaAsc("D9")} ascLabel={ascLabel} label={t("Navamsa chart", "नवांश कुंडली")} width={388} />
          {chartName(t("Navamsa Kundli (D9): marriage and fortune", "नवांश कुंडली: विवाह व भाग्य"))}
        </Stack>
      </PatrikaPage>

      <PatrikaPage
        {...next()}
        title={t("Planetary Positions & Outer Planets", "निरयण ग्रह स्पष्ट एवं बाह्य ग्रह")}
        subtitle={`${t("Ayanamsa", "अयनांश")}: ${ayanamsa === "raman" ? t("Raman", "रमन") : t("Lahiri", "लाहिरी")} ${report.ayanamsaDms}`}
      >
        <Stack gap={8}>
          <PTable
            size={12.0}
            head={[
              t("Planet", "ग्रह"),
              t("Sign", "राशि"),
              t("Degree", "अंश"),
              t("Nakshatra (P)", "नक्षत्र (चरण)"),
              t("R.Lord", "रा.स्वा."),
              t("N.Lord", "न.स्वा."),
              t("House", "भाव"),
              t("Relation", "मित्र/शत्रु"),
              t("Avastha", "अवस्था"),
            ]}
            rows={[
              ...(unknown ? [] : [[
                t("Ascendant", "लग्न"),
                sign(report.lagnaSignIndex),
                report.lagnaDms,
                "—",
                planetName(RASHI_LORDS[report.lagnaSignIndex]!),
                "—",
                "1",
                "—",
                "—",
              ]]),
              ...report.planets.map((x) => [
                <span key="n">
                  {dot(x.key)}
                  {x.retrograde && x.key !== "Rahu" && x.key !== "Ketu" ? " *" : ""}
                  {x.combust ? t(" (C)", " (अस्त)") : ""}
                </span>,
                hi ? x.signNameHi : x.signNameEn,
                x.dms,
                `${hi ? x.nakshatraNameHi : x.nakshatraNameEn} (${x.pada})`,
                planetName(RASHI_LORDS[x.signIndex]!),
                word(x.nakshatraLord),
                String(houseFrom(x.signIndex)),
                hi ? x.dignityHi : x.dignityEn,
                hi ? x.avasthaHi : x.avasthaEn,
              ]),
              ...outerPlanets.map((op) => [
                <span key={op.key} style={{ color: "#5C3A21", fontWeight: 700 }}>
                  {`${hi ? op.nameHi : op.nameEn}${op.retrograde ? " *" : ""}`}
                </span>,
                hi ? op.signNameHi : op.signNameEn,
                op.dms,
                `${hi ? op.nakshatraNameHi : op.nakshatraNameEn} (${op.pada})`,
                planetName(op.signLord),
                word(op.nakshatraLord),
                String(op.house),
                t("Outer", "बाह्य"),
                hi ? op.avasthaHi : op.avasthaEn,
              ]),
            ]}
          />
          <p style={{ fontSize: 11.5, textAlign: "center", color: "#5C3A21" }}>
            {t(
              "R.Lord = Sign Lord · N.Lord = Nakshatra Lord · Relation = Exalted/Own/Friendly/Neutral/Enemy/Debilitated · Avastha = Baladi stage by degree (Bal, Kumar, Yuva, Vriddha, Mrit; reversed in even signs). * = Retrograde · (C) = Combust.",
              "रा.स्वा. = राशि स्वामी · न.स्वा. = नक्षत्र स्वामी · मित्र/शत्रु = उच्च/स्वराशि/मित्र/सम/शत्रु/नीच · अवस्था = बालादि अवस्था (विषम राशि में 0–6° बाल, 6–12° कुमार, 12–18° युवा, 18–24° वृद्ध, 24–30° मृत; सम राशि में विपरीत)। * = वक्री · (अस्त) = अस्तंगत।"
            )}
          </p>
          {aspects.length > 0 && (
            <>
              <Heading>{t("Strongest aspects between planets", "प्रमुख ग्रह दृष्टि")}</Heading>
              <PTable
                size={14}
                head={[t("Planets", "ग्रह"), t("Aspect", "दृष्टि"), t("Orb", "अंतर")]}
                rows={aspects.map((x) => [`${planetName(x.planet1)} – ${planetName(x.planet2)}`, hi ? x.nameHi : x.nameEn, x.orbText])}
              />
            </>
          )}
        </Stack>
      </PatrikaPage>

      <PatrikaPage
        {...next()}
        title={t("Bhav Chalit Kundli (Nirayana)", "निरयण भाव चलित कुंडली")}
        subtitle={unknown ? t("Drawn from Moon sign (birth time unknown)", "जन्म समय अज्ञात — चंद्र राशि से") : t("Visual house placement by exact Bhava cusps", "भाव मध्य के अनुसार ग्रहों की वास्तविक भाव स्थिति")}
      >
        <Stack gap={9}>
          <PatrikaNorthChart
            items={items}
            signIndexes={report.planets.map((x) => (unknown ? x.signIndex : (asc + x.chalitHouse - 1) % 12))}
            ascendant={asc}
            ascLabel={ascLabel}
            label={t("Bhav Chalit chart", "निरयण भाव चलित कुंडली")}
            width={490}
          />
          {!unknown ? (
            <>
              <Heading>{t("Bhav Chalit: middle of each house", "भाव चलित: भाव मध्य")}</Heading>
              <FactGrid
                columns={4}
                size={15}
                items={report.chalit.cusps.map((c) => [`${t("House", "भाव")} ${c.house}`, `${sign(c.signIndex)} ${c.midDms.slice(c.midDms.indexOf(" ") + 1)}`])}
              />
              <Note>
                {report.chalit.shiftedPlanets.length
                  ? `${t("Planets that shift house in Chalit", "चलित में भाव बदलने वाले ग्रह")}: ${report.chalit.shiftedPlanets
                      .map((s) => `${planetName(s.key)} ${s.rashiHouse} → ${s.chalitHouse}`)
                      .join(", ")}`
                  : t("No planet changes house in the Chalit chart.", "चलित कुंडली में कोई ग्रह भाव नहीं बदलता।")}
              </Note>
            </>
          ) : moonNote}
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
            head={[t("Planet", "ग्रह"), ...report.vargas.map((v) => vargaLabel(v.code))]}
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

      {karakaReport && (
        <PatrikaPage
          {...next()}
          title={t("Jaimini Karakas, Karakamsha & Lucky Guide", "जैमिनी कारक, कारकांश एवं शुभ विचार")}
          subtitle={t("7 Chara Karakas by degree in sign · Navamsa Karakamsha · Shubh days, colours & gems", "राशि अंश अनुसार 7 चर कारक, नवांश कारकांश एवं शुभ दिन, रंग व रत्न")}
        >
          <Stack gap={9}>
            <Heading>{t("Jaimini Chara Karakas (7-Planet Scheme)", "जैमिनी चर कारक (सप्त कारक पद्धति)")}</Heading>
            <PTable
              size={14}
              highlight={(r) => r === 0}
              head={[t("Code", "कोड"), t("Karaka", "कारक"), t("Planet", "ग्रह"), t("Sign", "राशि"), t("Degree", "अंश"), t("Significance", "मुख्य विषय")]}
              rows={karakaReport.karakas.map((k) => [
                k.code,
                hi ? k.labelHi : k.labelEn,
                <span key={k.code} style={{ color: getPlanetColor(k.planetKey).ink, fontWeight: 800 }}>
                  {planetName(k.planetKey)}
                </span>,
                hi ? k.signHi : k.signEn,
                k.dms,
                hi ? k.roleHi : k.roleEn,
              ])}
            />
            <Note>
              <b>{t("Karakamsha Sign (Atmakaraka in D9 Navamsa)", "कारकांश राशि (नवांश में आत्मकारक)")}:</b>{" "}
              {`${hi ? karakaReport.karakamshaSignHi : karakaReport.karakamshaSignEn} (${t("Atmakaraka", "आत्मकारक")}: ${planetName(karakaReport.atmakaraka.planetKey)})`}
            </Note>
            <Heading>{t("Lucky & Avoid Guide (Shubh Vichar)", "शुभ विचार (शुभ व वर्ज्य)")}</Heading>
            <FactGrid
              columns={3}
              size={14.5}
              items={[
                [t("Lucky days (general)", "शुभ दिन (सामान्य)"), shubh.luckyDaysGeneral[lang]],
                [t("Lucky days (career)", "शुभ दिन (कार्य / विद्या)"), shubh.luckyDaysCareer[lang]],
                [t("Lucky days (travel)", "शुभ दिन (यात्रा)"), shubh.luckyDaysTravel[lang]],
                [t("Lucky days (health)", "शुभ दिन (स्वास्थ्य)"), shubh.luckyDaysHealth[lang]],
                [t("Days to avoid", "वर्ज्य / सावधानी दिन"), shubh.avoidDays[lang]],
                [t("Lucky numbers", "शुभ अंक"), shubh.luckyNumbers],
                [t("Numbers to avoid", "वर्ज्य अंक"), shubh.avoidNumbers],
                [t("Lucky colours", "शुभ रंग"), shubh.luckyColors[lang]],
                [t("Colours to avoid", "वर्ज्य रंग"), shubh.avoidColors[lang]],
                [t("Primary gemstone", "मुख्य रत्न"), shubh.gemstone[lang]],
                [t("Recommended metal", "उपयुक्त धातु"), shubh.metal[lang]],
                [t("Alternate stone", "उपरत्न"), shubh.altStone[lang]],
              ]}
            />
            <Note tone="warn">
              {t(
                "Always confirm gemstone selection, weight, and wearing muhurat with Pandit Ji before wearing any ratna.",
                "कोई भी रत्न धारण करने से पूर्व पंडित जी से रत्न, वजन व शुभ मुहूर्त की पुष्टि अवश्य करें।"
              )}
            </Note>
          </Stack>
        </PatrikaPage>
      )}

      <PatrikaPage
        {...next()}
        title={t("All Dashas: Complete Sequence & Periods", "सभी दशाएँ: संपूर्ण क्रम एवं अवधि")}
        subtitle={`${t("Balance at birth", "जन्म समय भोग्य दशा")}: ${word(report.vimshottari.balanceLord)} ${report.vimshottari.balanceYears}${t("y", " व")} ${report.vimshottari.balanceMonths}${t("m", " मा")} ${report.vimshottari.balanceDays}${t("d", " दि")} · ${t("shaded row: running now", "रंगीन पंक्ति: वर्तमान")}`}
      >
        <Stack gap={7}>
          {fiveLevel ? (
            <>
              <Heading>{t("1. Active 5-Level Dasha Sequence (MD → AD → PD → SD → PrD)", "1. वर्तमान 5-स्तरीय दशा क्रम (महादशा → प्राण दशा)")}</Heading>
              <PTable
                size={13.5}
                highlight={(r) => r === 4}
                head={[t("Level", "स्तर"), t("Planet Path", "ग्रह क्रम"), t("Period", "अवधि"), t("From (IST)", "प्रारंभ"), t("To (IST)", "समाप्ति")]}
                rows={[
                  [t("Mahadasha", "महादशा"), planetName(fiveLevel.mahadasha.lord), formatDashaSpan(fiveLevel.mahadasha.durationDays, lang), fiveLevel.mahadasha.startIst, fiveLevel.mahadasha.endIst],
                  [t("Antardasha", "अंतर्दशा"), `${planetName(fiveLevel.mahadasha.lord)} / ${planetName(fiveLevel.antardasha.lord)}`, formatDashaSpan(fiveLevel.antardasha.durationDays, lang), fiveLevel.antardasha.startIst, fiveLevel.antardasha.endIst],
                  [t("Pratyantar", "प्रत्यंतर"), `${planetName(fiveLevel.antardasha.lord)} / ${planetName(fiveLevel.pratyantar.lord)}`, formatDashaSpan(fiveLevel.pratyantar.durationDays, lang), fiveLevel.pratyantar.startIst, fiveLevel.pratyantar.endIst],
                  [t("Sookshma", "सूक्ष्म"), `${planetName(fiveLevel.pratyantar.lord)} / ${planetName(fiveLevel.sookshma.lord)}`, formatDashaSpan(fiveLevel.sookshma.durationDays, lang), fiveLevel.sookshma.startIst, fiveLevel.sookshma.endIst],
                  [t("Praana", "प्राण"), `${planetName(fiveLevel.sookshma.lord)} / ${planetName(fiveLevel.praana.lord)}`, formatDashaSpan(fiveLevel.praana.durationDays, lang), fiveLevel.praana.startIst, fiveLevel.praana.endIst],
                ]}
              />
            </>
          ) : null}
          <Heading>{t("2. Vimshottari Mahadasha (120-Year Sequence)", "2. विंशोत्तरी महादशा (120 वर्ष क्रम)")}</Heading>
          <PTable
            size={14}
            head={[t("Mahadasha", "महादशा"), t("Period", "अवधि"), t("From", "से"), t("To", "तक"), t("Age", "आयु")]}
            highlight={(r) => Boolean(life[r]?.isCurrent)}
            rows={life.map((m) => [word(m.lord), formatDashaSpan(spanDays(m.startDate, m.endDate), lang), date(m.startDate), date(m.endDate), `${ageAt(m.startDate)}–${ageAt(m.endDate)}`])}
          />
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
            <div>
              <Heading>{t("3. Yogini Dasha (36 Years)", "3. योगिनी दशा (36 वर्ष)")}</Heading>
              <PTable
                size={12.5}
                head={[t("Yogini", "योगिनी"), t("Period", "अवधि"), t("From", "से"), t("To", "तक")]}
                highlight={(r) => Boolean(yogini[r]?.isCurrent)}
                rows={yogini.map((y) => [word(y.yogini), formatDashaSpan(spanDays(y.startDate, y.endDate), lang), date(y.startDate), date(y.endDate)])}
              />
            </div>
            <div>
              <Heading>{t("4. Jaimini Chara Dasha", "4. जैमिनी चर दशा")}</Heading>
              <PTable
                size={12.5}
                head={[t("Sign", "राशि"), t("Period", "अवधि"), t("From", "से"), t("To", "तक")]}
                highlight={(r) => Boolean(chara[r]?.isCurrent)}
                rows={chara.map((c) => [hi ? c.signHi : c.signEn, formatDashaSpan(spanDays(c.startDate, c.endDate), lang), date(c.startDate), date(c.endDate)])}
              />
            </div>
          </div>
        </Stack>
      </PatrikaPage>

      {[0, 1, 2, 3, 4].map((sheet) => (
        <PatrikaPage
          key={`antardasha-${sheet}`}
          {...next()}
          title={`${t("Dasha Sequence · Mahadasha & Antardasha", "दशा क्रम · महादशा व अंतर्दशा")} ${sheet + 1} ${t("of", "/")} 5`}
          subtitle={t("Complete chronological 120-year sequence with duration · shaded row: running now", "अवधि सहित संपूर्ण 120 वर्ष क्रमिक महादशा व अंतर्दशा तालिका · रंगीन पंक्ति: वर्तमान")}
        >
          <Stack gap={10}>{life.slice(sheet * 2, sheet * 2 + 2).map((m, k) => mahadashaBlock(m, sheet * 2 + k))}</Stack>
        </PatrikaPage>
      ))}

      {/* 4 Full Pages of Pratyantar Dasha (36 Antardashas × 9 Pratyantars ≈ 45–60 years) */}
      {(() => {
        const curIdx = Math.max(0, life.findIndex((m) => m.isCurrent));
        const startIdx = Math.max(0, Math.min(life.length - 4, curIdx - 1));
        const pratyantarMds = life.slice(startIdx, startIdx + 4);
        return pratyantarMds.map((mdItem, pageOff) => {
          const mdLordKey = mdItem.lord as PlanetKey;
          const mdShort = planetName(mdLordKey);
          return (
            <PatrikaPage
              key={`pratyantar-${pageOff}`}
              {...next()}
              title={`${t("Pratyantar Dasha", "प्रत्यंतर दशा")} ${pageOff + 1}/4 · ${mdShort} ${t("MD", "महादशा")}`}
              subtitle={`${date(mdItem.startDate)} – ${date(mdItem.endDate)} (${formatDashaSpan(spanDays(mdItem.startDate, mdItem.endDate), lang)})${mdItem.isCurrent ? ` · ★ ${t("RUNNING NOW", "वर्तमान महादशा")}` : ""} · ${t("9 Antardashas × 9 Pratyantars", "9 अंतर्दशा × 9 प्रत्यंतर")}`}
            >
              <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 7 }}>
                {mdItem.antardashas.map((ad, ai) => {
                  const adKey = ad.lord as PlanetKey;
                  const pds = getPratyantarDashas(ad);
                  const adCol = getPlanetColor(adKey).ink;
                  const adSpan = formatDashaSpan(spanDays(ad.startDate, ad.endDate), lang);
                  return (
                    <div
                      key={`${adKey}-${ai}`}
                      style={{
                        border: `1.5px solid ${ad.isCurrent ? RED : GOLD}`,
                        borderRadius: 8,
                        overflow: "hidden",
                        background: "#FFFCF4",
                      }}
                    >
                      <div
                        style={{
                          background: ad.isCurrent ? RED : "#FFF3DA",
                          color: ad.isCurrent ? "#FFF4D6" : adCol,
                          padding: "4px 6px",
                          borderBottom: `1.5px solid ${GOLD}`,
                          fontSize: 12.5,
                          fontWeight: 800,
                          textAlign: "center",
                          lineHeight: 1.25,
                        }}
                      >
                        <div>{`${mdShort} / ${planetName(adKey)} · ${adSpan}${ad.isCurrent ? " ★" : ""}`}</div>
                        <div style={{ fontSize: 10.5, fontWeight: 600, opacity: ad.isCurrent ? 0.92 : 0.8 }}>
                          {`${date(ad.startDate)} – ${date(ad.endDate)}`}
                        </div>
                      </div>
                      <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 10.5, lineHeight: 1.28 }}>
                        <tbody>
                          {pds.map((pd, ri) => (
                            <tr
                              key={`${pd.lord}-${ri}`}
                              data-ink={ad.isCurrent && pd.isCurrent ? "mark" : undefined}
                              style={{
                                background: ad.isCurrent && pd.isCurrent ? "#FFE08A" : ri % 2 ? "#FFF8E8" : "#FFFCF4",
                                borderBottom: ri < 8 ? "1px solid #EBD6A8" : "none",
                              }}
                            >
                              <td style={{ padding: "2.5px 4px", fontWeight: 700, color: getPlanetColor(pd.lord).ink, whiteSpace: "nowrap" }}>
                                {planetName(pd.lord)}
                              </td>
                              <td style={{ padding: "2.5px 3px", textAlign: "center", fontWeight: ad.isCurrent && pd.isCurrent ? 800 : 500, whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums" }}>
                                {`${formatDashaIst(pd.startMs, false).slice(0, 5)}–${formatDashaIst(pd.endMs, false)}`}
                              </td>
                              <td style={{ padding: "2.5px 4px", textAlign: "right", fontWeight: 700, color: "#7A5612", whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums" }}>
                                {formatDashaSpan(pd.durationDays, lang)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  );
                })}
              </div>
            </PatrikaPage>
          );
        });
      })()}

      {/* Page 17: Sookshma & Praana Dasha (5-Level Running Now with IST Timestamps & Duration) */}
      <PatrikaPage
        {...next()}
        title={t("Dasha Sequence · Sookshma & Praana Dasha", "दशा क्रम · सूक्ष्म एवं प्राण दशा")}
        subtitle={t("Complete 5-level Vimshottari sequence with exact IST date, time & period", "संपूर्ण 5-स्तरीय विंशोत्तरी दशा क्रम (सटीक भारतीय समय एवं अवधि सहित)")}
      >
        {fiveLevel ? (
          <Stack gap={9}>
            <Heading>{t("Active 5-Level Dasha Sequence (Running Now)", "वर्तमान 5-स्तरीय सक्रिय दशा क्रम")}</Heading>
            <PTable
              size={14}
              highlight={(r) => r === 4}
              head={[t("Level", "स्तर"), t("Full Sequence Path", "संपूर्ण दशा क्रम"), t("From (IST)", "प्रारंभ (भारतीय समय)"), t("To (IST)", "समाप्ति (भारतीय समय)"), t("Period", "अवधि")]}
              rows={[
                [t("1. Mahadasha", "1. महादशा"), planetName(fiveLevel.mahadasha.lord), fiveLevel.mahadasha.startIst, fiveLevel.mahadasha.endIst, formatDashaSpan(fiveLevel.mahadasha.durationDays, lang)],
                [t("2. Antardasha", "2. अंतर्दशा"), `${planetName(fiveLevel.mahadasha.lord)} / ${planetName(fiveLevel.antardasha.lord)}`, fiveLevel.antardasha.startIst, fiveLevel.antardasha.endIst, formatDashaSpan(fiveLevel.antardasha.durationDays, lang)],
                [t("3. Pratyantar", "3. प्रत्यंतर"), `${planetName(fiveLevel.mahadasha.lord)} / ${planetName(fiveLevel.antardasha.lord)} / ${planetName(fiveLevel.pratyantar.lord)}`, fiveLevel.pratyantar.startIst, fiveLevel.pratyantar.endIst, formatDashaSpan(fiveLevel.pratyantar.durationDays, lang)],
                [t("4. Sookshma", "4. सूक्ष्म"), `${planetName(fiveLevel.antardasha.lord)} / ${planetName(fiveLevel.pratyantar.lord)} / ${planetName(fiveLevel.sookshma.lord)}`, fiveLevel.sookshma.startIst, fiveLevel.sookshma.endIst, formatDashaSpan(fiveLevel.sookshma.durationDays, lang)],
                [t("5. Praana", "5. प्राण"), `${planetName(fiveLevel.pratyantar.lord)} / ${planetName(fiveLevel.sookshma.lord)} / ${planetName(fiveLevel.praana.lord)}`, fiveLevel.praana.startIst, fiveLevel.praana.endIst, formatDashaSpan(fiveLevel.praana.durationDays, lang)],
              ]}
            />
            <Heading>{`${t("Sookshma Dasha inside", "सूक्ष्म दशा ·")} ${planetName(fiveLevel.mahadasha.lord)} / ${planetName(fiveLevel.antardasha.lord)} / ${planetName(fiveLevel.pratyantar.lord)}`}</Heading>
            <PTable
              size={14}
              highlight={(r) => Boolean(fiveLevel.sookshmas[r]?.isCurrent)}
              head={[t("Sookshma (SD)", "सूक्ष्म दशा"), t("From (IST)", "प्रारंभ (भारतीय समय)"), t("To (IST)", "समाप्ति (भारतीय समय)"), t("Period", "अवधि")]}
              rows={fiveLevel.sookshmas.map((sd) => [
                <span key={sd.lord} style={{ color: getPlanetColor(sd.lord).ink, fontWeight: 700 }}>
                  {`${planetName(fiveLevel.pratyantar.lord)} / ${planetName(sd.lord)}${sd.isCurrent ? " ★" : ""}`}
                </span>,
                sd.startIst,
                sd.endIst,
                formatDashaSpan(sd.durationDays, lang),
              ])}
            />
            <Heading>{`${t("Praana Dasha inside", "प्राण दशा ·")} ${planetName(fiveLevel.pratyantar.lord)} / ${planetName(fiveLevel.sookshma.lord)}`}</Heading>
            <PTable
              size={14}
              highlight={(r) => Boolean(fiveLevel.praanas[r]?.isCurrent)}
              head={[t("Praana (PrD)", "प्राण दशा"), t("From (IST)", "प्रारंभ (भारतीय समय)"), t("To (IST)", "समाप्ति (भारतीय समय)"), t("Period", "अवधि")]}
              rows={fiveLevel.praanas.map((prd) => [
                <span key={prd.lord} style={{ color: getPlanetColor(prd.lord).ink, fontWeight: 700 }}>
                  {`${planetName(fiveLevel.sookshma.lord)} / ${planetName(prd.lord)}${prd.isCurrent ? " ★" : ""}`}
                </span>,
                prd.startIst,
                prd.endIst,
                formatDashaSpan(prd.durationDays, lang),
              ])}
            />
            <Note>
              {t(
                "Note: Sookshma and Praana dashas shift within days or hours. Confirm exact birth time with Pandit Ji when timing delicate muhurats using Praana dasha.",
                "नोट: सूक्ष्म व प्राण दशा कुछ दिनों या घंटों में बदलती हैं। सूक्ष्म मुहूर्त विचार से पूर्व पंडित जी से सटीक जन्म समय की पुष्टि अवश्य करें।"
              )}
            </Note>
          </Stack>
        ) : null}
      </PatrikaPage>

      {/* 2 Pages: Yogini Dasha — All 15 Cycles × 8 Antardashas */}
      {[0, 1].map((yPage) => {
        const chunk = report.yogini.periods.slice(yPage * 8, yPage * 8 + (yPage === 0 ? 8 : 7));
        return (
          <PatrikaPage
            key={`yogini-full-${yPage}`}
            {...next()}
            title={`${t("Yogini Dasha · Antardasha Details", "योगिनी दशा · अंतर्दशा विस्तार")} ${yPage + 1}/2`}
            subtitle={t("Complete 15 cycles with all 8 Antardashas in sequence · shaded row: running now", "सभी 15 चक्र व प्रत्येक की 8 अंतर्दशाएँ क्रमानुसार · रंगीन पंक्ति: वर्तमान")}
          >
            <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 8 }}>
              {chunk.map((yp, idx) => (
                <div
                  key={`${yp.yogini}-${yPage}-${idx}`}
                  style={{
                    border: `1.5px solid ${yp.isCurrent ? RED : GOLD}`,
                    borderRadius: 8,
                    overflow: "hidden",
                    background: "#FFFCF4",
                  }}
                >
                  <div
                    style={{
                      background: yp.isCurrent ? RED : "#FFF3DA",
                      color: yp.isCurrent ? "#FFF4D6" : RED,
                      padding: "3.5px 7px",
                      borderBottom: `1.5px solid ${GOLD}`,
                      fontSize: 12,
                      fontWeight: 800,
                      display: "flex",
                      justifyContent: "space-between",
                    }}
                  >
                    <span>{`${yPage * 8 + idx + 1}. ${word(yp.yogini)} (${planetName(yp.lord as PlanetKey)})${yp.isCurrent ? " ★" : ""}`}</span>
                    <span>{`${date(yp.startDate)}–${date(yp.endDate)}`}</span>
                  </div>
                  <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 10.5, lineHeight: 1.25 }}>
                    <tbody>
                      {yp.sub.map((sb, si) => (
                        <tr
                          key={`${sb.yogini}-${si}`}
                          style={{
                            background: sb.isCurrent ? "#FFE08A" : si % 2 ? "#FFF8E8" : "#FFFCF4",
                            borderBottom: si < yp.sub.length - 1 ? "1px solid #EBD6A8" : "none",
                          }}
                        >
                          <td style={{ padding: "2px 6px", fontWeight: 700, color: INK }}>{word(sb.yogini)}</td>
                          <td style={{ padding: "2px 6px", textAlign: "right", fontVariantNumeric: "tabular-nums" }}>
                            {`${date(sb.startDate)} – ${date(sb.endDate)}`}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ))}
            </div>
          </PatrikaPage>
        );
      })}

      {/* 2 Pages: Jaimini Chara Dasha — All 12 Mahadashas × 12 Rashi Antardashas */}
      {[0, 1].map((cPage) => {
        const chunk = chara.slice(cPage * 6, cPage * 6 + 6);
        return (
          <PatrikaPage
            key={`chara-full-${cPage}`}
            {...next()}
            title={`${t("Jaimini Chara Dasha · Antardashas", "जैमिनी चर दशा · अंतर्दशा विस्तार")} ${cPage + 1}/2`}
            subtitle={`${hi ? report.charaDasha.directionHi : report.charaDasha.directionEn} · ${t("all 12 signs × 12 Rashi Antardashas", "सभी 12 महादशा × 12 राशि अंतर्दशाएँ")}`}
          >
            <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 8 }}>
              {chunk.map((cp, idx) => (
                <div
                  key={`${cp.signEn}-${cPage}-${idx}`}
                  style={{
                    border: `1.5px solid ${cp.isCurrent ? RED : GOLD}`,
                    borderRadius: 8,
                    overflow: "hidden",
                    background: "#FFFCF4",
                  }}
                >
                  <div
                    style={{
                      background: cp.isCurrent ? RED : "#FFF3DA",
                      color: cp.isCurrent ? "#FFF4D6" : RED,
                      padding: "3.5px 7px",
                      borderBottom: `1.5px solid ${GOLD}`,
                      fontSize: 12,
                      fontWeight: 800,
                      display: "flex",
                      justifyContent: "space-between",
                    }}
                  >
                    <span>{`${cPage * 6 + idx + 1}. ${hi ? cp.signHi : cp.signEn} (${cp.years}${t("y", " व")})${cp.isCurrent ? " ★" : ""}`}</span>
                    <span>{`${date(cp.startDate)}–${date(cp.endDate)}`}</span>
                  </div>
                  <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 10.2, lineHeight: 1.24 }}>
                    <tbody>
                      {cp.sub.map((sb, si) => (
                        <tr
                          key={`${sb.signEn}-${si}`}
                          style={{
                            background: sb.isCurrent ? "#FFE08A" : si % 2 ? "#FFF8E8" : "#FFFCF4",
                            borderBottom: si < cp.sub.length - 1 ? "1px solid #EBD6A8" : "none",
                          }}
                        >
                          <td style={{ padding: "1.8px 6px", fontWeight: 700, color: INK }}>{hi ? sb.signHi : sb.signEn}</td>
                          <td style={{ padding: "1.8px 6px", textAlign: "right", fontVariantNumeric: "tabular-nums" }}>
                            {`${date(sb.startDate)} – ${date(sb.endDate)}`}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ))}
            </div>
          </PatrikaPage>
        );
      })}

      <PatrikaPage {...next()} title={t("Manglik, Yogas, Sade Sati and Gochar", "मांगलिक, योग, साढ़ेसाती व गोचर")}>
        <Stack gap={7}>
          <Passage title={`${hi ? stripLatinParens(report.manglik.labelHi, lang) : report.manglik.labelEn}${report.manglik.cancelled ? t(" (cancelled)", " (निरस्त)") : ""}`} size={15.5}>
            {hi ? report.manglik.summaryHi : report.manglik.summaryEn}
            {report.manglik.isManglik && !report.manglik.cancelled
              ? ` ${t("Remedies", "उपाय")}: ${(hi ? report.manglik.remediesHi : report.manglik.remediesEn).slice(0, 2).join(" ")}`
              : ""}
          </Passage>
          <Heading>{t("Yogas in this chart", "कुंडली के योग")}</Heading>
          {report.yogas
            .filter((y) => y.present)
            .map((y) => (
              <p key={y.nameEn} style={{ fontSize: 15, lineHeight: 1.35 }}>
                <b style={{ color: y.category === "dosha" ? SAFFRON : "#166534" }}>✔ {hi ? stripLatinParens(y.nameHi, lang) : y.nameEn}:</b> {hi ? stripLatinParens(y.summaryHi, lang) : y.summaryEn}
              </p>
            ))}
          {report.yogas.some((y) => !y.present) && (
            <p style={{ fontSize: 13.5, lineHeight: 1.35 }}>
              <b>{t("Not formed in this chart", "इस कुंडली में नहीं")}:</b>{" "}
              {report.yogas
                .filter((y) => !y.present)
                .map((y) => (hi ? stripLatinParens(y.nameHi, lang) : y.nameEn))
                .join(", ")}
            </p>
          )}
          <Heading>{t("Shani Sade Sati — Lifetime Cycles", "शनि साढ़ेसाती — आजीवन चक्र")}</Heading>
          <Note>
            <b>{hi ? stripLatinParens(report.sadeSati.currentStatusHi, lang) : report.sadeSati.currentStatusEn}</b>
            {" — "}
            {t(
              "Is Sade Sati always harmful? No. Saturn teaches discipline, maturity, and lasting foundations. When Saturn is well-placed or a Yogakaraka, or when the chart holds supportive Dashas, Sade Sati often brings career elevation, property, marriage, and steady recognition.",
              "क्या साढ़ेसाती सदैव अशुभ होती है? नहीं। शनि अनुशासन, परिपक्वता और स्थायी नींव सिखाते हैं। जब शनि कुंडली में शुभ या योगकारक हों अथवा अनुकूल दशा चल रही हो, तो साढ़ेसाती प्रायः पदोन्नति, संपत्ति, विवाह और सम्मान भी प्रदान करती है।"
            )}
          </Note>
          {report.sadeSati.cycles.length > 0 && (
            <PTable
              size={12.2}
              highlight={(r) => Boolean(report.sadeSati.cycles[r]?.isCurrent)}
              head={[t("Cycle", "चक्र"), t("Period", "अवधि"), t("Rising (12th)", "उदय (12वाँ)"), t("Peak (1st)", "शिखर (1ला)"), t("Setting (2nd)", "अस्त (2रा)")]}
              rows={report.sadeSati.cycles.slice(0, 7).map((cy) => [
                `#${cy.cycleNumber}${cy.isCurrent ? " ★" : ""}`,
                `${date(cy.startDate)} – ${date(cy.endDate)}`,
                cy.phases[0] ? `${hi ? cy.phases[0].signHi : cy.phases[0].signEn} (${cy.phases[0].startDate.slice(0, 4)})` : "—",
                cy.phases[1] ? `${hi ? cy.phases[1].signHi : cy.phases[1].signEn} (${cy.phases[1].startDate.slice(0, 4)})` : "—",
                cy.phases[2] ? `${hi ? cy.phases[2].signHi : cy.phases[2].signEn} (${cy.phases[2].startDate.slice(0, 4)})` : "—",
              ])}
            />
          )}
          <Heading>{`${t("Planets in the sky on", "गोचर")} ${date(report.personalGochar.skyDate)}`}</Heading>
          <PTable
            size={13.5}
            head={[t("Planet", "ग्रह"), t("Now in", "वर्तमान राशि"), t("House from Moon", "चंद्र से भाव"), t("Effect", "फल")]}
            rows={report.personalGochar.rows.map((r) => [hi ? r.planetNameHi : r.planetNameEn, hi ? r.signNameHi : r.signNameEn, String(r.fromMoonHouse), VERDICT[r.verdict]])}
          />
        </Stack>
      </PatrikaPage>

      <PatrikaPage
        {...next()}
        title={t("Sudarshan Chakra", "सुदर्शन चक्र")}
        subtitle={t("Inner ring: from Lagna · middle: from Moon · outer: from Sun", "भीतरी वृत्त: लग्न से · मध्य: चंद्र से · बाहरी: सूर्य से")}
      >
        <Stack gap={14}>
          <PatrikaSudarshan report={report.sudarshan} lang={lang} width={700} />
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 6 }}>
            {allPlanets.map((key) => (
              <p key={key} style={{ fontSize: 19, fontWeight: 700, background: "#FFF6DF", border: `1.5px solid ${getPlanetColor(key).border}`, borderRadius: 8, padding: "3px 10px" }}>
                <b style={{ color: getPlanetColor(key).ink, fontSize: 21 }}>{items.find((x) => x.key === key)?.label.replace("*", "")}</b> {planetName(key)}
              </p>
            ))}
          </div>
          <Note>
            {t(
              "Read one slice from the centre outwards: it shows the same house counted from the Lagna, the Moon and the Sun. The number in each cell is the sign.",
              "किसी एक खंड को केंद्र से बाहर की ओर पढ़ें: वही भाव लग्न, चंद्र और सूर्य से गिना हुआ दिखता है। हर कोष्ठ का अंक राशि बताता है।",
            )}
          </Note>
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

      <PatrikaPage {...next()} title={t("Falādesh 4: Health, Family and Dasha", "फलादेश 4: स्वास्थ्य, परिवार और दशा फल")}>
        <Stack gap={10}>{passages([reading.wellbeing[0]!, reading.wellbeing[2]!, ...reading.dasha], 18.5)}</Stack>
      </PatrikaPage>

      <PatrikaPage {...next()} title={t("Falādesh 5: Lifestyle, Routine, Hobbies & Love", "फलादेश 5: रहन-सहन, जीवनचर्या, शौक व प्रेम प्रसंग")}>
        <Stack gap={9}>
          {extraFaladesh.map((block) => (
            <Passage
              key={block.title.en}
              title={block.title[lang]}
              size={18}
              color={block.planet ? getPlanetColor(block.planet).ink : RED}
            >
              {block.text[lang]}
            </Passage>
          ))}
        </Stack>
      </PatrikaPage>

      <PatrikaPage {...next()} title={t("Remedies for Your Chart", "आपकी कुंडली के उपाय")}>
        <Stack gap={9}>
          <Heading>{t("Begin with these planets", "इन ग्रहों से आरंभ करें")}</Heading>
          {careKeys.slice(0, 3).map((key) => (
            <Passage key={key} size={18.5} color={getPlanetColor(key).ink} title={`${planetName(key)} · ${PLANET_PRACTICE[key].deity[lang]}`}>
              {remedyLine(key)}
            </Passage>
          ))}
          <Passage size={18.5} color={getPlanetColor(currentMd.lord as PlanetKey).ink} title={`${t("For the running Mahadasha", "वर्तमान महादशा के लिए")}: ${planetName(currentMd.lord as PlanetKey)}`}>
            {remedyLine(currentMd.lord as PlanetKey)}
          </Passage>
          {doshaRemedies.map(([title, text]) => (
            <Passage key={title} size={18.5} color={SAFFRON} title={title}>
              {text}
            </Passage>
          ))}
          <Heading>{t("Every day at home", "घर पर प्रतिदिन")}</Heading>
          <div style={{ fontSize: 18, lineHeight: 1.75, padding: "9px 13px", borderRadius: 9, border: `1.5px solid ${GOLD}`, background: "#FFF6DF", fontWeight: 600 }}>
            ❖ {t("Begin the day by bowing to your parents and offering water to the rising Sun.", "दिन का आरंभ माता-पिता को प्रणाम और उगते सूर्य को जल देकर करें।")}
            <br />❖ {t(`Remember your Ishta Devata, ${a.ishtaDevataEn}, and light a lamp at dusk.`, `इष्टदेव ${stripLatinParens(a.ishtaDevataHi, lang)} का स्मरण करें और संध्या को दीपक जलाएँ।`)}
            <br />❖ {t("Recite the Gayatri mantra or the Maha Mrityunjaya mantra with a calm mind.", "शांत मन से गायत्री मंत्र या महामृत्युंजय मंत्र का जप करें।")}
            <br />❖ {t(`On ${p.weekdayEn}, your birth weekday, give food to someone in need.`, `अपने जन्म वार ${p.weekdayHi} को किसी ज़रूरतमंद को भोजन कराएँ।`)}
          </div>
        </Stack>
      </PatrikaPage>

      <PatrikaPage
        {...next()}
        title={t("Remedies for the Nine Planets", "नवग्रह उपाय")}
        subtitle={t("Shaded rows: planets that ask for care in your chart", "रंगीन पंक्तियाँ: आपकी कुंडली में ध्यान माँगने वाले ग्रह")}
      >
        <Stack gap={10}>
          <PTable
            size={17}
            align="left"
            head={[t("Planet and day", "ग्रह व वार"), t("Mantra (108 times)", "मंत्र (108 बार)"), t("Charity", "दान"), t("Worship and habit", "पूजा व आचरण")]}
            highlight={(r) => careKeys.includes(allPlanets[r]!)}
            rows={allPlanets.map((key) => [
              <>
                <span style={{ color: getPlanetColor(key).ink }}>{planetName(key)}</span>
                <br />
                {PLANET_REMEDY[key].day[lang]}
              </>,
              PLANET_REMEDY[key].mantra,
              PLANET_REMEDY[key].daan[lang],
              <>
                <b>{PLANET_PRACTICE[key].deity[lang]}.</b> {PLANET_PRACTICE[key].practice[lang]}
              </>,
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
