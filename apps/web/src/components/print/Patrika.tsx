"use client";

/**
 * Shared layout for printed reports (Janam Kundli, Kundli Milan): fixed A4 pages in a traditional
 * patrika style with large type. Every <PatrikaPage> is exactly one printed sheet.
 * The document is laid out off screen so it can be measured, and appears only on paper.
 */
import React, { createContext, useContext, useLayoutEffect, useRef, useState } from "react";
import { BRAND_INFO } from "@justshadi/shared";

export type PatrikaLang = "en" | "hi";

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
  const [fontLoads, setFontLoads] = useState(0);
  useLayoutEffect(() => {
    // A script's font (Devanagari, say) may only start loading once this text exists.
    const remeasure = () => setFontLoads((n) => n + 1);
    document.fonts?.addEventListener("loadingdone", remeasure);
    void document.fonts?.ready.then(remeasure);
    return () => document.fonts?.removeEventListener("loadingdone", remeasure);
  }, []);
  useLayoutEffect(() => {
    const box = boxRef.current;
    const content = contentRef.current;
    if (!box || !content) return;
    let zoom = 1;
    content.style.zoom = "";
    for (let pass = 0; pass < 6; pass++) {
      const needed = content.getBoundingClientRect().height;
      const room = box.clientHeight;
      if (!needed || !room || needed <= room + 0.5) break;
      zoom = Math.max(0.7, zoom * (room / needed) * 0.995);
      content.style.zoom = String(zoom);
    }
    content.dataset.fit = zoom.toFixed(3);
  }, [dependency, fontLoads]);
  return { boxRef, contentRef };
}

function CornerMotif({ position }: { position: "tl" | "tr" | "bl" | "br" }) {
  const rotate = { tl: 0, tr: 90, br: 180, bl: 270 }[position];
  const place = {
    tl: { top: 3, left: 3 },
    tr: { top: 3, right: 3 },
    bl: { bottom: 3, left: 3 },
    br: { bottom: 3, right: 3 },
  }[position];
  return (
    <svg aria-hidden="true" className="js-ornament" width="34" height="34" viewBox="0 0 34 34" style={{ position: "absolute", ...place, transform: `rotate(${rotate}deg)` }}>
      <path d="M2 32V2h30" fill="none" stroke={RED} strokeWidth="2.5" />
      <path d="M7 24C7 14 14 7 24 7C20 12 20 15 24 18C18 17 17 18 18 24C15 20 12 20 7 24Z" fill="#E8890C" stroke={RED} strokeWidth="1" />
      <circle cx="10" cy="10" r="3" fill={RED} />
    </svg>
  );
}

/** Mango-leaf and marigold toran, the garland hung over a doorway on auspicious days. */
export function Toran() {
  return (
    <svg aria-hidden="true" className="js-ornament" width="100%" height="20" viewBox="0 0 680 20" preserveAspectRatio="none" style={{ display: "block" }}>
      <path d="M0 3H680" stroke={GOLD} strokeWidth="2" />
      {Array.from({ length: 24 }, (_, i) => {
        const x = 14 + i * 28.3;
        return (
          <g key={i}>
            <path d={`M${x} 3q-7 8 0 16q7-8 0-16Z`} fill={i % 2 ? "#2F7D32" : "#1B5E20"} />
            <circle cx={x + 14} cy="7" r="5" fill={i % 2 ? "#F59E0B" : "#EA580C"} />
            <circle cx={x + 14} cy="7" r="1.8" fill="#FDE68A" />
          </g>
        );
      })}
    </svg>
  );
}

/** The Janam Kundli prints no phone or page number, only the blessing in the exact middle. */
const PlainFooter = createContext(false);

