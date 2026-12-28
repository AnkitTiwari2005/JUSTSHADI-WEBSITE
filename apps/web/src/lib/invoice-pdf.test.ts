import test from "node:test";
import assert from "node:assert/strict";
import { generateInvoicePdfBytes, invoicePdfCanShow } from "./invoice-pdf.ts";

test("generateInvoicePdfBytes builds a valid PDF binary with rupee and Unicode safety", async () => {
  const bytes = await generateInvoicePdfBytes({
    invoiceNumber: "JS/26-27/000042",
    issuedAt: new Date("2026-12-27T05:30:00Z"),
    memberName: "Aarav “Gupta” — परिवार",
    memberCode: "JS-OFF-123456",
    customerGstin: null,
    planName: "Gold",
    billingCycle: "ANNUAL",
    placeOfSupply: "07",
    subtotalInr: 4236,
    gstAmountInr: 763,
    totalInr: 4999,
    paymentReference: "pay_TestRef123",
  });

  const header = new TextDecoder().decode(bytes.slice(0, 8));
  assert.ok(header.startsWith("%PDF-"), `Expected PDF header, got ${JSON.stringify(header)}`);
  assert.ok(bytes.byteLength > 1500, `Expected non-trivial PDF size, got ${bytes.byteLength}`);
});

test("an invoice the PDF fonts cannot show is left to the web page, never printed with a blank name", () => {
  assert.equal(invoicePdfCanShow("Aarav “Gupta” — O'Brien", "JS-1", "Priority ₹499", null), true);
  assert.equal(invoicePdfCanShow("आरव गुप्ता", "JS-1"), false);
  assert.equal(invoicePdfCanShow("Aarav ગુપ્તા"), false);
});
