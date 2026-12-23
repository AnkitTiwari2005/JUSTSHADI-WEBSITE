import assert from "node:assert/strict";
import test from "node:test";
import {
  companyIsGstRegistered,
  computeGstBreakdown,
  formatInvoiceNumber,
  supplierStateCode,
  gstinChecksumValid,
  indianFiscalYear,
  istDateString,
  normalizeAndValidateGstin,
  renderGstInvoiceHtml,
} from "./gst-invoice.ts";
import { resolvePlaceOfSupply } from "./gst-states.ts";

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
  assert.equal(formatInvoiceNumber("2026-27", 1), "JS/26-27/000001");
  assert.equal(formatInvoiceNumber("2026-27", 123456), "JS/26-27/123456");
  assert.ok(formatInvoiceNumber("2026-27", 999999).length <= 16, "CGST Rule 46(b)");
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

test("tax lines follow the place of supply: CGST+SGST at home, IGST across a state line", () => {
  const prev = process.env.COMPANY_GSTIN;
  const params = { invoiceNumber: "JS/26-27/000001", issuedAt: new Date(), memberName: "A", memberCode: "JS-1", planName: "GOLD", billingCycle: "MONTHLY", subtotalInr: 847, gstAmountInr: 153, totalInr: 1000 };
  try {
    process.env.COMPANY_GSTIN = "07AAPFU0939F1ZX";
    if (!companyIsGstRegistered()) process.env.COMPANY_GSTIN = "27AAPFU0939F1ZV";
    const home = supplierStateCode();
    const away = home === "29" ? "33" : "29";

    const local = renderGstInvoiceHtml({ ...params, placeOfSupply: home });
    assert.match(local, /CGST \(9%\)<\/td><td class="right">₹76\.50/);
    assert.match(local, /SGST \(9%\)<\/td><td class="right">₹76\.50/);
    assert.doesNotMatch(local, /IGST/);

    const inter = renderGstInvoiceHtml({ ...params, placeOfSupply: away });
    assert.match(inter, /IGST \(18%\)<\/td><td class="right">₹153</);
    assert.doesNotMatch(inter, /CGST/);
    assert.match(inter, new RegExp(`Place of Supply: [A-Za-z ]+ \\(${away}\\)`));

    assert.match(renderGstInvoiceHtml(params), /CGST/, "no address on record: the supplier's state applies");
  } finally {
    if (prev === undefined) delete process.env.COMPANY_GSTIN;
    else process.env.COMPANY_GSTIN = prev;
  }
});

test("place of supply: GSTIN, then chosen billing state, then profile state", () => {
  assert.equal(resolvePlaceOfSupply({ customerGstin: "27AAPFU0939F1ZV", billingState: "07" }), "27");
  assert.equal(resolvePlaceOfSupply({ billingState: "29", profileStateSlug: "delhi" }), "29");
  assert.equal(resolvePlaceOfSupply({ profileStateSlug: "tamil-nadu" }), "33");
  assert.equal(resolvePlaceOfSupply({ profileStateSlug: "west-bengal" }), "19");
  assert.equal(resolvePlaceOfSupply({ billingState: "zz", profileStateSlug: "atlantis" }), null);
});
