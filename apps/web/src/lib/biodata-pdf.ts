import { PDFDocument, rgb, StandardFonts, type PDFFont, type PDFPage } from "pdf-lib";
import { computeAgeFromDob } from "@justshadi/shared";
import type { StudioMemberDetailResponse } from "@/components/studio/studioTypes";

const PAGE_W = 595.28; // A4 width (pt)
const PAGE_H = 841.89; // A4 height (pt)
const MARGIN = 24;

// Royal JustShadi Heritage Palette, and a black-on-white set for mono printers. Same layout for both.
const grey = (v: number) => rgb(v, v, v);
const COLOUR = {
  paper: rgb(250 / 255, 246 / 255, 239 / 255),
  card: rgb(1, 253 / 255, 249 / 255),
  heading: rgb(45 / 255, 8 / 255, 18 / 255),
  hero: rgb(45 / 255, 8 / 255, 18 / 255),
  heroInset: rgb(72 / 255, 17 / 255, 32 / 255),
  accent: rgb(200 / 255, 150 / 255, 62 / 255),
  heroText: rgb(243 / 255, 210 / 255, 131 / 255),
  heroAccent: rgb(243 / 255, 210 / 255, 131 / 255),
  border: rgb(226 / 255, 211 / 255, 184 / 255),
  label: rgb(90 / 255, 68 / 255, 75 / 255),
  body: rgb(52 / 255, 35 / 255, 40 / 255),
  heroName: rgb(1, 1, 1),
  heroContact: rgb(250 / 255, 246 / 255, 239 / 255),
  tile: rgb(62 / 255, 16 / 255, 29 / 255),
  tileBorder: rgb(156 / 255, 120 / 255, 65 / 255),
};
type Palette = typeof COLOUR;
const BLACK_AND_WHITE: Palette = {
  paper: grey(1),
  card: grey(1),
  heading: grey(0),
  hero: grey(1),
  heroInset: grey(1),
  accent: grey(0),
  heroText: grey(0),
  heroAccent: grey(0),
  border: grey(0.3),
  label: grey(0),
  body: grey(0),
  heroName: grey(0),
  heroContact: grey(0),
  tile: grey(1),
  tileBorder: grey(0.3),
};

function winAnsiSafe(raw: string | null | undefined): string {
  if (!raw) return "";
  return raw
    .replace(/₹/g, "Rs. ")
    .replace(/[′’‘]/g, "'")
    .replace(/[″“”]/g, '"')
    .replace(/[–—]/g, "-")
    .replace(/\u00A0/g, " ")
    .replace(/\r/g, "")
    .replace(/[^\x20-\x7E\xA1-\xFF\n]/g, "")
    .replace(/[ \t]+/g, " ")
    .trim();
}

function fmtHeight(cm: number | null | undefined): string {
  if (!cm || cm <= 0) return "";
  const totalIn = Math.round(cm / 2.54);
  return `${Math.floor(totalIn / 12)}'${totalIn % 12}" (${cm} cm)`;
}

