import assert from "node:assert/strict";
import test from "node:test";
import {
  companyIsGstRegistered,
  computeGstBreakdown,
  formatInvoiceNumber,
  gstinChecksumValid,
  indianFiscalYear,
  istDateString,
  normalizeAndValidateGstin,
  renderGstInvoiceHtml,
} from "./gst-invoice.ts";

test("GSTIN checksum accepts real-format numbers and rejects typos", () => {
  assert.equal(gstinChecksumValid("27AAPFU0939F1ZV"), true);
  assert.equal(gstinChecksumValid("27AAPFU0939F1ZX"), false, "wrong check digit");
  assert.equal(gstinChecksumValid("27AAPFU0939F1Z"), false, "too short");
  assert.deepEqual(normalizeAndValidateGstin(""), { valid: true, value: null });
  assert.equal(normalizeAndValidateGstin(" 27aapfu0939f1zv ").valid, true);
  assert.equal(normalizeAndValidateGstin("27AAPFU0939F1ZQ").valid, false);
});

test("Indian financial year runs April to March and uses IST", () => {
  assert.equal(indianFiscalYear(new Date("2026-04-01T00:00:00+05:30")), "2026-27");
  assert.equal(indianFiscalYear(new Date("2026-03-31T23:59:59+05:30")), "2025-26");
  assert.equal(indianFiscalYear(new Date("2026-12-13T10:00:00Z")), "2026-27");
  assert.equal(indianFiscalYear(new Date("2027-01-15T10:00:00Z")), "2026-27");
  // 20:00 UTC on 31 Mar is already 1 Apr in IST
  assert.equal(indianFiscalYear(new Date("2026-03-31T20:00:00Z")), "2026-27");
  assert.equal(indianFiscalYear(new Date("2099-06-01T00:00:00Z")), "2099-00");
});

test("invoice date is the IST calendar date, not the UTC slice", () => {
  assert.equal(istDateString(new Date("2026-12-13T19:00:00Z")), "2026-12-14");
  assert.equal(istDateString(new Date("2026-12-13T10:00:00Z")), "2026-12-13");
});

test("invoice numbers are zero-padded sequential values", () => {
  assert.equal(formatInvoiceNumber("2026-27", 1), "JS/2026-27/000001");
  assert.equal(formatInvoiceNumber("2026-27", 123456), "JS/2026-27/123456");
  assert.ok(formatInvoiceNumber("2026-27", 1).length <= 40);
});

test("GST breakdown always sums back to the total", () => {
  for (const total of [1, 99, 251, 999, 1499, 2999, 7999, 12345]) {
    const g = computeGstBreakdown(total);
    assert.equal(g.subtotalInr + g.cgstInr + g.sgstInr, total);
    assert.equal(g.subtotalInr + g.gstAmountInr, total);
  }
});

test("receipt is NOT labelled a tax invoice until the company GSTIN is valid", () => {
  const prev = process.env.COMPANY_GSTIN;
  const params = { invoiceNumber: "JS/2026-27/000001", issuedAt: new Date(), memberName: "<b>Asha</b>", memberCode: "JS-1", planName: "GOLD", billingCycle: "MONTHLY", subtotalInr: 100, gstAmountInr: 18, totalInr: 118 };
  try {
    delete process.env.COMPANY_GSTIN;
    assert.equal(companyIsGstRegistered(), false);
    const noGst = renderGstInvoiceHtml(params);
    assert.match(noGst, /Payment Receipt/);
    assert.doesNotMatch(noGst, /Applied \/ Registration Pending/);
    assert.ok(!noGst.includes("<b>Asha</b>"), "member name must be HTML-escaped");
    process.env.COMPANY_GSTIN = "27AAPFU0939F1ZV";
    assert.equal(companyIsGstRegistered(), true);
    assert.match(renderGstInvoiceHtml(params), /Tax Invoice/);
  } finally {
    if (prev === undefined) delete process.env.COMPANY_GSTIN;
    else process.env.COMPANY_GSTIN = prev;
  }
});
