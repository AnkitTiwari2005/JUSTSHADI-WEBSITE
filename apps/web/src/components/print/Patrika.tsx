"use client";

/**
 * Shared layout for printed reports (Janam Kundli, Kundli Milan): fixed A4 pages in a traditional
 * patrika style with large type. Every <PatrikaPage> is exactly one printed sheet.
 * The document is laid out off screen so it can be measured, and appears only on paper.
 */
import React, { createContext, useContext, useLayoutEffect, useRef, useState } from "react";
import { BRAND_INFO } from "@justshadi/shared";

export type PatrikaLang = "en" | "hi";
export type PatrikaBorderStyle = "classic" | "swastik";

export const INK = "#240A10";
export const RED = "#9B1420";
export const GOLD = "#B8860B";
export const SAFFRON = "#C2570C";

/**
 * Shrinks a page's content only if it would not fit its sheet (long names, unusual fonts, a browser with
 * wider glyphs), so nothing is ever cut off. Normal content is left at full size.
 */
function useFitToPage(dependency: unknown) {
  const boxRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  // Re-measure whenever font loading completes OR the page border style toggles (Classic vs Swastik changes room height).
  const [fontLoads, setFontLoads] = useState(0);
  useLayoutEffect(() => {
    const fonts = document.fonts;
    if (!fonts || fonts.status === "loaded") return;
    let raf = 0;
    let active = true;
    const remeasure = () => {
      if (!active || raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        if (active) setFontLoads((n) => n + 1);
      });
    };
    fonts.addEventListener("loadingdone", remeasure);
    void fonts.ready.then(remeasure);
    return () => {
      active = false;
      if (raf) cancelAnimationFrame(raf);
      fonts.removeEventListener("loadingdone", remeasure);
    };
  }, []);
  useLayoutEffect(() => {
    const box = boxRef.current;
    const content = contentRef.current;
    if (!box || !content) return;
    const runFit = () => {
      const room = box.clientHeight;
      if (!room) return;
      if (content.style.zoom) content.style.zoom = "";
      let zoom = 1;
      let needed = content.getBoundingClientRect().height;
      if (needed > room + 0.5) {
        for (let pass = 0; pass < 5; pass++) {
          zoom = Math.max(0.7, zoom * (room / needed) * 0.995);
          content.style.zoom = String(zoom);
          needed = content.getBoundingClientRect().height;
          if (needed <= room + 0.5) break;
        }
      }
      content.dataset.fit = zoom.toFixed(3);
    };
    runFit();
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(runFit) : null;
    ro?.observe(box);
    return () => ro?.disconnect();
  }, [dependency, fontLoads]);
  return { boxRef, contentRef };
}

/** Mango-leaf and marigold toran rendered as a repeating vector CSS background (zero inline SVG DOM bloat). */
export function Toran() {
  return <div aria-hidden="true" className="js-toran" />;
}

/** The Janam Kundli prints no phone or page number, only the blessing in the exact middle. */
const PlainFooter = createContext(false);
const BorderStyleCtx = createContext<PatrikaBorderStyle>("classic");

export function PatrikaDocument({
  children,
  label,
  plainFooter = false,
  borderStyle = "classic",
}: {
  children: React.ReactNode;
  label: string;
  plainFooter?: boolean;
  borderStyle?: PatrikaBorderStyle;
}) {
  return (
    <PlainFooter.Provider value={plainFooter}>
      <BorderStyleCtx.Provider value={borderStyle}>
        <div className="js-patrika-host">
          <div className="js-patrika" role="document" aria-label={label} data-border={borderStyle}>
            {children}
          </div>
        </div>
      </BorderStyleCtx.Provider>
    </PlainFooter.Provider>
  );
}

