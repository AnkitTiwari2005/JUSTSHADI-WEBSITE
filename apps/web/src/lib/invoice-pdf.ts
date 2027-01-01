import { PDFDocument, rgb, StandardFonts, type PDFFont } from "pdf-lib";
import { gstStateLabel, resolvePlaceOfSupply } from "./gst-states.ts";
import { companyIsGstRegistered, istDateString, supplierStateCode } from "./gst-invoice.ts";

const PAGE_W = 595.28;
const PAGE_H = 841.89;
const M = 36;

const COLOUR = {
  IVORY: rgb(250 / 255, 246 / 255, 239 / 255),
  MAROON: rgb(61 / 255, 8 / 255, 20 / 255),
  GOLD: rgb(200 / 255, 150 / 255, 62 / 255),
  BORDER: rgb(229 / 255, 216 / 255, 192 / 255),
  MUTED: rgb(91 / 255, 72 / 255, 79 / 255),
  INK: rgb(28 / 255, 16 / 255, 20 / 255),
  WHITE: rgb(1, 1, 1),
  BADGE_BG: rgb(236 / 255, 253 / 255, 245 / 255),
  BADGE_INK: rgb(6 / 255, 95 / 255, 70 / 255),
  BADGE_BD: rgb(167 / 255, 243 / 255, 208 / 255),
  TOTAL_BG: rgb(246 / 255, 238 / 255, 223 / 255),
};
/** Pure black on white for mono printers. */
const BLACK_AND_WHITE: typeof COLOUR = {
  IVORY: rgb(1, 1, 1),
  MAROON: rgb(0, 0, 0),
  GOLD: rgb(0, 0, 0),
  BORDER: rgb(0, 0, 0),
  MUTED: rgb(0, 0, 0),
  INK: rgb(0, 0, 0),
  WHITE: rgb(1, 1, 1),
  BADGE_BG: rgb(1, 1, 1),
  BADGE_INK: rgb(0, 0, 0),
  BADGE_BD: rgb(0, 0, 0),
  TOTAL_BG: rgb(1, 1, 1),
};

