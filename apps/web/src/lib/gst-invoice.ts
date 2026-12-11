export interface GstBreakdown {
  subtotalInr: number;
  gstAmountInr: number;
  totalInr: number;
  cgstInr: number;
  sgstInr: number;
}

const GSTIN_REGEX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/i;

export function normalizeAndValidateGstin(raw?: string | null): { valid: boolean; value: string | null } {
  const clean = (raw ?? "").trim().toUpperCase();
  if (!clean) return { valid: true, value: null };
  return { valid: GSTIN_REGEX.test(clean), value: clean };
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

export function buildInvoiceNumber(sequenceNum: number = Date.now() % 10000): string {
  const year = new Date().getUTCFullYear();
  const nextYr = String((year + 1) % 100).padStart(2, "0");
  return `JS/${year}-${nextYr}/${String(sequenceNum).padStart(4, "0")}`;
}

export function renderGstInvoiceHtml(params: {
  invoiceNumber: string;
  issuedAt: Date;
  memberName: string;
  memberCode: string;
  customerGstin?: string | null;
  planName: string;
  billingCycle: string;
  subtotalInr: number;
  gstAmountInr: number;
  totalInr: number;
  paymentReference?: string | null;
}): string {
  const companyName = escapeHtml(process.env.COMPANY_LEGAL_NAME || "Bhagyodya Matrimonial & Astrology Centre");
  const companyAddr = escapeHtml(process.env.COMPANY_ADDRESS || "Office A7/14, Sector 15, Rohini, Delhi 110089");
  const rawGstin = (process.env.COMPANY_GSTIN || "").trim();
  const companyGstin = escapeHtml(rawGstin || "Applied / Registration Pending");
  const invoiceNumber = escapeHtml(params.invoiceNumber);
  const memberName = escapeHtml(params.memberName);
  const memberCode = escapeHtml(params.memberCode);
  const customerGstin = params.customerGstin ? escapeHtml(params.customerGstin) : null;
  const planName = escapeHtml(params.planName);
  const billingCycle = escapeHtml(params.billingCycle);
  const paymentRef = escapeHtml(params.paymentReference || "Verified Settlement");
  const dateStr = params.issuedAt.toISOString().slice(0, 10);

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>GST Tax Invoice ${invoiceNumber} — JustShadi</title>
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
</style>
</head>
<body>
  <div class="no-print" style="margin-bottom:16px; text-align:right;">
    <button onclick="window.print()" style="background:#3d0814;color:#fff;border:none;padding:10px 18px;border-radius:999px;cursor:pointer;font-weight:bold;">Print / Save as PDF</button>
  </div>
  <div class="card">
    <div class="head">
      <div>
        <h1>JustShadi · Tax Invoice</h1>
        <div class="muted">${companyName}<br/>${companyAddr}<br/>GSTIN: ${companyGstin}</div>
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
        ${customerGstin ? `Customer GSTIN: ${customerGstin}` : "Individual / Family Consumer"}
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
          <td>JustShadi ${planName} Membership Subscription</td>
          <td>${billingCycle}</td>
          <td class="right">₹${params.subtotalInr.toLocaleString("en-IN")}</td>
        </tr>
        <tr>
          <td colspan="2">CGST (9%) + SGST (9%) · Total GST 18%</td>
          <td class="right">₹${params.gstAmountInr.toLocaleString("en-IN")}</td>
        </tr>
        <tr class="total">
          <td colspan="2">Total Paid (Inclusive of GST)</td>
          <td class="right">₹${params.totalInr.toLocaleString("en-IN")}</td>
        </tr>
      </tbody>
    </table>
    <p class="muted" style="margin-top:20px;">
      Computer-generated tax invoice issued automatically under ${companyName} · support@justshadi.in · 011-41424098.
    </p>
  </div>
</body>
</html>`;
}