function fmtLabel(raw: string | null | undefined): string {
  if (!raw) return "";
  return raw.replace(/[_-]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

function fitTextWithEllipsis(text: string, font: PDFFont, size: number, maxWidth: number): string {
  const safe = winAnsiSafe(text);
  if (!safe || font.widthOfTextAtSize(safe, size) <= maxWidth) return safe;
  let out = safe;
  while (out.length > 1 && font.widthOfTextAtSize(`${out}...`, size) > maxWidth) {
    out = out.slice(0, -1).trimEnd();
  }
  return `${out}...`;
}

function wrapLines(text: string, font: PDFFont, size: number, maxWidth: number): string[] {
  const safe = winAnsiSafe(text);
  if (!safe) return [];
  const paragraphs = safe.split("\n");
  const out: string[] = [];
  const splitLongWord = (word: string): string[] => {
    if (font.widthOfTextAtSize(word, size) <= maxWidth) return [word];
    const chunks: string[] = [];
    let cur = "";
    for (const ch of word) {
      if (cur && font.widthOfTextAtSize(cur + ch, size) > maxWidth) {
        chunks.push(cur);
        cur = ch;
      } else {
        cur += ch;
      }
    }
    if (cur) chunks.push(cur);
    return chunks;
  };
  for (const para of paragraphs) {
    const words = para.split(" ").filter(Boolean).flatMap(splitLongWord);
    if (words.length === 0) continue;
    let line = words[0]!;
    for (let i = 1; i < words.length; i++) {
      const candidate = `${line} ${words[i]}`;
      if (font.widthOfTextAtSize(candidate, size) <= maxWidth) {
        line = candidate;
      } else {
        out.push(line);
        line = words[i]!;
      }
    }
    out.push(line);
  }
  return out;
}

async function fetchCoverCroppedJpegBytes(url: string, targetW: number, targetH: number): Promise<Uint8Array | null> {
  try {
    const res = await fetch(url, { cache: "no-store" });
    if (!res.ok) return null;
    const blob = await res.blob();
    if (!blob.type.startsWith("image/")) return null;

    const bmpUrl = URL.createObjectURL(blob);
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error("decode failed"));
        el.src = bmpUrl;
      });
      const canvas = document.createElement("canvas");
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext("2d");
      if (!ctx) return null;

      ctx.fillStyle = "#2D0812";
      ctx.fillRect(0, 0, targetW, targetH);

      // Center-top cover crop so portraits never stretch or clip the head
      const srcRatio = img.naturalWidth / Math.max(1, img.naturalHeight);
      const dstRatio = targetW / targetH;
      let sx = 0;
      let sy = 0;
      let sw = img.naturalWidth;
      let sh = img.naturalHeight;
      if (srcRatio > dstRatio) {
        sw = img.naturalHeight * dstRatio;
        sx = (img.naturalWidth - sw) / 2;
      } else {
        sh = img.naturalWidth / dstRatio;
        sy = Math.min(img.naturalHeight - sh, (img.naturalHeight - sh) * 0.16);
      }
      ctx.drawImage(img, sx, sy, sw, sh, 0, 0, targetW, targetH);

      const jpegBlob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, "image/jpeg", 0.92)
      );
      if (!jpegBlob) return null;
      return new Uint8Array(await jpegBlob.arrayBuffer());
    } finally {
      URL.revokeObjectURL(bmpUrl);
    }
  } catch {
    return null;
  }
}

async function fetchPngBytes(url: string): Promise<Uint8Array | null> {
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    return new Uint8Array(await res.arrayBuffer());
  } catch {
    return null;
  }
}

function drawPageFrame(page: PDFPage, pageNum: number, footerFont: PDFFont, ink: Palette) {
  // Warm ivory parchment background
  page.drawRectangle({ x: 0, y: 0, width: PAGE_W, height: PAGE_H, color: ink.paper });
  // Outer gilded border + subtle hairline inner frame
  page.drawRectangle({
    x: MARGIN - 8,
    y: MARGIN - 8,
    width: PAGE_W - (MARGIN - 8) * 2,
    height: PAGE_H - (MARGIN - 8) * 2,
    borderColor: ink.accent,
    borderWidth: 1.5,
  });
  page.drawRectangle({
    x: MARGIN - 4,
    y: MARGIN - 4,
    width: PAGE_W - (MARGIN - 4) * 2,
    height: PAGE_H - (MARGIN - 4) * 2,
    borderColor: ink.border,
    borderWidth: 0.75,
  });

  // Footer rule & brand details
  const footY = MARGIN + 18;
  page.drawLine({
    start: { x: MARGIN + 10, y: footY + 12 },
    end: { x: PAGE_W - MARGIN - 10, y: footY + 12 },
    thickness: 0.75,
    color: ink.accent,
    opacity: 0.65,
  });
  const leftText = "Bhagyodya Matrimonial & Astrology Centre · Office A7/14, Sector 15, Rohini, Delhi 110089";
  const rightText = `justshadi.in · 011-41424098 · Page ${pageNum}`;
  page.drawText(winAnsiSafe(leftText), {
    x: MARGIN + 12,
    y: footY,
    size: 9,
    font: footerFont,
    color: ink.label,
  });
  const rw = footerFont.widthOfTextAtSize(winAnsiSafe(rightText), 9);
  page.drawText(winAnsiSafe(rightText), {
    x: PAGE_W - MARGIN - 12 - rw,
    y: footY,
    size: 9,
    font: footerFont,
    color: ink.label,
  });
}

function measureCardHeight(
  rows: [string, string][],
  cardW: number,
  fontRegular: PDFFont,
  fontBold: PDFFont
): number {
  const innerW = cardW - 24;
  const valMaxW = innerW * 0.56;
  let h = 36; // title + rule + padding
  for (const [, val] of rows) {
    const lines = wrapLines(val || "-", fontBold, 11.3, valMaxW);
    h += Math.max(1, lines.length) * 13.6 + 4.4;
  }
  return h + 6;
}