export function PatrikaPage({
  title,
  subtitle,
  page,
  total,
  lang,
  children,
  fitKey,
}: {
  title: string;
  subtitle?: string;
  page: number;
  total: number;
  lang: PatrikaLang;
  children: React.ReactNode;
  /** Changes whenever the page content changes, so the fit is measured again. */
  fitKey: unknown;
}) {
  const { boxRef, contentRef } = useFitToPage(fitKey);
  const plain = useContext(PlainFooter);
  const borderStyle = useContext(BorderStyleCtx);
  const blessing = <span>{lang === "hi" ? "॥ शुभं भवतु ॥" : "Shubham Bhavatu"}</span>;
  return (
    <div className="js-page" data-page={page} data-border={borderStyle}>
      <div className="js-page-head">
        <span aria-hidden="true" className="js-page-om">
          ॐ
        </span>
        <div style={{ flex: 1, textAlign: "center", minWidth: 0 }}>
          <h2 className="js-page-title">{title}</h2>
          {subtitle ? <p className="js-page-sub">{subtitle}</p> : null}
        </div>
        <span aria-hidden="true" className="js-page-om">
          ॐ
        </span>
      </div>
      <Toran />
      <div ref={boxRef} className="js-page-body">
        <div ref={contentRef} className="js-page-content">
          {children}
        </div>
      </div>
      {plain ? (
        // Equal side columns keep the blessing in the true centre of the sheet.
        <div className="js-page-foot js-page-foot-plain">
          <span>justshadi.in</span>
          {blessing}
        </div>
      ) : (
        <div className="js-page-foot">
          <span>justshadi.in · {BRAND_INFO.phoneDisplay}</span>
          {blessing}
          <span>{lang === "hi" ? `पृष्ठ ${page} / ${total}` : `Page ${page} of ${total}`}</span>
        </div>
      )}
    </div>
  );
}

