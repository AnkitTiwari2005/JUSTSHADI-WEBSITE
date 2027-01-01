"use client";

/**
 * The printed Kundli Milan Patrika: max 8 A4 sheets (5 in Nakshatra/Name mode) in crisp type
 * with ceremonial cover, 2-column Birth/Avakahada comparison (P2), Ashtakoot verdict + table (P3),
 * Lagna/Chandra/Navamsa charts (P4), Planet & Sarvashtakavarga comparison (P5), Porutham/Dosha/Sade Sati (P6),
 * Mahadasha + Antardasha & Yogas (P7), and Milan Falādesh & Mangal Shloka blessings (P8).
 */
import React, { useMemo } from "react";
import {
  buildMilanPhaladesh,
  formatDashaSpan,
  PLANET_NAMES,
  RASHIS,
  type AyanamsaSystem,
  type FullKundliMatchReport,
  type FullPersonKundliReport,
  type MilanKootaReading,
  type PlanetKey,
  type RahuNodeMode,
} from "@justshadi/kundli";
import {
  FactGrid,
  GOLD,
  Heading,
  INK,
  Note,
  PatrikaCover,
  PatrikaDocument,
  PatrikaPage,
  PTable,
  RED,
  SAFFRON,
  Stack,
  type PatrikaBorderStyle,
  type PatrikaLang,
} from "./print/Patrika";
import { bodies, PatrikaNorthChart } from "./print/PatrikaCharts";
import { date, HINDI, localizeSyllables, localizeTimeForPatrika, SIGN_SHORT } from "./print/words";
import { getPlanetColor } from "./planetColors";
import type { KundliPatrikaMeta } from "@/lib/patrika-meta";

const GROOM = "#1E3A8A";
const BRIDE = "#9D174D";
const LEVEL_COLOR = { good: "#166534", middle: "#9A5B00", low: "#9B1420" } as const;

interface Props {
  report: FullKundliMatchReport;
  lang?: PatrikaLang;
  ayanamsa?: AyanamsaSystem;
  rahuMode?: RahuNodeMode;
  patrikaMeta?: Pick<KundliPatrikaMeta, "panditName" | "panditPhone" | "panditAddress">;
  borderStyle?: PatrikaBorderStyle;
}

function ScoreSeal({ score, label, size = 175 }: { score: number; label: string; size?: number }) {
  const r = 84;
  const circumference = 2 * Math.PI * r;
  return (
    <svg width={size} height={size} viewBox="0 0 200 200" role="img" aria-label={`${score} / 36`} style={{ display: "block", margin: "0 auto" }}>
      <circle cx="100" cy="100" r="96" fill="#FFF3C9" stroke="#B8860B" strokeWidth="3" />
      <circle data-ink="ring-track" cx="100" cy="100" r={r} fill="none" stroke="#F1DDB0" strokeWidth="13" />
      <circle
        cx="100"
        cy="100"
        r={r}
        fill="none"
        stroke={score >= 24 ? "#166534" : score >= 18 ? "#B45309" : RED}
        strokeWidth="13"
        strokeLinecap="round"
        strokeDasharray={`${((Math.min(36, score) / 36) * circumference).toFixed(1)} ${circumference.toFixed(1)}`}
        transform="rotate(-90 100 100)"
      />
      <text x="100" y="92" textAnchor="middle" fontSize="54" fontWeight="800" fill={INK}>
        {score}
      </text>
      <text x="100" y="122" textAnchor="middle" fontSize="19" fontWeight="800" fill={RED}>
        / 36
      </text>
      <text x="100" y="146" textAnchor="middle" fontSize="15" fontWeight="700" fill={INK}>
        {label}
      </text>
    </svg>
  );
}