function drawCard(
  page: PDFPage,
  x: number,
  topY: number,
  w: number,
  title: string,
  rows: [string, string][],
  fontSerifBold: PDFFont,
  fontRegular: PDFFont,
  fontBold: PDFFont,
  ink: Palette,
  forcedHeight?: number
): number {
  const measured = measureCardHeight(rows, w, fontRegular, fontBold);
  const h = forcedHeight ? Math.max(measured, forcedHeight) : measured;
  const y = topY - h;

  page.drawRectangle({
    x,
    y,
    width: w,
    height: h,
    color: ink.card,
    borderColor: ink.border,
    borderWidth: 0.9,
  });

  // Top gold accent strip
  page.drawRectangle({
    x,
    y: topY - 2.2,
    width: w,
    height: 2.2,
    color: ink.accent,
  });

  page.drawText(winAnsiSafe(title), {
    x: x + 12,
    y: topY - 20,
    size: 13.5,
    font: fontSerifBold,
    color: ink.heading,
  });
  page.drawLine({
    start: { x: x + 12, y: topY - 26 },
    end: { x: x + w - 12, y: topY - 26 },
    thickness: 0.6,
    color: ink.border,
  });

  const innerW = w - 24;
  const valMaxW = innerW * 0.56;
  let cy = topY - 41;
  for (let i = 0; i < rows.length; i++) {
    const [label, rawVal] = rows[i]!;
    const val = winAnsiSafe(rawVal) || "-";
    const lines = wrapLines(val, fontBold, 11.3, valMaxW);
    const drawLines = lines.length > 0 ? lines : ["-"];

    page.drawText(winAnsiSafe(label), {
      x: x + 12,
      y: cy,
      size: 10.2,
      font: fontRegular,
      color: ink.label,
    });

    for (let li = 0; li < drawLines.length; li++) {
      const text = drawLines[li]!;
      const tw = fontBold.widthOfTextAtSize(text, 11.3);
      page.drawText(text, {
        x: x + w - 12 - tw,
        y: cy - li * 13.5,
        size: 11.3,
        font: fontBold,
        color: ink.heading,
      });
    }

    const rowBottom = cy - (drawLines.length - 1) * 13.5 - 5.4;
    if (i < rows.length - 1) {
      page.drawLine({
        start: { x: x + 12, y: rowBottom + 1.2 },
        end: { x: x + w - 12, y: rowBottom + 1.2 },
        thickness: 0.35,
        color: ink.border,
        opacity: 0.7,
      });
    }
    cy = rowBottom - 11.4;
  }

  return h;
}

