"use client";

/** The printed Manglik report: two A4 sheets in large type with North Indian charts. */
import React from "react";
import { RASHIS, type FullPersonKundliReport } from "@justshadi/kundli";
import { FactGrid, Heading, Note, Passage, PatrikaDocument, PatrikaPage, RED, Stack, type PatrikaLang } from "./print/Patrika";
import { bodies, PatrikaNorthChart } from "./print/PatrikaCharts";
import { date } from "./print/words";

export function ManglikPrintBooklet({ report, lang = "en" }: { report: FullPersonKundliReport; lang?: PatrikaLang }) {
  const hi = lang === "hi";
  const t = (en: string, hindi: string) => (hi ? hindi : en);
  const m = report.manglik;
  const unknown = report.timeUnknown;
  const moon = report.avakahada.rashiIndex;
  const venus = report.planets.find((p) => p.key === "Venus")!.signIndex;
  const sign = (i: number) => (hi ? RASHIS[i]!.hi : RASHIS[i]!.en.split(" ")[0]!);
  const items = bodies(report.planets, lang);
  const signs = report.planets.map((p) => p.signIndex);
  const status = `${hi ? m.labelHi : m.labelEn}${m.cancelled ? t(" (cancelled)", " (निरस्त)") : ""}`;
  const fitKey = `${lang}|${report.name}|${report.dob}|${report.time}|${report.place}|${unknown}|${report.ayanamsa}`;
  const title = t("Manglik Dosha Report", "मांगलिक दोष रिपोर्ट");
  const mars = report.personalGochar.rows[2];
  const exceptions = hi ? m.exceptionsHi : m.exceptionsEn;
  const remedies = hi ? m.remediesHi : m.remediesEn;
  const chart = (label: string, ascendant: number, width: number, asc?: string) => (
    <div>
      <p style={{ textAlign: "center", fontSize: 17, fontWeight: 800, color: RED, lineHeight: 1.35 }}>{label}</p>
      <PatrikaNorthChart items={items} signIndexes={signs} ascendant={ascendant} ascLabel={asc} label={label} width={width} />
    </div>
  );

  return (
    <PatrikaDocument label={title}>
      <PatrikaPage lang={lang} page={1} total={2} fitKey={fitKey} title={title} subtitle={report.name}>
        <Stack gap={10}>
          <FactGrid
            size={19}
            items={[
              [t("Date of birth", "जन्म तिथि"), date(report.dob)],
              [t("Time of birth", "जन्म समय"), unknown ? t("Not known", "अज्ञात") : report.time],
              [t("Place of birth", "जन्म स्थान"), report.place],
              [t("Moon sign", "चंद्र राशि"), sign(moon)],
              [t("Lagna", "लग्न"), unknown ? "—" : sign(report.lagnaSignIndex)],
              [t("Ayanamsa", "अयनांश"), report.ayanamsa === "raman" ? t("Raman", "रमन") : t("Lahiri", "लाहिरी")],
            ]}
          />
          <Passage title={status} size={20}>
            {hi ? m.summaryHi : m.summaryEn}
          </Passage>
          {chart(
            unknown ? t("Chandra Lagna Kundli (birth time not known)", "चंद्र लग्न कुंडली (जन्म समय अज्ञात)") : t("Lagna Kundli", "लग्न कुंडली"),
            unknown ? moon : report.lagnaSignIndex,
            440,
            unknown ? undefined : t("Asc", "लग्न"),
          )}
          <Note>
            {t(
              "Mars (Ma) in house 1, 2, 4, 7, 8 or 12 is what tradition calls Manglik. Numbers in the chart are signs.",
              "प्रथम, द्वितीय, चतुर्थ, सप्तम, अष्टम या द्वादश भाव का मंगल परंपरा में मांगलिक कहलाता है। कुंडली के अंक राशि के हैं।",
            )}
          </Note>
        </Stack>
      </PatrikaPage>

      <PatrikaPage lang={lang} page={2} total={2} fitKey={fitKey} title={t("Exceptions and Remedies", "परिहार व उपाय")} subtitle={status}>
        <Stack gap={10}>
          <FactGrid
            size={24}
            items={[
              [t("Mars from Lagna", "लग्न से मंगल"), unknown ? "—" : `${t("House", "भाव")} ${m.marsHouseLagna}`],
              [t("Mars from Moon", "चंद्र से मंगल"), `${t("House", "भाव")} ${m.marsHouseMoon}`],
              [t("Mars from Venus", "शुक्र से मंगल"), `${t("House", "भाव")} ${m.marsHouseVenus}`],
            ]}
          />
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
            {chart(t("Chandra Kundli", "चंद्र कुंडली"), moon, 318)}
            {chart(t("From Venus", "शुक्र कुंडली"), venus, 318)}
          </div>
          <Heading>{t("Exceptions that apply", "लागू परिहार")}</Heading>
          {m.level === "none" ? (
            <p style={{ fontSize: 18 }}>{t("None needed: this chart is not Manglik.", "आवश्यकता नहीं: यह कुंडली मांगलिक नहीं है।")}</p>
          ) : exceptions.length > 0 ? (
            exceptions.map((line) => (
              <p key={line} style={{ fontSize: 18, lineHeight: 1.4 }}>
                ✔ {line}
              </p>
            ))
          ) : (
            <p style={{ fontSize: 18 }}>{t("No sign or age exception applies to this chart.", "इस कुंडली में कोई राशि या आयु परिहार लागू नहीं है।")}</p>
          )}
          {m.level !== "none" && remedies.length > 0 && (
            <>
              <Heading>{t("Traditional remedies", "पारंपरिक उपाय")}</Heading>
              {remedies.map((line) => (
                <p key={line} style={{ fontSize: 18, lineHeight: 1.4 }}>
                  ❖ {line}
                </p>
              ))}
            </>
          )}
          {mars && (
            <>
              <Heading>{t("Mars in the sky today", "वर्तमान मंगल गोचर")}</Heading>
              <p style={{ fontSize: 18, lineHeight: 1.4 }}>{hi ? mars.summaryHi : mars.summaryEn}</p>
            </>
          )}
          <Note>
            {t(
              "This is a traditional reading, not a certainty. Please have Pandit Ji confirm it before the families decide.",
              "यह पारंपरिक पठन है, निश्चित भविष्यवाणी नहीं। परिवार के निर्णय से पहले पंडित जी से पुष्टि अवश्य करें।",
            )}
          </Note>
        </Stack>
      </PatrikaPage>
    </PatrikaDocument>
  );
}
