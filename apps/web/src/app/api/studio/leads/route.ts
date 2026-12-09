import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { crmLeads } from "@justshadi/db";
import { getSessionContext, isStaffRole, writeAuditLog } from "@/lib/auth";
import { getDb, hasDatabase } from "@/lib/db";

export async function GET(req: Request) {
  if (!hasDatabase()) return NextResponse.json({ ok: false, leads: [] });
  const ctx = await getSessionContext(req);
  if (!ctx || !isStaffRole(ctx.user.role)) return NextResponse.json({ ok: false, error: "Forbidden" }, { status: 403 });

  const db = getDb();
  const leads = await db.select().from(crmLeads).orderBy(desc(crmLeads.createdAt)).limit(100);
  return NextResponse.json({ ok: true, leads });
}

export async function PATCH(req: Request) {
  if (!hasDatabase()) return NextResponse.json({ ok: false, error: "Unavailable" }, { status: 503 });
  const ctx = await getSessionContext(req);
  if (!ctx || !isStaffRole(ctx.user.role)) return NextResponse.json({ ok: false, error: "Forbidden" }, { status: 403 });

  const body = (await req.json()) as { leadId?: string; status?: string; staffNotes?: string };
  if (!body.leadId) return NextResponse.json({ ok: false, error: "leadId required." }, { status: 400 });

  const allowedStatus = new Set(["NEW", "CALLED", "SHORTLISTED", "CONVERTED", "CLOSED"]);
  const nextStatus = body.status && allowedStatus.has(body.status) ? body.status : undefined;

  const db = getDb();
  await db
    .update(crmLeads)
    .set({
      ...(nextStatus ? { status: nextStatus } : {}),
      ...(typeof body.staffNotes === "string" ? { staffNotes: body.staffNotes.trim().slice(0, 1000) } : {}),
      assignedRmId: ctx.user.id,
    })
    .where(eq(crmLeads.id, body.leadId));

  await writeAuditLog(ctx.user.id, "CRM_LEAD_UPDATED", "crm_leads", body.leadId, { status: nextStatus });
  return NextResponse.json({ ok: true });
}