export function getBiodataPdfFileName(memberCode: string, fullName: string): string {
  const safeCode = memberCode.replace(/[^a-zA-Z0-9_-]+/g, "-").slice(0, 32) || "member";
  const safeName = fullName.replace(/[^a-zA-Z0-9_-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 48) || "biodata";
  return `JustShadi-${safeCode}-${safeName}.pdf`;
}

/**
 * Generates a formatted, multi-section A4 Family Biodata PDF binary completely client-side
 * with embedded circular JustShadi logo, aspect-cropped portrait, and WinAnsi-safe text wrapping.
 */
export async function generateBiodataPdfBytes(
  detail: StudioMemberDetailResponse,
  portraitUrl: string | null,
  options: { ink?: "colour" | "bw" } = {}
): Promise<Uint8Array> {
  const ink = options.ink === "bw" ? BLACK_AND_WHITE : COLOUR;
  const p = detail.profile;
  if (!p) throw new Error("Member profile missing.");

  const doc = await PDFDocument.create();
  const fontSerifBold = await doc.embedFont(StandardFonts.TimesRomanBold);
  const fontSerif = await doc.embedFont(StandardFonts.TimesRoman);
  const fontRegular = await doc.embedFont(StandardFonts.Helvetica);
  const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);

  const [logoBytes, portraitBytes] = await Promise.all([
    fetchPngBytes("/icon-192.png"),
    portraitUrl ? fetchCoverCroppedJpegBytes(portraitUrl, 450, 600) : Promise.resolve(null),
  ]);

  let pageNum = 1;
  let page = doc.addPage([PAGE_W, PAGE_H]);
  drawPageFrame(page, pageNum, fontRegular, ink);

  const contentX = MARGIN + 12;
  const contentW = PAGE_W - contentX * 2;
  let cursorY = PAGE_H - MARGIN - 10;

  // --- ROYAL MAROON MASTHEAD ---
  const heroH = 192;
  const heroY = cursorY - heroH;
  page.drawRectangle({
    x: contentX,
    y: heroY,
    width: contentW,
    height: heroH,
    color: ink.hero,
    borderColor: ink.accent,
    borderWidth: 1.5,
  });
  // Bottom decorative gold band
  page.drawRectangle({
    x: contentX,
    y: heroY,
    width: contentW,
    height: 4,
    color: ink.accent,
  });

  // Portrait Frame (left side of hero)
  const portW = 105;
  const portH = 140;
  const portX = contentX + 16;
  const portY = heroY + (heroH - portH) / 2;
  page.drawRectangle({
    x: portX - 2,
    y: portY - 2,
    width: portW + 4,
    height: portH + 4,
    borderColor: ink.heroAccent,
    borderWidth: 1.4,
    color: ink.heroInset,
  });

  let drewPortrait = false;
  if (portraitBytes) {
    try {
      const jpg = await doc.embedJpg(portraitBytes);
      page.drawImage(jpg, { x: portX, y: portY, width: portW, height: portH });
      drewPortrait = true;
    } catch {
      drewPortrait = false;
    }
  }
  if (!drewPortrait) {
    const initials = `${p.firstName?.charAt(0) ?? ""}${p.lastName?.charAt(0) ?? ""}`.toUpperCase() || "JS";
    const iw = fontSerifBold.widthOfTextAtSize(initials, 34);
    page.drawText(initials, {
      x: portX + (portW - iw) / 2,
      y: portY + portH / 2 - 10,
      size: 34,
      font: fontSerifBold,
      color: ink.heroText,
    });
  }

  // Right side of hero: Logo + Brand + Name + Badges + Glance tiles
  const tx = portX + portW + 22;
  const tw = contentX + contentW - 18 - tx;

  let logoOffset = 0;
  if (logoBytes) {
    try {
      const png = await doc.embedPng(logoBytes);
      page.drawImage(png, { x: tx, y: cursorY - 38, width: 24, height: 24 });
      logoOffset = 30;
    } catch {
      logoOffset = 0;
    }
  }
  page.drawText(winAnsiSafe(`JUSTSHADI FAMILY BIODATA  ·  ${detail.user.memberCode}`), {
    x: tx + logoOffset,
    y: cursorY - 29,
    size: 9.6,
    font: fontBold,
    color: ink.heroText,
  });

  const fullName = winAnsiSafe(`${p.firstName} ${p.lastName}`) || detail.user.memberCode;
  const nameSize = fullName.length > 26 ? 17 : fullName.length > 20 ? 20 : 23;
  const nameLines = wrapLines(fullName, fontSerifBold, nameSize, tw).slice(0, 2);
  let ny = cursorY - 58;
  for (const nl of nameLines) {
    page.drawText(nl, { x: tx, y: ny, size: nameSize, font: fontSerifBold, color: ink.heroName });
    ny -= nameSize + 2;
  }

  const age = computeAgeFromDob(p.dob);
  const subParts = [
    p.gender === "bride" ? "Bride" : "Groom",
    age ? `${age} yrs` : "",
    fmtHeight(p.heightCm),
    fmtLabel(p.citySlug),
  ].filter(Boolean);
  page.drawText(fitTextWithEllipsis(subParts.join("  ·  "), fontSerif, 12, tw), {
    x: tx,
    y: ny - 1,
    size: 12,
    font: fontSerif,
    color: ink.heroText,
  });

  // Trust badge pills
  const badges = [
    p.blueShieldVerified ? "Blue-Shield ID Verified" : "",
    p.officeBiodataVerified ? "Office Verified" : "",
    p.isElite ? "Elite Advisory" : "",
    `${p.profileCompletionPct}% Complete`,
  ].filter(Boolean);
  let bx = tx;
  const by = ny - 23;
  for (const b of badges) {
    const label = winAnsiSafe(b);
    const pw = fontBold.widthOfTextAtSize(label, 8.6) + 11;
    if (bx + pw > tx + tw) break;
    page.drawRectangle({
      x: bx,
      y: by - 4,
      width: pw,
      height: 15.5,
      color: ink.heroInset,
      borderColor: ink.heroAccent,
      borderWidth: 0.5,
    });
    page.drawText(label, { x: bx + 5.5, y: by, size: 8.6, font: fontBold, color: ink.heroText });
    bx += pw + 5.5;
  }

  // 3 Key Glance Tiles
  const tileY = heroY + 29;
  const tileGap = 7;
  const tileW = (tw - tileGap * 2) / 3;
  const glances: [string, string][] = [
    ["COMMUNITY", fmtLabel(p.communitySlug) || "-"],
    ["OWN GOTRA", p.ownGotra || "Not set"],
    ["INCOME", p.incomeBracketPersonal || "On consent"],
  ];
  glances.forEach(([k, v], idx) => {
    const gx = tx + idx * (tileW + tileGap);
    page.drawRectangle({
      x: gx,
      y: tileY,
      width: tileW,
      height: 34,
      color: ink.tile,
      borderColor: ink.tileBorder,
      borderWidth: 0.5,
    });
    page.drawText(k, { x: gx + 7, y: tileY + 23, size: 7.8, font: fontBold, color: ink.heroText });
    const truncated = fitTextWithEllipsis(v, fontBold, 10.4, tileW - 14);
    page.drawText(truncated, { x: gx + 7, y: tileY + 8, size: 10.4, font: fontBold, color: ink.heroName });
  });

  // Contact strip inside hero bottom
  const contactStr = `Phone: ${detail.user.phoneE164}   ·   Email: ${detail.user.email ?? "Not recorded"}`;
  page.drawText(fitTextWithEllipsis(contactStr, fontRegular, 9.6, tw), {
    x: tx,
    y: heroY + 12,
    size: 9.6,
    font: fontRegular,
    color: ink.heroContact,
  });

  cursorY = heroY - 10;

  // --- ABOUT & FAMILY NOTE ---
  if (p.bioShort && winAnsiSafe(p.bioShort)) {
    const bioLines = wrapLines(p.bioShort, fontRegular, 11.5, contentW - 26).slice(0, 6);
    const bioH = 30 + bioLines.length * 15 + 7;
    const bioY = cursorY - bioH;
    page.drawRectangle({
      x: contentX,
      y: bioY,
      width: contentW,
      height: bioH,
      color: ink.card,
      borderColor: ink.border,
      borderWidth: 0.9,
    });
    page.drawRectangle({
      x: contentX,
      y: cursorY - 2.2,
      width: contentW,
      height: 2.2,
      color: ink.accent,
    });
    page.drawText("About & Family Note", {
      x: contentX + 13,
      y: cursorY - 19,
      size: 13.5,
      font: fontSerifBold,
      color: ink.heading,
    });
    bioLines.forEach((line, idx) => {
      page.drawText(line, {
        x: contentX + 13,
        y: cursorY - 37 - idx * 15,
        size: 11.5,
        font: fontRegular,
        color: ink.body,
      });
    });
    cursorY = bioY - 10;
  }

  // --- 2-COLUMN STRUCTURED BIODATA CARDS ---
  const colGap = 12;
  const colW = (contentW - colGap) / 2;
  const leftX = contentX;
  const rightX = contentX + colW + colGap;

  const personalRows: [string, string][] = [
    ["Date of Birth", p.dob],
    ["Marital Status", fmtLabel(p.maritalStatus)],
    ["Height", fmtHeight(p.heightCm) || "-"],
    ["Weight", p.weightKg ? `${p.weightKg} kg` : "-"],
    ["Diet", fmtLabel(p.diet) || "-"],
    ["Complexion", p.complexion || "-"],
    ["Blood Group", p.bloodGroup || "-"],
    ["Mother Tongue", p.motherTongue || "-"],
  ];
  const heritageRows: [string, string][] = [
    ["Religion", fmtLabel(p.religion) || "-"],
    ["Community", fmtLabel(p.communitySlug) || "-"],
    ["Sub-Caste", p.subCaste || "-"],
    ["Own / Maternal Gotra", `${p.ownGotra || "-"} / ${p.maternalGotra || "-"}`],
    ["Grandmother Gotra", p.grandmotherGotra || "-"],
    ["Birth Time", p.birthTimeUnknown ? "Unknown" : p.birthTime || "-"],
    ["Birth Place", p.birthPlace || "-"],
    ["Rashi / Nakshatra", `${p.rashi || "-"} / ${p.nakshatra || "-"}${p.charan ? ` P${p.charan}` : ""}`],
    ["Manglik Status", fmtLabel(p.manglikStatus) || "-"],
  ];

  const row1H = Math.max(
    measureCardHeight(personalRows, colW, fontRegular, fontBold),
    measureCardHeight(heritageRows, colW, fontRegular, fontBold)
  );
  if (cursorY - row1H < MARGIN + 48) {
    pageNum += 1;
    page = doc.addPage([PAGE_W, PAGE_H]);
    drawPageFrame(page, pageNum, fontRegular, ink);
    cursorY = PAGE_H - MARGIN - 16;
  }
  drawCard(page, leftX, cursorY, colW, "Personal & Lifestyle", personalRows, fontSerifBold, fontRegular, fontBold, ink, row1H);
  drawCard(page, rightX, cursorY, colW, "Heritage, Gotra & Kundli", heritageRows, fontSerifBold, fontRegular, fontBold, ink, row1H);
  cursorY -= row1H + 10;

  const careerRows: [string, string][] = [
    ["Education", p.educationDetail || "-"],
    ["College / University", p.college || "-"],
    ["Occupation", p.occupationTitle || "-"],
    ["Employer / Business", p.employerName || "-"],
    ["Personal Income", p.incomeBracketPersonal || "-"],
    ["Family Income", p.incomeBracketFamily || "-"],
  ];
  const familyRows: [string, string][] = [
    ["Father's Occupation", p.fatherOccupation || "-"],
    ["Mother's Occupation", p.motherOccupation || "-"],
    ["Siblings", p.siblingsSummary || "-"],
    ["Current City", fmtLabel(p.citySlug) || "-"],
    ["Native Place", p.nativeCity || "-"],
    ["State / Region", fmtLabel(p.stateSlug) || "-"],
  ];

  const row2H = Math.max(
    measureCardHeight(careerRows, colW, fontRegular, fontBold),
    measureCardHeight(familyRows, colW, fontRegular, fontBold)
  );
  if (cursorY - row2H < MARGIN + 48) {
    pageNum += 1;
    page = doc.addPage([PAGE_W, PAGE_H]);
    drawPageFrame(page, pageNum, fontRegular, ink);
    cursorY = PAGE_H - MARGIN - 16;
  }
  drawCard(page, leftX, cursorY, colW, "Education & Career", careerRows, fontSerifBold, fontRegular, fontBold, ink, row2H);
  drawCard(page, rightX, cursorY, colW, "Family Background", familyRows, fontSerifBold, fontRegular, fontBold, ink, row2H);
  cursorY -= row2H + 10;

  // --- PARTNER PREFERENCES ---
  if (detail.preferences) {
    const prefRows: [string, string][] = [
      ["Seeking & Age", `${fmtLabel(detail.preferences.preferredGender)} (${detail.preferences.ageMin}-${detail.preferences.ageMax} yrs)`],
      ["Height Range", `${detail.preferences.heightMinCm}-${detail.preferences.heightMaxCm} cm`],
      ["Gotra Exclusion", `${detail.preferences.excludeSameGotra ? "Own" : "No"}${detail.preferences.excludeMaternalGotra ? " + Maternal" : ""}`],
      ["Min Kundli Score", `${detail.preferences.preferKundliGunaMin} / 36 Gunas`],
    ];
    const prefH = measureCardHeight(prefRows, contentW, fontRegular, fontBold);
    if (cursorY - prefH < MARGIN + 48) {
      pageNum += 1;
      page = doc.addPage([PAGE_W, PAGE_H]);
      drawPageFrame(page, pageNum, fontRegular, ink);
      cursorY = PAGE_H - MARGIN - 16;
    }
    drawCard(page, leftX, cursorY, contentW, "Partner Preferences", prefRows, fontSerifBold, fontRegular, fontBold, ink);
    cursorY -= prefH + 10;
  }

  // Stamp generation date quietly
  const genDate = new Date().toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
  page.drawText(winAnsiSafe(`Generated from JustShadi Rohini Desk on ${genDate}  ·  Subject to family verification & mutual consent.`), {
    x: contentX + 2,
    y: Math.max(MARGIN + 38, cursorY - 4),
    size: 8.8,
    font: fontRegular,
    color: ink.label,
  });

  return doc.save();
}
