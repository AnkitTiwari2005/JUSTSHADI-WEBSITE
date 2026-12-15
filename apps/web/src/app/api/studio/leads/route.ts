import { NextResponse } from "next/server";
import { desc, eq, sql } from "drizzle-orm";
import { crmLeads } from "@justshadi/db";
import { getSessionContext, isBillingOrRmRole, readJsonBody, writeAuditLogStrict } from "@/lib/auth";
import { getDb, hasDatabase } from "@/lib/db";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(req: Request) {
  if (!hasDatabase()) return NextResponse.json({ ok: false, leads: [] });
  const ctx = await getSessionContext(req);
  if (!ctx || !isBillingOrRmRole(ctx.user.role)) return NextResponse.json({ ok: false, error: "Forbidden" }, { status: 403 });

  const db = getDb();
  const leads = await db.select().from(crmLeads).orderBy(desc(crmLeads.createdAt)).limit(100);
  return NextResponse.json({ ok: true, leads });
}

export async function PATCH(req: Request) {
  if (!hasDatabase()) return NextResponse.json({ ok: false, error: "Unavailable" }, { status: 503 });
  const ctx = await getSessionContext(req);
  if (!ctx || !isBillingOrRmRole(ctx.user.role)) return NextResponse.json({ ok: false, error: "Forbidden" }, { status: 403 });

  const body = await readJsonBody<{ leadId?: string; status?: string; staffNotes?: string }>(req, 8 * 1024);
  if (!body?.leadId || !UUID_RE.test(body.leadId)) {
    return NextResponse.json({ ok: false, error: "Valid leadId required." }, { status: 400 });
  }

  const allowedStatus = new Set(["NEW", "CALLED", "SHORTLISTED", "CONVERTED", "CLOSED"]);
  const nextStatus = body.status && allowedStatus.has(body.status) ? body.status : undefined;

  const db = getDb();
  await db
    .update(crmLeads)
    .set({
      ...(nextStatus ? { status: nextStatus } : {}),
      ...(typeof body.staffNotes === "string" ? { staffNotes: body.staffNotes.trim().slice(0, 1000) } : {}),
      // Claim an unassigned lead, but never silently re-assign one that another RM already owns.
      assignedRmId: sql`coalesce(${crmLeads.assignedRmId}, ${ctx.user.id})`,
    })
    .where(eq(crmLeads.id, body.leadId));

  await writeAuditLogStrict(ctx.user.id, "CRM_LEAD_UPDATED", "crm_leads", body.leadId, { status: nextStatus });
  return NextResponse.json({ ok: true });
}
