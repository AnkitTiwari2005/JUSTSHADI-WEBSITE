import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { consultationBookings, gstInvoices, profiles, razorpayOrders, subscriptions, users } from "@justshadi/db";
import { getSessionContext, isBillingOrRmRole } from "@/lib/auth";
import { isUuid } from "@/lib/guards";
import { getDb, hasDatabase } from "@/lib/db";
import { renderGstInvoiceHtml } from "@/lib/gst-invoice";
import { generateInvoicePdfBytes, invoicePdfCanShow } from "@/lib/invoice-pdf";
import { safeRoute } from "@/lib/api-safe";

async function handleGET(req: Request, context: { params: Promise<{ id: string }> }) {
  if (!hasDatabase()) return new NextResponse("Unavailable", { status: 503 });
  const ctx = await getSessionContext(req);
  if (!ctx) return new NextResponse("Unauthorized", { status: 401 });

  const { id } = await context.params;
  if (!isUuid(id)) return new NextResponse("Invoice not found", { status: 404 });
  const db = getDb();
  const [inv] = await db.select().from(gstInvoices).where(eq(gstInvoices.id, id)).limit(1);
  if (!inv) return new NextResponse("Invoice not found", { status: 404 });

  // The signed-in person's own receipts only; a delegate never gets the member's.
  const ownInvoice = inv.userId === ctx.user.id;
  if (!ownInvoice && !isBillingOrRmRole(ctx.user.role)) {
    return new NextResponse("Forbidden", { status: 403 });
  }

  const [u] = inv.userId
    ? await db.select().from(users).where(eq(users.id, inv.userId)).limit(1)
    : [];
  const [p] = inv.userId
    ? await db.select().from(profiles).where(eq(profiles.userId, inv.userId)).limit(1)
    : [];
  const [sub] = inv.subscriptionId
    ? await db.select().from(subscriptions).where(eq(subscriptions.id, inv.subscriptionId)).limit(1)
    : [];

  // Consultation invoices have no subscription; the buyer may not have an account at all.
  const [booking] = inv.bookingRef
    ? await db.select().from(consultationBookings).where(eq(consultationBookings.bookingRef, inv.bookingRef)).limit(1)
    : [];
  const [tokenOrder] = inv.bookingRef
    ? await db.select().from(razorpayOrders).where(eq(razorpayOrders.bookingRef, inv.bookingRef)).limit(1)
    : [];

  const invoiceParams = {
    invoiceNumber: inv.invoiceNumber,
    issuedAt: inv.issuedAt,
    memberName: p ? `${p.firstName} ${p.lastName}` : booking?.name ?? "JustShadi Member",
    memberCode: u?.memberCode ?? inv.bookingRef ?? "MEMBER",
    customerGstin: inv.customerGstin,
    planName: sub?.planCode ?? "Membership",
    billingCycle: inv.bookingRef ? "ONE-TIME" : sub?.billingCycle ?? "MONTHLY",
    description: inv.bookingRef ? `Pandit-Ji consultation priority token (booking ${inv.bookingRef})` : undefined,
    placeOfSupply: inv.placeOfSupply,
    subtotalInr: inv.subtotalInr,
    gstAmountInr: inv.gstAmountInr,
    totalInr: inv.totalInr,
    paymentReference: sub?.paymentReference ?? tokenOrder?.razorpayPaymentId,
  };

  const directPdf = invoicePdfCanShow(invoiceParams.memberName, invoiceParams.memberCode, invoiceParams.description, invoiceParams.paymentReference);
  const query = new URL(req.url).searchParams;
  const wantsPdf = query.get("format") === "pdf";
  const ink = query.get("ink") === "bw" ? "bw" : "colour";
  // A name in Hindi would be missing from the file, so send the person to the page, which they can save as PDF.
  if (wantsPdf && !directPdf) {
    return new NextResponse(null, { status: 303, headers: { Location: new URL(req.url).pathname, "Cache-Control": "private, no-store" } });
  }
  if (wantsPdf) {
    const bytes = await generateInvoicePdfBytes({ ...invoiceParams, ink });
    const safeFile = `JustShadi-Invoice-${inv.invoiceNumber.replace(/[^a-zA-Z0-9_-]+/g, "-")}${ink === "bw" ? "-BW" : ""}.pdf`;
    return new NextResponse(Buffer.from(bytes), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${safeFile}"`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
        "Referrer-Policy": "no-referrer",
      },
    });
  }

  const html = renderGstInvoiceHtml({ ...invoiceParams, directPdf });

  return new NextResponse(html, {
    status: 200,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "no-referrer",
      // The invoice is a self-contained printable page: lock it down so even a future escaping slip cannot load remote content.
      "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
    },
  });
}

export const GET = safeRoute(handleGET);
