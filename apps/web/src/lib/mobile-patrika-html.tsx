import fs from "node:fs";
import path from "node:path";
import React from "react";
import {
  calculateCompleteMatchReport,
  computeCompletePersonReport,
  type AyanamsaSystem,
  type ExtendedKundliInput,
  type RahuNodeMode,
} from "@justshadi/kundli";
import { FreeKundliPrintBooklet } from "@/components/FreeKundliPrintBooklet.shared";
import { KundliMatchPrintBooklet } from "@/components/KundliMatchPrintBooklet.shared";
import { ManglikPrintBooklet } from "@/components/ManglikPrintBooklet.shared";
import type { PatrikaBorderStyle, PatrikaLang } from "@/components/print/Patrika.shared";

export type PdfInkMode = "colour" | "bw";

export interface MobileBiodataFieldsInput {
  invocation?: string;
  fullName?: string;
  dob?: string;
  tob?: string;
  pob?: string;
  height?: string;
  community?: string;
  gotra?: string;
  rashi?: string;
  manglik?: string;
  education?: string;
  occupation?: string;
  income?: string;
  father?: string;
  mother?: string;
  siblings?: string;
  familyType?: string;
  nativePlace?: string;
  hobbies?: string;
  expectations?: string;
  contact?: string;
  address?: string;
}

const IMAGE_CACHE = new Map<string, string>();

function resolvePublicImagePath(relName: string): string | null {
  const candidates = [
    path.join(process.cwd(), "public", "images", relName),
    path.join(process.cwd(), "apps", "web", "public", "images", relName),
  ];
  for (const candidate of candidates) {
    try {
      if (fs.existsSync(candidate)) return candidate;
    } catch {
      // Try next path candidate
    }
  }
  return null;
}

/** Shrinks the cover photograph to 2x print density (~92 KB vs 312 KB) so mobile PDF WebView writes fast without memory pressure. */
async function warmMobileCoverCache(): Promise<void> {
  const key = "ganesha-patrika-cover.jpg|image/jpeg";
  if (IMAGE_CACHE.has(key)) return;
  const coverPath = resolvePublicImagePath("ganesha-patrika-cover.jpg");
  if (!coverPath) {
    IMAGE_CACHE.set(key, "");
    return;
  }
  try {
    const { default: sharp } = await import("sharp");
    const compact = await sharp(coverPath)
      .resize({ width: 560, withoutEnlargement: true })
      .jpeg({ quality: 82, mozjpeg: true })
      .toBuffer();
    IMAGE_CACHE.set(key, `data:image/jpeg;base64,${compact.toString("base64")}`);
  } catch {
    // Fallback handled synchronously by readPublicImageDataUri
  }
}

function readPublicImageDataUri(relName: string, mime: string): string {
  const key = `${relName}|${mime}`;
  const hit = IMAGE_CACHE.get(key);
  if (hit !== undefined) return hit;

  const found = resolvePublicImagePath(relName);
  if (found) {
    try {
      const b64 = fs.readFileSync(found).toString("base64");
      const uri = `data:${mime};base64,${b64}`;
      IMAGE_CACHE.set(key, uri);
      return uri;
    } catch {
      // Fallback below
    }
  }
  IMAGE_CACHE.set(key, "");
  return "";
}

function inlinePatrikaImages(html: string): string {
  const logo = readPublicImageDataUri("justshadi-logo.webp", "image/webp");
  const ganesha = readPublicImageDataUri("ganesha-patrika-cover.jpg", "image/jpeg");
  const transparentLogo = readPublicImageDataUri("justshadi-logo-transparent.webp", "image/webp");
  return html
    .replace(/<link rel="preload" as="image" href="\/images\/[^"]*"\s*\/>/g, "")
    .replaceAll('"/images/justshadi-logo.webp"', `"${logo}"`)
    .replaceAll('"/images/ganesha-patrika-cover.jpg"', `"${ganesha}"`)
    .replaceAll('"/images/justshadi-logo-transparent.webp"', `"${transparentLogo}"`);
}