function safeWinAnsi(raw: string | null | undefined): string {
  if (!raw) return "";
  return raw
    .replace(/₹/g, "Rs. ")
    .replace(/[′’‘]/g, "'")
    .replace(/[″“”]/g, '"')
    .replace(/[–—]/g, "-")
    .replace(/\u00A0/g, " ")
    .replace(/[^\x20-\x7E\xA1-\xFF]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * The PDF's built-in fonts hold Latin letters only. A name in Hindi (or any other script) would silently vanish
 * from the file, so such an invoice is not made here: the web page, which shows every script, is printed instead.
 */
export function invoicePdfCanShow(...values: (string | null | undefined)[]): boolean {
  return values.every((v) => !v || !/[^\x09\x0A\x0D\x20-\x7E\xA0-\xFF\u2013\u2014\u2018\u2019\u201C\u201D\u2032\u2033\u20B9]/.test(v));
}

/** Shrinks, then shortens, a line until it fits its space. */
function fit(text: string, font: PDFFont, size: number, maxWidth: number): { text: string; size: number } {
  let s = size;
  while (s > 7 && font.widthOfTextAtSize(text, s) > maxWidth) s -= 0.25;
  if (font.widthOfTextAtSize(text, s) <= maxWidth) return { text, size: s };
  let t = text;
  while (t.length > 1 && font.widthOfTextAtSize(`${t}...`, s) > maxWidth) t = t.slice(0, -1);
  return { text: `${t}...`, size: s };
}

/** Breaks a long address into lines no wider than its space. */
function wrap(text: string, font: PDFFont, size: number, maxWidth: number): string[] {
  const lines: string[] = [];
  for (const word of text.split(" ")) {
    const last = lines.length - 1;
    if (last >= 0 && font.widthOfTextAtSize(`${lines[last]} ${word}`, size) <= maxWidth) lines[last] += ` ${word}`;
    else lines.push(fit(word, font, size, maxWidth).text);
  }
  return lines;
}

function fmtInr(n: number): string {
  return `Rs. ${n.toLocaleString("en-IN", Number.isInteger(n) ? {} : { minimumFractionDigits: 2 })}`;
}

export async function generateInvoicePdfBytes(params: {
  invoiceNumber: string;
  issuedAt: Date;
  memberName: string;
  memberCode: string;
  customerGstin?: string | null;
  planName: string;
  billingCycle: string;
  description?: string;
  placeOfSupply?: string | null;
  subtotalInr: number;
  gstAmountInr: number;
  totalInr: number;
  paymentReference?: string | null;
  ink?: "colour" | "bw";
}): Promise<Uint8Array> {
  const bw = params.ink === "bw";
  const C = bw ? BLACK_AND_WHITE : COLOUR;
  const companyName = safeWinAnsi(process.env.COMPANY_LEGAL_NAME || "Bhagyodya Matrimonial & Astrology Centre");
  const companyAddr = safeWinAnsi(process.env.COMPANY_ADDRESS || "Office A7/14, Sector 15, Rohini, Delhi 110089");
  const rawGstin = (process.env.COMPANY_GSTIN || "").replace(/\s+/g, "").toUpperCase();
  const taxInvoice = companyIsGstRegistered();
  const docTitle = taxInvoice ? "Tax Invoice" : "Payment Receipt";
  const description = safeWinAnsi(params.description ?? `JustShadi ${params.planName} Membership Subscription`);
  const supplierState = supplierStateCode();
  const placeOfSupply =
    resolvePlaceOfSupply({ customerGstin: params.customerGstin, billingState: params.placeOfSupply }) ?? supplierState;

  const pdf = await PDFDocument.create();
  const fontSerifBold = await pdf.embedFont(StandardFonts.TimesRomanBold);
  const fontRegular = await pdf.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdf.embedFont(StandardFonts.HelveticaBold);

  const page = pdf.addPage([PAGE_W, PAGE_H]);
  const cardW = PAGE_W - M * 2;
  const sacLine = "SAC Code: 999799 (Matrimony Portal)";
  const addressLines = wrap(companyAddr, fontRegular, 9.5, cardW - 60 - fontRegular.widthOfTextAtSize(sacLine, 9));
  // The frame ends just under the footer: a tax invoice has a place-of-supply line, and CGST + SGST take two rows.
  const cardH = 343 + (taxInvoice ? 13 + (placeOfSupply === supplierState ? 28 : 0) : 0) + (addressLines.length - 1) * 12;
  const cardY = PAGE_H - M - cardH;

  // Card background & double gold frame
  page.drawRectangle({ x: M, y: cardY, width: cardW, height: cardH, color: C.IVORY, borderColor: C.GOLD, borderWidth: 2 });
  page.drawRectangle({ x: M + 4, y: cardY + 4, width: cardW - 8, height: cardH - 8, borderColor: C.GOLD, borderWidth: 0.6, opacity: 0.6 });

  let y = PAGE_H - M - 38;
  page.drawText(safeWinAnsi(`JustShadi · ${docTitle}`), { x: M + 24, y, size: 20, font: fontSerifBold, color: C.MAROON });
  const invNumText = safeWinAnsi(params.invoiceNumber);
  const invNumW = fontBold.widthOfTextAtSize(invNumText, 12);
  page.drawText(invNumText, { x: M + cardW - 24 - invNumW, y: y + 3, size: 12, font: fontBold, color: C.MAROON });

  y -= 18;
  page.drawText(companyName, { x: M + 24, y, size: 10, font: fontBold, color: C.MUTED });
  const issuedLine = `Issued: ${istDateString(params.issuedAt)}`;
  page.drawText(issuedLine, { x: M + cardW - 24 - fontRegular.widthOfTextAtSize(issuedLine, 9.5), y, size: 9.5, font: fontRegular, color: C.MUTED });

  y -= 14;
  page.drawText(addressLines[0] ?? "", { x: M + 24, y, size: 9.5, font: fontRegular, color: C.MUTED });
  page.drawText(sacLine, { x: M + cardW - 24 - fontRegular.widthOfTextAtSize(sacLine, 9), y, size: 9, font: fontRegular, color: C.MUTED });

  for (const line of addressLines.slice(1)) {
    y -= 12;
    page.drawText(line, { x: M + 24, y, size: 9.5, font: fontRegular, color: C.MUTED });
  }

  y -= 14;
  const gstLine = taxInvoice
    ? `GSTIN: ${safeWinAnsi(rawGstin)}`
    : "GST registration pending - this is a payment receipt, not a tax invoice.";
  page.drawText(gstLine, { x: M + 24, y, size: 8.6, font: fontRegular, color: C.MUTED });

  // Paid badge
  const badgeText = "PAID · SETTLED";
  const badgeW = fontBold.widthOfTextAtSize(badgeText, 7.5) + 16;
  page.drawRectangle({
    x: M + cardW - 24 - badgeW,
    y: y - 5,
    width: badgeW,
    height: 16,
    color: C.BADGE_BG,
    borderColor: C.BADGE_BD,
    borderWidth: 0.8,
  });
  page.drawText(safeWinAnsi(badgeText), { x: M + cardW - 24 - badgeW + 8, y: y - 0.5, size: 7.5, font: fontBold, color: C.BADGE_INK });

  y -= 20;
  page.drawLine({ start: { x: M + 24, y }, end: { x: M + cardW - 24, y }, thickness: 1, color: C.BORDER });

  // Billed To / Payment Ref
  y -= 22;
  page.drawText("Billed To:", { x: M + 24, y, size: 10, font: fontBold, color: C.INK });
  const prHeading = "Payment Reference:";
  page.drawText(prHeading, { x: M + cardW - 24 - fontBold.widthOfTextAtSize(prHeading, 10), y, size: 10, font: fontBold, color: C.INK });

  y -= 15;
  const inner = cardW - 48;
  const billedTo = fit(safeWinAnsi(params.memberName), fontRegular, 10, inner * 0.56);
  page.drawText(billedTo.text, { x: M + 24, y, size: billedTo.size, font: fontRegular, color: C.INK });
  const ref = fit(safeWinAnsi(params.paymentReference || "Verified Settlement"), fontRegular, 9.5, inner * 0.42);
  page.drawText(ref.text, { x: M + cardW - 24 - fontRegular.widthOfTextAtSize(ref.text, ref.size), y, size: ref.size, font: fontRegular, color: C.INK });

  y -= 14;
  const custLine = `Ref: ${safeWinAnsi(params.memberCode)} · ${
    params.customerGstin ? `Customer GSTIN: ${safeWinAnsi(params.customerGstin)}` : "Individual / Family Consumer"
  }`;
  page.drawText(custLine, { x: M + 24, y, size: 9.5, font: fontRegular, color: C.MUTED });

  if (taxInvoice) {
    y -= 13;
    page.drawText(safeWinAnsi(`Place of Supply: ${gstStateLabel(placeOfSupply)}`), { x: M + 24, y, size: 9.5, font: fontRegular, color: C.MUTED });
  }

  // Table
  y -= 26;
  const tblX = M + 24;
  const tblW = cardW - 48;
  const colCycleX = tblX + tblW * 0.62;
  const rowH = 28;

  // Header row
  page.drawRectangle({ x: tblX, y: y - rowH, width: tblW, height: rowH, color: bw ? C.WHITE : C.MAROON, borderColor: bw ? C.INK : undefined, borderWidth: bw ? 1.5 : 0 });
  const headInk = bw ? C.INK : C.IVORY;
  page.drawText("Description", { x: tblX + 10, y: y - 18, size: 9.5, font: fontBold, color: headInk });
  page.drawText("Cycle", { x: colCycleX + 6, y: y - 18, size: 9.5, font: fontBold, color: headInk });
  const amtHdr = "Amount (INR)";
  page.drawText(amtHdr, { x: tblX + tblW - 10 - fontBold.widthOfTextAtSize(amtHdr, 9.5), y: y - 18, size: 9.5, font: fontBold, color: headInk });
  y -= rowH;

  const drawRow = (label: string, cycle: string, amount: number, isTotal = false) => {
    page.drawRectangle({
      x: tblX,
      y: y - rowH,
      width: tblW,
      height: rowH,
      color: isTotal ? C.TOTAL_BG : C.WHITE,
      borderColor: C.BORDER,
      borderWidth: 0.75,
    });
    const f = isTotal ? fontBold : fontRegular;
    // A consultation line carries its booking number at the end, so shrink to fit before ever cutting.
    const shown = fit(safeWinAnsi(label), f, 9.5, colCycleX - tblX - 14);
    page.drawText(shown.text, { x: tblX + 10, y: y - 18, size: shown.size, font: f, color: C.INK });
    if (cycle) page.drawText(safeWinAnsi(cycle), { x: colCycleX + 6, y: y - 18, size: 9, font: fontRegular, color: C.MUTED });
    const val = fmtInr(amount);
    page.drawText(val, { x: tblX + tblW - 10 - f.widthOfTextAtSize(val, 9.5), y: y - 18, size: 9.5, font: f, color: C.INK });
    y -= rowH;
  };

  drawRow(description, params.billingCycle, params.subtotalInr);
  if (!taxInvoice) {
    drawRow("Taxes included in the amount", "", params.gstAmountInr);
  } else if (placeOfSupply === supplierState) {
    drawRow("CGST (9%)", "", params.gstAmountInr / 2);
    drawRow("SGST (9%)", "", params.gstAmountInr / 2);
  } else {
    drawRow("IGST (18%)", "", params.gstAmountInr);
  }
  drawRow("Total Paid (Inclusive of GST)", "", params.totalInr, true);

  y -= 26;
  const foot = `Computer-generated ${taxInvoice ? "tax invoice" : "receipt"} · ${companyName} · support@justshadi.in · 011-41424098`;
  page.drawText(safeWinAnsi(foot), { x: M + 24, y, size: 7.9, font: fontRegular, color: C.MUTED });

  return pdf.save();
}
