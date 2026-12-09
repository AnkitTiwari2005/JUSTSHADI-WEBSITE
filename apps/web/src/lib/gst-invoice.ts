export interface GstBreakdown {
  subtotalInr: number;
  gstAmountInr: number;
  totalInr: number;
  cgstInr: number;
  sgstInr: number;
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
  const companyName = process.env.COMPANY_LEGAL_NAME ?? "Bhagyodya Matrimonial & Astrology Centre";
  const companyAddr = process.env.COMPANY_ADDRESS ?? "Office A7/14, Sector 15, Rohini, Delhi 110089";
  const companyGstin = process.env.COMPANY_GSTIN || "07AABCB9999K1Z5";
  const dateStr = params.issuedAt.toISOString().slice(0, 10);

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>GST Tax Invoice ${params.invoiceNumber} — JustShadi</title>
<style>
  body { font-family: system-ui, -apple-system, sans-serif; margin: 40px auto; max-width: 760px; color: #1c1014; line-height: 1.5; }
  .card { border: 2px solid #c8963e; border-radius: 16px; padding: 32px; background: #faf6ef; }
  .head { display: flex; justify-content: space-between; border-bottom: 1px solid #d7c7a7; padding-bottom: 18px; }
  h1 { color: #3d0814; margin: 0 0 4px 0; font-size: 24px; }
  .muted { color: #5b484f; font-size: 13px; }
  table { width: 100%; border-collapse: collapse; margin-top: 24px; background: #fff; }
  th, td { border: 1px solid #e5d8c0; padding: 12px; text-align: left; font-size: 14px; }
  th { background: #3d0814; color: #faf6ef; }
  .right { text-align: right; }
  .total { font-weight: bold; background: #f6eedf; }
  @media print { .no-print { display: none; } body { margin: 0; } .card { border: none; } }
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
        <strong style="color:#3d0814;">${params.invoiceNumber}</strong>
        <div class="muted">Issued: ${dateStr}<br/>SAC Code: 999799 (Matrimony Portal)</div>
      </div>
    </div>
    <div style="margin-top:20px; display:flex; justify-content:space-between; font-size:14px;">
      <div>
        <strong>Billed To:</strong><br/>
        ${params.memberName} (Ref: ${params.memberCode})<br/>
        ${params.customerGstin ? `Customer GSTIN: ${params.customerGstin}` : "Individual / Family Consumer"}
      </div>
      <div style="text-align:right">
        <strong>Payment Reference:</strong><br/>
        ${params.paymentReference || "Verified Settlement"}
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
          <td>JustShadi ${params.planName} Membership Subscription</td>
          <td>${params.billingCycle}</td>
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
      Computer-generated tax invoice issued automatically under Bhagyodya Matrimonial &amp; Astrology Centre · support@justshadi.in · 011-41424098.
    </p>
  </div>
</body>
</html>`;
}
