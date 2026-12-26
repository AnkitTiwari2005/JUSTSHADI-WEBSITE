"use client";

/**
 * The printed Kundli Milan Patrika: A4 sheets in large type, with North Indian charts and a three-page
 * Milan Falādesh. Matches made from a Nakshatra or a name omit every page that needs a birth chart.
 */
import React, { useMemo } from "react";
import {
  buildMilanPhaladesh,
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
  type PatrikaLang,
} from "./print/Patrika";
import { bodies, PatrikaNorthChart } from "./print/PatrikaCharts";
import { date, HINDI, SIGN_SHORT } from "./print/words";
import { getPlanetColor } from "./planetColors";

const GROOM = "#1E3A8A";
const BRIDE = "#9D174D";
const LEVEL_COLOR = { good: "#166534", middle: "#9A5B00", low: "#9B1420" } as const;

interface Props {
  report: FullKundliMatchReport;
  lang?: PatrikaLang;
  ayanamsa?: AyanamsaSystem;
  rahuMode?: RahuNodeMode;
}

function ScoreSeal({ score, label }: { score: number; label: string }) {
  const r = 84;
  const circumference = 2 * Math.PI * r;
  return (
    <svg width="230" height="230" viewBox="0 0 200 200" role="img" aria-label={`${score} / 36`} style={{ display: "block", margin: "0 auto" }}>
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

export function KundliMatchPrintBooklet({ report, lang = "en", ayanamsa = "lahiri", rahuMode = "true" }: Props) {
  const reading = useMemo(() => buildMilanPhaladesh(report), [report]);
  const hi = lang === "hi";
  const t = (en: string, hindi: string) => (hi ? hindi : en);
  const word = (value: string) => (hi ? HINDI[value] ?? value : value);
  const sign = (i: number) => (hi ? RASHIS[i]!.hi : RASHIS[i]!.en.split(" ")[0]!);
  const planetName = (key: PlanetKey) => (hi ? PLANET_NAMES[key].hi : PLANET_NAMES[key].en);
  const lordName = (name: string) => (hi ? PLANET_NAMES[name as PlanetKey]?.hi ?? HINDI[name] ?? name : name);

  const { groom, bride, baseMatch, porutham } = report;
  const full = groom.mode === "birth";
  const both = [
    { person: groom, role: t("Groom", "वर"), color: GROOM },
    { person: bride, role: t("Bride", "वधू"), color: BRIDE },
  ];
  const verdict = hi ? baseMatch.verdict.titleHi : baseMatch.verdict.titleEn;
  const fitKey = `${lang}|${ayanamsa}|${rahuMode}|${[groom, bride].map((p) => `${p.name}|${p.mode}|${p.dob}|${p.time}|${p.timeUnknown}|${p.avakahada.nakshatraIndex}|${p.avakahada.pada}`).join("|")}`;
  const coverTitle = t("Kundli Milan Patrika", "कुंडली मिलान पत्रिका");
  const total = full ? 14 : 11;

  const starLine = (p: FullPersonKundliReport) => `${hi ? p.avakahada.rashiHi : p.avakahada.rashiEn} · ${hi ? p.avakahada.nakshatraHi : p.avakahada.nakshatraEn} (${p.avakahada.pada})`;

  const attributes: [string, (p: FullPersonKundliReport) => React.ReactNode][] = [
    ...(full
      ? ([
          [t("Date of birth", "जन्म तिथि"), (p) => date(p.dob)],
          [t("Time of birth", "जन्म समय"), (p) => (p.timeUnknown ? t("Not known", "अज्ञात") : p.time)],
          [t("Place of birth", "जन्म स्थान"), (p) => p.place],
          [t("Lagna (ascendant)", "लग्न"), (p) => (p.timeUnknown ? "—" : `${sign(p.lagnaSignIndex)} ${p.lagnaDms}`)],
        ] as [string, (p: FullPersonKundliReport) => React.ReactNode][])
      : []),
    [t("Moon sign", "चंद्र राशि"), (p) => (hi ? p.avakahada.rashiHi : p.avakahada.rashiEn)],
    [t("Sign lord", "राशि स्वामी"), (p) => (hi ? p.avakahada.rashiLordHi : p.avakahada.rashiLordEn)],
    [t("Nakshatra and pada", "नक्षत्र व चरण"), (p) => `${hi ? p.avakahada.nakshatraHi : p.avakahada.nakshatraEn} (${p.avakahada.pada})`],
    [t("Varna", "वर्ण"), (p) => (hi ? p.avakahada.varnaHi : p.avakahada.varnaEn)],
    [t("Vashya", "वश्य"), (p) => (hi ? p.avakahada.vashyaHi : p.avakahada.vashyaEn)],
    [t("Gana", "गण"), (p) => word(p.avakahada.ganaEn)],
    [t("Yoni", "योनि"), (p) => word(p.avakahada.yoniEn)],
    [t("Nadi", "नाड़ी"), (p) => word(p.avakahada.nadiEn)],
    [t("Rajju", "रज्जु"), (p) => (hi ? p.avakahada.rajjuHi : p.avakahada.rajjuEn)],
    [t("Element", "तत्व"), (p) => (hi ? p.avakahada.tatvaHi : p.avakahada.tatvaEn)],
    [t("Name letters", "नामाक्षर"), (p) => p.avakahada.syllables.join(", ")],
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

  const kootaPassages = (kootas: MilanKootaReading[]) =>
    kootas.map((k) => (
      <Passage key={k.key} size={22} color={LEVEL_COLOR[k.level]} title={`${k.title[lang]} · ${k.score} / ${k.max}`}>
        {k.text[lang]}
      </Passage>
    ));

  const rowTitle = (text: string) => (
    <p
      style={{
        margin: "0 auto",
        padding: "3px 22px",
        borderRadius: 99,
        border: "2px solid #B8860B",
        background: "#9B1420",
        color: "#FFF4D6",
        fontSize: 16.5,
        fontWeight: 800,
        lineHeight: 1.35,
        width: "fit-content",
      }}
    >
      {text}
    </p>
  );

  /** The same chart for groom and bride, next to each other. */
  const chartPair = (kind: "lagna" | "chandra" | "navamsa") => (
    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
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
            ? t("from the Moon", "चंद्र से")
            : unknown
              ? t("from the Moon (time not known)", "चंद्र से (समय अज्ञात)")
              : `${t("Lagna", "लग्न")}: ${sign(ascendant)}`;
        return (
          <div key={role}>
            <p style={{ textAlign: "center", fontSize: 15.5, fontWeight: 800, color, lineHeight: 1.5 }}>
              {role} · {caption}
            </p>
            <PatrikaNorthChart
              items={bodies(person.planets, lang)}
              signIndexes={signs}
              ascendant={ascendant}
              ascLabel={kind !== "chandra" && !unknown ? t("Asc", "लग्न") : undefined}
              label={`${person.name} ${kind}`}
              width={332}
            />
          </div>
        );
      })}
    </div>
  );

  const personCard = ({ person, role, color }: (typeof both)[number]) => (
    <div key={role} style={{ border: `2px solid ${color}`, borderRadius: 10, overflow: "hidden", background: "#FFFCF4" }}>
      <p data-ink="band" style={{ background: color, color: "#FFF8E7", padding: "3px 10px", fontSize: 19, fontWeight: 800, textAlign: "center", lineHeight: 1.35, overflowWrap: "anywhere" }}>
        {role}: {person.name}
      </p>
      <div style={{ padding: "4px 10px 6px", fontSize: 15, lineHeight: 1.45, textAlign: "center" }}>
        <p style={{ fontWeight: 800 }}>
          {date(person.dob)} · {person.timeUnknown ? t("time not known", "समय अज्ञात") : person.time}
        </p>
        <p>{person.place}</p>
        <p style={{ fontWeight: 700, color }}>{starLine(person)}</p>
      </div>
    </div>
  );

  /** Sign, degree and star of one planet (or the Lagna) for the comparison table. */
  const placed = (signName: string, degree: string, star?: string) => (
    <span style={{ display: "block", lineHeight: 1.3, textAlign: "center" }}>
      <b>
        {signName} {degree}
      </b>
      {star && <span style={{ display: "block", fontSize: 13.5 }}>{star}</span>}
    </span>
  );
  const planetCell = (x: FullPersonKundliReport["planets"][number]) =>
    placed(
      `${hi ? x.signNameHi : x.signNameEn}${x.retrograde && x.key !== "Rahu" && x.key !== "Ketu" ? " *" : ""}`,
      x.dms,
      `${hi ? x.nakshatraNameHi : x.nakshatraNameEn} (${x.pada})`,
    );
  const house = (person: FullPersonKundliReport, value: number | string) => (
    <b style={{ fontSize: 18 }}>{person.timeUnknown ? "—" : value}</b>
  );
  const lagnaCell = (person: FullPersonKundliReport) =>
    person.timeUnknown ? "—" : placed(sign(person.lagnaSignIndex), person.lagnaDms);

  const personHeading = (p: (typeof both)[number]) => (
    <Heading>
      <span style={{ color: p.color }}>
        {p.role}: {p.person.name}
      </span>
    </Heading>
  );

  const vivah = report.vivahWindows.filter((w) => w.verdict === "shubh" || w.verdict === "madhyam").slice(0, 9);
  const GRADE: Record<string, string> = { shubh: t("Auspicious", "शुभ"), madhyam: t("Fair", "मध्यम") };
  const EFFECT: Record<string, string> = {
    good: t("Good", "शुभ"),
    eased: t("Eased", "सामान्य"),
    blocked: t("Mixed", "मिश्रित"),
    hard: t("Care", "सावधानी"),
  };

  let page = 1;
  const next = () => ({ lang, page: ++page, total, fitKey });

  return (
    <PatrikaDocument label={coverTitle}>
      <PatrikaCover
        lang={lang}
        title={coverTitle}
        name={`${groom.name} & ${bride.name}`}
        lines={[
          `${baseMatch.totalScore} / 36 ${t("Gunas", "गुण")} · ${verdict}`,
          `${t("Groom", "वर")}: ${full ? date(groom.dob) : starLine(groom)}`,
          `${t("Bride", "वधू")}: ${full ? date(bride.dob) : starLine(bride)}`,
        ]}
      />

      {full && (
        <PatrikaPage {...next()} title={t("Both Kundlis Side by Side", "वर-वधू की कुंडली")} subtitle={`${groom.name} & ${bride.name}`}>
          <Stack gap={8}>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>{both.map(personCard)}</div>
            {rowTitle(t("Lagna Kundli (D1)", "लग्न कुंडली (D1)"))}
            {chartPair("lagna")}
            {rowTitle(t("Chandra Kundli (Moon chart)", "चंद्र कुंडली"))}
            {chartPair("chandra")}
          </Stack>
        </PatrikaPage>
      )}

      {full && (
        <PatrikaPage {...next()} title={t("Navamsa and Planets Compared", "नवांश व ग्रह तुलना")} subtitle={`${groom.name} & ${bride.name}`}>
          <Stack gap={8}>
            {rowTitle(t("Navamsa Kundli (D9): the marriage chart", "नवांश कुंडली (D9): विवाह कुंडली"))}
            {chartPair("navamsa")}
            {rowTitle(t("Planet by planet", "ग्रह अनुसार तुलना"))}
            <PTable
              size={15.5}
              head={[
                <span key="g" style={{ display: "block", textAlign: "center" }}>{t("Groom: sign", "वर: राशि")}</span>,
                t("House", "भाव"),
                t("Planet", "ग्रह"),
                t("House", "भाव"),
                t("Bride: sign", "वधू: राशि"),
              ]}
              rows={[
                [lagnaCell(groom), house(groom, 1), <b key="l" style={{ color: RED, fontSize: 17 }}>{t("Lagna", "लग्न")}</b>, house(bride, 1), lagnaCell(bride)],
                ...groom.planets.map((x, index) => {
                  const other = bride.planets[index]!;
                  return [
                    planetCell(x),
                    house(groom, x.house),
                    <b key="n" style={{ color: getPlanetColor(x.key).ink, fontSize: 17 }}>{planetName(x.key)}</b>,
                    house(bride, other.house),
                    planetCell(other),
                  ];
                }),
              ]}
            />
            <p style={{ fontSize: 14, textAlign: "center" }}>
              {t("Numbers inside the charts are signs (1 = Aries … 12 = Pisces). * marks a retrograde planet.", "कुंडली के अंक राशि के हैं (1 = मेष … 12 = मीन)। * वक्री ग्रह का चिह्न है।")}
            </p>
          </Stack>
        </PatrikaPage>
      )}

      <PatrikaPage {...next()} title={t("Result of the Match", "मिलान का परिणाम")} subtitle={`${groom.name} & ${bride.name}`}>
        <Stack gap={10}>
          <ScoreSeal score={baseMatch.totalScore} label={t("Gunas", "गुण")} />
          <p className="font-serif" style={{ textAlign: "center", fontSize: 34, fontWeight: 700, color: RED, lineHeight: 1.2 }}>
            {verdict}
          </p>
          <p style={{ textAlign: "center", fontSize: 19, fontWeight: 600 }}>{hi ? baseMatch.verdict.summaryHi : baseMatch.verdict.summaryEn}</p>
          <Heading>{t("Four sides of harmony", "सामंजस्य के चार पक्ष")}</Heading>
          {harmony.map(([label, value, color]) => (
            <div key={label}>
              <p style={{ display: "flex", justifyContent: "space-between", fontSize: 18, fontWeight: 700 }}>
                <span>{label}</span>
                <span>{value}%</span>
              </p>
              <div data-ink="track" style={{ height: 14, borderRadius: 99, background: "#F6E7C1", overflow: "hidden" }}>
                <div data-ink="fill" style={{ height: "100%", width: `${value}%`, background: color }} />
              </div>
            </div>
          ))}
          <Heading>{t("At a glance", "एक दृष्टि में")}</Heading>
          <FactGrid
            columns={2}
            size={19}
            items={[
              [t("Ashtakoot", "अष्टकूट"), `${baseMatch.totalScore} / 36`],
              [t("Porutham", "पोरुथम"), `${porutham.score} / 10`],
              ...report.doshaCards.map((card): [string, React.ReactNode] => [hi ? card.nameHi : card.nameEn, doshaState(card)]),
              [t("Ayanamsa", "अयनांश"), ayanamsa === "raman" ? t("Raman", "रमन") : t("Lahiri", "लाहिरी")],
            ]}
          />
        </Stack>
      </PatrikaPage>

      <PatrikaPage {...next()} title={full ? t("Birth Details and Avakahada", "जन्म विवरण व अवकहड़ा") : t("Rashi and Nakshatra of Both", "वर-वधू की राशि व नक्षत्र")}>
        <Stack>
          <PTable
            size={19.5}
            align="left"
            head={[t("Detail", "विवरण"), `${t("Groom", "वर")}: ${groom.name}`, `${t("Bride", "वधू")}: ${bride.name}`]}
            rows={attributes.map(([label, get]) => [label, get(groom), get(bride)])}
          />
          {!full && (
            <Note tone="warn">
              {t(
                "This match is made from the birth star or name only. Charts, Manglik, dashas and Lagna need the birth date, time and place of both.",
                "यह मिलान केवल नक्षत्र या नाम से बना है। कुंडली, मांगलिक, दशा और लग्न के लिए दोनों की जन्म तिथि, समय व स्थान आवश्यक हैं।",
              )}
            </Note>
          )}
        </Stack>
      </PatrikaPage>

      <PatrikaPage {...next()} title={t("Ashtakoot Guna Milan (36 Points)", "अष्टकूट गुण मिलान (36 गुण)")}>
        <Stack>
          <PTable
            size={18}
            head={[t("Koota", "कूट"), t("What it compares", "किसका मिलान"), t("Points", "अंक"), t("Out of", "पूर्णांक")]}
            highlight={(r) => r === baseMatch.kootas.length}
            rows={[
              ...baseMatch.kootas.map((k) => [hi ? k.labelHi : k.labelEn, hi ? k.noteHi ?? k.note : k.note, <b key="s" style={{ fontSize: 22 }}>{k.score}</b>, String(k.max)]),
              [t("Total", "कुल"), verdict, <b key="s" style={{ fontSize: 24 }}>{baseMatch.totalScore}</b>, "36"],
            ]}
          />
          <Heading>{t("Each koota at a glance", "कूट अनुसार अंक")}</Heading>
          {reading.kootas.map((k) => (
            <div key={k.key} style={{ display: "grid", gridTemplateColumns: "150px 1fr 74px", alignItems: "center", gap: 10, fontSize: 17, fontWeight: 700 }}>
              <span>{k.title[lang]}</span>
              <span data-ink="track" style={{ height: 15, borderRadius: 99, background: "#F6E7C1", overflow: "hidden", display: "block" }}>
                <span data-ink="fill" style={{ display: "block", height: "100%", width: `${(k.score / k.max) * 100}%`, background: LEVEL_COLOR[k.level] }} />
              </span>
              <span style={{ textAlign: "right" }}>
                {k.score} / {k.max}
              </span>
            </div>
          ))}
          <Note>{t("18 or more out of 36 is the traditional minimum for marriage.", "विवाह के लिए 36 में से कम से कम 18 गुण पारंपरिक रूप से आवश्यक माने जाते हैं।")}</Note>
        </Stack>
      </PatrikaPage>

      <PatrikaPage {...next()} title={t("Milan Falādesh 1", "मिलान फलादेश 1")} subtitle={t("Values, attraction, fortune and closeness", "मूल्य, आकर्षण, भाग्य व निकटता")}>
        <Stack gap={20}>{kootaPassages(reading.kootas.slice(0, 4))}</Stack>
      </PatrikaPage>

      <PatrikaPage {...next()} title={t("Milan Falādesh 2", "मिलान फलादेश 2")} subtitle={t("Mind, temperament, family and constitution", "मन, स्वभाव, परिवार व प्रकृति")}>
        <Stack gap={20}>{kootaPassages(reading.kootas.slice(4))}</Stack>
      </PatrikaPage>

      <PatrikaPage {...next()} title={t("Milan Falādesh 3: Guidance", "मिलान फलादेश 3: मार्गदर्शन")}>
        <Stack gap={16}>
          {reading.summary.map((block) => (
            <Passage key={block.title.en} size={21} title={block.title[lang]}>
              {block.text[lang]}
            </Passage>
          ))}
        </Stack>
      </PatrikaPage>

      <PatrikaPage {...next()} title={t("Dasha Porutham (10 Checks)", "दश पोरुथम मिलान")} subtitle={`${porutham.score} / ${porutham.maxScore} · ${hi ? porutham.verdictHi : porutham.verdictEn}`}>
        <Stack>
          <PTable
            size={20}
            align="left"
            head={[t("Porutham", "पोरुथम"), t("Result", "परिणाम"), t("Meaning", "अर्थ")]}
            rows={porutham.items.map((item) => [
              `${hi ? item.nameHi : item.nameEn}${item.critical ? " ★" : ""}`,
              <b key="r" style={{ color: item.ok ? "#166534" : item.critical ? RED : SAFFRON, whiteSpace: "nowrap" }}>
                {item.ok ? t("✔ Match", "✔ मिलता है") : t("✖ No", "✖ नहीं")}
              </b>,
              hi ? item.summaryHi : item.summaryEn,
            ])}
          />
          <Note>{t("★ marks the checks tradition treats as most important.", "★ वे मिलान हैं जिन्हें परंपरा में सबसे महत्वपूर्ण माना जाता है।")}</Note>
        </Stack>
      </PatrikaPage>

      <PatrikaPage {...next()} title={full ? t("Doshas, Remedies and Sade Sati", "दोष, उपाय व साढ़ेसाती") : t("Doshas and Remedies", "दोष व उपाय")}>
        <Stack gap={10}>
          {report.doshaCards.map((card) => {
            const parihara = hi ? card.pariharaHi : card.pariharaEn;
            const remedies = hi ? card.remediesHi : card.remediesEn;
            const color = !card.assessed ? SAFFRON : !card.present || card.cancelled ? "#166534" : RED;
            return (
              <Passage key={card.key} size={21} color={color} title={`${hi ? card.nameHi : card.nameEn}: ${doshaState(card)}`}>
                {hi ? card.summaryHi : card.summaryEn}
                {card.present && parihara.length > 0 && (
                  <span style={{ display: "block" }}>
                    <b>{t("Exception", "परिहार")}: </b>
                    {[...new Set(parihara)].join(" ")}
                  </span>
                )}
                {remedies.length > 0 && (
                  <span style={{ display: "block" }}>
                    <b>{t("Remedies", "उपाय")}: </b>
                    {remedies.join(" · ")}
                  </span>
                )}
              </Passage>
            );
          })}
          <Heading>{t("Shani Sade Sati today", "वर्तमान शनि साढ़ेसाती")}</Heading>
          <FactGrid
            columns={2}
            size={21}
            items={both.map((b) => [`${b.role}: ${b.person.name}`, hi ? b.person.sadeSati.currentStatusHi : b.person.sadeSati.currentStatusEn])}
          />
        </Stack>
      </PatrikaPage>

      {full && (
        <PatrikaPage {...next()} title={t("Dasha and Yogas of Both", "वर-वधू की दशा व योग")} subtitle={t("Shaded row: running now", "रंगीन पंक्ति: वर्तमान")}>
          <Stack>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
              {both.map((b) => {
                const periods = b.person.vimshottari.periods;
                return (
                  <div key={b.role}>
                    {personHeading(b)}
                    <PTable
                      size={17}
                      head={[t("Mahadasha", "महादशा"), t("From", "से"), t("To", "तक")]}
                      highlight={(r) => Boolean(periods[r]?.isCurrent)}
                      rows={periods.map((m) => [lordName(m.lord), m.startDate.slice(0, 7).split("-").reverse().join("-"), m.endDate.slice(0, 7).split("-").reverse().join("-")])}
                    />
                  </div>
                );
              })}
            </div>
            {both.map((b) => {
              const present = b.person.yogas.filter((y) => y.present);
              return (
                <div key={b.role}>
                  {personHeading(b)}
                  {present.length === 0 && <p style={{ fontSize: 16 }}>{t("None of the checked yogas is formed.", "जांचे गए योगों में से कोई नहीं बनता।")}</p>}
                  {present.map((y) => (
                    <p key={y.nameEn} style={{ fontSize: 18.5, lineHeight: 1.45 }}>
                      <b style={{ color: y.category === "dosha" ? SAFFRON : "#166534" }}>✔ {hi ? y.nameHi : y.nameEn}:</b> {hi ? y.summaryHi : y.summaryEn}
                    </p>
                  ))}
                </div>
              );
            })}
          </Stack>
        </PatrikaPage>
      )}

      <PatrikaPage {...next()} title={t("Planets in the Sky Today", "वर्तमान ग्रह गोचर")} subtitle={date(report.gocharSky.date)}>
        <Stack>
          <PTable
            size={20}
            head={[t("Planet", "ग्रह"), t("Now in", "वर्तमान राशि"), t("Groom: house, effect", "वर: भाव, फल"), t("Bride: house, effect", "वधू: भाव, फल")]}
            rows={report.groomGochar.rows.map((row, i) => {
              const other = report.brideGochar.rows[i]!;
              return [
                <b key="p" style={{ color: getPlanetColor(row.planetKey).ink }}>{planetName(row.planetKey)}</b>,
                hi ? row.signNameHi : row.signNameEn,
                `${row.fromMoonHouse} · ${EFFECT[row.verdict]}`,
                `${other.fromMoonHouse} · ${EFFECT[other.verdict]}`,
              ];
            })}
          />
          <Note>{t("Houses are counted from each partner's Moon sign.", "भाव दोनों की चंद्र राशि से गिने गए हैं।")}</Note>
          {full && (
            <>
              <Heading>{t("Ashtakavarga totals (28 or more is supportive)", "सर्वाष्टकवर्ग (28 या अधिक अनुकूल)")}</Heading>
              <PTable
                size={16}
                head={["", ...SIGN_SHORT[lang]]}
                rows={both.map((b) => [b.role, ...b.person.ashtakavarga.savTotals.map(String)])}
              />
            </>
          )}
        </Stack>
      </PatrikaPage>

      <PatrikaPage {...next()} title={t("Vivah Muhurat and Blessing", "विवाह मुहूर्त व आशीर्वाद")}>
        <Stack>
          <Heading>{t("Coming periods favourable for this couple", "इस जोड़ी के लिए आगामी अनुकूल समय")}</Heading>
          {vivah.length > 0 ? (
            <PTable
              size={19}
              head={[t("From", "से"), t("To", "तक"), t("Sun in", "सूर्य"), t("Jupiter in", "गुरु"), t("Grade", "श्रेणी")]}
              rows={vivah.map((w) => [date(w.startDate), date(w.endDate), hi ? w.sunSignHi : w.sunSignEn, hi ? w.jupSignHi : w.jupSignEn, GRADE[w.verdict]])}
            />
          ) : (
            <Note tone="warn">{t("No favourable window was found in the next 24 months. Please ask Pandit Ji.", "अगले 24 महीनों में अनुकूल समय नहीं मिला। कृपया पंडित जी से पूछें।")}</Note>
          )}
          <Note>{t("These are broad periods. Pandit Ji fixes the exact date and Lagna.", "ये व्यापक अवधियां हैं। सटीक तिथि और लग्न पंडित जी निश्चित करते हैं।")}</Note>
          <p className="font-serif" style={{ textAlign: "center", fontSize: 26, fontWeight: 700, color: RED, marginTop: 24 }}>
            ॥ {t("May the couple be blessed", "वर-वधू को शुभ आशीर्वाद")} ॥
          </p>
          <p className="font-serif" style={{ textAlign: "center", fontSize: 19, lineHeight: 1.6 }}>
            मङ्गलं भगवान् विष्णुः मङ्गलं गरुडध्वजः।
            <br />
            मङ्गलं पुण्डरीकाक्षो मङ्गलाय तनो हरिः॥
          </p>
          <Note>
            {t(
              "This report is a traditional reading, not a certainty. Please have Pandit Ji confirm it before the families decide.",
              "यह रिपोर्ट पारंपरिक पठन है, निश्चित भविष्यवाणी नहीं। परिवार के निर्णय से पहले पंडित जी से पुष्टि अवश्य करें।",
            )}
          </Note>
        </Stack>
      </PatrikaPage>
    </PatrikaDocument>
  );
}