export function KundliMatchPrintBooklet({
  report,
  lang = "en",
  ayanamsa = "lahiri",
  rahuMode = "true",
  patrikaMeta,
  borderStyle = "classic",
}: Props) {
  const reading = useMemo(() => buildMilanPhaladesh(report), [report]);
  const hi = lang === "hi";
  const t = (en: string, hindi: string) => (hi ? hindi : en);
  const word = (value: string) => (hi ? HINDI[value] ?? value : value);
  const sign = (i: number) => (hi ? RASHIS[i]!.hi : RASHIS[i]!.en.split(" ")[0]!);
  const planetName = (key: PlanetKey) => (hi ? PLANET_NAMES[key].hi : PLANET_NAMES[key].en);
  const lordName = (name: string) => (hi ? PLANET_NAMES[name as PlanetKey]?.hi ?? HINDI[name] ?? name : name);
  const spanDays = (startIso: string, endIso: string) => Math.max(0, (Date.parse(endIso) - Date.parse(startIso)) / 86400000);
  const fmtMmYyyy = (iso: string) => iso.slice(0, 7).split("-").reverse().join("-");

  const { groom, bride, baseMatch, porutham } = report;
  const full = groom.mode === "birth";
  const both = [
    { person: groom, role: t("Groom", "वर"), color: GROOM },
    { person: bride, role: t("Bride", "वधू"), color: BRIDE },
  ];
  const verdict = hi ? baseMatch.verdict.titleHi : baseMatch.verdict.titleEn;
  const metaKey = patrikaMeta ? `${patrikaMeta.panditName ?? ""}|${patrikaMeta.panditPhone ?? ""}|${patrikaMeta.panditAddress ?? ""}` : "";
  const fitKey = `${lang}|${borderStyle}|${ayanamsa}|${rahuMode}|${metaKey}|${[groom, bride].map((p) => `${p.name}|${p.mode}|${p.dob}|${p.time}|${p.timeUnknown}|${p.avakahada.nakshatraIndex}|${p.avakahada.pada}`).join("|")}`;
  const coverTitle = t("Kundli Milan Patrika", "कुंडली मिलान पत्रिका");
  const total = full ? 8 : 5;

  const starLine = (p: FullPersonKundliReport) => `${hi ? p.avakahada.rashiHi : p.avakahada.rashiEn} · ${hi ? p.avakahada.nakshatraHi : p.avakahada.nakshatraEn} (${p.avakahada.pada})`;

  const attributes: [string, (p: FullPersonKundliReport) => React.ReactNode][] = [
    ...(full
      ? ([
          [t("Date of birth", "जन्म तिथि"), (p) => date(p.dob)],
          [t("Time of birth", "जन्म समय"), (p) => (p.timeUnknown ? t("Not known", "अज्ञात") : localizeTimeForPatrika(p.time, lang))],
          [t("Place of birth", "जन्म स्थान"), (p) => p.place],
          [t("Lagna", "लग्न"), (p) => (p.timeUnknown ? "—" : `${sign(p.lagnaSignIndex)} ${p.lagnaDms}`)],
        ] as [string, (p: FullPersonKundliReport) => React.ReactNode][])
      : []),
    [t("Moon sign", "चंद्र राशि"), (p) => (hi ? p.avakahada.rashiHi : p.avakahada.rashiEn)],
    [t("Sign lord", "राशि स्वामी"), (p) => (hi ? p.avakahada.rashiLordHi : p.avakahada.rashiLordEn)],
    [t("Nakshatra & pada", "नक्षत्र व चरण"), (p) => `${hi ? p.avakahada.nakshatraHi : p.avakahada.nakshatraEn} (${p.avakahada.pada})`],
    [t("Varna", "वर्ण"), (p) => (hi ? p.avakahada.varnaHi : p.avakahada.varnaEn)],
    [t("Vashya", "वश्य"), (p) => (hi ? p.avakahada.vashyaHi : p.avakahada.vashyaEn)],
    [t("Gana", "गण"), (p) => word(p.avakahada.ganaEn)],
    [t("Yoni", "योनि"), (p) => word(p.avakahada.yoniEn)],
    [t("Nadi", "नाड़ी"), (p) => word(p.avakahada.nadiEn)],
    [t("Rajju", "रज्जु"), (p) => (hi ? p.avakahada.rajjuHi : p.avakahada.rajjuEn)],
    [t("Element", "तत्व"), (p) => (hi ? p.avakahada.tatvaHi : p.avakahada.tatvaEn)],
    [t("Name letters", "नामाक्षर"), (p) => localizeSyllables(p.avakahada.nakshatraEn, p.avakahada.syllables, lang).join(", ")],
    ...(full
      ? ([[t("Manglik", "मांगलिक"), (p) => `${hi ? p.manglik.labelHi : p.manglik.labelEn}${p.manglik.cancelled ? t(" (cancelled)", " (निरस्त)") : ""}`]] as [string, (p: FullPersonKundliReport) => React.ReactNode][])
      : []),
  ];

  const doshaState = (card: (typeof report.doshaCards)[number]) =>
    !card.assessed
      ? t("Not checked", "जांच शेष")
      : !card.present
        ? t("No dosha", "दोष नहीं")
        : card.cancelled
          ? t("Cancelled", "निरस्त")
          : t("Present", "उपस्थित");

  const harmony: [string, number, string][] = [
    [t("Love and warmth", "प्रेम व आकर्षण"), baseMatch.strengths.loveRomancePct, "#9B1420"],
    [t("Mind and speech", "वैचारिक तालमेल"), baseMatch.strengths.mindCommunicationPct, "#0F6B5C"],
    [t("Daily temperament", "स्वभाव सामंजस्य"), baseMatch.strengths.temperamentPct, "#B45309"],
    [t("Health and family", "स्वास्थ्य व परिवार"), baseMatch.strengths.healthFamilyPct, "#1D4ED8"],
  ];

  const rowTitle = (text: string) => (
    <p
      data-ink="pill"
      style={{
        margin: "0 auto",
        padding: "2px 18px",
        borderRadius: 99,
        border: `1.5px solid ${GOLD}`,
        background: RED,
        color: "#FFF4D6",
        fontSize: 13.5,
        fontWeight: 800,
        lineHeight: 1.3,
        width: "fit-content",
      }}
    >
      {text}
    </p>
  );

  /** Groom and bride charts side by side with headings strictly ABOVE each chart. */
  const chartPair = (kind: "lagna" | "chandra" | "navamsa") => (
    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14, justifyItems: "center" }}>
      {both.map(({ person, role, color }) => {
        const unknown = person.timeUnknown;
        const moon = person.avakahada.rashiIndex;
        const d9 = person.vargas.find((v) => v.code === "D9")!;
        const signs = kind === "navamsa" ? d9.planetSignIndices : person.planets.map((x) => x.signIndex);
        const ascendant =
          kind === "chandra"
            ? moon
            : kind === "navamsa"
              ? unknown
                ? d9.planetSignIndices[1]!
                : d9.lagnaSignIndex
              : unknown
                ? moon
                : person.lagnaSignIndex;
        const caption =
          kind === "chandra"
            ? `${t("Moon", "चंद्र")}: ${sign(moon)}`
            : unknown
              ? `${t("from Moon", "चंद्र से")}: ${sign(ascendant)}`
              : `${t("Lagna", "लग्न")}: ${sign(ascendant)}`;
        return (
          <div key={role} style={{ textAlign: "center" }}>
            <p style={{ fontSize: 13.5, fontWeight: 800, color, lineHeight: 1.3, marginBottom: 2 }}>
              {role} · {caption}
            </p>
            <PatrikaNorthChart
              items={bodies(person.planets, lang)}
              signIndexes={signs}
              ascendant={ascendant}
              ascLabel={kind !== "chandra" && !unknown ? t("Asc", "लग्न") : undefined}
              label={`${person.name} ${kind}`}
              width={214}
            />
          </div>
        );
      })}
    </div>
  );

  const personCard = ({ person, role, color }: (typeof both)[number]) => (
    <div key={role} style={{ border: `1.5px solid ${color}`, borderRadius: 9, overflow: "hidden", background: "#FFFCF4" }}>
      <p data-ink="band" style={{ background: color, color: "#FFF8E7", padding: "2.5px 8px", fontSize: 15, fontWeight: 800, textAlign: "center", lineHeight: 1.25, overflowWrap: "anywhere" }}>
        {role}: {person.name}
      </p>
      <div style={{ padding: "3px 8px 4px", fontSize: 12.5, lineHeight: 1.32, textAlign: "center" }}>
        <p style={{ fontWeight: 700 }}>
          {date(person.dob)} · {person.timeUnknown ? t("time not known", "समय अज्ञात") : localizeTimeForPatrika(person.time, lang)} · {person.place}
        </p>
        <p style={{ fontWeight: 700, color }}>{starLine(person)}</p>
      </div>
    </div>
  );

  const placed = (signName: string, degree: string, star?: string) => (
    <span style={{ display: "block", lineHeight: 1.25, textAlign: "center" }}>
      <b>
        {signName} {degree}
      </b>
      {star && <span style={{ display: "block", fontSize: 11.5 }}>{star}</span>}
    </span>
  );
  const planetCell = (x: FullPersonKundliReport["planets"][number]) =>
    placed(
      `${hi ? x.signNameHi : x.signNameEn}${x.retrograde && x.key !== "Rahu" && x.key !== "Ketu" ? " *" : ""}`,
      x.dms,
      `${hi ? x.nakshatraNameHi : x.nakshatraNameEn} (${x.pada})`,
    );
  const house = (person: FullPersonKundliReport, value: number | string) => (
    <b style={{ fontSize: 15 }}>{person.timeUnknown ? "—" : value}</b>
  );
  const lagnaCell = (person: FullPersonKundliReport) =>
    person.timeUnknown ? "—" : placed(sign(person.lagnaSignIndex), person.lagnaDms);

  const kootaCard = (k: MilanKootaReading) => (
    <div
      key={k.key}
      style={{
        border: `1px solid ${GOLD}`,
        borderLeft: `4.5px solid ${LEVEL_COLOR[k.level]}`,
        background: "#FFFCF4",
        borderRadius: 7,
        padding: "5px 9px",
      }}
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 6 }}>
        <h4 className="font-serif" style={{ fontSize: 14, fontWeight: 800, color: LEVEL_COLOR[k.level], lineHeight: 1.25 }}>
          {k.title[lang]}
        </h4>
        <span style={{ fontSize: 12.5, fontWeight: 800, color: INK, whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums" }}>
          {`${k.score} / ${k.max}`}
        </span>
      </div>
      <p style={{ fontSize: 12.2, lineHeight: 1.38, marginTop: 2, color: INK }}>{k.text[lang]}</p>
    </div>
  );

  let page = 1;
  const next = () => ({ lang, page: ++page, total, fitKey });

  return (
    <PatrikaDocument label={coverTitle} plainFooter borderStyle={borderStyle}>
      {/* Page 1: Ceremonial Cover matching Janam Patrika style + Admin-only Pandit Ji box */}
      <PatrikaCover
        lang={lang}
        notesBox
        title={coverTitle}
        name={`${groom.name} ${t("&", "एवं")} ${bride.name}`}
        lines={[
          `${baseMatch.totalScore} / 36 ${t("Gunas", "गुण")} · ${verdict}`,
          `${t("Groom", "वर")}: ${full ? date(groom.dob) : starLine(groom)}`,
          `${t("Bride", "वधू")}: ${full ? date(bride.dob) : starLine(bride)}`,
        ]}
        preparedBy={patrikaMeta?.panditName}
        preparedPhone={patrikaMeta?.panditPhone}
        preparedAddress={patrikaMeta?.panditAddress}
      />

      {/* Page 2: Birth Details & Avakahada (Moved from Page 5 -> Page 2; Vivran column removed!) */}
      <PatrikaPage
        {...next()}
        title={full ? t("Birth Details & Avakahada Comparison", "जन्म विवरण व अवकहड़ा") : t("Rashi & Nakshatra Comparison", "वर-वधू की राशि व नक्षत्र")}
        subtitle={`${groom.name} ${t("&", "एवं")} ${bride.name}`}
      >
        <Stack gap={10}>
          <PTable
            size={full ? 15.8 : 16.2}
            align="left"
            colWidths={["50%", "50%"]}
            head={[`${t("Groom", "वर")}: ${groom.name}`, `${t("Bride", "वधू")}: ${bride.name}`]}
            rows={attributes.map(([label, get]) => [
              <>
                <span style={{ color: RED, fontWeight: 700 }}>{label}: </span>
                <span style={{ fontWeight: 600 }}>{get(groom)}</span>
              </>,
              <>
                <span style={{ color: RED, fontWeight: 700 }}>{label}: </span>
                <span style={{ fontWeight: 600 }}>{get(bride)}</span>
              </>,
            ])}
          />
          {full ? (
            <Note>
              {t(
                "Avakahada Chakra summarizes birth Moon sign, Nakshatra pada, Varna, Vashya, Gana, Yoni, Nadi, Rajju, Naam-letters and Manglik status—the core pillars of Ashtakoot & traditional compatibility.",
                "अवकहड़ा चक्र में वर-वधू की चंद्र राशि, नक्षत्र चरण, वर्ण, वश्य, गण, योनि, नाड़ी, रज्जु, नामाक्षर व मांगलिक स्थिति का तुलनात्मक विवरण दिया गया है — यही अष्टकूट व पारंपरिक विवाह मिलान के मुख्य आधार हैं।"
              )}
            </Note>
          ) : (
            <Note tone="warn">
              {t(
                "This match is made from the birth star or name only. Full charts, Manglik, dashas and Lagna comparison require birth date, time and place of both partners.",
                "यह मिलान केवल नक्षत्र या नाम से बना है। कुंडली, मांगलिक, दशा और लग्न तुलना के लिए दोनों की जन्म तिथि, समय व स्थान आवश्यक हैं।",
              )}
            </Note>
          )}
        </Stack>
      </PatrikaPage>

      {/* Page 3: Complete Match Verdict, Harmony Pillars & Ashtakoot 36-Guna Breakdown */}
      <PatrikaPage
        {...next()}
        title={t("Match Result & Ashtakoot Guna Milan", "मिलान परिणाम एवं अष्टकूट गुण मिलान")}
        subtitle={`${groom.name} ${t("&", "एवं")} ${bride.name}`}
      >
        <Stack gap={9}>
          <div style={{ display: "grid", gridTemplateColumns: "0.95fr 1.25fr", gap: 14, alignItems: "center" }}>
            <div style={{ textAlign: "center", padding: "8px 10px", border: `1.5px solid ${GOLD}`, borderRadius: 12, background: "#FFFBF0" }}>
              <ScoreSeal score={baseMatch.totalScore} label={t("Gunas", "गुण")} size={162} />
              <p className="font-serif" style={{ fontSize: 22, fontWeight: 800, color: RED, marginTop: 6, lineHeight: 1.2 }}>
                {verdict}
              </p>
              <p style={{ fontSize: 13, fontWeight: 600, marginTop: 4, lineHeight: 1.38 }}>
                {hi ? baseMatch.verdict.summaryHi : baseMatch.verdict.summaryEn}
              </p>
              {[groom, bride].map((person) =>
                person.moonDoubt ? (
                  <p key={person.name} style={{ fontSize: 11.5, fontWeight: 700, color: RED, marginTop: 4, lineHeight: 1.32 }}>
                    {person.name}: {person.moonDoubt[lang]}
                  </p>
                ) : null
              )}
            </div>
            <Stack gap={7}>
              <FactGrid
                columns={2}
                size={14}
                items={[
                  [t("Ashtakoot", "अष्टकूट"), `${baseMatch.totalScore} / 36`],
                  [t("Porutham", "पोरुथम"), `${porutham.score} / 10`],
                  ...report.doshaCards.map((card): [string, React.ReactNode] => [hi ? card.nameHi : card.nameEn, doshaState(card)]),
                  [t("Ayanamsa", "अयनांश"), ayanamsa === "raman" ? t("Raman", "रमन") : t("Lahiri", "लाहिरी")],
                ]}
              />
              <Heading>{t("Four Sides of Harmony", "सामंजस्य के चार पक्ष")}</Heading>
              <div style={{ display: "grid", gap: 5 }}>
                {harmony.map(([label, value, color]) => (
                  <div key={label}>
                    <p style={{ display: "flex", justifyContent: "space-between", fontSize: 13.5, fontWeight: 700, marginBottom: 2 }}>
                      <span>{label}</span>
                      <span>{value}%</span>
                    </p>
                    <div data-ink="track" style={{ height: 10, borderRadius: 99, background: "#F6E7C1", overflow: "hidden" }}>
                      <div data-ink="fill" style={{ height: "100%", width: `${value}%`, background: color }} />
                    </div>
                  </div>
                ))}
              </div>
            </Stack>
          </div>

          <Heading>{t("Ashtakoot Breakdown (36 Points)", "अष्टकूट गुण मिलान (36 गुण)")}</Heading>
          <PTable
            compact
            size={13.5}
            head={[t("Koota", "कूट"), t("Meaning", "किसका मिलान"), t("Score", "प्राप्तांक"), t("Max", "पूर्णांक")]}
            highlight={(r) => r === baseMatch.kootas.length}
            rows={[
              ...baseMatch.kootas.map((k) => [hi ? k.labelHi : k.labelEn, hi ? k.noteHi ?? k.note : k.note, <b key="s" style={{ fontSize: 16 }}>{k.score}</b>, String(k.max)]),
              [t("Total", "कुल योग"), verdict, <b key="s" style={{ fontSize: 17.5, color: RED }}>{baseMatch.totalScore}</b>, "36"],
            ]}
          />
          <Note>
            {t(
              "18 or more out of 36 is the traditional minimum for marriage; 24+ reflects strong compatibility across mind, lineage and temperament.",
              "विवाह के लिए 36 में से कम से कम 18 गुण पारंपरिक रूप से आवश्यक माने जाते हैं; 24 या अधिक गुण अत्यंत उत्तम सामंजस्य दर्शाते हैं।"
            )}
          </Note>
        </Stack>
      </PatrikaPage>

      {/* Page 4 (Full): Lagna, Chandra & Navamsa Charts Side by Side */}
      {full && (
        <PatrikaPage
          {...next()}
          title={t("Both Kundlis: Lagna, Chandra & Navamsa", "वर-वधू की लग्न, चंद्र व नवांश कुंडली")}
          subtitle={`${groom.name} ${t("&", "एवं")} ${bride.name}`}
        >
          <Stack gap={6}>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>{both.map(personCard)}</div>
            {rowTitle(t("Lagna Kundli (D1)", "लग्न कुंडली (डी-1)"))}
            {chartPair("lagna")}
            {rowTitle(t("Chandra Kundli (Moon Chart)", "चंद्र कुंडली"))}
            {chartPair("chandra")}
            {rowTitle(t("Navamsa Kundli (D9 — Marriage)", "नवांश कुंडली (डी-9 · विवाह)"))}
            {chartPair("navamsa")}
            <p style={{ fontSize: 12, textAlign: "center" }}>
              {t("Numbers are signs (1 = Aries … 12 = Pisces). * marks a retrograde planet.", "कुंडली के अंक राशि के हैं (1 = मेष … 12 = मीन)। * वक्री ग्रह का चिह्न है।")}
            </p>
          </Stack>
        </PatrikaPage>
      )}

      {/* Page 5 (Full): Planetary Comparison & Sarvashtakavarga Strength */}
      {full && (
        <PatrikaPage
          {...next()}
          title={t("Planets & Sarvashtakavarga Compared", "नवग्रह स्पष्ट एवं सर्वाष्टकवर्ग तुलना")}
          subtitle={`${groom.name} ${t("&", "एवं")} ${bride.name}`}
        >
          <Stack gap={10}>
            <Heading>{t("Lagna & Planetary Positions", "लग्न व नवग्रह स्थिति तुलना")}</Heading>
            <PTable
              size={14}
              head={[
                <span key="g" style={{ display: "block", textAlign: "center" }}>{t("Groom: Sign & Nakshatra", "वर: राशि व नक्षत्र")}</span>,
                t("House", "भाव"),
                t("Planet", "ग्रह"),
                t("House", "भाव"),
                <span key="b" style={{ display: "block", textAlign: "center" }}>{t("Bride: Sign & Nakshatra", "वधू: राशि व नक्षत्र")}</span>,
              ]}
              rows={[
                [lagnaCell(groom), house(groom, 1), <b key="l" style={{ color: RED, fontSize: 15.5 }}>{t("Lagna", "लग्न")}</b>, house(bride, 1), lagnaCell(bride)],
                ...groom.planets.map((x, index) => {
                  const other = bride.planets[index]!;
                  return [
                    planetCell(x),
                    house(groom, x.house),
                    <b key="n" style={{ color: getPlanetColor(x.key).ink, fontSize: 15.5 }}>{planetName(x.key)}</b>,
                    house(bride, other.house),
                    planetCell(other),
                  ];
                }),
              ]}
            />
            <Heading>{t("Sarvashtakavarga Totals (337 Bindus · 28+ Supportive)", "सर्वाष्टकवर्ग तुलना (337 बिंदु · 28 या अधिक अनुकूल)")}</Heading>
            <PTable
              size={14}
              head={[t("Partner", "पक्ष"), ...SIGN_SHORT[lang], t("Total", "योग")]}
              rows={both.map((b) => [
                b.role,
                ...b.person.ashtakavarga.savTotals.map((pts, si) => (pts >= 28 ? <b key={`${b.role}-sav-${si}`} style={{ color: "#166534" }}>{pts}</b> : String(pts))),
                <b key="gt">{b.person.ashtakavarga.grandTotal}</b>,
              ])}
            />
            <Note>
              {t(
                "Signs with 28+ bindus offer stronger support for house matters and planetary transits. * marks a retrograde planet.",
                "सर्वाष्टकवर्ग में 28 या अधिक बिंदु वाली राशियाँ जीवन के क्षेत्रों में विशेष शुभ फल देती हैं। * वक्री ग्रह का चिह्न है।"
              )}
            </Note>
          </Stack>
        </PatrikaPage>
      )}

      {/* Page 6 (or Page 4 if !full): Dasha Porutham, Dosha Parihara & Shani Sade Sati */}
      <PatrikaPage
        {...next()}
        title={full ? t("Dasha Porutham, Doshas & Sade Sati", "दश पोरुथम, दोष व शनि साढ़ेसाती") : t("Dasha Porutham & Doshas", "दश पोरुथम एवं दोष परीक्षण")}
        subtitle={`${t("Porutham", "पोरुथम")}: ${porutham.score} / ${porutham.maxScore} · ${hi ? porutham.verdictHi : porutham.verdictEn}`}
      >
        <Stack gap={9}>
          <PTable
            compact
            size={12.8}
            align="left"
            colWidths={["24%", "16%", "60%"]}
            head={[t("Porutham", "पोरुथम"), t("Result", "परिणाम"), t("Meaning", "अर्थ")]}
            rows={porutham.items.map((item) => [
              `${hi ? item.nameHi : item.nameEn}${item.critical ? " ★" : ""}`,
              <b key="r" style={{ color: item.ok ? "#166534" : item.critical ? RED : SAFFRON, whiteSpace: "nowrap" }}>
                {item.ok ? t("✔ Match", "✔ मिलता है") : t("✖ No", "✖ नहीं")}
              </b>,
              hi ? item.summaryHi : item.summaryEn,
            ])}
          />
          <Heading>{t("Dosha Analysis & Parihara", "दोष परीक्षण एवं शास्त्रीय परिहार")}</Heading>
          <div style={{ display: "grid", gap: 6 }}>
            {report.doshaCards.map((card) => {
              const parihara = hi ? card.pariharaHi : card.pariharaEn;
              const remedies = hi ? card.remediesHi : card.remediesEn;
              const color = !card.assessed ? SAFFRON : !card.present || card.cancelled ? "#166534" : RED;
              return (
                <div
                  key={card.key}
                  style={{
                    border: `1px solid ${GOLD}`,
                    borderLeft: `4.5px solid ${color}`,
                    borderRadius: 7,
                    padding: "5px 10px",
                    background: "#FFFCF4",
                  }}
                >
                  <p className="font-serif" style={{ fontSize: 14, fontWeight: 800, color, lineHeight: 1.25 }}>
                    {`${hi ? card.nameHi : card.nameEn}: ${doshaState(card)}`}
                  </p>
                  <p style={{ fontSize: 12.6, lineHeight: 1.38, marginTop: 2 }}>
                    {hi ? card.summaryHi : card.summaryEn}
                    {card.present && parihara.length > 0 && (
                      <>
                        {" "}
                        <b>{t("Exception", "परिहार")}: </b>
                        {[...new Set(parihara)].join(" ")}
                      </>
                    )}
                    {remedies.length > 0 && (
                      <>
                        <br />
                        <b>{t("Remedies", "उपाय")}: </b>
                        {remedies.join(" · ")}
                      </>
                    )}
                  </p>
                </div>
              );
            })}
          </div>
          {full && (
            <>
              <Heading>{t("Shani Sade Sati Status", "वर्तमान शनि साढ़ेसाती स्थिति")}</Heading>
              <FactGrid
                columns={2}
                size={14}
                items={both.map((b) => [`${b.role}: ${b.person.name}`, hi ? b.person.sadeSati.currentStatusHi : b.person.sadeSati.currentStatusEn])}
              />
            </>
          )}
        </Stack>
      </PatrikaPage>

      {/* Page 7 (Full): Vimshottari Mahadasha, Active Antardasha & Yogas of Both */}
      {full && (
        <PatrikaPage
          {...next()}
          title={t("Mahadasha, Antardasha & Yogas of Both", "वर-वधू की महादशा, अंतर्दशा व योग")}
          subtitle={t("Shaded row marks active period · All 9 Antardashas inside current Mahadasha", "रंगीन पंक्ति: वर्तमान दशा · वर्तमान महादशा की सभी 9 अंतर्दशाएँ")}
        >
          <Stack gap={8}>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, alignItems: "start" }}>
              {both.map((b) => {
                const periods = b.person.vimshottari.periods;
                const activeMd = periods.find((m) => m.isCurrent) ?? periods[0]!;
                const activeAd = activeMd.antardashas.find((ad) => ad.isCurrent) ?? activeMd.antardashas[0];
                return (
                  <Stack key={b.role} gap={5}>
                    <Heading>
                      <span style={{ color: b.color }}>{b.role}: {b.person.name}</span>
                    </Heading>
                    <p
                      style={{
                        fontSize: 12,
                        fontWeight: 700,
                        padding: "3.5px 8px",
                        borderRadius: 6,
                        border: `1px solid ${GOLD}`,
                        background: "#FFF3DA",
                        color: b.color,
                      }}
                    >
                      {`${t("Active", "वर्तमान")}: ${lordName(activeMd.lord)} ${t("MD", "महादशा")}${activeAd ? ` / ${lordName(activeAd.lord)} ${t("AD", "अंतर्दशा")} (${date(activeAd.startDate)} – ${date(activeAd.endDate)})` : ""}`}
                    </p>
                    <PTable
                      compact
                      size={11.5}
                      head={[t("Mahadasha", "महादशा"), t("Span", "अवधि"), t("From", "से"), t("To", "तक")]}
                      highlight={(r) => Boolean(periods[r]?.isCurrent)}
                      rows={periods.map((m) => [
                        lordName(m.lord),
                        formatDashaSpan(spanDays(m.startDate, m.endDate), lang),
                        fmtMmYyyy(m.startDate),
                        fmtMmYyyy(m.endDate),
                      ])}
                    />
                    <PTable
                      compact
                      size={11.5}
                      head={[
                        `${lordName(activeMd.lord)} · ${t("Antardasha", "अंतर्दशा")}`,
                        t("Span", "अवधि"),
                        t("From", "से"),
                        t("To", "तक"),
                      ]}
                      highlight={(r) => Boolean(activeMd.antardashas[r]?.isCurrent)}
                      rows={activeMd.antardashas.map((ad) => [
                        lordName(ad.lord),
                        formatDashaSpan(spanDays(ad.startDate, ad.endDate), lang),
                        date(ad.startDate),
                        date(ad.endDate),
                      ])}
                    />
                  </Stack>
                );
              })}
            </div>
            <Heading>{t("Classical Yogas in Both Charts", "वर-वधू की कुंडली में प्रमुख योग")}</Heading>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, alignItems: "start" }}>
              {both.map((b) => {
                const present = b.person.yogas.filter((y) => y.present).slice(0, 6);
                return (
                  <div
                    key={b.role}
                    style={{
                      border: `1px solid ${GOLD}`,
                      borderRadius: 8,
                      padding: "6px 9px",
                      background: "#FFFCF4",
                    }}
                  >
                    <p style={{ fontSize: 13, fontWeight: 800, color: b.color, marginBottom: 3 }}>{`${b.role}: ${b.person.name}`}</p>
                    {present.length === 0 ? (
                      <p style={{ fontSize: 12 }}>{t("None of the checked yogas is formed.", "जांचे गए प्रमुख योगों में से कोई नहीं बनता।")}</p>
                    ) : (
                      <div style={{ display: "grid", gap: 3 }}>
                        {present.map((y) => (
                          <p key={y.nameEn} style={{ fontSize: 11.8, lineHeight: 1.32 }}>
                            <b style={{ color: y.category === "dosha" ? SAFFRON : "#166534" }}>✔ {hi ? y.nameHi : y.nameEn}:</b>{" "}
                            {hi ? y.summaryHi : y.summaryEn}
                          </p>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </Stack>
        </PatrikaPage>
      )}

      {/* Page 8 (or Page 5 if !full): Complete Milan Falādesh, Summary Guidance & Mangal Shloka */}
      <PatrikaPage
        {...next()}
        title={t("Milan Falādesh, Guidance & Blessings", "मिलान फलादेश, मार्गदर्शन एवं शुभाशीर्वाद")}
        subtitle={`${groom.name} ${t("&", "एवं")} ${bride.name} · ${baseMatch.totalScore} / 36 ${t("Gunas", "गुण")}`}
      >
        <Stack gap={8}>
          <Heading>{t("Eight Kootas: Mutual Compatibility Reading", "अष्टकूट फलादेश (सभी 8 कूट)")}</Heading>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 7 }}>
            {reading.kootas.map(kootaCard)}
          </div>
          <Heading>{t("Guidance & Family Harmony", "प्रमुख निष्कर्ष एवं परामर्श")}</Heading>
          <div
            style={{
              display: "grid",
              gridTemplateColumns:
                reading.summary.length === 5
                  ? "repeat(6, minmax(0, 1fr))"
                  : reading.summary.length === 4
                    ? "repeat(2, minmax(0, 1fr))"
                    : `repeat(${Math.max(1, reading.summary.length)}, minmax(0, 1fr))`,
              gap: 8,
            }}
          >
            {reading.summary.map((block, idx) => {
              const txt = block.text[lang]
                .replace(/\b(\d{4})-(\d{2})-(\d{2})\b/g, "$3-$2-$1")
                .replace("विवाह की तिथि मुहूर्त पृष्ठ से चुनें और सटीक लग्न पंडित जी से निश्चित कराएं।", "विवाह की शुभ तिथि व सटीक लग्न अपने पंडित जी से निश्चित कराएं।")
                .replace("Choose the wedding date from the Muhurat page and have your Pandit Ji fix the exact Lagna.", "Confirm auspicious wedding dates and exact Lagna with your Pandit Ji.");
              return (
                <div
                  key={block.title.en}
                  style={{
                    gridColumn: reading.summary.length === 5 ? (idx < 3 ? "span 2" : "span 3") : undefined,
                    border: `1px solid ${GOLD}`,
                    borderTop: `3.5px solid ${RED}`,
                    borderRadius: 7,
                    padding: "6px 8px",
                    background: "#FFFDF6",
                  }}
                >
                  <p className="font-serif" style={{ fontSize: 13.5, fontWeight: 800, color: RED, lineHeight: 1.25 }}>
                    {block.title[lang]}
                  </p>
                  <p style={{ fontSize: 11.8, lineHeight: 1.38, marginTop: 3 }}>{txt}</p>
                </div>
              );
            })}
          </div>
          <div style={{ textAlign: "center", paddingTop: 4 }}>
            <p className="font-serif" style={{ fontSize: 21, fontWeight: 700, color: RED }}>
              ॥ {t("May the couple be blessed", "वर-वधू को शुभ आशीर्वाद")} ॥
            </p>
            <p className="font-serif" style={{ fontSize: 16, lineHeight: 1.5, marginTop: 2 }}>
              मङ्गलं भगवान् विष्णुः मङ्गलं गरुडध्वजः । मङ्गलं पुण्डरीकाक्षो मङ्गलाय तनो हरिः ॥
            </p>
          </div>
          <Note>
            {t(
              "This report is a traditional Vedic reading. Final marriage decisions and auspicious Vivah Lagna should always be confirmed with Pandit Ji.",
              "यह रिपोर्ट पारंपरिक वैदिक पठन पर आधारित है। विवाह एवं सटीक लग्न संबंधी अंतिम निर्णय से पूर्व पंडित जी से परामर्श अवश्य लें।"
            )}
          </Note>
        </Stack>
      </PatrikaPage>
    </PatrikaDocument>
  );
}
