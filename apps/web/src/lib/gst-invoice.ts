import { gstStateLabel, isGstStateCode, resolvePlaceOfSupply } from "./gst-states.ts";

export interface GstBreakdown {
  subtotalInr: number;
  gstAmountInr: number;
  totalInr: number;
  cgstInr: number;
  sgstInr: number;
}

const GSTIN_REGEX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
const GSTIN_CHARS = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ";

/** Verifies the 15th-character checksum of a GSTIN (base-36 Luhn-style algorithm published by GSTN). */
export function gstinChecksumValid(gstin: string): boolean {
  if (!GSTIN_REGEX.test(gstin)) return false;
  let sum = 0;
  for (let i = 0; i < 14; i++) {
    const v = GSTIN_CHARS.indexOf(gstin[i]!);
    const product = v * (i % 2 === 0 ? 1 : 2);
    sum += Math.floor(product / 36) + (product % 36);
  }
  const check = (36 - (sum % 36)) % 36;
  return GSTIN_CHARS[check] === gstin[14];
}

export function normalizeAndValidateGstin(raw?: string | null): { valid: boolean; value: string | null } {
  const clean = (raw ?? "").replace(/\s+/g, "").toUpperCase();
  if (!clean) return { valid: true, value: null };
  return { valid: gstinChecksumValid(clean), value: clean };
}

export function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** Calculates inclusive 18% GST breakdown from catalog price in INR. */
export function computeGstBreakdown(totalInclusiveInr: number): GstBreakdown {
  const subtotalInr = Math.round(totalInclusiveInr / 1.18);
  const gstAmountInr = totalInclusiveInr - subtotalInr;
  const cgstInr = Math.floor(gstAmountInr / 2);
  const sgstInr = gstAmountInr - cgstInr;
  return {
    subtotalInr,
    gstAmountInr,
    totalInr: totalInclusiveInr,
    cgstInr,
    sgstInr,
  };
}

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

/** Calendar date (YYYY-MM-DD) of an instant as observed in India Standard Time. */
export function istDateString(instant: Date): string {
  return new Date(instant.getTime() + IST_OFFSET_MS).toISOString().slice(0, 10);
}

/** Indian financial year label (April–March), e.g. 2026-12-13 -> "2026-27", 2027-02-01 -> "2026-27". */
export function indianFiscalYear(instant: Date): string {
  const ist = new Date(instant.getTime() + IST_OFFSET_MS);
  const y = ist.getUTCFullYear();
  const startYear = ist.getUTCMonth() >= 3 ? y : y - 1;
  return `${startYear}-${String((startYear + 1) % 100).padStart(2, "0")}`;
}

/** CGST Rule 46(b) caps the serial number at 16 characters: JS/26-27/000123 is 15. */
export function formatInvoiceNumber(fiscalYear: string, sequence: number): string {
  return `JS/${fiscalYear.slice(2)}/${String(sequence).padStart(6, "0")}`;
}

/** The state we supply from: the first two digits of our GSTIN (Delhi until one is configured). */
export function supplierStateCode(): string {
  const code = (process.env.COMPANY_GSTIN || "").trim().slice(0, 2);
  return isGstStateCode(code) ? code : "07";
}

const rupees = (n: number) => `₹${n.toLocaleString("en-IN", Number.isInteger(n) ? {} : { minimumFractionDigits: 2 })}`;

/** True when COMPANY_GSTIN is configured and passes the checksum, i.e. we are entitled to issue a GST *tax* invoice. */
export function companyIsGstRegistered(): boolean {
  return gstinChecksumValid((process.env.COMPANY_GSTIN || "").replace(/\s+/g, "").toUpperCase());
}