export function PatrikaDocument({ children, label, plainFooter = false }: { children: React.ReactNode; label: string; plainFooter?: boolean }) {
  return (
    <PlainFooter.Provider value={plainFooter}>
      <div className="js-patrika-host">
        <div className="js-patrika" role="document" aria-label={label}>
          {children}
        </div>
      </div>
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
  const blessing = <span>{lang === "hi" ? "॥ शुभं भवतु ॥" : "Shubham Bhavatu"}</span>;
  return (
    <div className="js-page" data-page={page}>
      <CornerMotif position="tl" />
      <CornerMotif position="tr" />
      <CornerMotif position="bl" />
      <CornerMotif position="br" />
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
}) {
  const customPandit = preparedBy?.trim() || "";
  const customPhone = preparedPhone?.trim() || "";
  const hasCustomPandit = Boolean(customPandit || customPhone);
  return (
    <div className="js-page js-page-cover" data-page={1}>
      <CornerMotif position="tl" />
      <CornerMotif position="tr" />
      <CornerMotif position="bl" />
      <CornerMotif position="br" />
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
      <div style={{ margin: "16px auto 0", width: 330, padding: 7, border: `3px solid ${GOLD}`, borderRadius: 18, background: "#FFEFC2" }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/images/ganesha-patrika-cover.jpg"
          alt="Shri Ganesha"
          style={{ display: "block", width: "100%", height: 410, objectFit: "cover", objectPosition: "top", borderRadius: 11 }}
        />
      </div>
      <div style={{ textAlign: "center", marginTop: 18, padding: "0 28px" }}>
        <p
          data-ink="pill"
          className="font-serif"
          style={{ display: "inline-block", whiteSpace: "nowrap", background: RED, color: "#FFF4D6", borderRadius: 999, padding: "6px 32px", fontSize: 26, fontWeight: 700, lineHeight: 1.25 }}
        >
          {title}
        </p>
        <p className="font-serif" style={{ fontSize: name.length > 28 ? 30 : 38, fontWeight: 700, marginTop: 10, lineHeight: 1.2, overflowWrap: "anywhere" }}>
          {name}
        </p>
        {lines.map((line) => (
          <p key={line} style={{ fontSize: 19, fontWeight: 600, marginTop: 4 }}>
            {line}
          </p>
        ))}
      </div>
      <div style={{ marginTop: "auto", textAlign: "center", paddingBottom: 14 }}>
        <p className="font-serif" style={{ fontSize: 17, color: RED, fontWeight: 600 }}>
          शुभं करोति कल्याणम् आरोग्यं धनसम्पदाम्
        </p>
        {notesBox ? (
          hasCustomPandit ? (
            <div
              style={{
                margin: "10px 34px 10px",
                minHeight: 150,
                padding: "16px 24px",
                border: `2.5px solid ${GOLD}`,
                borderRadius: 14,
                background: "#FFFDF7",
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                gap: 6,
              }}
            >
              <p style={{ fontSize: 14, fontWeight: 700, letterSpacing: "0.14em", textTransform: "uppercase", color: SAFFRON }}>
                {lang === "hi" ? "निर्माता" : "Created by"}
              </p>
              {customPandit ? (
                <p className="font-serif" style={{ fontSize: 25, fontWeight: 700, color: INK, lineHeight: 1.25, overflowWrap: "anywhere" }}>
                  {customPandit}
                </p>
              ) : null}
              {customPhone ? (
                <p style={{ fontSize: 20, fontWeight: 700, color: RED, letterSpacing: "0.03em", fontVariantNumeric: "tabular-nums" }}>
                  {customPhone}
                </p>
              ) : null}
            </div>
          ) : (
            // Left empty for Pandit Ji to write in by hand.
            <div aria-hidden="true" style={{ margin: "10px 34px 10px", height: 150, border: `2.5px solid ${GOLD}`, borderRadius: 14, background: "#FFFDF7" }} />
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
      <span aria-hidden="true" style={{ color: SAFFRON }}>
        ❖
      </span>
      <span>{children}</span>
      <span aria-hidden="true" className="js-h-rule" />
    </h3>
  );
}

const TINTS = ["#FFF1D6", "#FFE4E1", "#E9F6E4", "#E6F0FF"];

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
}: {
  head: React.ReactNode[];
  rows: React.ReactNode[][];
  size?: number;
  highlight?: (row: number) => boolean;
  align?: "left" | "center";
}) {
  return (
    <table className="js-table" style={{ fontSize: size }}>
      <thead>
        <tr>
          {head.map((cell, i) => (
            <th key={i} style={{ textAlign: i === 0 ? "left" : align }}>
              {cell}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row, r) => (
          <tr key={r} data-ink={highlight?.(r) ? "mark" : undefined} style={{ background: highlight?.(r) ? "#FFE08A" : r % 2 ? "#FFF3DA" : "#FFFCF4" }}>
            {row.map((cell, c) => (
              <td key={c} style={{ textAlign: c === 0 ? "left" : align, fontWeight: c === 0 || highlight?.(r) ? 700 : 500 }}>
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

/** A titled passage of reading text, with a coloured edge. */
export function Passage({ title, color = RED, size = 17.5, children }: { title: string; color?: string; size?: number; children: React.ReactNode }) {
  return (
    <div style={{ borderLeft: `6px solid ${color}`, background: "#FFFCF4", borderRadius: 8, padding: "4px 12px 6px" }}>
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