/** First sheet: invocation, Shri Ganesha, whose report this is. */
export function PatrikaCover({
  title,
  name,
  lines,
  lang,
  notesBox = false,
  preparedBy,
  preparedPhone,
  preparedAddress,
}: {
  title: string;
  name: string;
  lines: string[];
  lang: PatrikaLang;
  /** Janam Kundli cover: the Ganesh mantra in place of the branding, and a blank box in place of the address. */
  notesBox?: boolean;
  /** Optional admin-entered Pandit Ji name printed on the cover. */
  preparedBy?: string;
  /** Optional admin-entered Pandit Ji phone number printed on the cover. */
  preparedPhone?: string;
  /** Optional admin-entered Pandit Ji address printed inside the Page 1 white box. */
  preparedAddress?: string;
}) {
  const borderStyle = useContext(BorderStyleCtx);
  const customPandit = preparedBy?.trim() || "";
  const customPhone = preparedPhone?.trim() || "";
  const customAddress = preparedAddress?.trim() || "";
  const hasCustomPandit = Boolean(customPandit || customPhone || customAddress);
  return (
    <div className="js-page js-page-cover" data-page={1} data-border={borderStyle}>
      <Toran />
      <p style={{ textAlign: "center", fontSize: 20, fontWeight: 700, color: RED, marginTop: 8 }}>
        ॥ श्री गणेशाय नमः ॥
      </p>
      {notesBox ? (
        <p lang="sa" className="font-serif" style={{ textAlign: "center", fontSize: 27, fontWeight: 700, lineHeight: 1.55, marginTop: 8 }}>
          वक्रतुण्ड महाकाय सूर्यकोटि समप्रभ ।
          <br />
          निर्विघ्नं कुरु मे देव सर्वकार्येषु सर्वदा ॥
        </p>
      ) : (
        <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 14, marginTop: 10 }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/images/justshadi-logo.webp" alt="" width={64} height={64} style={{ borderRadius: 999 }} />
          <div style={{ textAlign: "left" }}>
            <p className="font-serif" style={{ fontSize: 34, fontWeight: 700, lineHeight: 1.1 }}>
              JustShadi
            </p>
            <p style={{ fontSize: 14, fontWeight: 700, color: SAFFRON }}>
              {BRAND_INFO.legalEntity} · {lang === "hi" ? "स्थापना" : "Est."} {BRAND_INFO.foundedYear}
            </p>
          </div>
        </div>
      )}
      <div style={{ margin: "12px auto 0", width: borderStyle === "swastik" ? 286 : 300, padding: 6, border: `3px solid ${GOLD}`, borderRadius: 16, background: "#FFEFC2" }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/images/ganesha-patrika-cover.jpg"
          alt="Shri Ganesha"
          style={{ display: "block", width: "100%", height: borderStyle === "swastik" ? 330 : 356, objectFit: "cover", objectPosition: "top", borderRadius: 10 }}
        />
      </div>
      <div style={{ textAlign: "center", marginTop: 12, padding: "0 28px" }}>
        <p
          data-ink="pill"
          className="font-serif"
          style={{ display: "inline-block", whiteSpace: "nowrap", background: RED, color: "#FFF4D6", borderRadius: 999, padding: "5px 30px", fontSize: 25, fontWeight: 700, lineHeight: 1.25 }}
        >
          {title}
        </p>
        <p className="font-serif" style={{ fontSize: name.length > 28 ? 28 : 36, fontWeight: 700, marginTop: 8, lineHeight: 1.2, overflowWrap: "anywhere" }}>
          {name}
        </p>
        {lines.map((line) => (
          <p key={line} style={{ fontSize: 17.5, fontWeight: 600, marginTop: 3, lineHeight: 1.32, overflowWrap: "anywhere" }}>
            {line}
          </p>
        ))}
      </div>
      <div style={{ marginTop: "auto", textAlign: "center", paddingBottom: borderStyle === "swastik" ? 10 : 8 }}>
        <p className="font-serif" style={{ fontSize: 16.5, color: RED, fontWeight: 600 }}>
          शुभं करोति कल्याणम् आरोग्यं धनसम्पदाम्
        </p>
        {notesBox ? (
          hasCustomPandit ? (
            <div
              style={{
                margin: "8px 34px 6px",
                minHeight: borderStyle === "swastik" ? 116 : 126,
                padding: borderStyle === "swastik" ? "11px 22px" : "14px 24px",
                border: `2.5px solid ${GOLD}`,
                borderRadius: 14,
                background: "#FFFDF7",
                boxSizing: "border-box",
                display: "block",
                textAlign: "center",
              }}
            >
              <p style={{ display: "block", fontSize: 13, fontWeight: 700, letterSpacing: "0.14em", textTransform: "uppercase", color: SAFFRON, lineHeight: 1.35, margin: 0 }}>
                {lang === "hi" ? "निर्माता" : "Created by"}
              </p>
              {customPandit ? (
                <p className="font-serif" style={{ display: "block", fontSize: customPandit.length > 34 ? 19 : 22, fontWeight: 700, color: INK, lineHeight: 1.38, margin: "6px 0 0", overflowWrap: "break-word" }}>
                  {customPandit}
                </p>
              ) : null}
              {customPhone ? (
                <p style={{ display: "block", fontSize: 19, fontWeight: 700, color: RED, letterSpacing: "0.03em", lineHeight: 1.38, margin: "6px 0 0", fontVariantNumeric: "tabular-nums" }}>
                  {customPhone}
                </p>
              ) : null}
              {customAddress ? (
                <p style={{ display: "block", fontSize: 14.5, fontWeight: 600, color: INK, lineHeight: 1.42, margin: "6px auto 0", maxWidth: "92%", overflowWrap: "break-word" }}>
                  {customAddress}
                </p>
              ) : null}
            </div>
          ) : (
            // Left empty for Pandit Ji to write in by hand.
            <div aria-hidden="true" style={{ margin: "8px 34px 6px", height: borderStyle === "swastik" ? 116 : 126, border: `2.5px solid ${GOLD}`, borderRadius: 14, background: "#FFFDF7" }} />
          )
        ) : (
          <p style={{ fontSize: 14, marginTop: 6 }}>
            {BRAND_INFO.officeAddress} · {BRAND_INFO.phoneDisplay}
          </p>
        )}
        {!(notesBox && hasCustomPandit) && (
          <p style={{ fontSize: 14 }}>
            {hasCustomPandit
              ? `${lang === "hi" ? "निर्माता" : "Created by"}: ${[customPandit, customPhone].filter(Boolean).join(" · ")}`
              : lang === "hi" ? "परामर्श: पं. संतोष कुमार शास्त्री" : `Advisory: ${BRAND_INFO.advisorName}`}
          </p>
        )}
      </div>
    </div>
  );
}