export function renderGstInvoiceHtml(params: {
  invoiceNumber: string;
  issuedAt: Date;
  memberName: string;
  /** Offer the ready-made PDF file; off when its fonts cannot show this invoice (see invoicePdfCanShow). */
  directPdf?: boolean;
  memberCode: string;
  customerGstin?: string | null;
  planName: string;
  billingCycle: string;
  /** Overrides the default membership line, e.g. for a consultation token. */
  description?: string;
  /** GST state code recorded when the invoice was issued. */
  placeOfSupply?: string | null;
  subtotalInr: number;
  gstAmountInr: number;
  totalInr: number;
  paymentReference?: string | null;
}): string {
  const companyName = escapeHtml(process.env.COMPANY_LEGAL_NAME || "Bhagyodya Matrimonial & Astrology Centre");
  const companyAddr = escapeHtml(process.env.COMPANY_ADDRESS || "Office A7/14, Sector 15, Rohini, Delhi 110089");
  const rawGstin = (process.env.COMPANY_GSTIN || "").replace(/\s+/g, "").toUpperCase();
  const taxInvoice = companyIsGstRegistered();
  const companyGstin = escapeHtml(taxInvoice ? rawGstin : "Not applicable");
  const docTitle = taxInvoice ? "Tax Invoice" : "Payment Receipt";
  const invoiceNumber = escapeHtml(params.invoiceNumber);
  const memberName = escapeHtml(params.memberName);
  const memberCode = escapeHtml(params.memberCode);
  const customerGstin = params.customerGstin ? escapeHtml(params.customerGstin) : null;
  const billingCycle = escapeHtml(params.billingCycle);
  const paymentRef = escapeHtml(params.paymentReference || "Verified Settlement");
  const dateStr = istDateString(params.issuedAt);
  const description = escapeHtml(params.description ?? `JustShadi ${params.planName} Membership Subscription`);

  const supplierState = supplierStateCode();
  const placeOfSupply = resolvePlaceOfSupply({ customerGstin: params.customerGstin, billingState: params.placeOfSupply }) ?? supplierState;
  const taxRow = (label: string, amount: number) =>
    `<tr><td colspan="2">${label}</td><td class="right">${rupees(amount)}</td></tr>`;
  // Within our own state the 18% splits into CGST and SGST; across a state line it is a single IGST charge.
  const taxRows = !taxInvoice
    ? taxRow("Taxes included in the amount", params.gstAmountInr)
    : placeOfSupply === supplierState
      ? taxRow("CGST (9%)", params.gstAmountInr / 2) + taxRow("SGST (9%)", params.gstAmountInr / 2)
      : taxRow("IGST (18%)", params.gstAmountInr);
  const supplyLine = taxInvoice ? `<br/>Place of Supply: ${escapeHtml(gstStateLabel(placeOfSupply))}` : "";

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>${docTitle} ${invoiceNumber} — JustShadi</title>
  <style>
  @page { size: A4 portrait; margin: 14mm; }
  * { -webkit-print-color-adjust: exact; print-color-adjust: exact; box-sizing: border-box; }
  body { font-family: system-ui, -apple-system, 'Segoe UI', sans-serif; margin: 32px auto; max-width: 760px; color: #1c1014; line-height: 1.5; background: #fff; }
  .card { border: 2px solid #c8963e; border-radius: 14px; padding: 30px; background: #faf6ef; box-shadow: inset 0 0 0 3px #faf6ef, inset 0 0 0 4px rgba(200, 150, 62, 0.45); }
  .head { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 1.5px solid #d7c7a7; padding-bottom: 18px; gap: 16px; }
  h1 { color: #3d0814; margin: 0 0 4px 0; font-size: 24px; font-family: Georgia, serif; }
  .badge { display: inline-block; padding: 3px 9px; border-radius: 999px; background: #ecfdf5; color: #065f46; border: 1px solid #a7f3d0; font-size: 10px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.08em; margin-top: 6px; }
  .muted { color: #5b484f; font-size: 13px; }
  table { width: 100%; border-collapse: collapse; margin-top: 24px; background: #fff; }
  th, td { border: 1px solid #e5d8c0; padding: 11px 12px; text-align: left; font-size: 13.5px; }
  th { background: #3d0814; color: #faf6ef; }
  .right { text-align: right; font-variant-numeric: tabular-nums; }
  .total { font-weight: bold; background: #f6eedf; }
  @media print { .no-print { display: none; } body { margin: 0; max-width: none; } .card { border: 2px solid #c8963e; border-radius: 8px; padding: 24px; } }
  /* Black & white printers: pure black on white. */
  @media print {
    body.bw, body.bw * { color: #000 !important; background: #fff !important; border-color: #000 !important; box-shadow: none !important; }
    body.bw th { border-bottom-width: 2.5px; }
  }
</style>
</head>
<body>
  <div class="no-print" style="margin-bottom:16px; text-align:right;">
    ${params.directPdf ? `<a href="?format=pdf" style="display:inline-block;background:#C8963E;color:#2D0812;text-decoration:none;padding:10px 18px;border-radius:999px;cursor:pointer;font-weight:bold;margin-right:8px;">Download PDF</a><a href="?format=pdf&amp;ink=bw" style="display:inline-block;background:#fff;color:#000;border:1.5px solid #000;text-decoration:none;padding:9px 18px;border-radius:999px;cursor:pointer;font-weight:bold;margin-right:8px;">Download B&amp;W PDF</a>` : ""}
    <button onclick="document.body.classList.remove('bw');window.print()" style="background:#3d0814;color:#fff;border:none;padding:10px 18px;border-radius:999px;cursor:pointer;font-weight:bold;">Print / Save as PDF</button>
    <button onclick="document.body.classList.add('bw');window.print()" style="background:#fff;color:#000;border:1.5px solid #000;padding:9px 18px;border-radius:999px;cursor:pointer;font-weight:bold;margin-left:8px;">Black &amp; White Print</button>
  </div>
  <div class="card">
    <div class="head">
      <div>
        <h1>JustShadi · ${docTitle}</h1>
        <div class="muted">${companyName}<br/>${companyAddr}<br/>${taxInvoice ? `GSTIN: ${companyGstin}` : "GST registration number pending — this is a payment receipt, not a tax invoice."}</div>
      </div>
      <div style="text-align:right">
        <strong style="color:#3d0814; font-size:15px;">${invoiceNumber}</strong>
        <div class="muted">Issued: ${dateStr}<br/>SAC Code: 999799 (Matrimony Portal)</div>
        <div class="badge">Paid · Settled</div>
      </div>
    </div>
    <div style="margin-top:20px; display:flex; justify-content:space-between; font-size:14px;">
      <div>
        <strong>Billed To:</strong><br/>
        ${memberName} (Ref: ${memberCode})<br/>
        ${customerGstin ? `Customer GSTIN: ${customerGstin}` : "Individual / Family Consumer"}${supplyLine}
      </div>
      <div style="text-align:right">
        <strong>Payment Reference:</strong><br/>
        ${paymentRef}
      </div>
    </div>
    <table>
      <thead>
        <tr>
          <th>Description</th>
          <th>Cycle</th>
          <th class="right">Amount (INR)</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td>${description}</td>
          <td>${billingCycle}</td>
          <td class="right">₹${params.subtotalInr.toLocaleString("en-IN")}</td>
        </tr>
        ${taxRows}
        <tr class="total">
          <td colspan="2">Total Paid (Inclusive of GST)</td>
          <td class="right">₹${params.totalInr.toLocaleString("en-IN")}</td>
        </tr>
      </tbody>
    </table>
    <p class="muted" style="margin-top:20px;">
      Computer-generated ${taxInvoice ? "tax invoice" : "receipt"} issued automatically under ${companyName} · support@justshadi.in · 011-41424098.
    </p>
  </div>
</body>
</html>`;
}