function escapeHtml(raw: unknown): string {
  return String(raw ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function sanitizeFileSlug(raw: string, fallback: string): string {
  const cleaned = String(raw || "")
    .replace(/[^a-zA-Z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  return cleaned || fallback;
}

const PATRIKA_SHARED_CSS = `
@page {
  size: A4 portrait;
  margin: 6mm;
}
:root {
  --font-serif-display: "Cormorant Garamond", "Noto Serif Devanagari", Georgia, serif;
  --font-dm-sans: "DM Sans", "Noto Sans Devanagari", system-ui, sans-serif;
  --font-devanagari: "Noto Serif Devanagari", "Noto Sans Devanagari", "Kohinoor Devanagari", serif;
}
*, *::before, *::after {
  box-sizing: border-box;
  -webkit-print-color-adjust: exact !important;
  print-color-adjust: exact !important;
}
html, body {
  margin: 0;
  padding: 0;
  background: #ffffff !important;
  color: #240a10;
  font-family: var(--font-dm-sans);
}
p, h1, h2, h3, h4, ul, ol {
  margin: 0;
}
.js-patrika-host {
  height: auto !important;
  overflow: visible !important;
  visibility: visible !important;
  position: static !important;
}
.js-patrika {
  width: 198mm;
  margin: 0 auto;
  font-family: var(--font-dm-sans);
  color: #240a10;
  text-align: left;
}
.js-patrika .font-serif,
.js-page-title,
.js-h {
  font-family: var(--font-serif-display);
}
.js-page {
  position: relative;
  display: flex;
  flex-direction: column;
  width: 198mm;
  height: 284mm;
  overflow: hidden;
  box-sizing: border-box;
  padding: 10px 16px 6px;
  background: #fffaec;
  border: 3px solid #9b1420;
  border-radius: 6px;
  break-after: page;
  page-break-after: always;
  break-inside: avoid;
  page-break-inside: avoid;
}
.js-page::before {
  content: "";
  position: absolute;
  inset: 3px;
  border: 1.5px solid #b8860b;
  pointer-events: none;
}
.js-page::after {
  content: "";
  position: absolute;
  inset: 3px;
  pointer-events: none;
  background-repeat: no-repeat;
  background-size: 34px 34px;
  background-position: top left, top right, bottom right, bottom left;
  background-image:
    url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='34' height='34' viewBox='0 0 34 34'%3E%3Cpath d='M2 32V2h30' fill='none' stroke='%239B1420' stroke-width='2.5'/%3E%3Cpath d='M7 24C7 14 14 7 24 7C20 12 20 15 24 18C18 17 17 18 18 24C15 20 12 20 7 24Z' fill='%23E8890C' stroke='%239B1420' stroke-width='1'/%3E%3Ccircle cx='10' cy='10' r='3' fill='%239B1420'/%3E%3C/svg%3E"),
    url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='34' height='34' viewBox='0 0 34 34'%3E%3Cg transform='rotate(90 17 17)'%3E%3Cpath d='M2 32V2h30' fill='none' stroke='%239B1420' stroke-width='2.5'/%3E%3Cpath d='M7 24C7 14 14 7 24 7C20 12 20 15 24 18C18 17 17 18 18 24C15 20 12 20 7 24Z' fill='%23E8890C' stroke='%239B1420' stroke-width='1'/%3E%3Ccircle cx='10' cy='10' r='3' fill='%239B1420'/%3E%3C/g%3E%3C/svg%3E"),
    url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='34' height='34' viewBox='0 0 34 34'%3E%3Cg transform='rotate(180 17 17)'%3E%3Cpath d='M2 32V2h30' fill='none' stroke='%239B1420' stroke-width='2.5'/%3E%3Cpath d='M7 24C7 14 14 7 24 7C20 12 20 15 24 18C18 17 17 18 18 24C15 20 12 20 7 24Z' fill='%23E8890C' stroke='%239B1420' stroke-width='1'/%3E%3Ccircle cx='10' cy='10' r='3' fill='%239B1420'/%3E%3C/g%3E%3C/svg%3E"),
    url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='34' height='34' viewBox='0 0 34 34'%3E%3Cg transform='rotate(270 17 17)'%3E%3Cpath d='M2 32V2h30' fill='none' stroke='%239B1420' stroke-width='2.5'/%3E%3Cpath d='M7 24C7 14 14 7 24 7C20 12 20 15 24 18C18 17 17 18 18 24C15 20 12 20 7 24Z' fill='%23E8890C' stroke='%239B1420' stroke-width='1'/%3E%3Ccircle cx='10' cy='10' r='3' fill='%239B1420'/%3E%3C/g%3E%3C/svg%3E");
}
.js-toran {
  width: 100%;
  height: 20px;
  flex-shrink: 0;
  background-repeat: repeat-x;
  background-size: 56px 20px;
  background-position: top left;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='56' height='20' viewBox='0 0 56 20'%3E%3Cpath d='M0 3H56' stroke='%23B8860B' stroke-width='2'/%3E%3Cpath d='M8 3q-7 8 0 16q7-8 0-16Z' fill='%231B5E20'/%3E%3Ccircle cx='22' cy='7' r='5' fill='%23EA580C'/%3E%3Ccircle cx='22' cy='7' r='1.8' fill='%23FDE68A'/%3E%3Cpath d='M36 3q-7 8 0 16q7-8 0-16Z' fill='%232F7D32'/%3E%3Ccircle cx='50' cy='7' r='5' fill='%23F59E0B'/%3E%3Ccircle cx='50' cy='7' r='1.8' fill='%23FDE68A'/%3E%3C/svg%3E");
}
.js-page:last-child {
  break-after: auto;
  page-break-after: auto;
}
.js-page[data-border="swastik"] {
  background-color: #fffaec;
  background-image: none;
  border: 26px solid transparent;
  border-radius: 0;
  padding: 4px 10px 2px;
  border-image-source: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='78' height='78' viewBox='0 0 78 78'%3E%3Cg id='c'%3E%3Crect x='3.5' y='3.5' width='19' height='19' rx='2.5' fill='%23FFEFC2' stroke='%23B8860B' stroke-width='1.3'/%3E%3Cpath d='M13 7.5v11M7.5 13h11M13 7.5h4.2M13 18.5H8.8M18.5 13v4.2M7.5 13V8.8' fill='none' stroke='%239B1420' stroke-width='1.75' stroke-linecap='round' stroke-linejoin='round'/%3E%3Ccircle cx='10.2' cy='10.2' r='0.95' fill='%23B8860B'/%3E%3Ccircle cx='15.8' cy='10.2' r='0.95' fill='%23B8860B'/%3E%3Ccircle cx='10.2' cy='15.8' r='0.95' fill='%23B8860B'/%3E%3Ccircle cx='15.8' cy='15.8' r='0.95' fill='%23B8860B'/%3E%3C/g%3E%3Cuse href='%23c' x='52' y='0'/%3E%3Cuse href='%23c' x='0' y='52'/%3E%3Cuse href='%23c' x='52' y='52'/%3E%3Cg id='s'%3E%3Cpath d='M39 7v12M33 13h12M39 7h4.5M39 19H34.5M45 13v4.5M33 13V8.5' fill='none' stroke='%239B1420' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'/%3E%3Ccircle cx='36' cy='10' r='1' fill='%23B8860B'/%3E%3Ccircle cx='42' cy='10' r='1' fill='%23B8860B'/%3E%3Ccircle cx='36' cy='16' r='1' fill='%23B8860B'/%3E%3Ccircle cx='42' cy='16' r='1' fill='%23B8860B'/%3E%3C/g%3E%3Cuse href='%23s' x='0' y='52'/%3E%3Cuse href='%23s' x='-26' y='26'/%3E%3Cuse href='%23s' x='26' y='26'/%3E%3C/svg%3E");
  border-image-slice: 26;
  border-image-width: 26px;
  border-image-repeat: round;
}
.js-page[data-border="swastik"]::before {
  inset: 0;
  border: 1.5px solid #b8860b;
}
.js-page[data-border="swastik"]::after {
  content: "";
  inset: -26px;
  border: 2.5px solid #9b1420;
  background-image: none;
}
.js-page-head {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 7px 12px;
  margin-bottom: 3px;
  border-radius: 8px;
  border: 2px solid #b8860b;
  background: linear-gradient(90deg, #7a0f18, #b71c27 50%, #7a0f18);
  color: #fff4d6;
}
.js-page-om {
  font-size: 30px;
  line-height: 1;
  color: #ffd56a;
}
.js-page-title {
  font-size: 25px;
  font-weight: 700;
  line-height: 1.25;
  font-variant-numeric: lining-nums tabular-nums;
  font-feature-settings: "lnum" 1, "tnum" 1;
}
.js-patrika h2,
.js-patrika h3,
.js-patrika h4 {
  font-variant-numeric: lining-nums tabular-nums;
  font-feature-settings: "lnum" 1, "tnum" 1;
}
.js-page-sub {
  font-size: 14.5px;
  font-weight: 600;
  line-height: 1.35;
  color: #ffe9b0;
}
.js-page-body {
  flex: 1;
  min-height: 0;
  overflow: hidden;
  padding-top: 6px;
}
.js-page-content {
  display: flow-root;
}
.js-page-foot {
  display: flex;
  justify-content: space-between;
  gap: 8px;
  padding: 5px 26px 2px;
  margin-top: 4px;
  border-top: 2px solid #b8860b;
  font-size: 13px;
  font-weight: 700;
  color: #7a0f18;
}
.js-page-foot > span {
  white-space: nowrap;
}
.js-page-foot-plain {
  display: grid;
  grid-template-columns: 1fr auto 1fr;
}
.js-page-foot-plain > span:nth-child(2) {
  justify-self: center;
}
.js-h {
  display: flex;
  align-items: baseline;
  gap: 7px;
  font-size: 19px;
  font-weight: 700;
  line-height: 1.32;
  color: #9b1420;
  border-bottom: 1.5px solid #d4a64a;
  padding-bottom: 2px;
}
.js-table {
  width: 100%;
  border-collapse: collapse;
  line-height: 1.3;
  border: 2px solid #9b1420;
}
.js-table th {
  background: #9b1420;
  color: #fff4d6;
  font-weight: 700;
  padding: 4px 5px;
}
.js-table td {
  padding: 3.5px 5px;
  border: 1px solid #d9b36c;
}
.js-table.js-table-compact th {
  padding: 2.5px 4px;
}
.js-table.js-table-compact td {
  padding: 2px 4px;
}
[data-pdf-ink="bw"],
[data-pdf-ink="bw"] .js-page {
  background: #fff !important;
}
[data-pdf-ink="bw"] *,
[data-pdf-ink="bw"] *::before,
[data-pdf-ink="bw"] *::after {
  color: #000 !important;
  -webkit-text-fill-color: #000 !important;
  border-color: #000 !important;
  background-color: transparent !important;
  background-image: none !important;
  box-shadow: none !important;
}
[data-pdf-ink="bw"] .js-page {
  background-color: #fff !important;
}
[data-pdf-ink="bw"] .js-page::after,
[data-pdf-ink="bw"] .js-toran {
  background-repeat: no-repeat !important;
}
[data-pdf-ink="bw"] .js-page::after {
  background-size: 34px 34px !important;
  background-position: top left, top right, bottom right, bottom left !important;
  background-image:
    url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='34' height='34' viewBox='0 0 34 34'%3E%3Cpath d='M2 32V2h30' fill='none' stroke='%23000' stroke-width='2.5'/%3E%3Cpath d='M7 24C7 14 14 7 24 7C20 12 20 15 24 18C18 17 17 18 18 24C15 20 12 20 7 24Z' fill='%23fff' stroke='%23000' stroke-width='1'/%3E%3Ccircle cx='10' cy='10' r='3' fill='%23fff' stroke='%23000' stroke-width='1'/%3E%3C/svg%3E"),
    url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='34' height='34' viewBox='0 0 34 34'%3E%3Cg transform='rotate(90 17 17)'%3E%3Cpath d='M2 32V2h30' fill='none' stroke='%23000' stroke-width='2.5'/%3E%3Cpath d='M7 24C7 14 14 7 24 7C20 12 20 15 24 18C18 17 17 18 18 24C15 20 12 20 7 24Z' fill='%23fff' stroke='%23000' stroke-width='1'/%3E%3Ccircle cx='10' cy='10' r='3' fill='%23fff' stroke='%23000' stroke-width='1'/%3E%3C/g%3E%3C/svg%3E"),
    url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='34' height='34' viewBox='0 0 34 34'%3E%3Cg transform='rotate(180 17 17)'%3E%3Cpath d='M2 32V2h30' fill='none' stroke='%23000' stroke-width='2.5'/%3E%3Cpath d='M7 24C7 14 14 7 24 7C20 12 20 15 24 18C18 17 17 18 18 24C15 20 12 20 7 24Z' fill='%23fff' stroke='%23000' stroke-width='1'/%3E%3Ccircle cx='10' cy='10' r='3' fill='%23fff' stroke='%23000' stroke-width='1'/%3E%3C/g%3E%3C/svg%3E"),
    url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='34' height='34' viewBox='0 0 34 34'%3E%3Cg transform='rotate(270 17 17)'%3E%3Cpath d='M2 32V2h30' fill='none' stroke='%23000' stroke-width='2.5'/%3E%3Cpath d='M7 24C7 14 14 7 24 7C20 12 20 15 24 18C18 17 17 18 18 24C15 20 12 20 7 24Z' fill='%23fff' stroke='%23000' stroke-width='1'/%3E%3Ccircle cx='10' cy='10' r='3' fill='%23fff' stroke='%23000' stroke-width='1'/%3E%3C/g%3E%3C/svg%3E") !important;
}
[data-pdf-ink="bw"] .js-page[data-border="swastik"] {
  background-color: #fff !important;
  background-image: none !important;
  border: 26px solid transparent !important;
  border-radius: 0 !important;
  padding: 4px 10px 2px !important;
  border-image-source: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='78' height='78' viewBox='0 0 78 78'%3E%3Cg id='c'%3E%3Crect x='3.5' y='3.5' width='19' height='19' rx='2.5' fill='%23fff' stroke='%23000' stroke-width='1.3'/%3E%3Cpath d='M13 7.5v11M7.5 13h11M13 7.5h4.2M13 18.5H8.8M18.5 13v4.2M7.5 13V8.8' fill='none' stroke='%23000' stroke-width='1.75' stroke-linecap='round' stroke-linejoin='round'/%3E%3Ccircle cx='10.2' cy='10.2' r='0.95' fill='%23000'/%3E%3Ccircle cx='15.8' cy='10.2' r='0.95' fill='%23000'/%3E%3Ccircle cx='10.2' cy='15.8' r='0.95' fill='%23000'/%3E%3Ccircle cx='15.8' cy='15.8' r='0.95' fill='%23000'/%3E%3C/g%3E%3Cuse href='%23c' x='52' y='0'/%3E%3Cuse href='%23c' x='0' y='52'/%3E%3Cuse href='%23c' x='52' y='52'/%3E%3Cg id='s'%3E%3Cpath d='M39 7v12M33 13h12M39 7h4.5M39 19H34.5M45 13v4.5M33 13V8.5' fill='none' stroke='%23000' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'/%3E%3Ccircle cx='36' cy='10' r='1' fill='%23000'/%3E%3Ccircle cx='42' cy='10' r='1' fill='%23000'/%3E%3Ccircle cx='36' cy='16' r='1' fill='%23000'/%3E%3Ccircle cx='42' cy='16' r='1' fill='%23000'/%3E%3C/g%3E%3Cuse href='%23s' x='0' y='52'/%3E%3Cuse href='%23s' x='-26' y='26'/%3E%3Cuse href='%23s' x='26' y='26'/%3E%3C/svg%3E") !important;
  border-image-slice: 26 !important;
  border-image-width: 26px !important;
  border-image-repeat: round !important;
}
[data-pdf-ink="bw"] .js-page[data-border="swastik"]::before {
  inset: 0 !important;
  border: 1.5px solid #000 !important;
}
[data-pdf-ink="bw"] .js-page[data-border="swastik"]::after {
  content: "" !important;
  inset: -26px !important;
  border: 2px solid #000 !important;
  background-image: none !important;
}
[data-pdf-ink="bw"] .js-toran {
  background-repeat: repeat-x !important;
  background-size: 56px 20px !important;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='56' height='20' viewBox='0 0 56 20'%3E%3Cpath d='M0 3H56' stroke='%23000' stroke-width='2'/%3E%3Cpath d='M8 3q-7 8 0 16q7-8 0-16Z' fill='%23fff' stroke='%23000' stroke-width='1'/%3E%3Ccircle cx='22' cy='7' r='5' fill='%23fff' stroke='%23000' stroke-width='1'/%3E%3Ccircle cx='22' cy='7' r='1.8' fill='%23fff' stroke='%23000' stroke-width='0.9'/%3E%3Cpath d='M36 3q-7 8 0 16q7-8 0-16Z' fill='%23fff' stroke='%23000' stroke-width='1'/%3E%3Ccircle cx='50' cy='7' r='5' fill='%23fff' stroke='%23000' stroke-width='1'/%3E%3Ccircle cx='50' cy='7' r='1.8' fill='%23fff' stroke='%23000' stroke-width='0.9'/%3E%3C/svg%3E") !important;
}
[data-pdf-ink="bw"] img {
  filter: grayscale(1) contrast(1.15) !important;
}
[data-pdf-ink="bw"] svg text,
[data-pdf-ink="bw"] svg tspan {
  fill: #000 !important;
  stroke: none !important;
}
[data-pdf-ink="bw"] svg :not(text):not(tspan):not([data-ink="bar"]):not([data-ink="label-bg"])[fill]:not([fill="none"]) {
  fill: #fff !important;
}
[data-pdf-ink="bw"] svg rect[data-ink="label-bg"] {
  fill: #fff !important;
  stroke: none !important;
}
[data-pdf-ink="bw"] svg rect[data-ink="bar"] {
  fill: #a3a3a3 !important;
  stroke: #000 !important;
  stroke-width: 1px;
}
[data-pdf-ink="bw"] svg [stroke]:not([stroke="none"]) {
  stroke: #000 !important;
}
[data-pdf-ink="bw"] tr[data-ink="mark"] > td {
  background-color: #e4e4e4 !important;
  font-weight: 800;
}
[data-pdf-ink="bw"] svg [data-ink="ring-track"][stroke] {
  stroke: #d4d4d4 !important;
}
[data-pdf-ink="bw"] .js-table th {
  background-image: linear-gradient(#000, #000) !important;
  background-position: bottom !important;
  background-size: 100% 2px !important;
  background-repeat: no-repeat !important;
}
[data-pdf-ink="bw"] [data-ink="pill"] {
  outline: 1.5px solid #000;
  outline-offset: -1.5px;
}
[data-pdf-ink="bw"] [data-ink="band"] {
  background-image: linear-gradient(#000, #000) !important;
  background-position: bottom !important;
  background-size: 100% 2px !important;
  background-repeat: no-repeat !important;
}
[data-pdf-ink="bw"] [data-ink="track"] {
  outline: 1px solid #000;
}
[data-pdf-ink="bw"] [data-ink="fill"] {
  background-color: #000 !important;
}
`;

const FIT_SCRIPT = `<script>(function(){function fitAll(){var bodies=document.querySelectorAll('.js-page-body');for(var i=0;i<bodies.length;i++){var box=bodies[i],content=box.querySelector('.js-page-content');if(!box||!content)continue;var room=box.clientHeight;if(!room)continue;if(content.style.zoom)content.style.zoom='';var zoom=1,needed=content.getBoundingClientRect().height;if(needed>room+0.5){for(var pass=0;pass<5;pass++){zoom=Math.max(0.7,zoom*(room/needed)*0.995);content.style.zoom=String(zoom);needed=content.getBoundingClientRect().height;if(needed<=room+0.5)break;}}}}fitAll();if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',fitAll);if(document.fonts&&document.fonts.ready)document.fonts.ready.then(fitAll);})();</script>`;

function wrapPatrikaDocumentHtml(title: string, innerHtml: string, ink: PdfInkMode): string {
  const bwAttr = ink === "bw" ? ' data-pdf-ink="bw"' : "";
  return `<!DOCTYPE html>
<html lang="en"${bwAttr}>
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${escapeHtml(title)}</title>
<style>${PATRIKA_SHARED_CSS}</style>
</head>
<body${bwAttr}>
${inlinePatrikaImages(innerHtml)}
${FIT_SCRIPT}
</body>
</html>`;
}

export async function renderMobileKundliHtml(opts: {
  input: ExtendedKundliInput;
  gender?: "male" | "female";
  lang?: PatrikaLang;
  borderStyle?: PatrikaBorderStyle;
  ink?: PdfInkMode;
}): Promise<{ html: string; filename: string }> {
  const [{ renderToStaticMarkup }] = await Promise.all([
    import("react-dom/server"),
    warmMobileCoverCache(),
  ]);
  const lang: PatrikaLang = opts.lang === "hi" ? "hi" : "en";
  const gender: "male" | "female" = opts.gender === "female" ? "female" : "male";
  const ayanamsa: AyanamsaSystem = opts.input.ayanamsa === "raman" ? "raman" : "lahiri";
  const rahuMode: RahuNodeMode = opts.input.rahuMode === "mean" ? "mean" : "true";
  const borderStyle: PatrikaBorderStyle = opts.borderStyle === "swastik" ? "swastik" : "classic";
  const ink: PdfInkMode = opts.ink === "bw" ? "bw" : "colour";

  const report = computeCompletePersonReport({ ...opts.input, ayanamsa, rahuMode, gender });
  const markup = renderToStaticMarkup(
    <FreeKundliPrintBooklet
      report={report}
      lang={lang}
      gender={gender}
      ayanamsa={ayanamsa}
      rahuMode={rahuMode}
      borderStyle={borderStyle}
    />
  );
  const slug = sanitizeFileSlug(report.name, "Janam-Kundli");
  const suffix = ink === "bw" ? "-BW" : "";
  return {
    filename: `JustShadi-Janam-Kundli-${slug}${suffix}.pdf`,
    html: wrapPatrikaDocumentHtml(`Janam Kundli - ${report.name}`, markup, ink),
  };
}

export async function renderMobileMatchHtml(opts: {
  groom: ExtendedKundliInput;
  bride: ExtendedKundliInput;
  lang?: PatrikaLang;
  borderStyle?: PatrikaBorderStyle;
  ink?: PdfInkMode;
}): Promise<{ html: string; filename: string }> {
  const [{ renderToStaticMarkup }] = await Promise.all([
    import("react-dom/server"),
    warmMobileCoverCache(),
  ]);
  const lang: PatrikaLang = opts.lang === "hi" ? "hi" : "en";
  const ayanamsa: AyanamsaSystem = opts.groom.ayanamsa === "raman" || opts.bride.ayanamsa === "raman" ? "raman" : "lahiri";
  const rahuMode: RahuNodeMode = opts.groom.rahuMode === "mean" || opts.bride.rahuMode === "mean" ? "mean" : "true";
  const borderStyle: PatrikaBorderStyle = opts.borderStyle === "swastik" ? "swastik" : "classic";
  const ink: PdfInkMode = opts.ink === "bw" ? "bw" : "colour";

  const report = calculateCompleteMatchReport(
    { ...opts.groom, ayanamsa, rahuMode, gender: "male" },
    { ...opts.bride, ayanamsa, rahuMode, gender: "female" },
    lang
  );
  const markup = renderToStaticMarkup(
    <KundliMatchPrintBooklet
      report={report}
      lang={lang}
      ayanamsa={ayanamsa}
      rahuMode={rahuMode}
      borderStyle={borderStyle}
    />
  );
  const groomSlug = sanitizeFileSlug(report.groom.name, "Groom");
  const brideSlug = sanitizeFileSlug(report.bride.name, "Bride");
  const suffix = ink === "bw" ? "-BW" : "";
  return {
    filename: `JustShadi-Kundli-Milan-${groomSlug}-${brideSlug}${suffix}.pdf`,
    html: wrapPatrikaDocumentHtml(`Kundli Milan - ${report.groom.name} & ${report.bride.name}`, markup, ink),
  };
}

export async function renderMobileManglikHtml(opts: {
  input: ExtendedKundliInput;
  lang?: PatrikaLang;
  ink?: PdfInkMode;
}): Promise<{ html: string; filename: string }> {
  const { renderToStaticMarkup } = await import("react-dom/server");
  const lang: PatrikaLang = opts.lang === "hi" ? "hi" : "en";
  const ayanamsa: AyanamsaSystem = opts.input.ayanamsa === "raman" ? "raman" : "lahiri";
  const rahuMode: RahuNodeMode = opts.input.rahuMode === "mean" ? "mean" : "true";
  const ink: PdfInkMode = opts.ink === "bw" ? "bw" : "colour";

  const report = computeCompletePersonReport({ ...opts.input, ayanamsa, rahuMode });
  const markup = renderToStaticMarkup(<ManglikPrintBooklet report={report} lang={lang} />);
  const slug = sanitizeFileSlug(report.name, "Manglik-Report");
  const suffix = ink === "bw" ? "-BW" : "";
  return {
    filename: `JustShadi-Manglik-Dosha-${slug}${suffix}.pdf`,
    html: wrapPatrikaDocumentHtml(`Manglik Dosha - ${report.name}`, markup, ink),
  };
}

const BIODATA_THEMES = {
  ivory: {
    bg: "#FFFDF9",
    border: "#B8860B",
    accent: "#480622",
    divider: "rgba(184,134,11,0.38)",
    invocation: "#875000",
    subMeta: "#875000",
    photoBorder: "#EE9D0C",
    wmInk: "#A50F50",
    wmAccent: "#875000",
  },
  crimson: {
    bg: "#FFFFFF",
    border: "#A50F50",
    accent: "#A50F50",
    divider: "rgba(165,15,80,0.25)",
    invocation: "#A50F50",
    subMeta: "#875000",
    photoBorder: "#A50F50",
    wmInk: "#770B39",
    wmAccent: "#875000",
  },
  minimal: {
    bg: "#FFFFFF",
    border: "#A8A29E",
    accent: "#1C1917",
    divider: "#E7E5E4",
    invocation: "#57534E",
    subMeta: "#78716C",
    photoBorder: "#78716C",
    wmInk: "#3F3A36",
    wmAccent: "#78716C",
  },
} as const;

export function renderMobileBiodataHtml(opts: {
  fields: MobileBiodataFieldsInput;
  theme?: string;
  photoDataUrl?: string;
  lang?: PatrikaLang;
  ink?: PdfInkMode;
}): { html: string; filename: string } {
  const f = opts.fields;
  const hi = opts.lang === "hi";
  const ink: PdfInkMode = opts.ink === "bw" ? "bw" : "colour";
  const themeKey: keyof typeof BIODATA_THEMES =
    opts.theme === "crimson" ? "crimson" : opts.theme === "minimal" ? "minimal" : "ivory";
  const tCfg = BIODATA_THEMES[ink === "bw" ? "minimal" : themeKey];
  const watermarkUri = readPublicImageDataUri("justshadi-logo-transparent.webp", "image/webp");
  const safePhoto =
    typeof opts.photoDataUrl === "string" &&
    opts.photoDataUrl.length <= 1_200_000 &&
    /^data:image\/(?:jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/i.test(opts.photoDataUrl)
      ? opts.photoDataUrl
      : "";

  const sections: { title: string; pairs: [string, string][] }[] = [
    {
      title: hi ? "व्यक्तिगत एवं कुंडली विवरण" : "Personal & Horoscope",
      pairs: [
        [hi ? "जन्म तिथि" : "Date of Birth", f.dob ?? ""],
        [hi ? "समय व जन्म स्थान" : "Time & Place of Birth", [f.tob, f.pob].filter(Boolean).join(" · ")],
        [hi ? "कद" : "Height", f.height ?? ""],
        [hi ? "समुदाय" : "Community", f.community ?? ""],
        [hi ? "गोत्र" : "Gotra", f.gotra ?? ""],
        [hi ? "राशि / नक्षत्र" : "Rashi / Nakshatra", f.rashi ?? ""],
        [hi ? "मांगलिक स्थिति" : "Manglik Status", f.manglik ?? ""],
      ],
    },
    {
      title: hi ? "शिक्षा एवं करियर" : "Education & Career",
      pairs: [
        [hi ? "शिक्षा" : "Education", f.education ?? ""],
        [hi ? "व्यवसाय / पद" : "Occupation / Role", f.occupation ?? ""],
        [hi ? "वार्षिक आय" : "Annual Income", f.income ?? ""],
      ],
    },
    {
      title: hi ? "पारिवारिक पृष्ठभूमि" : "Family Background",
      pairs: [
        [hi ? "पिता" : "Father", f.father ?? ""],
        [hi ? "माता" : "Mother", f.mother ?? ""],
        [hi ? "भाई-बहन" : "Siblings", f.siblings ?? ""],
        [hi ? "परिवार प्रकार" : "Family Type", f.familyType ?? ""],
        [hi ? "मूल निवास" : "Native Place", f.nativePlace ?? ""],
      ],
    },
    {
      title: hi ? "संपर्क एवं अपेक्षाएँ" : "Contact & Expectations",
      pairs: [
        [hi ? "रुचियाँ" : "Hobbies & Interests", f.hobbies ?? ""],
        [hi ? "जीवनसाथी अपेक्षाएँ" : "Partner Expectations", f.expectations ?? ""],
        [hi ? "संपर्क" : "Contact", f.contact ?? ""],
        [hi ? "निवास पता" : "Address", f.address ?? ""],
      ],
    },
  ];

  const sectionsMarkup = sections
    .map((sec) => {
      const rows = sec.pairs.filter(([, v]) => String(v || "").trim() !== "");
      if (rows.length === 0) return "";
      const cells = rows
        .map(
          ([label, val]) => `
        <div class="field">
          <div class="lbl">${escapeHtml(label)}</div>
          <div class="val">${escapeHtml(val)}</div>
        </div>`
        )
        .join("");
      return `
      <div class="sec">
        <h3><span class="diamond"></span><span>${escapeHtml(sec.title)}</span></h3>
        <div class="grid">${cells}</div>
      </div>`;
    })
    .join("");

  const fullName = String(f.fullName || "Marriage Biodata").trim();
  const slug = sanitizeFileSlug(fullName, "Member");
  const suffix = ink === "bw" ? "-BW" : "";

  const html = `<!DOCTYPE html>
<html lang="${hi ? "hi" : "en"}"${ink === "bw" ? ' data-pdf-ink="bw"' : ""}>
<head>
<meta charset="utf-8" />
<style>
@page { size: A4 portrait; margin: 10mm; }
* { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
body { margin: 0; padding: 0; background: #fff; font-family: "DM Sans", "Noto Sans Devanagari", system-ui, sans-serif; color: #2A0C19; }
.sheet {
  position: relative;
  overflow: hidden;
  background: ${tCfg.bg};
  border: 4px double ${tCfg.border};
  border-radius: 16px;
  padding: 20px 26px;
  min-height: 272mm;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
}
.wm {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  opacity: 0.085;
  pointer-events: none;
}
.invocation {
  position: relative;
  z-index: 2;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12px;
  color: ${tCfg.invocation};
  font-size: 16px;
  font-weight: 700;
  margin-bottom: 10px;
}
.invocation i { display: inline-block; width: 48px; height: 1px; background: ${tCfg.wmAccent}; opacity: 0.5; }
.head {
  position: relative;
  z-index: 2;
  display: flex;
  align-items: center;
  gap: 18px;
  padding-bottom: 12px;
  margin-bottom: 12px;
  border-bottom: 1px solid ${tCfg.divider};
}
.portrait {
  width: 82px;
  height: 98px;
  border-radius: 12px;
  object-fit: cover;
  object-position: top center;
  border: 2px solid ${tCfg.photoBorder};
  ${ink === "bw" ? "filter: grayscale(1) contrast(1.15);" : ""}
}
.name { font-family: "Cormorant Garamond", "Noto Serif Devanagari", Georgia, serif; font-size: 32px; font-weight: 700; color: ${tCfg.accent}; margin: 0; line-height: 1.15; }
.badge { font-size: 11px; letter-spacing: 2.2px; text-transform: uppercase; color: ${tCfg.subMeta}; font-weight: 700; margin-top: 4px; }
.subline { font-size: 13px; color: #542C3D; margin-top: 4px; }
.sec { position: relative; z-index: 2; margin-bottom: 12px; break-inside: avoid; }
.sec h3 {
  display: flex;
  align-items: center;
  gap: 7px;
  font-family: "Cormorant Garamond", "Noto Serif Devanagari", Georgia, serif;
  font-size: 17px;
  font-weight: 700;
  color: ${tCfg.accent};
  margin: 0 0 6px;
  padding-bottom: 3px;
  border-bottom: 1px solid ${tCfg.divider};
}
.diamond { width: 6px; height: 6px; transform: rotate(45deg); background: ${tCfg.wmAccent}; display: inline-block; }
.grid { display: grid; grid-template-columns: 1fr 1fr; column-gap: 20px; row-gap: 7px; }
.lbl { font-size: 10px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.7px; color: #542C3D; }
.val { font-size: 13.5px; font-weight: 500; color: #2A0C19; line-height: 1.35; margin-top: 1px; }
.foot {
  position: relative;
  z-index: 2;
  padding-top: 10px;
  border-top: 1px solid ${tCfg.divider};
  display: flex;
  justify-content: space-between;
  font-size: 11px;
  color: #542C3D;
}
.foot b { color: ${tCfg.accent}; }
</style>
</head>
<body>
  <div class="sheet">
    <div class="wm">
      <svg width="310" height="310" viewBox="0 0 340 340" fill="none">
        <circle cx="170" cy="170" r="154" stroke="${tCfg.wmInk}" stroke-width="1.6" stroke-dasharray="4 4"/>
        <circle cx="170" cy="170" r="144" stroke="${tCfg.wmAccent}" stroke-width="0.9"/>
      </svg>
      ${watermarkUri ? `<img src="${watermarkUri}" alt="" width="190" height="190" style="position:absolute;object-fit:contain;filter:grayscale(1) contrast(1.25);" />` : ""}
      <div style="font-size:10px;font-weight:700;letter-spacing:3px;color:${tCfg.wmInk};margin-top:-24px;">JUSTSHADI.IN · EST. 2005</div>
    </div>
    <div>
      ${f.invocation ? `<div class="invocation"><i></i><span>${escapeHtml(f.invocation)}</span><i></i></div>` : ""}
      <div class="head">
        ${safePhoto ? `<img class="portrait" src="${safePhoto}" alt="" />` : ""}
        <div>
          <h1 class="name">${escapeHtml(fullName)}</h1>
          <div class="badge">${hi ? "विवाह बायोडाटा" : "Marriage Biodata"}</div>
          <div class="subline">${escapeHtml([f.dob, f.height, f.community].filter(Boolean).join(" · "))}</div>
        </div>
      </div>
      ${sectionsMarkup}
    </div>
    <div class="foot">
      <span>Prepared cleanly with JustShadi · Bhagyodya Matrimonial &amp; Astrology Centre</span>
      <b>justshadi.in · 011-41424098</b>
    </div>
  </div>
</body>
</html>`;

  return {
    filename: `JustShadi-Biodata-${slug}${suffix}.pdf`,
    html,
  };
}

const BUDGET_CATEGORIES = [
  { id: "venue", en: "Venue, Mandap & Stay", hi: "विवाह स्थल, मंडप व ठहराव", weight: 24, defaultSide: "shared" as const },
  { id: "food", en: "Catering & Hospitality", hi: "खान-पान व सत्कार", weight: 22, defaultSide: "shared" as const },
  { id: "decor", en: "Decor, Lighting & Flowers", hi: "सजावट, रोशनी व पुष्प", weight: 10, defaultSide: "shared" as const },
  { id: "photo", en: "Photography & Cinema", hi: "फोटोग्राफी व सिनेमा", weight: 7, defaultSide: "shared" as const },
  { id: "bride", en: "Bride Attire & Bridal Makeup", hi: "वधू परिधान व श्रृंगार", weight: 8, defaultSide: "bride" as const },
  { id: "groom", en: "Groom Attire, Ghodi & Barat", hi: "वर परिधान, घोड़ी व बारात", weight: 6, defaultSide: "groom" as const },
  { id: "jewel", en: "Jewellery & Gifts", hi: "आभूषण व उपहार", weight: 10, defaultSide: "shared" as const },
  { id: "music", en: "Sangeet, DJ & Folk Artists", hi: "संगीत, डीजे व लोक कलाकार", weight: 4, defaultSide: "shared" as const },
  { id: "invite", en: "Invitations, Shagun & Rituals", hi: "निमंत्रण, शगुन व विधि", weight: 4, defaultSide: "shared" as const },
  { id: "honey", en: "Honeymoon & Contingency", hi: "हनीमून व आकस्मिक व्यय", weight: 5, defaultSide: "shared" as const },
];

export function renderMobileBudgetHtml(opts: {
  totalBudget?: number;
  guests?: number;
  brideSharedSharePct?: number;
  weights?: Record<string, number>;
  lang?: PatrikaLang;
  ink?: PdfInkMode;
}): { html: string; filename: string } {
  const hi = opts.lang === "hi";
  const ink: PdfInkMode = opts.ink === "bw" ? "bw" : "colour";
  const totalBudget = Math.min(100_000_000, Math.max(100_000, Math.round(Number(opts.totalBudget) || 2_500_000)));
  const guests = Math.min(5000, Math.max(10, Math.round(Number(opts.guests) || 300)));
  const share = Number(opts.brideSharedSharePct ?? 50);
  const brideSharedSharePct = Number.isFinite(share) ? Math.min(100, Math.max(0, Math.round(share))) : 50;
  const rawWeights = opts.weights ?? {};

  const rows = BUDGET_CATEGORIES.map((c) => {
    const given = Number(rawWeights[c.id] ?? c.weight);
    const w = Number.isFinite(given) ? Math.min(100, Math.max(0, Math.round(given))) : c.weight;
    return { ...c, w };
  });
  const totalWeight = Math.max(1, rows.reduce((s, r) => s + r.w, 0));

  const computed = rows.map((r) => {
    const pct = Math.round((r.w / totalWeight) * 1000) / 10;
    const amount = Math.round((totalBudget * r.w) / totalWeight);
    return { ...r, pct, amount };
  });

  const brideTotal = computed.reduce((sum, row) => {
    if (row.defaultSide === "bride") return sum + row.amount;
    if (row.defaultSide === "groom") return sum;
    return sum + Math.round((row.amount * brideSharedSharePct) / 100);
  }, 0);
  const groomTotal = totalBudget - brideTotal;

  const goldCol = ink === "bw" ? "#000000" : "#C8963E";
  const maroonCol = ink === "bw" ? "#000000" : "#8B1D24";
  const inkCol = ink === "bw" ? "#000000" : "#2D0812";
  const mutedCol = ink === "bw" ? "#262626" : "#5C3A21";
  const tintBg = ink === "bw" ? "#F4F4F5" : "#FAF6EF";

  const rowsHtml = computed
    .map((row, idx) => {
      const resp =
        row.defaultSide === "shared"
          ? hi
            ? `साझा (${brideSharedSharePct}% वधू / ${100 - brideSharedSharePct}% वर)`
            : `Shared (${brideSharedSharePct}% Bride / ${100 - brideSharedSharePct}% Groom)`
          : row.defaultSide === "bride"
            ? hi
              ? "वधू पक्ष"
              : "Bride Family"
            : hi
              ? "वर पक्ष"
              : "Groom Family";
      return `
      <tr>
        <td style="color:${mutedCol};">${idx + 1}</td>
        <td style="font-weight:700;color:${inkCol};">${escapeHtml(hi ? row.hi : row.en)}</td>
        <td style="color:${mutedCol};">${escapeHtml(resp)}</td>
        <td style="text-align:right;">${row.pct}%</td>
        <td style="text-align:right;color:${mutedCol};">₹${Math.round(row.amount / guests).toLocaleString("en-IN")}</td>
        <td style="text-align:right;font-weight:700;color:${inkCol};">₹${row.amount.toLocaleString("en-IN")}</td>
      </tr>`;
    })
    .join("");

  const html = `<!DOCTYPE html>
<html lang="${hi ? "hi" : "en"}">
<head>
<meta charset="utf-8" />
<style>
@page { size: A4 portrait; margin: 12mm; }
* { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
body { margin: 0; padding: 0; background: #fff; font-family: "DM Sans", "Noto Sans Devanagari", system-ui, sans-serif; color: ${inkCol}; }
.box { border: 1.5px solid ${goldCol}; border-radius: 12px; padding: 18px 20px; background: #fff; }
.top { border-bottom: 2px solid ${goldCol}; padding-bottom: 12px; margin-bottom: 14px; display: flex; justify-content: space-between; align-items: flex-end; gap: 14px; }
table { width: 100%; border-collapse: collapse; font-size: 13px; }
th, td { padding: 8px 10px; border-bottom: 1px solid #E5D8C0; text-align: left; font-variant-numeric: tabular-nums; }
th { background: ${tintBg}; color: ${inkCol}; border-bottom: 1.5px solid ${goldCol}; font-weight: 700; }
tfoot td { background: ${tintBg}; border-top: 2px solid ${goldCol}; border-bottom: none; font-weight: 800; padding: 10px; }
</style>
</head>
<body>
  <div class="box">
    <div class="top">
      <div>
        <div style="font-size:10.5px;font-weight:800;letter-spacing:2px;text-transform:uppercase;color:${maroonCol};">
          JustShadi · Bhagyodya Matrimonial &amp; Wedding Studio
        </div>
        <h1 style="font-family:'Cormorant Garamond',Georgia,serif;font-size:23px;font-weight:700;margin:4px 0 0;color:${inkCol};">
          ${hi ? `विवाह बजट एवं पारिवारिक विभाजन (${guests} अतिथि)` : `Wedding Budget & Family Allocation (${guests} Guests)`}
        </h1>
        <p style="font-size:12px;color:${mutedCol};margin:4px 0 0;">
          ${hi ? "कुल" : "Total"}: ₹${totalBudget.toLocaleString("en-IN")} · ${hi ? "वधू पक्ष" : "Bride Family"}: ₹${brideTotal.toLocaleString("en-IN")} (${Math.round((brideTotal / totalBudget) * 100)}%) · ${hi ? "वर पक्ष" : "Groom Family"}: ₹${groomTotal.toLocaleString("en-IN")} (${Math.round((groomTotal / totalBudget) * 100)}%)
        </p>
      </div>
      <div style="font-size:12px;font-weight:700;color:${mutedCol};">justshadi.in</div>
    </div>
    <table>
      <thead>
        <tr>
          <th>#</th>
          <th>${hi ? "विवाह श्रेणी" : "Wedding Category"}</th>
          <th>${hi ? "खर्च जिम्मेदारी" : "Cost Responsibility"}</th>
          <th style="text-align:right;">${hi ? "हिस्सा %" : "Share %"}</th>
          <th style="text-align:right;">${hi ? "प्रति अतिथि (₹)" : "Per Guest (₹)"}</th>
          <th style="text-align:right;">${hi ? "आवंटन (₹)" : "Allocation (₹)"}</th>
        </tr>
      </thead>
      <tbody>${rowsHtml}</tbody>
      <tfoot>
        <tr>
          <td colspan="3">${hi ? `कुल उत्सव आवंटन (${guests} अतिथि)` : `Grand Total Celebration Allocation (${guests} Guests)`}</td>
          <td style="text-align:right;">100%</td>
          <td style="text-align:right;">₹${Math.round(totalBudget / guests).toLocaleString("en-IN")}</td>
          <td style="text-align:right;font-size:15px;">₹${totalBudget.toLocaleString("en-IN")}</td>
        </tr>
      </tfoot>
    </table>
    <p style="margin:12px 0 0;font-size:11px;color:${mutedCol};display:flex;justify-content:space-between;">
      <span>Est. 2005 · Indian Family Wedding Studio</span>
      <span>justshadi.in/wedding-budget</span>
    </p>
  </div>
</body>
</html>`;

  const suffix = ink === "bw" ? "-BW" : "";
  return {
    filename: `JustShadi-Wedding-Budget${suffix}.pdf`,
    html,
  };
}
