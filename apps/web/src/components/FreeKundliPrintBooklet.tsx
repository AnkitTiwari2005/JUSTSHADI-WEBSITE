"use client";

/**
 * The printed Janam Patrika: 46 A4 sheets in large type, with North Indian charts, Ghat Chakra, Deep Panchang, Bhav Chalit, 3 Graha Maitri Chakras, complete single-page Jaimini Paddhati, KP Paddhati (Placidus cusps & Sub/Sub-Sub lords), Parashari Graha Drishti (Virupas), Lucky & Trikona Ratna Guide, 3x3 Vimshottari grid, 120 years of dasha, 4-page Pratyantar, full Yogini/Chara Antardashas, dedicated Manglik & Sade Sati pages (with Ashtakavarga bindus), five-page Falādesh, 12 Bhava Falādesh (2p), 27 Nakshatra Falādesh (2p), and two pages of remedies.
 * Each sheet is a <PatrikaPage>, so the page count does not depend on the printer.
 */
import React, { useMemo } from "react";
import {
  ANTARDASHA_FOCUS,
  buildFaladesh,
  computeAvakahadaExtras,
  computeDeepPanchang,
  computeExtraFaladesh,
  computeGrahaDrishtiMatrix,
  computeJaiminiKarakas,
  computeJaiminiPaddhati,
  computeKpSystem,
  computeOuterPlanets,
  computeShubhVichar,
  computeTrikonaRatnas,
  computeTwelveBhavaFaladesh,
  DASHA_MEANING,
  formatDashaCompactIst,
  formatDashaIst,
  formatDashaSpan,
  GANDAMOOL_NAKSHATRAS,
  getCurrentFiveLevelDasha,
  getPraanaDashaWindow,
  getPratyantarDashas,
  HOUSE_THEMES,
  NAKSHATRA_FALADESH_27,
  PLANET_NAMES,
  PLANET_PRACTICE,
  PLANET_REMEDY,
  RASHIS,
  RASHI_LORDS,
  TRIKONA_RATNA_GUIDELINES,
  type AyanamsaSystem,
  type FaladeshBlock,
  type FullPersonKundliReport,
  type PlanetKey,
  type RahuNodeMode,
  currentAndComingDhaiya,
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
  const life = useMemo(() => [...report.vimshottari.periods, report.vimshottari.returning], [report.vimshottari.periods, report.vimshottari.returning]);
  const dashaNowMs = useMemo(() => {
    const dt = report.personalGochar?.skyDate;
    const tm = report.personalGochar?.skyTime;
    const parsed = dt && tm ? Date.parse(`${dt}T${tm}:00+05:30`) : NaN;
    return Number.isFinite(parsed) ? parsed : Date.now();
  }, [report.personalGochar?.skyDate, report.personalGochar?.skyTime]);
  const fiveLevel = useMemo(() => getCurrentFiveLevelDasha(life, dashaNowMs), [life, dashaNowMs]);
  const allPratyantarAds = useMemo(
    () => life.flatMap((mdItem) => mdItem.antardashas.map((ad) => ({ mdItem, ad }))),
    [life]
  );
  const pratyantarChunks = useMemo(() => {
    const out: (typeof allPratyantarAds)[] = [];
    for (let i = 0; i < allPratyantarAds.length; i += 12) out.push(allPratyantarAds.slice(i, i + 12));
    return out;
  }, [allPratyantarAds]);
  const praanaWindowGroups = useMemo(() => getPraanaDashaWindow(life, dashaNowMs, 30), [life, dashaNowMs]);
  const praanaChunks = useMemo(() => {
    const out: (typeof praanaWindowGroups)[] = [];
    for (let i = 0; i < praanaWindowGroups.length; i += 15) out.push(praanaWindowGroups.slice(i, i + 15));
    return out;
  }, [praanaWindowGroups]);
  const totalPages = 42 + pratyantarChunks.length + praanaChunks.length;
  const outerPlanets = useMemo(() => (report.mode === "birth" ? computeOuterPlanets(report) : []), [report]);
  const karakaReport = useMemo(() => (report.mode === "birth" ? computeJaiminiKarakas(report) : null), [report]);
  const jaimini = useMemo(() => (report.mode === "birth" ? computeJaiminiPaddhati(report) : null), [report]);
  const kpSystem = useMemo(() => (report.mode === "birth" ? computeKpSystem(report) : null), [report]);
  const drishtiMatrix = useMemo(() => (report.mode === "birth" ? computeGrahaDrishtiMatrix(report) : null), [report]);
  const trikonaRatnas = useMemo(() => computeTrikonaRatnas(report), [report]);
  const twelveBhavas = useMemo(() => (report.mode === "birth" ? computeTwelveBhavaFaladesh(report) : []), [report]);
  const dhaiyaNow = currentAndComingDhaiya(report.sadeSati);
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
                "The full 40-page Janam Kundli, with planetary positions, divisional charts, dashas and Falādesh, needs the date, time and place of birth.",
                "ग्रह स्थिति, वर्ग कुंडली, दशा और फलादेश सहित 40 पृष्ठ की पूर्ण जन्म कुंडली के लिए जन्म तिथि, समय और स्थान आवश्यक हैं।",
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
        "Birth time is not known: charts and houses are drawn from the Moon sign, degrees are for 12:00 noon, and Dasha dates are approximate.",
        "जन्म समय ज्ञात नहीं है: कुंडली व भाव चंद्र राशि से बनाए गए हैं, अंश दोपहर 12:00 बजे के हैं और दशा तिथियाँ अनुमानित हैं।"
      )}
      {report.moonDoubt ? ` ${report.moonDoubt[lang]}` : ""}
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
  const blank = (label: string, salutation?: string, value?: string, tintIndex = 0, compact = false) => {
    const clean = value?.trim() || "";
    const bg = TINTS[tintIndex % TINTS.length];
    return (
      <div key={label} style={{ border: `1.5px solid ${GOLD}`, borderRadius: 9, padding: compact ? "3.5px 9px 4.5px" : "5px 10px 7px", background: bg }}>
        <p style={{ fontSize: compact ? 13.5 : 15.5, fontWeight: 700, color: RED, lineHeight: 1.25 }}>{label}</p>
        <div style={{ display: "flex", alignItems: "flex-end", gap: 8, minHeight: compact ? 24 : 36 }}>
          {salutation ? <span style={{ fontSize: compact ? 16.5 : 19, fontWeight: 700 }}>{salutation}</span> : null}
          {clean ? (
            <span style={{ flex: 1, fontSize: compact ? 16.5 : 19, fontWeight: 700, color: INK, borderBottom: `1.5px solid ${GOLD}`, paddingBottom: 1.5, overflowWrap: "break-word" }}>
              {clean}
            </span>
          ) : (
            <span style={{ flex: 1, borderBottom: `2px dotted ${INK}`, marginBottom: compact ? 3 : 4 }} />
          )}
        </div>
      </div>
    );
  };

  // The whole 120-year Vimshottari life: nine Mahadashas, then the first lord again up to the 120th birthday.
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
  const next = () => ({ lang, page: ++page, total: totalPages, fitKey });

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

      <PatrikaPage {...next()} title={t("Birth Details, Samvat & Deep Panchang", "जन्म विवरण, संवत एवं सूक्ष्म पंचांग")}>
        <Stack gap={5}>
          <FactGrid
            columns={3}
            size={13.2}
            items={[
              [t("Name", "नाम"), report.name],
              [t("Date of birth", "जन्म तिथि"), `${date(report.dob)} (${hi ? p.weekdayHi : p.weekdayEn})`],
              [t("Time of birth", "जन्म समय"), unknown ? t("Not known", "अज्ञात") : localizeTimeForPatrika(report.time, lang)],
              [t("Place of birth", "जन्म स्थान"), report.place],
              [t("Latitude, longitude", "अक्षांश, रेखांश"), `${report.lat.toFixed(2)}, ${report.lng.toFixed(2)}`],
              [t("Ayanamsa", "अयनांश"), `${ayanamsa === "raman" ? t("Raman", "रमन") : t("Lahiri", "लाहिरी")} ${report.ayanamsaDms}`],
            ]}
          />
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 5 }}>
            {blank(t("Father's name", "पिता का नाम"), t("Shree", "श्री"), patrikaMeta?.fatherName, 0, true)}
            {blank(t("Mother's name", "माता का नाम"), t("Smt.", "श्रीमती"), patrikaMeta?.motherName, 1, true)}
            {blank(t("Grandfather's name", "दादा का नाम"), t("Shree", "श्री"), patrikaMeta?.grandfatherName, 2, true)}
            {blank(t("Gotra", "गोत्र"), undefined, patrikaMeta?.gotra, 3, true)}
          </div>
          {deepPanchang && (
            <>
              <Heading>{t("Samvat, Lunar Month & Ishtakaal", "संवत, चंद्र मास व इष्टकाल")}</Heading>
              <FactGrid
                columns={3}
                size={13.2}
                items={[
                  [t("Vikram Samvat", "विक्रम संवत"), String(p.vikramSamvat)],
                  [t("Shaka Samvat", "शक संवत"), String(p.shakaSamvat)],
                  [t("Ishtakaal (Gh-Pa-Vi)", "इष्टकाल (घटी-पल-विपल)"), unknown ? "—" : `${p.ishtakaal.ghati}:${String(p.ishtakaal.pal).padStart(2, "0")}:${String(p.ishtakaal.vipal).padStart(2, "0")}`],
                  [t("Lunar Month (Amanta)", "चंद्र मास (अमांत)"), hi ? stripLatinParens(p.masaAmantaHi, lang) : p.masaAmantaEn],
                  [t("Lunar Month (Purnimanta)", "चंद्र मास (पूर्णिमांत)"), hi ? stripLatinParens(p.masaPurnimantaHi, lang) : p.masaPurnimantaEn],
                  [t("Weekday", "वार"), hi ? p.weekdayHi : p.weekdayEn],
                ]}
              />
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                <PTable
                  compact
                  size={11.0}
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
                  compact
                  size={11.0}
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
                compact
                size={11.4}
                head={[t("Element", "अंग"), t("At Sunrise", "सूर्योदय कालीन"), t("Ending Time (IST)", "समाप्ति काल"), t("At Birth Time", "जन्म समय पर उदित")]}
                rows={[
                  [t("Tithi", "तिथि"), deepPanchang.tithiAtSunrise, deepPanchang.tithiEnd, deepPanchang.tithiAtBirth],
                  [t("Nakshatra", "नक्षत्र"), deepPanchang.nakshatraAtSunrise, deepPanchang.nakshatraEnd, deepPanchang.nakshatraAtBirth],
                  [t("Yoga", "योग"), deepPanchang.yogaAtSunrise, deepPanchang.yogaEnd, deepPanchang.yogaAtBirth],
                  [t("Karana", "करण"), deepPanchang.karanaAtSunrise, deepPanchang.karanaEnd, deepPanchang.karanaAtBirth],
                ]}
              />
              <p
                style={{
                  fontSize: 11.8,
                  lineHeight: 1.38,
                  padding: "5px 9px",
                  borderRadius: 8,
                  border: `1.5px solid ${GOLD}`,
                  background: "#FFF6DF",
                  fontWeight: 600,
                }}
              >
                {t(
                  "Hours above 24:00 indicate completion after midnight of the birth date (traditional Panchang convention). LMT correction uses 4 minutes per degree from the standard meridian.",
                  "24:00 से अधिक समय का अर्थ जन्म तिथि की मध्यरात्रि के बाद समाप्ति काल है (पारंपरिक पंचांग पद्धति)। स्थानीय समय संस्कार मानक रेखांश से 4 मिनट प्रति अंश के अनुसार है।"
                )}
              </p>
            </>
          )}
        </Stack>
      </PatrikaPage>

      <PatrikaPage
        {...next()}
        title={t("Avakahada & Ghat Chakra", "अवकहड़ा एवं घात चक्र")}
        subtitle={t("Birth Nakshatra attributes, Paya, Varga & classical caution periods", "जन्म नक्षत्र गुण-धर्म, पाया, वर्ग एवं शास्त्रीय घात चक्र")}
      >
        <Stack gap={12}>
          {(() => {
            const gc = getGhatChakraForRashi(a.rashiIndex);
            const kvRows = (pairs: [string, string][]) =>
              pairs.map(([k, v], i) => [
                <span key={`k-${i}`} style={{ fontWeight: 700, color: RED }}>{k}</span>,
                <span key={`v-${i}`} style={{ fontWeight: 600 }}>{v}</span>,
              ]);
            return (
              <div style={{ display: "grid", gridTemplateColumns: "1.03fr 1.05fr", gap: 11, alignItems: "start" }}>
                <div>
                  <Heading>{t("Avakahada Chakra", "अवकहड़ा चक्र")}</Heading>
                  <div style={{ marginTop: 6 }}>
                    <PTable
                      size={15}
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
                  <div style={{ marginTop: 6 }}>
                    <PTable
                      size={15}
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
        <Stack gap={6}>
          {chartName(t("Chandra Kundli (from the Moon)", "चंद्र कुंडली (चंद्रमा से)"))}
          <PatrikaNorthChart items={items} signIndexes={signs} ascendant={a.rashiIndex} label={t("Moon chart", "चंद्र कुंडली")} width={384} />
          {chartName(t("Navamsa Kundli (D9): marriage and fortune", "नवांश कुंडली: विवाह व भाग्य"))}
          <PatrikaNorthChart items={items} signIndexes={d9.planetSignIndices} ascendant={vargaAsc("D9")} ascLabel={ascLabel} label={t("Navamsa chart", "नवांश कुंडली")} width={384} />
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

      <PatrikaPage {...next()} title={t("Ashtakavarga and 12 Houses", "अष्टकवर्ग एवं बारह भाव")} subtitle={t("Bhinna & Sarvashtakavarga (337 bindus) · House significations", "भिन्नाष्टक व सर्वाष्टकवर्ग (337 बिंदु) एवं बारह भावों के विषय")}>
        <Stack gap={12}>
          <Heading>{t("Ashtakavarga (28 or more in total is supportive)", "अष्टकवर्ग (कुल 28 या अधिक अनुकूल)")}</Heading>
          <PTable
            size={15.5}
            head={[t("Planet", "ग्रह"), ...SIGN_SHORT[lang], t("Total", "योग")]}
            highlight={(r) => r === report.ashtakavarga.bav.length}
            rows={[
              ...report.ashtakavarga.bav.map((row) => [planetName(row.planet), ...row.points.map(String), String(row.total)]),
              [t("All (SAV)", "सर्वाष्टक"), ...report.ashtakavarga.savTotals.map(String), String(report.ashtakavarga.grandTotal)],
            ]}
          />
          <Note>
            {t(
              "Signs scoring 28+ bindus in Sarvashtakavarga (SAV) strongly support transiting planets and house results. Scores below 25 ask for patience and steady effort.",
              "सर्वाष्टकवर्ग में 28 या अधिक बिंदु वाली राशियाँ गोचर व भाव फल में विशेष शुभ होती हैं। 25 से कम बिंदु होने पर धैर्य व निरंतर प्रयास लाभकारी रहता है।"
            )}
          </Note>
          <Heading>{t("What each house stands for", "बारह भावों के विषय")}</Heading>
          <PTable
            size={15}
            align="left"
            head={[t("House and sign", "भाव व राशि"), t("Matters", "विषय"), t("House and sign", "भाव व राशि"), t("Matters", "विषय")]}
            rows={[0, 1, 2, 3, 4, 5].map((i) => [i, i + 6].flatMap((h) => [`${h + 1} · ${sign((asc + h) % 12)}`, HOUSE_THEMES[h]![lang]]))}
          />
        </Stack>
      </PatrikaPage>

      {/* Dedicated Page 12: ALL 3 Graha Maitri Chakras (Natural, Temporary & Five-Fold) */}
      <PatrikaPage
        {...next()}
        title={t("Graha Maitri Chakras (All 3)", "ग्रह मैत्री चक्र (नैसर्गिक, तात्कालिक व पंचधा)")}
        subtitle={t("Natural (Naisargika), temporary (Tatkalika) & five-fold (Panchadha) friendship", "तीनों ग्रह मैत्री चक्र एक ही पृष्ठ पर — नैसर्गिक, तात्कालिक एवं पंचधा मैत्री")}
      >
        {(() => {
          const cellStyle = (rel: string): React.CSSProperties => {
            if (rel === "Adhi Mitra") return { background: "#DCFCE7", color: "#14532D", fontWeight: 800 };
            if (rel === "Mitra") return { background: "#ECFDF5", color: "#166534", fontWeight: 700 };
            if (rel === "Adhi Shatru") return { background: "#FEE2E2", color: "#7F1D1D", fontWeight: 800 };
            if (rel === "Shatru") return { background: "#FFF1F2", color: "#9F1239", fontWeight: 700 };
            return { color: "#4A2511", fontWeight: 600 };
          };
          const renderMaitri = (matrix: { planet: PlanetKey; relations: string[] }[]) => (
            <table className="js-table" style={{ fontSize: 12.2, tableLayout: "fixed" }}>
              <thead>
                <tr>
                  <th style={{ textAlign: "left", width: "13%" }}>{t("Planet", "ग्रह")}</th>
                  {report.grahaMaitri.planets.map((pk) => (
                    <th key={pk} style={{ textAlign: "center", whiteSpace: "nowrap" }}>{planetName(pk)}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {matrix.map((row, ri) => (
                  <tr key={row.planet} style={{ background: ri % 2 ? "#FFF3DA" : "#FFFCF4" }}>
                    <td style={{ textAlign: "left", fontWeight: 800, whiteSpace: "nowrap", color: getPlanetColor(row.planet).ink }}>{planetName(row.planet)}</td>
                    {row.relations.map((rel, ci) => (
                      <td key={ci} style={{ textAlign: "center", whiteSpace: "nowrap", ...(rel === "—" ? { color: "#9A7B56" } : cellStyle(rel)) }}>
                        {word(rel)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          );
          return (
            <Stack gap={8}>
              <Heading>{t("1. Naisargika Maitri (Natural / Permanent Friendship)", "1. नैसर्गिक मैत्री चक्र (स्थायी मैत्री)")}</Heading>
              {renderMaitri(report.grahaMaitri.naturalMatrix)}
              <Heading>{t("2. Tatkalika Maitri (Temporary Friendship in Birth Chart)", "2. तात्कालिक मैत्री चक्र (कुंडली स्थिति अनुसार)")}</Heading>
              {renderMaitri(report.grahaMaitri.temporaryMatrix)}
              <Heading>{t("3. Panchadha Maitri (Five-Fold Combined Friendship)", "3. पंचधा मैत्री चक्र (नैसर्गिक + तात्कालिक)")}</Heading>
              {renderMaitri(report.grahaMaitri.compoundMatrix)}
              <Note>
                {t(
                  "Tatkalika Maitri marks planets placed in the 2nd, 3rd, 4th, 10th, 11th or 12th house from each other as temporary friends (Mitra), and the rest as enemies (Shatru). Panchadha combines both tables.",
                  "तात्कालिक मैत्री में एक-दूसरे से 2रे, 3रे, 4थे, 10वें, 11वें व 12वें भाव में स्थित ग्रह मित्र तथा शेष शत्रु होते हैं। पंचधा मैत्री इन दोनों का संयुक्त परिणाम दर्शाती है।"
                )}
              </Note>
            </Stack>
          );
        })()}
      </PatrikaPage>

      {/* Dedicated Page 13: Complete Single-Page Jaimini Paddhati (जैमिनी पद्धति) */}
      {jaimini && karakaReport && (
        <PatrikaPage
          {...next()}
          title={t("Jaimini Paddhati", "जैमिनी पद्धति")}
          subtitle={t("Chara Karakas, D1, D9, Pad, KL, Swansh, UL, Rashi Drishti & Special Lagnas", "चर कारक, जन्म, नवांश, पद, कारकांश, स्वांश, उपपद कुंडली, जैमिनी दृष्टि एवं विशेष गणनाएँ")}
        >
          {(() => {
            const padaItems = jaimini.arudhaPadas.map((ap) => ({
              key: ap.code,
              label: hi ? ap.labelHi : ap.code,
              color: ap.code === "AL" ? RED : ap.code === "UL" ? "#166534" : "#5C3A21",
            }));
            const padaSigns = jaimini.arudhaPadas.map((ap) => ap.padaSignIndex);
            const chartBox = (node: React.ReactNode, caption: string) => (
              <div style={{ textAlign: "center" }}>
                <p style={{ fontSize: 11.5, fontWeight: 800, color: RED, marginBottom: 2 }}>{caption}</p>
                {node}
              </div>
            );
            return (
              <Stack gap={5.5}>
                {/* 1. Top Section (2x2 balanced): Char Karak Table + Janam + Navamsha + Pad Kundli */}
                <div style={{ display: "grid", gridTemplateColumns: "1.45fr 1fr", gap: 8, alignItems: "center" }}>
                  <div>
                    <Heading>{t("Char Karak Table", "चर कारक चक्र")}</Heading>
                    <div style={{ marginTop: 3 }}>
                      <PTable
                        compact
                        size={10.8}
                        firstColNoWrap
                        colWidths={["12%", "26%", "22%", "20%", "20%"]}
                        highlight={(r) => r === 0}
                        head={[t("Code", "कोड"), t("Karaka", "कारक"), t("Planet", "ग्रह"), t("Sign", "राशि"), t("Deg.", "अंश")]}
                        rows={karakaReport.karakas.map((k) => [
                          hi ? k.codeHi : k.code,
                          hi ? k.labelHi : k.labelEn,
                          <span key={k.code} style={{ color: getPlanetColor(k.planetKey).ink, fontWeight: 800 }}>
                            {planetName(k.planetKey)}
                          </span>,
                          hi ? k.signHi : k.signEn,
                          k.dms.slice(0, k.dms.indexOf("'") + 1),
                        ])}
                      />
                    </div>
                  </div>
                  {chartBox(
                    <PatrikaNorthChart items={items} signIndexes={signs} ascendant={asc} ascLabel={ascLabel} label={t("Janam Kundli", "जन्म कुंडली")} width={166} />,
                    t("Janam Kundli (D1)", "जन्म कुंडली (डी-1)")
                  )}
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                  {chartBox(
                    <PatrikaNorthChart items={items} signIndexes={d9.planetSignIndices} ascendant={vargaAsc("D9")} ascLabel={ascLabel} label={t("Navamsa Kundli", "नवांश कुंडली")} width={166} />,
                    t("Navamsha Kundli (D9)", "नवांश कुंडली (डी-9)")
                  )}
                  {chartBox(
                    <PatrikaNorthChart items={padaItems} signIndexes={padaSigns} ascendant={asc} ascLabel={ascLabel} label={t("Pad Kundli", "पद कुंडली")} width={166} />,
                    t("Pad Kundli (Arudha Pada)", "पद कुंडली (आरूढ़ पद)")
                  )}
                </div>

                {/* 2. Middle Row: 3 Charts side-by-side — Karakamsha (D1 from KL), Swansh (D9 from KL), Upapada (D1 from UL) */}
                <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 6, paddingTop: 2, borderTop: `1px dashed ${GOLD}` }}>
                  {chartBox(
                    <PatrikaNorthChart
                      items={items}
                      signIndexes={signs}
                      ascendant={jaimini.karakamshaSignIndex}
                      ascLabel={t("KL", "का")}
                      label={t("Karakamsha Kundli", "कारकांश कुंडली")}
                      width={162}
                    />,
                    `${t("Karakamsha (D1)", "कारकांश (जन्म)")} · ${sign(jaimini.karakamshaSignIndex)}`
                  )}
                  {chartBox(
                    <PatrikaNorthChart
                      items={items}
                      signIndexes={d9.planetSignIndices}
                      ascendant={jaimini.karakamshaSignIndex}
                      ascLabel={t("KL", "स्वा")}
                      label={t("Swansh Kundli", "स्वांश कुंडली")}
                      width={162}
                    />,
                    `${t("Swansh (D9)", "स्वांश (नवांश)")} · ${sign(jaimini.karakamshaSignIndex)}`
                  )}
                  {chartBox(
                    <PatrikaNorthChart
                      items={items}
                      signIndexes={signs}
                      ascendant={jaimini.upapadaSignIndex}
                      ascLabel={t("UL", "उप")}
                      label={t("Upapada Lagna Kundli", "उपपद लग्न कुंडली")}
                      width={162}
                    />,
                    `${t("Upapada Lagna", "उपपद लग्न")} · ${sign(jaimini.upapadaSignIndex)}`
                  )}
                </div>

                {/* 3. Bottom Section: Left = Jaimini Drishti, Right = Vishesh Gananayein */}
                <div style={{ display: "grid", gridTemplateColumns: "1.12fr 1fr", gap: 8, alignItems: "start", paddingTop: 2, borderTop: `1px dashed ${GOLD}` }}>
                  <div>
                    <Heading>{t("Jaimini Rashi Drishti", "जैमिनी दृष्टि (राशि दृष्टि)")}</Heading>
                    <div style={{ marginTop: 3 }}>
                      <PTable
                        compact
                        size={10.2}
                        align="left"
                        colWidths={["29%", "42%", "29%"]}
                        head={[t("From (Sign)", "स्रोत (राशि)"), t("Aspects Signs", "दृष्टि राशियाँ"), t("Planets Hit", "स्थित ग्रह")]}
                        rows={jaimini.drishtiRows.map((dr) => [
                          `${hi ? dr.sourceLabelHi : dr.sourceLabelEn} (${hi ? dr.sourceSignHi : dr.sourceSignEn})`,
                          (hi ? dr.aspectedSignsHi : dr.aspectedSignsEn).join(", "),
                          (hi ? dr.aspectedPlanetsHi : dr.aspectedPlanetsEn).join(" ") || "—",
                        ])}
                      />
                    </div>
                  </div>
                  <div>
                    <Heading>{t("Special Calculations", "विशेष गणनाएं")}</Heading>
                    <div style={{ marginTop: 3 }}>
                      <PTable
                        compact
                        size={10.2}
                        align="left"
                        colWidths={["44%", "20%", "36%"]}
                        head={[t("Point", "बिंदु"), t("Sign", "राशि"), t("Note", "विवरण")]}
                        rows={jaimini.specialPoints.map((sp) => [
                          hi ? sp.labelHi : sp.labelEn,
                          hi ? sp.signHi : sp.signEn,
                          hi ? sp.noteHi : sp.noteEn,
                        ])}
                      />
                    </div>
                  </div>
                </div>
              </Stack>
            );
          })()}
        </PatrikaPage>
      )}

      {/* Dedicated Page 14: Krishnamurti Paddhati (KP System — Placidus Cusps & Sign/Star/Sub/Sub-Sub Lords) */}
      {/* KP cusps move about one degree every four minutes, so without a birth time the page keeps its number but prints no figures. */}
      {kpSystem && unknown && (
        <PatrikaPage {...next()} title={t("Krishnamurti Paddhati (KP System)", "कृष्णमूर्ति पद्धति (के.पी. कुंडली)")}>
          <Note>
            {t(
              "KP house cusps and sub-lords need the exact birth time. It was not given, so this page is left blank instead of printing figures that could be wrong.",
              "के.पी. भाव कस्प व उप स्वामी के लिए सटीक जन्म समय आवश्यक है। समय न होने के कारण गलत आँकड़े छापने के बजाय यह पृष्ठ रिक्त रखा गया है।"
            )}
          </Note>
        </PatrikaPage>
      )}
      {kpSystem && !unknown && (
        <PatrikaPage
          {...next()}
          title={t("Krishnamurti Paddhati (KP System)", "कृष्णमूर्ति पद्धति (के.पी. कुंडली)")}
          subtitle={`${t("KP Ayanamsa", "के.पी. अयनांश")}: ${kpSystem.ayanamsaDms} · ${t("Placidus House Cusps & Vimshottari Sub-Sub Lords", "प्लेसिडस भाव कस्प व उप-उप स्वामी तालिका")}`}
        >
          <Stack gap={4}>
            <Heading>{t("1. Planetary Positions with KP Lords", "1. ग्रह स्थिति (राशि, नक्षत्र, उप व उप-उप स्वामी)")}</Heading>
            <PTable
              compact
              size={9.8}
              highlight={(r) => r === 0}
              colWidths={["17%", "12%", "13%", "24%", "8%", "8%", "9%", "9%"]}
              head={[
                t("Planet", "ग्रह"),
                t("Sign", "राशि"),
                t("Degree", "अंश"),
                t("Nakshatra (P)", "नक्षत्र (चरण)"),
                t("SL", "रा.स्वा."),
                t("StL", "न.स्वा."),
                t("Sub", "न.उप."),
                t("SS", "उप.उप."),
              ]}
              rows={kpSystem.planets.map((pr) => {
                const isClassic = pr.key !== "Lagna" && pr.key !== "Uranus" && pr.key !== "Neptune" && pr.key !== "Pluto";
                return [
                  <span key={pr.key} style={{ color: isClassic ? getPlanetColor(pr.key as PlanetKey).ink : pr.key === "Lagna" ? RED : "#4A2511", fontWeight: 800 }}>
                    {hi ? pr.nameHi : pr.nameEn}
                    {hi ? pr.statusTagHi : pr.statusTagEn ? ` ${pr.statusTagEn}` : ""}
                  </span>,
                  hi ? pr.signHi : pr.signEn,
                  pr.dms,
                  `${hi ? pr.nakshatraHi : pr.nakshatraEn} (${pr.pada})`,
                  hi ? pr.signLordShortHi : pr.signLordShortEn,
                  hi ? pr.starLordShortHi : pr.starLordShortEn,
                  <b key="sub" style={{ color: RED }}>{hi ? pr.subLordShortHi : pr.subLordShortEn}</b>,
                  hi ? pr.subSubLordShortHi : pr.subSubLordShortEn,
                ];
              })}
            />

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, alignItems: "center", paddingTop: 1 }}>
              <div style={{ textAlign: "center" }}>
                <p style={{ fontSize: 11, fontWeight: 800, color: RED, marginBottom: 2 }}>{t("Janam Kundli (D1 Rashi)", "जन्म कुंडली (राशि)")}</p>
                <PatrikaNorthChart items={items} signIndexes={signs} ascendant={asc} ascLabel={ascLabel} label={t("Janam Kundli", "जन्म कुंडली")} width={160} />
              </div>
              <div style={{ textAlign: "center" }}>
                <p style={{ fontSize: 11, fontWeight: 800, color: RED, marginBottom: 2 }}>{t("KP Bhava Cusp Kundli (Placidus)", "कस्प कुंडली (प्लेसिडस भाव)")}</p>
                <PatrikaNorthChart items={items} signIndexes={kpSystem.planetKpHouseSigns} ascendant={kpSystem.lagnaSignIndex} ascLabel={ascLabel} label={t("KP Cusp Kundli", "कस्प कुंडली")} width={160} />
              </div>
            </div>

            <Heading>{t("2. Bhava Cusps Details (Placidus)", "2. भाव विवरण (कस्प व स्वामी)")}</Heading>
            <PTable
              compact
              size={9.8}
              highlight={(r) => r === 0 || r === 6 || r === 9}
              colWidths={["17%", "12%", "13%", "24%", "8%", "8%", "9%", "9%"]}
              head={[
                t("House Cusp", "भाव कस्प"),
                t("Sign", "राशि"),
                t("Degree", "अंश"),
                t("Nakshatra (P)", "नक्षत्र (चरण)"),
                t("SL", "रा.स्वा."),
                t("StL", "न.स्वा."),
                t("Sub", "न.उप."),
                t("SS", "उप.उप."),
              ]}
              rows={kpSystem.cusps.map((cp) => [
                hi ? cp.labelHi : cp.labelEn,
                hi ? cp.signHi : cp.signEn,
                cp.dms,
                `${hi ? cp.nakshatraHi : cp.nakshatraEn} (${cp.pada})`,
                hi ? cp.signLordShortHi : cp.signLordShortEn,
                hi ? cp.starLordShortHi : cp.starLordShortEn,
                <b key="sub" style={{ color: RED }}>{hi ? cp.subLordShortHi : cp.subLordShortEn}</b>,
                hi ? cp.subSubLordShortHi : cp.subSubLordShortEn,
              ])}
            />
            <Note>
              {t(
                "KP Key: SL = Sign Lord, StL = Star Lord (Nakshatra), Sub = Sub Lord (decides event promise), SS = Sub-Sub Lord. Shaded rows mark Lagna (1st), Marriage (7th), and Career (10th) cusps.",
                "संकेत: रा.स्वा. = राशि स्वामी, न.स्वा. = नक्षत्र स्वामी, न.उप. = उप स्वामी (घटना का मुख्य निर्णयकर्ता), उप.उप. = उप-उप स्वामी। रंगीन पंक्तियाँ लग्न (1), विवाह (7) व कर्म (10) भाव हैं।"
              )}
            </Note>
          </Stack>
        </PatrikaPage>
      )}

      {/* Dedicated Page 15: Parashari Planetary Aspects Matrix (BPHS Sphuta Drishti in Virupas) */}
      {drishtiMatrix && (
        <PatrikaPage
          {...next()}
          title={t("Planetary Aspects (Graha Drishti)", "ग्रहों के बीच दृष्टि (दृष्टि चक्र)")}
          subtitle={t("Parashari Sphuta Drishti (0–60 Virupas; 4/4 = full) · Column aspects Row", "पाराशरी स्फुट दृष्टि (विरूप में 0–60; 4/4 = पूर्ण दृष्टि) · ऊपरी पंक्ति: दृष्टि देने वाले ग्रह")}
        >
          {(() => {
            const cellTone = (v: number): React.CSSProperties => {
              if (v >= 45) return { background: "#DCFCE7", color: "#14532D", fontWeight: 800 };
              if (v >= 30) return { background: "#FEF3C7", color: "#92400E", fontWeight: 700 };
              if (v >= 15) return { background: "#FFF6DF", color: "#7C2D12", fontWeight: 600 };
              if (v >= 8) return { background: "#F8F4EC", color: "#5C3A21", fontWeight: 500 };
              return { color: "#9A7B56" };
            };
            const shortLabel = (key: PlanetKey) => {
              const pObj = report.planets.find((x) => x.key === key);
              return hi ? (pObj?.shortHi ?? key) : (pObj?.shortEn ?? key.slice(0, 2));
            };
            const renderBarChart = (title: string, subtitle: string, values: number[], accent: string) => {
              const W = 285;
              const H = 195;
              const padL = 34;
              const padR = 8;
              const padT = 20;
              const padB = 34;
              const plotW = W - padL - padR;
              const plotH = H - padT - padB;
              const barGap = 6;
              const barW = (plotW - barGap * 8) / 9;
              const ticks = [0, 25, 50, 75, 100];
              return (
                <div style={{ border: `1.5px solid ${GOLD}`, borderRadius: 9, background: "#FFFCF4", padding: "8px 10px" }}>
                  <p style={{ fontSize: 13, fontWeight: 800, color: RED, textAlign: "center" }}>{title}</p>
                  <p style={{ fontSize: 10.5, color: "#5C3A21", textAlign: "center", marginBottom: 4 }}>{subtitle}</p>
                  <svg role="img" aria-label={title} viewBox={`0 0 ${W} ${H}`} style={{ width: "100%", height: "auto", display: "block" }}>
                    <title>{title}</title>
                    {ticks.map((tk) => {
                      const y = padT + plotH - (tk / 100) * plotH;
                      return (
                        <g key={tk}>
                          <line x1={padL} x2={W - padR} y1={y} y2={y} stroke={tk === 0 ? INK : "#E5D3B3"} strokeWidth={tk === 0 ? 1 : 0.7} strokeDasharray={tk === 0 ? undefined : "3 3"} />
                          <text x={padL - 5} y={y + 3} fontSize={8.5} textAnchor="end" fill="#5C3A21" fontWeight={600}>{tk}%</text>
                        </g>
                      );
                    })}
                    {drishtiMatrix.planets.map((pk, i) => {
                      const pct = values[i] ?? 0;
                      const h = (pct / 100) * plotH;
                      const x = padL + i * (barW + barGap);
                      const y = padT + plotH - h;
                      return (
                        <g key={pk}>
                          <rect
                            data-ink={pct > 0 ? "bar" : undefined}
                            x={x}
                            y={y}
                            width={barW}
                            height={Math.max(0, h)}
                            rx={2}
                            fill={i === 0 ? "#E5D3B3" : accent}
                          />
                          {pct > 0 && (
                            <g>
                              <rect data-ink="label-bg" x={x + barW / 2 - 9} y={Math.max(10, y - 4) - 6.5} width={18} height={9.5} rx={2} fill="#FFFCF4" stroke="none" />
                              <text x={x + barW / 2} y={Math.max(10, y - 4)} fontSize={7.8} textAnchor="middle" fill={INK} fontWeight={700}>
                                {pct}
                              </text>
                            </g>
                          )}
                          <text x={x + barW / 2} y={H - 18} fontSize={9.5} textAnchor="middle" fill={getPlanetColor(pk).ink} fontWeight={800}>
                            {shortLabel(pk)}
                          </text>
                        </g>
                      );
                    })}
                  </svg>
                </div>
              );
            };
            return (
              <Stack gap={11}>
                <Heading>{t("1. Sphuta Drishti Matrix (Fraction & Virupas)", "1. ग्रहों के बीच दृष्टि तालिका (कोष्ठक में दृष्टि विरूप में)")}</Heading>
                <table className="js-table" style={{ fontSize: 12.2, tableLayout: "fixed" }}>
                  <thead>
                    <tr>
                      <th style={{ textAlign: "left", width: "16%", whiteSpace: "nowrap" }}>{t("On ↓ / By →", "दृष्ट ↓ / द्वारा →")}</th>
                      {drishtiMatrix.planets.map((pk) => (
                        <th key={pk} style={{ textAlign: "center", padding: "5px 2px" }}>{planetName(pk)}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {drishtiMatrix.cells.map((row, ri) => {
                      const rowKey = drishtiMatrix.planets[ri]!;
                      return (
                        <tr key={rowKey} style={{ background: ri % 2 ? "#FFF3DA" : "#FFFCF4" }}>
                          <td style={{ textAlign: "left", fontWeight: 800, color: getPlanetColor(rowKey).ink }}>{planetName(rowKey)}</td>
                          {row.map((cell, ci) => (
                            <td
                              key={ci}
                              style={{
                                textAlign: "center",
                                padding: "6px 2px",
                                fontVariantNumeric: "tabular-nums",
                                ...(ri === ci ? { color: "#9A7B56" } : cellTone(cell.virupas)),
                              }}
                            >
                              {ri === ci
                                ? "—"
                                : cell.virupas === 0
                                ? "—"
                                : cell.fractionLabel
                                ? `${cell.fractionLabel} (${cell.virupas})`
                                : `(${cell.virupas})`}
                            </td>
                          ))}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>

                <div style={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))", gap: 6, fontSize: 11.5, textAlign: "center" }}>
                  <div style={{ background: "#DCFCE7", border: `1px solid ${GOLD}`, borderRadius: 6, padding: "4px 6px", fontWeight: 700, color: "#14532D" }}>
                    {t("4/4 Full (45–60 V)", "4/4 पूर्ण (45–60 वि.)")}
                  </div>
                  <div style={{ background: "#FEF3C7", border: `1px solid ${GOLD}`, borderRadius: 6, padding: "4px 6px", fontWeight: 700, color: "#92400E" }}>
                    {t("3/4 Strong (30–44 V)", "3/4 तीन-चौथाई (30–44)")}
                  </div>
                  <div style={{ background: "#FFF6DF", border: `1px solid ${GOLD}`, borderRadius: 6, padding: "4px 6px", fontWeight: 700, color: "#7C2D12" }}>
                    {t("1/2 Half (15–29 V)", "1/2 आधी (15–29 वि.)")}
                  </div>
                  <div style={{ background: "#F8F4EC", border: `1px solid ${GOLD}`, borderRadius: 6, padding: "4px 6px", fontWeight: 700, color: "#5C3A21" }}>
                    {t("1/4 Quarter (8–14 V)", "1/4 चौथाई (8–14 वि.)")}
                  </div>
                </div>

                <Heading>{t("2. Visual Aspect Strength on the Sun", "2. सूर्य दृष्टि तुलनात्मक आरेख")}</Heading>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                  {renderBarChart(
                    t("Aspects Cast BY Sun", "सूर्य की दृष्टियाँ (अन्य ग्रहों पर)"),
                    t("How strongly Sun aspects each planet", "सूर्य द्वारा प्रत्येक ग्रह पर दृष्टि प्रतिशत"),
                    drishtiMatrix.sunCastsPct,
                    SAFFRON
                  )}
                  {renderBarChart(
                    t("Aspects RECEIVED by Sun", "सूर्य पर दृष्टियाँ (दृष्ट सूर्य)"),
                    t("Strength of each planet's aspect on Sun", "प्रत्येक ग्रह की सूर्य पर दृष्टि प्रतिशत"),
                    drishtiMatrix.sunReceivesPct,
                    RED
                  )}
                </div>

                <Note>
                  {t(
                    "Classical special full aspects (60 virupas): All planets aspect the 7th house fully. Additionally, Mars casts full aspects on the 4th & 8th houses, Jupiter and Rahu/Ketu on the 5th & 9th houses, and Saturn on the 3rd & 10th houses.",
                    "शास्त्रीय विशेष पूर्ण दृष्टियाँ (60 विरूप): सभी ग्रह अपने से 7वें भाव पर पूर्ण दृष्टि रखते हैं। इसके अतिरिक्त मंगल 4थे व 8वें, गुरु तथा राहु/केतु 5वें व 9वें तथा शनि 3रे व 10वें भाव पर पूर्ण दृष्टि डालते हैं।"
                  )}
                </Note>
              </Stack>
            );
          })()}
        </PatrikaPage>
      )}

      {/* Dedicated Page 16: Lucky & Avoid Guide + Trikona Ratna Advisory (Mani Mala + General Instructions) */}
      <PatrikaPage
        {...next()}
        title={t("Lucky Guide & Trikona Ratna Advisory", "शुभ विचार एवं रत्न परामर्श")}
        subtitle={t("Shubh Vichar & Trikona Ratnas — Jeevan (1st), Punya (5th) & Bhagya (9th)", "शुभ व वर्ज्य तालिका एवं जीवन (लग्नेश), पुण्य (पंचमेश) व भाग्य (नवमेश) त्रिकोण रत्न परामर्श")}
      >
        <Stack gap={7.5}>
          <Heading>{t("1. Shubh Vichar Summary", "1. शुभ व वर्ज्य तालिका")}</Heading>
          <FactGrid
            columns={4}
            size={12.6}
            items={[
              [t("Lucky days (general)", "शुभ दिन (सामान्य)"), shubh.luckyDaysGeneral[lang]],
              [t("Lucky days (career)", "शुभ दिन (कार्य / विद्या)"), shubh.luckyDaysCareer[lang]],
              [t("Lucky days (travel)", "शुभ दिन (यात्रा)"), shubh.luckyDaysTravel[lang]],
              [t("Days to avoid", "वर्ज्य दिन"), shubh.avoidDays[lang]],
              [t("Lucky numbers", "शुभ अंक"), shubh.luckyNumbers],
              [t("Numbers to avoid", "वर्ज्य अंक"), shubh.avoidNumbers],
              [t("Lucky colours", "शुभ रंग"), shubh.luckyColors[lang]],
              [t("Colours to avoid", "वर्ज्य रंग"), shubh.avoidColors[lang]],
              [t("Ishta Devata", "इष्टदेव"), hi ? stripLatinParens(a.ishtaDevataHi, lang) : a.ishtaDevataEn],
              [t("Lagna Lord", "लग्न स्वामी"), planetName(lagnaLordKey)],
              [t("Moon Sign Lord", "राशि स्वामी"), hi ? a.rashiLordHi : a.rashiLordEn],
              [t("Nakshatra Lord", "नक्षत्र स्वामी"), word(a.nakshatraLord)],
            ]}
          />

          <div style={{ border: `1.5px solid ${GOLD}`, borderRadius: 9, background: "#FFF6DF", padding: "6px 12px", textAlign: "center" }}>
            <p lang="sa" className="font-serif" style={{ fontSize: 12.6, fontWeight: 700, color: RED, lineHeight: 1.55 }}>
              माणिक्यं तरणेः सुजात्यममलं मुक्ताफलं शीतगोः माहेयस्य च विद्रुमो निगदितः सौम्यस्य गारुत्मतम् ।
              <br />
              देवेज्यस्य च पुष्परागसुराचार्यस्य वज्रं शनेर्नीलं निर्मलमन्ययोश्च गदिते गोमेदवैदूर्यके ॥
            </p>
            <p style={{ fontSize: 10.2, color: "#5C3A21", marginTop: 2 }}>
              {t("Classical Navagraha Ratna verse — Mani Mala (traditional reference)", "मणि माला ग्रंथ से — नवग्रह रत्नों का पारंपरिक उल्लेख")}
            </p>
          </div>

          <Heading>{t("2. Trikona Ratnas (Jeevan, Punya & Bhagya)", "2. त्रिकोण रत्न परामर्श (जीवन, पुण्य व भाग्य रत्न)")}</Heading>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 8 }}>
            {trikonaRatnas.map((rc) => {
              const col = getPlanetColor(rc.lordKey);
              return (
                <div
                  key={rc.kind}
                  style={{
                    border: `1.5px solid ${GOLD}`,
                    borderRadius: 9,
                    overflow: "hidden",
                    background: "#FFFCF4",
                    display: "flex",
                    flexDirection: "column",
                  }}
                >
                  <div style={{ background: RED, color: "#FFF4D6", padding: "6px 8px", textAlign: "center", borderBottom: `1.5px solid ${GOLD}` }}>
                    <p style={{ fontSize: 13.5, fontWeight: 800, lineHeight: 1.2 }}>{hi ? rc.titleHi : rc.titleEn}</p>
                    <p style={{ fontSize: 10.2, marginTop: 1 }}>{hi ? rc.lordRoleHi : rc.lordRoleEn}</p>
                  </div>
                  <div style={{ padding: "7px 8px", fontSize: 11.2, lineHeight: 1.42, display: "flex", flexDirection: "column", gap: 4, flex: 1 }}>
                    <p style={{ textAlign: "center", fontWeight: 800, color: col.ink, background: "#FFF3DA", borderRadius: 6, padding: "2px 4px" }}>
                      {hi ? rc.signHi : rc.signEn} · {planetName(rc.lordKey)}
                    </p>
                    <p><b style={{ color: RED }}>{t("Primary:", "मुख्य रत्न:")}</b> <b>{hi ? rc.primaryHi : rc.primaryEn}</b></p>
                    <p><b style={{ color: RED }}>{t("Upratna:", "उपरत्न:")}</b> {hi ? rc.alternatesHi : rc.alternatesEn}</p>
                    <p><b style={{ color: RED }}>{t("Metal:", "धातु:")}</b> {hi ? rc.metalHi : rc.metalEn}</p>
                    <p><b style={{ color: RED }}>{t("Finger:", "अँगुली:")}</b> {hi ? rc.fingerHi : rc.fingerEn}</p>
                    <p><b style={{ color: RED }}>{t("Day / Time:", "वार / समय:")}</b> {hi ? rc.dayTimeHi : rc.dayTimeEn}</p>
                    <p style={{ fontSize: 10.4, color: "#5C3A21", fontStyle: "italic" }}>{hi ? rc.purposeHi : rc.purposeEn}</p>
                    <div style={{ marginTop: "auto", background: "#FFF6DF", border: `1px solid ${GOLD}`, borderRadius: 6, padding: "4px 6px", textAlign: "center" }}>
                      <p style={{ fontSize: 9.6, fontWeight: 700, color: SAFFRON }}>{t("Energizing Mantra (108x)", "शुद्धि एवं अभिमंत्रण मंत्र (108 बार)")}</p>
                      <p lang="sa" style={{ fontSize: 11, fontWeight: 800, color: INK, marginTop: 1 }}>{rc.mantra}</p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <Heading>{t("3. General Wearing Guidelines", "3. रत्न धारण के सामान्य निर्देश")}</Heading>
          <div style={{ border: `1.5px solid ${GOLD}`, borderRadius: 9, background: "#FFFCF4", padding: "7px 12px", fontSize: 12, lineHeight: 1.52 }}>
            {(hi ? TRIKONA_RATNA_GUIDELINES.hi : TRIKONA_RATNA_GUIDELINES.en).map((line, i) => (
              <p key={i}><b style={{ color: SAFFRON }}>❖</b> {line}</p>
            ))}
          </div>

          <Note tone="warn">
            {t(
              "Important: Always confirm gemstone choice, exact carat weight, trial period (especially for Blue Sapphire / Neelam & Red Coral / Moonga), and wearing muhurat with Pandit Ji before wearing any ratna.",
              "महत्वपूर्ण: विशेषकर नीलम, मूंगा, गोमेद व लहसुनिया सहित कोई भी रत्न धारण करने से पूर्व पंडित जी से रत्न, वजन, परीक्षण अवधि, धातु, अँगुली व शुभ मुहूर्त की पुष्टि अवश्य करें।"
            )}
          </Note>
        </Stack>
      </PatrikaPage>

      <PatrikaPage
        {...next()}
        title={t("All Dashas: Complete Sequence & Periods", "सभी दशाएँ: संपूर्ण क्रम एवं अवधि")}
        subtitle={`${t("Balance at birth", "जन्म समय भोग्य दशा")}: ${word(report.vimshottari.balanceLord)} ${report.vimshottari.balanceYears}${t("y", " व")} ${report.vimshottari.balanceMonths}${t("m", " मा")} ${report.vimshottari.balanceDays}${t("d", " दि")} · ${t("shaded row: running now", "रंगीन पंक्ति: वर्तमान")}`}
      >
        <Stack gap={7}>
          <Heading>{t("1. Vimshottari Mahadasha (120-Year Sequence)", "1. विंशोत्तरी महादशा (120 वर्ष क्रम)")}</Heading>
          <PTable
            size={14}
            head={[t("Mahadasha", "महादशा"), t("Period", "अवधि"), t("From", "से"), t("To", "तक"), t("Age", "आयु")]}
            highlight={(r) => Boolean(life[r]?.isCurrent)}
            rows={life.map((m) => [word(m.lord), formatDashaSpan(spanDays(m.startDate, m.endDate), lang), date(m.startDate), date(m.endDate), `${ageAt(m.startDate)}–${ageAt(m.endDate)}`])}
          />
          {fiveLevel ? (
            <>
              <Heading>{t("2. Active 5-Level Dasha Sequence (MD → AD → PD → SD → PrD)", "2. वर्तमान 5-स्तरीय दशा क्रम (महादशा → प्राण दशा)")}</Heading>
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

      {/* Dedicated Page 16: Kshitiz-Style 3x3 Vimshottari Mahadasha & Antardasha Grid (All 9 MDs on 1 page) */}
      <PatrikaPage
        {...next()}
        title={t("Vimshottari Mahadasha & Antardasha", "विंशोत्तरी महादशा व अंतर्दशा")}
        subtitle={`${t("Balance of Dasha at birth", "दशा का भोग्यकाल")}: ${word(report.vimshottari.balanceLord)} ${report.vimshottari.balanceYears} ${t("yrs", "वर्ष")} ${report.vimshottari.balanceMonths} ${t("mos", "माह")} ${report.vimshottari.balanceDays} ${t("days", "दिन")}`}
      >
        {(() => {
          const VIM_ORDER: PlanetKey[] = ["Ketu", "Venus", "Sun", "Moon", "Mars", "Rahu", "Jupiter", "Saturn", "Mercury"];
          const nine = report.vimshottari.periods.slice(0, 9);
          return (
            <Stack gap={7}>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 9 }}>
                {nine.map((m, idx) => {
                  const mdKey = m.lord as PlanetKey;
                  const mdCol = getPlanetColor(mdKey).ink;
                  const startIdx = VIM_ORDER.indexOf(mdKey);
                  return (
                    <div
                      key={`${mdKey}-${idx}`}
                      style={{
                        border: `1.5px solid ${m.isCurrent ? RED : GOLD}`,
                        borderRadius: 9,
                        overflow: "hidden",
                        background: "#FFFCF4",
                      }}
                    >
                      <div
                        style={{
                          background: m.isCurrent ? RED : "#FFF3DA",
                          color: m.isCurrent ? "#FFF4D6" : mdCol,
                          padding: "4px 8px",
                          borderBottom: `1.5px solid ${GOLD}`,
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          fontSize: 13.5,
                          fontWeight: 800,
                        }}
                      >
                        <span style={{ whiteSpace: "nowrap" }}>{`${planetName(mdKey)} (${m.years} ${t("yrs", "वर्ष")})${m.isCurrent ? " ★" : ""}`}</span>
                      </div>
                      <div
                        style={{
                          padding: "3px 8px",
                          borderBottom: `1px solid ${GOLD}`,
                          background: m.isCurrent ? "#FFF1D6" : "#FFFBF0",
                          fontSize: 11,
                          fontWeight: 700,
                          color: INK,
                          display: "grid",
                          gridTemplateColumns: "auto 1fr",
                          gap: "1px 10px",
                          fontVariantNumeric: "tabular-nums",
                        }}
                      >
                        <span style={{ color: RED }}>{t("From", "से")}</span>
                        <span style={{ textAlign: "right" }}>{date(m.startDate)}</span>
                        <span style={{ color: RED }}>{t("To", "तक")}</span>
                        <span style={{ textAlign: "right" }}>{date(m.endDate)}</span>
                      </div>
                      <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 10.6, lineHeight: 1.32, fontVariantNumeric: "tabular-nums" }}>
                        <tbody>
                          {Array.from({ length: 9 }, (_, j) => {
                            const adKey = VIM_ORDER[(startIdx + j) % 9]!;
                            const hit = m.antardashas.find((ad) => ad.lord === adKey);
                            const isNow = Boolean(m.isCurrent && hit?.isCurrent);
                            return (
                              <tr
                                key={`${mdKey}-${adKey}-${j}`}
                                data-ink={isNow ? "mark" : undefined}
                                style={{
                                  background: isNow ? "#FFE08A" : j % 2 ? "#FFF8E8" : "#FFFCF4",
                                  borderBottom: j < 8 ? "1px solid #EFE0BC" : "none",
                                }}
                              >
                                <td style={{ padding: "2.8px 6px", fontWeight: 700, color: getPlanetColor(adKey).ink, whiteSpace: "nowrap" }}>
                                  {planetName(adKey)}
                                </td>
                                <td style={{ padding: "2.8px 6px", textAlign: "right", fontWeight: isNow ? 800 : 600, whiteSpace: "nowrap", color: hit ? INK : "#9A7B56" }}>
                                  {hit ? `${date(hit.startDate)} – ${date(hit.endDate)}` : "—  —"}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  );
                })}
              </div>
              <Note>
                {t(
                  "All 9 Vimshottari Mahadashas with their 9 Antardashas in sequence. Dashes (—) mark pre-birth Antardashas of the opening Mahadasha. Highlighted card/row indicates the running period.",
                  "सभी 9 विंशोत्तरी महादशाएँ व उनकी 9 अंतर्दशाएँ क्रमानुसार। प्रथम महादशा में (—) जन्म से पूर्व समाप्त हुई अंतर्दशा दर्शाता है। रंगीन कार्ड व पंक्ति वर्तमान दशा को इंगित करती है।"
                )}
              </Note>
            </Stack>
          );
        })()}
      </PatrikaPage>

      {[0, 1, 2, 3, 4].map((sheet) => (
        <PatrikaPage
          key={`antardasha-${sheet}`}
          {...next()}
          title={`${t("Dasha Sequence · Mahadasha & Antardasha", "दशा क्रम · महादशा व अंतर्दशा")} ${sheet + 1}/5`}
          subtitle={t("Complete chronological 120-year sequence with duration · shaded row: running now", "अवधि सहित संपूर्ण 120 वर्ष क्रमिक महादशा व अंतर्दशा तालिका · रंगीन पंक्ति: वर्तमान")}
        >
          <Stack gap={10}>{life.slice(sheet * 2, sheet * 2 + 2).map((m, k) => mahadashaBlock(m, sheet * 2 + k))}</Stack>
        </PatrikaPage>
      ))}

      {/* Full 120-Year Pratyantar Dasha (All 0–120y Mahadashas × Antardashas × 9 Pratyantars in 3x4 grids) */}
      {pratyantarChunks.map((chunk, chunkIdx) => {
        const first = chunk[0]!;
        const last = chunk[chunk.length - 1]!;
        const firstMdName = planetName(first.mdItem.lord as PlanetKey);
        const lastMdName = planetName(last.mdItem.lord as PlanetKey);
        const mdRange = first.mdItem === last.mdItem ? `${firstMdName} ${t("MD", "महादशा")}` : `${firstMdName} – ${lastMdName}`;
        const hasCurrentMd = chunk.some((item) => item.ad.isCurrent);
        return (
          <PatrikaPage
            key={`pratyantar-120y-${chunkIdx}`}
            {...next()}
            title={`${t("Pratyantar Dasha (120 Yrs)", "प्रत्यंतर दशा (120 वर्ष)")} ${chunkIdx + 1}/${pratyantarChunks.length} · ${mdRange}`}
            subtitle={`${date(first.ad.startDate)} – ${date(last.ad.endDate)}${hasCurrentMd ? ` · ★ ${t("ACTIVE", "वर्तमान")}` : ""} · ${t("120-Year Antardasha × 9 Pratyantars", "120 वर्ष अंतर्दशा × 9 प्रत्यंतर")}`}
          >
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: borderStyle === "swastik" ? 7 : 9 }}>
              {chunk.map(({ mdItem, ad }, ai) => {
                const mdShort = planetName(mdItem.lord as PlanetKey);
                const adKey = ad.lord as PlanetKey;
                const pds = getPratyantarDashas(ad, dashaNowMs);
                const adCol = getPlanetColor(adKey).ink;
                const adSpan = formatDashaSpan(spanDays(ad.startDate, ad.endDate), lang);
                const padY = borderStyle === "swastik" ? "2.7px" : "3.1px";
                return (
                  <div
                    key={`${mdItem.lord}-${mdItem.startDate}-${adKey}-${ai}`}
                    style={{
                      border: `1.5px solid ${ad.isCurrent ? RED : GOLD}`,
                      borderRadius: 7,
                      overflow: "hidden",
                      background: "#FFFCF4",
                    }}
                  >
                    <div
                      style={{
                        background: ad.isCurrent ? RED : "#FFF3DA",
                        color: ad.isCurrent ? "#FFF4D6" : adCol,
                        padding: borderStyle === "swastik" ? "3.5px 6px" : "4px 6px",
                        borderBottom: `1px solid ${GOLD}`,
                        fontSize: 11.8,
                        fontWeight: 800,
                        textAlign: "center",
                        lineHeight: 1.22,
                      }}
                    >
                      <div>{`${mdShort} / ${planetName(adKey)} · ${adSpan}${ad.isCurrent ? " ★" : ""}`}</div>
                      <div style={{ fontSize: 10.0, fontWeight: 600 }}>
                        {`${date(ad.startDate)} – ${date(ad.endDate)}`}
                      </div>
                    </div>
                    <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 10.5, lineHeight: 1.26 }}>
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
                            <td style={{ padding: `${padY} 4.5px`, fontWeight: 700, color: getPlanetColor(pd.lord).ink, whiteSpace: "nowrap" }}>
                              {planetName(pd.lord)}
                            </td>
                            <td style={{ padding: `${padY} 3px`, textAlign: "center", fontWeight: ad.isCurrent && pd.isCurrent ? 800 : 500, whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums" }}>
                              {`${formatDashaIst(pd.startMs, false).slice(0, 5)}–${formatDashaIst(pd.endMs, false)}`}
                            </td>
                            <td style={{ padding: `${padY} 4.5px`, textAlign: "right", fontWeight: 700, color: "#7A5612", whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums" }}>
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
      })}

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
              compact
              size={13.5}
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
              compact
              size={13.5}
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

      {/* Dedicated 1-Month (30-Day) Praana Dasha Schedule covering all Sookshma cycles across 1 month */}
      {praanaChunks.map((groupSlice, pIdx) => {
        const firstG = groupSlice[0]!;
        const lastG = groupSlice[groupSlice.length - 1]!;
        // Up to six cycles fit two to a row, in type that can be read without a magnifier.
        const roomy = groupSlice.length <= 6;
        const bodySize = roomy ? 12.4 : borderStyle === "swastik" ? 9.0 : 9.1;
        return (
          <PatrikaPage
            key={`praana-1month-${pIdx}`}
            {...next()}
            title={`${t("Praana Dasha (1-Month Schedule)", "प्राण दशा (आगामी 1 माह)")}${praanaChunks.length > 1 ? ` ${pIdx + 1}/${praanaChunks.length}` : ""}`}
            subtitle={`${formatDashaIst(firstG.sookshma.startMs, true)} – ${formatDashaIst(lastG.sookshma.endMs, true)} · ${praanaWindowGroups.length} ${t("Sookshma cycles × 9 Praanas · next 30 days", "सूक्ष्म चक्र × 9 प्राण दशा · अगले 30 दिन")}`}
          >
            <div style={{ display: "grid", gridTemplateColumns: `repeat(${roomy ? 2 : 3}, minmax(0, 1fr))`, gap: roomy ? 10 : borderStyle === "swastik" ? 5 : 6 }}>
              {groupSlice.map((g, gi) => {
                const isCurSd = g.sookshma.isCurrent;
                const sdCol = getPlanetColor(g.sookshma.lord).ink;
                const sdSpan = formatDashaSpan(g.sookshma.durationDays, lang);
                const padY = roomy ? "3.4px" : borderStyle === "swastik" ? "1.95px" : "2.15px";
                return (
                  <div
                    key={`${g.mdLord}-${g.adLord}-${g.pdLord}-${g.sookshma.lord}-${g.sookshma.startMs}-${gi}`}
                    style={{
                      border: `1.5px solid ${isCurSd ? RED : GOLD}`,
                      borderRadius: 6,
                      overflow: "hidden",
                      background: "#FFFCF4",
                    }}
                  >
                    <div
                      style={{
                        background: isCurSd ? RED : "#FFF3DA",
                        color: isCurSd ? "#FFF4D6" : sdCol,
                        padding: borderStyle === "swastik" ? "2px 4px" : "2.2px 4px",
                        borderBottom: `1px solid ${GOLD}`,
                        fontSize: roomy ? 13 : 9.8,
                        fontWeight: 800,
                        textAlign: "center",
                        lineHeight: 1.16,
                      }}
                    >
                      <div>{`${planetName(g.mdLord)}/${planetName(g.adLord)}/${planetName(g.pdLord)} · ${t("SD", "सू.")}:${planetName(g.sookshma.lord)}${isCurSd ? " ★" : ""}`}</div>
                      <div style={{ fontSize: roomy ? 11.4 : 8.6, fontWeight: 600 }}>
                        {`${formatDashaCompactIst(g.sookshma.startMs)} – ${formatDashaCompactIst(g.sookshma.endMs)} · ${sdSpan}`}
                      </div>
                    </div>
                    <table style={{ width: "100%", borderCollapse: "collapse", fontSize: bodySize, lineHeight: 1.2 }}>
                      <tbody>
                        {g.praanas.map((prd, ri) => (
                          <tr
                            key={`${prd.lord}-${ri}`}
                            data-ink={prd.isCurrent ? "mark" : undefined}
                            style={{
                              background: prd.isCurrent ? "#FFE08A" : ri % 2 ? "#FFF8E8" : "#FFFCF4",
                              borderBottom: ri < 8 ? "1px solid #EBD6A8" : "none",
                            }}
                          >
                            <td style={{ padding: `${padY} 3.5px`, fontWeight: 700, color: getPlanetColor(prd.lord).ink, whiteSpace: "nowrap" }}>
                              {planetName(prd.lord)}
                            </td>
                            <td style={{ padding: `${padY} 2px`, textAlign: "center", fontWeight: prd.isCurrent ? 800 : 500, whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums" }}>
                              {`${formatDashaCompactIst(prd.startMs)}–${formatDashaCompactIst(prd.endMs)}`}
                            </td>
                            <td style={{ padding: `${padY} 3.5px`, textAlign: "right", fontWeight: 700, color: "#7A5612", whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums" }}>
                              {formatDashaSpan(prd.durationDays, lang)}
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
      })}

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
                      gap: 6,
                    }}
                  >
                    <span style={{ whiteSpace: "nowrap" }}>{`${yPage * 8 + idx + 1}. ${word(yp.yogini)} (${planetName(yp.lord as PlanetKey)})${yp.isCurrent ? " ★" : ""}`}</span>
                    <span style={{ whiteSpace: "nowrap" }}>{`${date(yp.startDate)}–${date(yp.endDate)}`}</span>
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
                      gap: 6,
                    }}
                  >
                    <span style={{ whiteSpace: "nowrap" }}>{`${cPage * 6 + idx + 1}. ${hi ? cp.signHi : cp.signEn} (${cp.years}${t("y", " व")})${cp.isCurrent ? " ★" : ""}`}</span>
                    <span style={{ whiteSpace: "nowrap" }}>{`${date(cp.startDate)}–${date(cp.endDate)}`}</span>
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

      {/* Dedicated Page 33: Manglik Dosha & Yogas */}
      <PatrikaPage
        {...next()}
        title={t("Manglik Dosha & Kundli Yogas", "मांगलिक दोष एवं कुंडली योग")}
        subtitle={t("Mars from Lagna, Moon & Venus · Parashari cancellations · Benefic Yogas", "लग्न, चंद्र व शुक्र से मंगल स्थिति, शास्त्रीय परिहार एवं प्रमुख राजयोग")}
      >
        <Stack gap={7}>
          <div style={{ border: `1.5px solid ${GOLD}`, borderRadius: 9, background: "#FFF6DF", padding: "6px 12px", textAlign: "center" }}>
            <p lang="sa" className="font-serif" style={{ fontSize: 13.2, fontWeight: 700, color: RED, lineHeight: 1.5 }}>
              कुज दोष वती देया कुजदोषवते किल । नास्ति दोषो न चानिष्टं दम्पत्योः सुखवर्धनम् ॥
            </p>
            <p style={{ fontSize: 10.6, color: "#5C3A21", marginTop: 1 }}>
              {t(
                "Classical Kuja Samya principle: When both partners share Manglik placement, the dosha neutralizes and harmony flourishes.",
                "मंगल दोष साम्य सिद्धांत: समान मंगल दोष होने पर दोष स्वतः शांत होकर वर-वधू के मध्य दांपत्य सुख व सामंजस्य बढ़ता है।"
              )}
            </p>
          </div>
          <Passage
            title={`${hi ? stripLatinParens(report.manglik.labelHi, lang) : report.manglik.labelEn}${report.manglik.cancelled ? t(" (Cancelled)", " (निरस्त)") : ""}`}
            size={14}
            color={report.manglik.isManglik && !report.manglik.cancelled ? RED : "#166534"}
          >
            {t(
              `In ${report.name}'s chart: ${report.manglik.summaryEn}`,
              `${report.name} की कुंडली में: ${report.manglik.summaryHi}`
            )}
          </Passage>
          <FactGrid
            columns={4}
            size={13.5}
            items={[
              [t("Mars Sign", "मंगल राशि"), sign(report.manglik.marsSignIndex)],
              [t("From Lagna", "लग्न से भाव"), unknown ? t("Unknown", "अज्ञात") : `${report.manglik.marsHouseLagna}`],
              [t("From Moon", "चंद्र से भाव"), `${report.manglik.marsHouseMoon}`],
              [t("From Venus", "शुक्र से भाव"), `${report.manglik.marsHouseVenus}`],
            ]}
          />
          {(hi ? report.manglik.exceptionsHi : report.manglik.exceptionsEn).length > 0 && (
            <>
              <Heading>{t("Parashari Cancellations (Parihara)", "शास्त्रीय परिहार एवं अपवाद")}</Heading>
              <div style={{ border: `1.5px solid ${GOLD}`, borderRadius: 9, background: "#ECFDF5", padding: "6px 11px", fontSize: 12.6, lineHeight: 1.46 }}>
                {(hi ? report.manglik.exceptionsHi : report.manglik.exceptionsEn).map((ex, i) => (
                  <p key={i}><b style={{ color: "#166534" }}>✓</b> {ex}</p>
                ))}
              </div>
            </>
          )}
          <Heading>{t("Traditional Remedies: Mangalwar Vrat & Stotra", "मंगली दोष परिहार एवं मंगल चंडिका स्तोत्र")}</Heading>
          <div style={{ border: `1.5px solid ${GOLD}`, borderRadius: 9, background: "#FFF6DF", padding: "6px 11px", fontSize: 12.2, lineHeight: 1.45 }}>
            {(hi ? report.manglik.remediesHi : report.manglik.remediesEn).map((rem, i) => (
              <p key={i}><b style={{ color: SAFFRON }}>❖</b> {rem}</p>
            ))}
            <p><b style={{ color: SAFFRON }}>❖</b> <b>{t("Mangalwar Vrat:", "मंगलवार व्रत:")}</b>{" "}
              {t(
                "Keep a gentle salt-free fast on Tuesdays; in the evening offer red flowers, red sandalwood, lamp and wheat roti with ghee & jaggery before sunset.",
                "मंगलवार को नमक-रहित सात्विक व्रत रखें; सायंकाल लाल चंदन, लाल पुष्प, दीपक से पूजन कर सूर्यास्त पूर्व गेहूँ की रोटी, घी व गुड़ का प्रसाद ग्रहण करें।"
              )}
            </p>
            <div style={{ marginTop: 5, background: "#FFFCF4", border: `1px solid ${GOLD}`, borderRadius: 7, padding: "5px 10px", textAlign: "center" }}>
              <p style={{ fontSize: 10.6, fontWeight: 700, color: SAFFRON }}>{t("Mangal Chandika Stotra (Recite with calm devotion)", "मंगल चंडिका स्तोत्र (श्रद्धापूर्वक पाठ करें)")}</p>
              <p lang="sa" className="font-serif" style={{ fontSize: 12.2, fontWeight: 700, color: RED, lineHeight: 1.5, marginTop: 2 }}>
                रक्ष रक्ष जगन्मातर्देवि मंगलचंडिके । हारिके विपदां राशे हर्षमंगलकारिके ॥
                <br />
                हर्षमंगलदक्षे च हर्षमंगलदायिके । शुभे मंगलदक्षे च शुभे मंगलचंडिके ॥
                <br />
                मंगले मंगलार्हे च सर्वमंगलमंगले । सदा मंगलदे देवि सर्वेषां मंगलालये ॥
              </p>
            </div>
          </div>
          <Heading>{t("Yogas in this Chart", "कुंडली में बनने वाले प्रमुख योग")}</Heading>
          <Stack gap={4}>
            {report.yogas
              .filter((y) => y.present)
              .map((y) => (
                <p key={y.nameEn} style={{ fontSize: 12.8, lineHeight: 1.38, background: "#FFFCF4", border: "1px solid #E2C992", borderLeft: `4px solid ${y.category === "dosha" ? SAFFRON : "#166534"}`, padding: "4px 9px", borderRadius: 6 }}>
                  <b style={{ color: y.category === "dosha" ? SAFFRON : "#166534" }}>✔ {hi ? stripLatinParens(y.nameHi, lang) : y.nameEn}:</b>{" "}
                  {hi ? stripLatinParens(y.summaryHi, lang) : y.summaryEn}
                </p>
              ))}
          </Stack>
          {report.yogas.some((y) => !y.present) && (
            <Note>
              <b>{t("Checked but not formed in this chart", "इस कुंडली में अनुपस्थित योग")}:</b>{" "}
              {report.yogas
                .filter((y) => !y.present)
                .map((y) => (hi ? stripLatinParens(y.nameHi, lang) : y.nameEn))
                .join(", ")}
            </Note>
          )}
        </Stack>
      </PatrikaPage>

      {/* Dedicated Page 34: Shani Sade Sati & Dhaiya (with Ashtakavarga bindus & duration) */}
      <PatrikaPage
        {...next()}
        title={t("Shani Sade Sati & Dhaiya", "शनि साढ़ेसाती एवं ढैय्या विचार")}
        subtitle={`${t("Current Status", "वर्तमान स्थिति")}: ${hi ? stripLatinParens(report.sadeSati.currentStatusHi, lang) : report.sadeSati.currentStatusEn}`}
      >
        {(() => {
          const moonIdx = ((a.rashiIndex % 12) + 12) % 12;
          const s12 = (moonIdx + 11) % 12;
          const s1 = moonIdx;
          const s2 = (moonIdx + 1) % 12;
          const shaniBav = report.ashtakavarga.bav.find((b) => b.planet === "Saturn")?.points ?? [];
          const sav = report.ashtakavarga.savTotals;
          const phaseCards: { title: string; signIdx: number; bav: number; savVal: number }[] = [
            { title: t("1st Dhaiya · Rising (12th)", "प्रथम ढैय्या · उदय (12वाँ)"), signIdx: s12, bav: shaniBav[s12] ?? 0, savVal: sav[s12] ?? 0 },
            { title: t("2nd Dhaiya · Peak (1st)", "द्वितीय ढैय्या · शिखर (1ला)"), signIdx: s1, bav: shaniBav[s1] ?? 0, savVal: sav[s1] ?? 0 },
            { title: t("3rd Dhaiya · Setting (2nd)", "तृतीय ढैय्या · अस्त (2रा)"), signIdx: s2, bav: shaniBav[s2] ?? 0, savVal: sav[s2] ?? 0 },
          ];
          const toneBadge = (bav: number, savVal: number) =>
            bav >= 4 && savVal >= 28
              ? { bg: "#DCFCE7", fg: "#14532D", label: t("Supportive", "सकारात्मक / शुभ") }
              : bav <= 2 || savVal < 25
              ? { bg: "#FFEDD5", fg: "#9A3412", label: t("Extra Patience", "धैर्य व उपाय") }
              : { bg: "#FEF3C7", fg: "#92400E", label: t("Balanced", "संतुलित") };
          return (
            <Stack gap={4.5}>
              <div style={{ border: `1.5px solid ${GOLD}`, borderRadius: 9, background: "#FFF6DF", padding: "5px 11px", textAlign: "center" }}>
                <p lang="sa" className="font-serif" style={{ fontSize: 12.6, fontWeight: 700, color: RED, lineHeight: 1.42 }}>
                  द्वादशे जन्मगे राशौ द्वितीये च शनैश्चरः । सार्धानि सप्त वर्षाणि तथा दुःखैर्युतो भवेत् ॥
                </p>
                <p style={{ fontSize: 10.6, color: "#4A2511", marginTop: 1 }}>
                  <b>{t("Your Moon Sign:", "आपकी जन्म राशि:")}</b> {hi ? a.rashiHi : a.rashiEn} —{" "}
                  {t(
                    `Saturn transiting ${sign(s12)}, ${sign(s1)} & ${sign(s2)} forms your Sade Sati (~7.5 yrs).`,
                    `जब शनि ${sign(s12)}, ${sign(s1)} व ${sign(s2)} में गोचर करते हैं, तो साढ़ेसाती (~7.5 वर्ष) कहलाती है।`
                  )}
                </p>
              </div>
              <Note tone={report.sadeSati.inSadeSati ? "warn" : "plain"}>
                <b>{hi ? stripLatinParens(report.sadeSati.currentStatusHi, lang) : report.sadeSati.currentStatusEn}</b>{" — "}
                {t(
                  "Is Sade Sati always harmful? No. Saturn builds discipline, maturity and lasting foundations; strong Ashtakavarga bindus and supportive Dashas often bring career growth, home, or marriage.",
                  "क्या साढ़ेसाती सदैव अशुभ होती है? नहीं। शनि अनुशासन व परिपक्वता सिखाते हैं; अच्छे अष्टकवर्ग बिंदु व अनुकूल दशा में यह पदोन्नति, संपत्ति व विवाह भी देती है।"
                )}
              </Note>
              <Heading>{t("Ashtakavarga Strength During Sade Sati (Shani BAV & SAV)", "साढ़ेसाती अष्टकवर्ग बल (शनि व सर्वाष्टक बिंदु)")}</Heading>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 6 }}>
                {phaseCards.map((pc) => {
                  const bd = toneBadge(pc.bav, pc.savVal);
                  return (
                    <div key={pc.title} style={{ border: `1.5px solid ${GOLD}`, borderRadius: 8, background: "#FFFCF4", padding: "4px 7px", textAlign: "center" }}>
                      <p style={{ fontSize: 10.2, fontWeight: 700, color: RED }}>{pc.title}</p>
                      <p style={{ fontSize: 12.8, fontWeight: 800, color: INK, marginTop: 1 }}>{sign(pc.signIdx)}</p>
                      <div style={{ display: "flex", justifyContent: "center", gap: 10, fontSize: 10.8, fontWeight: 700, marginTop: 1, fontVariantNumeric: "tabular-nums" }}>
                        <span>{t("Shani:", "शनि:")} <b>{pc.bav}/8</b></span>
                        <span>{t("SAV:", "सर्व:")} <b>{pc.savVal}</b></span>
                      </div>
                      <span style={{ display: "inline-block", marginTop: 2, fontSize: 9.6, fontWeight: 800, background: bd.bg, color: bd.fg, borderRadius: 999, padding: "1px 7px" }}>
                        {bd.label}
                      </span>
                    </div>
                  );
                })}
              </div>
              <Heading>{t("Lifetime Sade Sati Cycles (Period, Duration & 3 Phases)", "आजीवन शनि साढ़ेसाती चक्र (अवधि, अंतराल व तीन चरण)")}</Heading>
              {report.sadeSati.cycles.length > 0 && (
                <PTable
                  compact
                  size={10.8}
                  highlight={(r) => Boolean(report.sadeSati.cycles[r]?.isCurrent)}
                  head={[t("Cycle", "चक्र"), t("Period", "अवधि"), t("Span", "अंतराल"), t("Rising (12th)", "उदय (12वाँ)"), t("Peak (1st)", "शिखर (1ला)"), t("Setting (2nd)", "अस्त (2रा)")]}
                  rows={report.sadeSati.cycles.slice(0, 7).map((cy) => [
                    `#${cy.cycleNumber}${cy.isCurrent ? " ★" : ""}`,
                    `${date(cy.startDate)} – ${date(cy.endDate)}`,
                    formatDashaSpan(spanDays(cy.startDate, cy.endDate), lang),
                    cy.phases[0] ? `${hi ? cy.phases[0].signHi : cy.phases[0].signEn} (${cy.phases[0].startDate.slice(0, 4)})` : "—",
                    cy.phases[1] ? `${hi ? cy.phases[1].signHi : cy.phases[1].signEn} (${cy.phases[1].startDate.slice(0, 4)})` : "—",
                    cy.phases[2] ? `${hi ? cy.phases[2].signHi : cy.phases[2].signEn} (${cy.phases[2].startDate.slice(0, 4)})` : "—",
                  ])}
                />
              )}
              {dhaiyaNow.length > 0 && (
                <>
                  <Heading>{t("Shani Dhaiya: Now & Coming (Kantak 4th, Ashtama 8th)", "शनि ढैय्या: वर्तमान व आगामी (कंटक 4था, अष्टम 8वाँ)")}</Heading>
                  <PTable
                    compact
                    size={10.6}
                    highlight={(r) => Boolean(dhaiyaNow[r]?.isCurrent)}
                    head={[t("Phase", "चरण"), t("Sign", "राशि"), t("From", "से"), t("To", "तक"), t("Span", "अंतराल")]}
                    rows={dhaiyaNow.map((dh) => [
                      hi ? dh.phaseHi : dh.phaseEn,
                      hi ? dh.signHi : dh.signEn,
                      date(dh.startDate),
                      date(dh.endDate),
                      formatDashaSpan(spanDays(dh.startDate, dh.endDate), lang),
                    ])}
                  />
                </>
              )}
              <Heading>{`${t("Current Planetary Transit (Gochar)", "वर्तमान ग्रह गोचर")} · ${date(report.personalGochar.skyDate)}`}</Heading>
              <PTable
                compact
                size={10.8}
                head={[t("Planet", "ग्रह"), t("Now in", "वर्तमान राशि"), t("House from Moon", "चंद्र से भाव"), t("Effect", "फल")]}
                rows={report.personalGochar.rows.map((r) => [hi ? r.planetNameHi : r.planetNameEn, hi ? r.signNameHi : r.signNameEn, String(r.fromMoonHouse), VERDICT[r.verdict]])}
              />
              <Note>
                {t(
                  "Shani Remedies: On Saturdays light a mustard-oil lamp under a peepal tree, recite Hanuman Chalisa, keep steady discipline, and help elders or workers.",
                  "शनि शांति उपाय: शनिवार को पीपल के नीचे सरसों के तेल का दीपक जलाएँ, हनुमान चालीसा का पाठ करें, ईमानदारी व धैर्य रखें तथा बुजुर्गों व जरूरतमंदों की सहायता करें।"
                )}
              </Note>
            </Stack>
          );
        })()}
      </PatrikaPage>

      <PatrikaPage
        {...next()}
        title={t("Sudarshan Chakra", "सुदर्शन चक्र")}
        subtitle={t("Inner ring: from Lagna · middle: from Moon · outer: from Sun", "भीतरी वृत्त: लग्न से · मध्य: चंद्र से · बाहरी: सूर्य से")}
      >
        <Stack gap={10}>
          <PatrikaSudarshan report={report.sudarshan} lang={lang} width={625} />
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

      <PatrikaPage {...next()} title={t("Falādesh: Nature and Mind", "फलादेश: स्वभाव और मन")} subtitle={reading.basis[lang]}>
        <Stack>{passages([...reading.nature, ...reading.lifeAreas.slice(0, 2)], 18)}</Stack>
      </PatrikaPage>

      <PatrikaPage {...next()} title={t("Falādesh: Planet by Planet", "फलादेश: ग्रह फल")}>
        <Stack gap={7}>{passages(reading.grahaPhal, 17.5)}</Stack>
      </PatrikaPage>

      <PatrikaPage {...next()} title={t("Falādesh: Wealth, Home and Marriage", "फलादेश: धन, गृह और विवाह")}>
        <Stack>{passages([...reading.lifeAreas.slice(2), reading.wellbeing[1]!], 18)}</Stack>
      </PatrikaPage>

      <PatrikaPage {...next()} title={t("Falādesh: Health, Family and Dasha", "फलादेश: स्वास्थ्य, परिवार और दशा फल")}>
        <Stack gap={10}>{passages([reading.wellbeing[0]!, reading.wellbeing[2]!, ...reading.dasha], 18.5)}</Stack>
      </PatrikaPage>

      <PatrikaPage {...next()} title={t("Falādesh: Lifestyle, Routine, Hobbies & Love", "फलादेश: रहन-सहन, जीवनचर्या, शौक व प्रेम प्रसंग")}>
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

      {/* Pages 41–42: 12 Bhava (Houses) Faladesh */}
      {([
        { slice: twelveBhavas.slice(0, 6), titleEn: "12 Houses Falādesh (Part 1: Houses 1–6)", titleHi: "12 भाव फलादेश (भाग 1: प्रथम से षष्ठ भाव)", subEn: "Personalized readings from Lagna, house lords & occupants", subHi: "लग्न, भावेश की स्थिति व स्थित ग्रहों पर आधारित विस्तृत भाव फल" },
        { slice: twelveBhavas.slice(6, 12), titleEn: "12 Houses Falādesh (Part 2: Houses 7–12)", titleHi: "12 भाव फलादेश (भाग 2: सप्तम से द्वादश भाव)", subEn: "Marriage, transformation, fortune, career, gains & peace", subHi: "विवाह, परिवर्तन, भाग्य, कर्म, लाभ व व्यय भाव का फल" },
      ] as const).map((part, pIdx) => (
        <PatrikaPage
          key={`bhava-part-${pIdx}`}
          {...next()}
          title={t(part.titleEn, part.titleHi)}
          subtitle={t(part.subEn, part.subHi)}
        >
          <Stack gap={9}>
            {part.slice.map((b) => {
              const col = getPlanetColor(b.lordKey);
              return (
                <div
                  key={b.house}
                  style={{
                    border: `1.5px solid ${GOLD}`,
                    borderLeft: `6px solid ${col.ink}`,
                    borderRadius: 9,
                    background: "#FFFCF4",
                    padding: "8px 13px",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 6, flexWrap: "nowrap" }}>
                    <h4 className="font-serif" style={{ fontSize: 15.6, fontWeight: 800, color: RED }}>
                      {`${b.house}. ${hi ? `${b.sanskritNameHi} — ${b.themeHi}` : `${b.sanskritNameEn} — ${b.themeEn}`}`}
                    </h4>
                    <span style={{ fontSize: 12, fontWeight: 700, color: col.ink, background: "#FFF3DA", borderRadius: 999, padding: "2px 9px", whiteSpace: "nowrap", flexShrink: 0 }}>
                      {hi
                        ? `${b.signHi} · स्वामी: ${planetName(b.lordKey)} (${b.lordPlacedHouse === 1 ? "1ले" : b.lordPlacedHouse === 2 ? "2रे" : b.lordPlacedHouse === 3 ? "3रे" : b.lordPlacedHouse === 4 ? "4थे" : b.lordPlacedHouse === 6 ? "6ठे" : `${b.lordPlacedHouse}वें`} भाव में)`
                        : `${b.signEn} · Lord: ${planetName(b.lordKey)} (H${b.lordPlacedHouse})`}
                    </span>
                  </div>
                  <p style={{ fontSize: 14.4, lineHeight: 1.48, marginTop: 4, color: INK }}>
                    {hi ? b.readingHi : b.readingEn}
                  </p>
                </div>
              );
            })}
          </Stack>
        </PatrikaPage>
      ))}

      {/* Pages 43–44: 27 Nakshatra Faladesh (Ashwini to Revati, highlighting native's birth Nakshatra) */}
      {(() => {
        const birthNakIdx = ((a.nakshatraIndex % 27) + 27) % 27;
        const birthNak = NAKSHATRA_FALADESH_27[birthNakIdx]!;
        const renderNakPart = (itemsSlice: typeof NAKSHATRA_FALADESH_27, partIdx: number) => (
          <PatrikaPage
            key={`nak-part-${partIdx}`}
            {...next()}
            title={
              partIdx === 0
                ? t("27 Nakshatras Falādesh (Ashwini–Chitra)", "27 नक्षत्र फलादेश (1–14: अश्विनी से चित्रा)")
                : t("27 Nakshatras Falādesh (Swati–Revati)", "27 नक्षत्र फलादेश (15–27: स्वाति से रेवती)")
            }
            subtitle={t(
              `Classical traits, lords, deities & symbols · ★ Highlighted: ${birthNak.nameEn} (Pada ${a.pada})`,
              `स्वामी, देवता, प्रतीक व स्वभाव फल · ★ चिह्नित जन्म नक्षत्र: ${birthNak.nameHi} (चरण ${a.pada})`
            )}
          >
            <Stack gap={partIdx === 1 ? 3.5 : 7}>
              <PTable
                compact={partIdx === 1}
                size={partIdx === 1 ? 9.5 : 11.0}
                align="left"
                highlight={(r) => itemsSlice[r]?.index === birthNakIdx}
                colWidths={["18.5%", "10%", "16%", "12.5%", "43%"]}
                head={[
                  t("Nakshatra", "नक्षत्र"),
                  t("Lord", "स्वामी"),
                  t("Deity & Symbol", "देवता व प्रतीक"),
                  t("Nature", "स्वभाव"),
                  t("Traditional Falādesh", "पारंपरिक फलादेश"),
                ]}
                rows={itemsSlice.map((n) => [
                  <span key={n.number} style={{ color: n.index === birthNakIdx ? RED : INK, fontWeight: 800 }}>
                    {`${n.index === birthNakIdx ? "★ " : ""}${n.number}. ${hi ? n.nameHi : n.nameEn}`}
                  </span>,
                  <span key="l" style={{ color: getPlanetColor(n.lord).ink, fontWeight: 700 }}>{planetName(n.lord)}</span>,
                  hi ? `${n.deityHi} · ${n.symbolHi}` : `${n.deityEn} · ${n.symbolEn}`,
                  hi ? n.natureHi : n.natureEn,
                  hi ? n.faladeshHi : n.faladeshEn,
                ])}
              />
              {partIdx === 1 && (() => {
                const gmActive = GANDAMOOL_NAKSHATRAS.find((g) => g.nakshatraIndex === birthNakIdx);
                return (
                  <Stack gap={6}>
                    <div style={{ border: `2px solid ${RED}`, borderRadius: 9, background: "#FFF3DA", padding: "6px 12px" }}>
                      <p style={{ fontSize: 12.2, fontWeight: 800, color: RED }}>
                        {`★ ${t("Your Birth Star (Janma Nakshatra)", "आपका जन्म नक्षत्र")}: ${hi ? birthNak.nameHi : birthNak.nameEn} (${t("Pada", "चरण")} ${a.pada}) · ${t("Lord", "स्वामी")}: ${planetName(birthNak.lord)}`}
                      </p>
                      <p style={{ fontSize: 11.4, lineHeight: 1.4, marginTop: 2, color: INK }}>
                        <b>{t("Deity & Symbol:", "देवता व प्रतीक:")}</b> {hi ? `${birthNak.deityHi} · ${birthNak.symbolHi}` : `${birthNak.deityEn} · ${birthNak.symbolEn}`}
                        {" · "}
                        {hi ? birthNak.faladeshHi : birthNak.faladeshEn}
                      </p>
                    </div>

                    <div style={{ marginTop: 1 }}>
                      <Heading>{t("Gandamool Nakshatras & 4-Pada Results", "अथ गण्डमूल नक्षत्र और उनके 4 चरण फल")}</Heading>
                      <p style={{ fontSize: 10.6, color: gmActive ? RED : "#166534", fontWeight: 700, margin: "2px 0 4px" }}>
                        {gmActive
                          ? t(
                              `Active in this chart: ${gmActive.nameEn} (Pada ${a.pada}) — traditional Mool Shanti puja with Pandit Ji brings calm & blessings.`,
                              `इस कुंडली में सक्रिय: ${gmActive.nameHi} (चरण ${a.pada}) — पंडित जी द्वारा मूल शांति पूजन शुभ एवं फलदायी माना जाता है।`
                            )
                          : t(
                              `Not active in this chart (born in ${birthNak.nameEn}). Shown below for classical reference.`,
                              `इस कुंडली में गण्डमूल नहीं है (जन्म नक्षत्र: ${birthNak.nameHi})। नीचे पारंपरिक संदर्भ तालिका दी गई है।`
                            )}
                      </p>
                      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 6 }}>
                        {GANDAMOOL_NAKSHATRAS.map((gm) => {
                          const isThisNak = gm.nakshatraIndex === birthNakIdx;
                          return (
                            <div
                              key={gm.nakshatraIndex}
                              style={{
                                border: `1.5px solid ${isThisNak ? RED : GOLD}`,
                                borderRadius: 7,
                                overflow: "hidden",
                                background: "#FFFCF4",
                              }}
                            >
                              <div
                                style={{
                                  background: isThisNak ? RED : "#FFF3DA",
                                  color: isThisNak ? "#FFF4D6" : RED,
                                  fontSize: 11.2,
                                  fontWeight: 800,
                                  textAlign: "center",
                                  padding: "2.5px 4px",
                                  borderBottom: `1px solid ${GOLD}`,
                                }}
                              >
                                {hi ? `${gm.nameHi} 4 चरण फल${isThisNak ? " ★" : ""}` : `${gm.nameEn} (4 Padas)${isThisNak ? " ★" : ""}`}
                              </div>
                              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 10.2, lineHeight: 1.28 }}>
                                <tbody>
                                  {gm.padas.map((pd, pi) => {
                                    const activePada = isThisNak && a.pada === pi + 1;
                                    return (
                                      <tr
                                        key={pi}
                                        style={{
                                          background: activePada ? "#FFE08A" : pi % 2 ? "#FFF8EB" : "#FFFCF4",
                                          borderTop: pi > 0 ? "1px solid #EAD7B7" : undefined,
                                        }}
                                      >
                                        <td style={{ padding: "2.2px 6px", fontWeight: activePada ? 800 : 600, color: INK }}>
                                          {`${pi + 1}. ${hi ? pd.hi : pd.en}`}
                                        </td>
                                      </tr>
                                    );
                                  })}
                                </tbody>
                              </table>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </Stack>
                );
              })()}
            </Stack>
          </PatrikaPage>
        );
        return (
          <>
            {renderNakPart(NAKSHATRA_FALADESH_27.slice(0, 14), 0)}
            {renderNakPart(NAKSHATRA_FALADESH_27.slice(14, 27), 1)}
          </>
        );
      })()}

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
