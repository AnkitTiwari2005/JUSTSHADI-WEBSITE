import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { gstInvoices, profiles, subscriptions, users } from "@justshadi/db";
import { getSessionContext, isStaffRole } from "@/lib/auth";
import { getDb, hasDatabase } from "@/lib/db";
import { renderGstInvoiceHtml } from "@/lib/gst-invoice";

export async function GET(req: Request, context: { params: Promise<{ id: string }> }) {
  if (!hasDatabase()) return new NextResponse("Unavailable", { status: 503 });
  const ctx = await getSessionContext(req);
  if (!ctx) return new NextResponse("Unauthorized", { status: 401 });

  const { id } = await context.params;
  const db = getDb();
  const [inv] = await db.select().from(gstInvoices).where(eq(gstInvoices.id, id)).limit(1);
  if (!inv) return new NextResponse("Invoice not found", { status: 404 });

  if (inv.userId !== ctx.effectiveUserId && !isStaffRole(ctx.user.role)) {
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

  const html = renderGstInvoiceHtml({
    invoiceNumber: inv.invoiceNumber,
    issuedAt: inv.issuedAt,
    memberName: p ? `${p.firstName} ${p.lastName}` : "JustShadi Member",
    memberCode: u?.memberCode ?? "MEMBER",
    customerGstin: inv.customerGstin,
    planName: sub?.planCode ?? "Membership",
    billingCycle: sub?.billingCycle ?? "MONTHLY",
    subtotalInr: inv.subtotalInr,
    gstAmountInr: inv.gstAmountInr,
    totalInr: inv.totalInr,
    paymentReference: sub?.paymentReference,
  });

  return new NextResponse(html, {
    status: 200,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "private, no-store",
    },
  });
}
