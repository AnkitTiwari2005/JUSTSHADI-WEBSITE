import { PDFDocument, rgb, StandardFonts } from "pdf-lib";
import { gstStateLabel, resolvePlaceOfSupply } from "./gst-states.ts";
import { companyIsGstRegistered, istDateString, supplierStateCode } from "./gst-invoice.ts";

const PAGE_W = 595.28;
const PAGE_H = 841.89;
const M = 36;

const C_IVORY = rgb(250 / 255, 246 / 255, 239 / 255);
const C_MAROON = rgb(61 / 255, 8 / 255, 20 / 255);
const C_GOLD = rgb(200 / 255, 150 / 255, 62 / 255);
const C_BORDER = rgb(229 / 255, 216 / 255, 192 / 255);
const C_MUTED = rgb(91 / 255, 72 / 255, 79 / 255);
const C_INK = rgb(28 / 255, 16 / 255, 20 / 255);
const C_WHITE = rgb(1, 1, 1);
const C_BADGE_BG = rgb(236 / 255, 253 / 255, 245 / 255);
const C_BADGE_INK = rgb(6 / 255, 95 / 255, 70 / 255);
const C_BADGE_BD = rgb(167 / 255, 243 / 255, 208 / 255);
const C_TOTAL_BG = rgb(246 / 255, 238 / 255, 223 / 255);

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
}): Promise<Uint8Array> {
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
  const cardH = 392;
  const cardY = PAGE_H - M - cardH;

  // Card background & double gold frame
  page.drawRectangle({ x: M, y: cardY, width: cardW, height: cardH, color: C_IVORY, borderColor: C_GOLD, borderWidth: 2 });
  page.drawRectangle({ x: M + 4, y: cardY + 4, width: cardW - 8, height: cardH - 8, borderColor: C_GOLD, borderWidth: 0.6, opacity: 0.6 });

  let y = PAGE_H - M - 38;
  page.drawText(safeWinAnsi(`JustShadi · ${docTitle}`), { x: M + 24, y, size: 20, font: fontSerifBold, color: C_MAROON });
  const invNumText = safeWinAnsi(params.invoiceNumber);
  const invNumW = fontBold.widthOfTextAtSize(invNumText, 12);
  page.drawText(invNumText, { x: M + cardW - 24 - invNumW, y: y + 3, size: 12, font: fontBold, color: C_MAROON });

  y -= 18;
  page.drawText(companyName, { x: M + 24, y, size: 10, font: fontBold, color: C_MUTED });
  const issuedLine = `Issued: ${istDateString(params.issuedAt)}`;
  page.drawText(issuedLine, { x: M + cardW - 24 - fontRegular.widthOfTextAtSize(issuedLine, 9.5), y, size: 9.5, font: fontRegular, color: C_MUTED });

  y -= 14;
  page.drawText(companyAddr, { x: M + 24, y, size: 9.5, font: fontRegular, color: C_MUTED });
  const sacLine = "SAC Code: 999799 (Matrimony Portal)";
  page.drawText(sacLine, { x: M + cardW - 24 - fontRegular.widthOfTextAtSize(sacLine, 9), y, size: 9, font: fontRegular, color: C_MUTED });

  y -= 14;
  const gstLine = taxInvoice
    ? `GSTIN: ${safeWinAnsi(rawGstin)}`
    : "GST registration pending - this is a payment receipt, not a tax invoice.";
  page.drawText(gstLine, { x: M + 24, y, size: 8.6, font: fontRegular, color: C_MUTED });

  // Paid badge
  const badgeText = "PAID · SETTLED";
  const badgeW = fontBold.widthOfTextAtSize(badgeText, 7.5) + 16;
  page.drawRectangle({
    x: M + cardW - 24 - badgeW,
    y: y - 5,
    width: badgeW,
    height: 16,
    color: C_BADGE_BG,
    borderColor: C_BADGE_BD,
    borderWidth: 0.8,
  });
  page.drawText(safeWinAnsi(badgeText), { x: M + cardW - 24 - badgeW + 8, y: y - 0.5, size: 7.5, font: fontBold, color: C_BADGE_INK });

  y -= 20;
  page.drawLine({ start: { x: M + 24, y }, end: { x: M + cardW - 24, y }, thickness: 1, color: C_BORDER });

  // Billed To / Payment Ref
  y -= 22;
  page.drawText("Billed To:", { x: M + 24, y, size: 10, font: fontBold, color: C_INK });
  const prHeading = "Payment Reference:";
  page.drawText(prHeading, { x: M + cardW - 24 - fontBold.widthOfTextAtSize(prHeading, 10), y, size: 10, font: fontBold, color: C_INK });

  y -= 15;
  page.drawText(safeWinAnsi(`${params.memberName} (Ref: ${params.memberCode})`), { x: M + 24, y, size: 10, font: fontRegular, color: C_INK });
  const refVal = safeWinAnsi(params.paymentReference || "Verified Settlement");
  page.drawText(refVal, { x: M + cardW - 24 - fontRegular.widthOfTextAtSize(refVal, 9.5), y, size: 9.5, font: fontRegular, color: C_INK });

  y -= 14;
  const custLine = params.customerGstin
    ? `Customer GSTIN: ${safeWinAnsi(params.customerGstin)}`
    : "Individual / Family Consumer";
  page.drawText(custLine, { x: M + 24, y, size: 9.5, font: fontRegular, color: C_MUTED });

  if (taxInvoice) {
    y -= 13;
    page.drawText(safeWinAnsi(`Place of Supply: ${gstStateLabel(placeOfSupply)}`), { x: M + 24, y, size: 9.5, font: fontRegular, color: C_MUTED });
  }

  // Table
  y -= 26;
  const tblX = M + 24;
  const tblW = cardW - 48;
  const colCycleX = tblX + tblW * 0.62;
  const rowH = 28;

  // Header row
  page.drawRectangle({ x: tblX, y: y - rowH, width: tblW, height: rowH, color: C_MAROON });
  page.drawText("Description", { x: tblX + 10, y: y - 18, size: 9.5, font: fontBold, color: C_IVORY });
  page.drawText("Cycle", { x: colCycleX + 6, y: y - 18, size: 9.5, font: fontBold, color: C_IVORY });
  const amtHdr = "Amount (INR)";
  page.drawText(amtHdr, { x: tblX + tblW - 10 - fontBold.widthOfTextAtSize(amtHdr, 9.5), y: y - 18, size: 9.5, font: fontBold, color: C_IVORY });
  y -= rowH;

  const drawRow = (label: string, cycle: string, amount: number, isTotal = false) => {
    page.drawRectangle({
      x: tblX,
      y: y - rowH,
      width: tblW,
      height: rowH,
      color: isTotal ? C_TOTAL_BG : C_WHITE,
      borderColor: C_BORDER,
      borderWidth: 0.75,
    });
    const f = isTotal ? fontBold : fontRegular;
    const clipped = label.length > 52 ? `${label.slice(0, 49)}...` : label;
    page.drawText(safeWinAnsi(clipped), { x: tblX + 10, y: y - 18, size: 9.5, font: f, color: C_INK });
    if (cycle) page.drawText(safeWinAnsi(cycle), { x: colCycleX + 6, y: y - 18, size: 9, font: fontRegular, color: C_MUTED });
    const val = fmtInr(amount);
    page.drawText(val, { x: tblX + tblW - 10 - f.widthOfTextAtSize(val, 9.5), y: y - 18, size: 9.5, font: f, color: C_INK });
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
  page.drawText(safeWinAnsi(foot), { x: M + 24, y, size: 7.9, font: fontRegular, color: C_MUTED });

  return pdf.save();
}