export function Heading({ children }: { children: React.ReactNode }) {
  return (
    <h3 className="js-h">
      <span aria-hidden="true" style={{ color: SAFFRON, flexShrink: 0 }}>
        ❖
      </span>
      <span>{children}</span>
    </h3>
  );
}

export const TINTS = ["#FFF1D6", "#FFE4E1", "#E9F6E4", "#E6F0FF"];

/** Label and value cards, tinted in turn so the eye can find each one. */
export function FactGrid({ items, columns = 3, size = 17.5 }: { items: [string, React.ReactNode][]; columns?: 2 | 3 | 4; size?: number }) {
  return (
    <div style={{ display: "grid", gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`, gap: 7 }}>
      {items.map(([label, value], i) => (
        <div key={label} style={{ background: TINTS[i % TINTS.length], border: `1.5px solid ${GOLD}`, borderRadius: 9, padding: "5px 9px" }}>
          <p style={{ fontSize: size - 3.5, fontWeight: 700, color: RED, lineHeight: 1.3 }}>{label}</p>
          <p style={{ fontSize: size, fontWeight: 700, lineHeight: 1.3, overflowWrap: "anywhere" }}>{value}</p>
        </div>
      ))}
    </div>
  );
}

export function PTable({
  head,
  rows,
  size = 15.5,
  highlight,
  align = "center",
  colWidths,
  firstColNoWrap = false,
  compact = false,
}: {
  head: React.ReactNode[];
  rows: React.ReactNode[][];
  size?: number;
  highlight?: (row: number) => boolean;
  align?: "left" | "center";
  colWidths?: string[];
  firstColNoWrap?: boolean;
  compact?: boolean;
}) {
  return (
    <table className={compact ? "js-table js-table-compact" : "js-table"} style={{ fontSize: size, tableLayout: colWidths ? "fixed" : undefined }}>
      {colWidths && (
        <colgroup>
          {colWidths.map((w, i) => (
            <col key={i} style={{ width: w }} />
          ))}
        </colgroup>
      )}
      <thead>
        <tr>
          {head.map((cell, i) => (
            <th key={i} style={{ textAlign: i === 0 ? "left" : align, whiteSpace: i === 0 && firstColNoWrap ? "nowrap" : undefined }}>
              {cell}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row, r) => (
          <tr key={r} data-ink={highlight?.(r) ? "mark" : undefined} style={{ background: highlight?.(r) ? "#FFE08A" : r % 2 ? "#FFF3DA" : "#FFFCF4" }}>
            {row.map((cell, c) => (
              <td
                key={c}
                style={{
                  textAlign: c === 0 ? "left" : align,
                  fontWeight: c === 0 || highlight?.(r) ? 700 : 500,
                  whiteSpace: c === 0 && firstColNoWrap ? "nowrap" : undefined,
                }}
              >
                {cell}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function Note({ children, tone = "plain" }: { children: React.ReactNode; tone?: "plain" | "warn" }) {
  return (
    <p
      style={{
        fontSize: 15,
        lineHeight: 1.45,
        padding: "7px 11px",
        borderRadius: 9,
        border: `1.5px solid ${tone === "warn" ? SAFFRON : GOLD}`,
        background: tone === "warn" ? "#FFEDD5" : "#FFF6DF",
        fontWeight: 600,
      }}
    >
      {children}
    </p>
  );
}

/** A titled passage of reading text, with a crisp full card outline and coloured left accent. */
export function Passage({ title, color = RED, size = 17.5, children }: { title: string; color?: string; size?: number; children: React.ReactNode }) {
  return (
    <div style={{ border: "1px solid #E2C992", borderLeft: `5px solid ${color}`, background: "#FFFCF4", borderRadius: 8, padding: "5px 12px 6px" }}>
      <h4 className="font-serif" style={{ fontSize: size + 1.5, fontWeight: 700, color, lineHeight: 1.35 }}>
        {title}
      </h4>
      <p style={{ fontSize: size, lineHeight: 1.5 }}>{children}</p>
    </div>
  );
}

export const Stack = ({ gap = 10, children }: { gap?: number; children: React.ReactNode }) => (
  <div style={{ display: "flex", flexDirection: "column", gap }}>{children}</div>
);
