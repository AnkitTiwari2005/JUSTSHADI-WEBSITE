import { NextResponse } from "next/server";
import { and, desc, eq, ilike, inArray, or, sql, type SQL } from "drizzle-orm";
import { cmsJobApplications, cmsJobs, crmLeads, users } from "@justshadi/db";
import { getSessionContext, isBillingOrRmRole, isSuperAdmin, readJsonBody, writeAuditLogStrict } from "@/lib/auth";
import { getDb, hasDatabase } from "@/lib/db";
import { isUuid } from "@/lib/guards";
import { safeRoute } from "@/lib/api-safe";

function escapeLike(raw: string): string {
  return raw.replace(/[\\%_]/g, "\\$&");
}

const ALLOWED_LEAD_STATUS = new Set(["NEW", "CALLED", "SHORTLISTED", "CONVERTED", "CLOSED"]);
const ALLOWED_APP_STATUS = new Set(["NEW", "REVIEWED", "ARCHIVED"]);

async function handleGET(req: Request) {
  if (!hasDatabase()) return NextResponse.json({ ok: false, leads: [], applications: [], staffList: [] });
  const ctx = await getSessionContext(req);
  if (!ctx || !isBillingOrRmRole(ctx.user.role)) return NextResponse.json({ ok: false, error: "Forbidden" }, { status: 403 });

  const { searchParams } = new URL(req.url);
  const status = searchParams.get("status");
  const source = searchParams.get("source");
  const q = (searchParams.get("q") ?? "").trim().slice(0, 80);

  const filters: SQL[] = [];
  if (status && ALLOWED_LEAD_STATUS.has(status)) filters.push(eq(crmLeads.status, status));
  if (source && source !== "ALL") filters.push(eq(crmLeads.source, source));
  if (q) {
    const p = `%${escapeLike(q)}%`;
    filters.push(
      or(
        ilike(crmLeads.name, p),
        ilike(crmLeads.mobile, p),
        ilike(crmLeads.email, p),
        ilike(crmLeads.city, p),
        ilike(crmLeads.topic, p)
      )!
    );
  }

  const db = getDb();
  const [leadsRaw, applicationsRaw, jobsRaw, staffList] = await Promise.all([
    db
      .select()
      .from(crmLeads)
      .where(filters.length ? and(...filters) : undefined)
      .orderBy(desc(crmLeads.priority), desc(crmLeads.createdAt))
      .limit(200),
    db.select().from(cmsJobApplications).orderBy(desc(cmsJobApplications.createdAt)).limit(80),
    db.select({ id: cmsJobs.id, title: cmsJobs.title }).from(cmsJobs),
    db
      .select({ id: users.id, email: users.email, memberCode: users.memberCode, role: users.role })
      .from(users)
      .where(inArray(users.role, ["SUPER_ADMIN", "RM"])),
  ]);

  const staffMap = new Map(staffList.map((s) => [s.id, s.email ?? s.memberCode]));
  const jobMap = new Map(jobsRaw.map((j) => [j.id, j.title]));

  return NextResponse.json({
    ok: true,
    leads: leadsRaw.map((l) => ({
      ...l,
      assignedRmLabel: l.assignedRmId ? (staffMap.get(l.assignedRmId) ?? "RM") : null,
    })),
    applications: applicationsRaw.map((a) => ({
      ...a,
      jobTitle: jobMap.get(a.jobId) ?? "Role",
    })),
    staffList,
  });
}

async function handlePATCH(req: Request) {
  if (!hasDatabase()) return NextResponse.json({ ok: false, error: "Unavailable" }, { status: 503 });
  const ctx = await getSessionContext(req);
  if (!ctx || !isBillingOrRmRole(ctx.user.role)) return NextResponse.json({ ok: false, error: "Forbidden" }, { status: 403 });

  const body = await readJsonBody<{
    entity?: "lead" | "job_application";
    leadId?: string;
    applicationId?: string;
    status?: string;
    staffNotes?: string;
    priority?: boolean;
    followUpAt?: string | null;
    assignedRmId?: string | null;
  }>(req, 16 * 1024);
  if (!body) return NextResponse.json({ ok: false, error: "Invalid payload." }, { status: 400 });

  const db = getDb();

  if (body.entity === "job_application") {
    if (!body.applicationId || !isUuid(body.applicationId)) {
      return NextResponse.json({ ok: false, error: "Valid applicationId required." }, { status: 400 });
    }
    if (body.status !== undefined && !ALLOWED_APP_STATUS.has(body.status)) {
      return NextResponse.json({ ok: false, error: "Unknown application status." }, { status: 422 });
    }
    const nextAppStatus = body.status;
    if (nextAppStatus === undefined && typeof body.staffNotes !== "string") {
      return NextResponse.json({ ok: false, error: "There was nothing to update." }, { status: 422 });
    }
    const [appRow] = await db
      .update(cmsJobApplications)
      .set({
        ...(nextAppStatus ? { status: nextAppStatus } : {}),
        ...(typeof body.staffNotes === "string" ? { staffNotes: body.staffNotes.trim().slice(0, 1000) } : {}),
      })
      .where(eq(cmsJobApplications.id, body.applicationId))
      .returning({ id: cmsJobApplications.id });
    if (!appRow) return NextResponse.json({ ok: false, error: "That application no longer exists. Refresh the list." }, { status: 404 });
    await writeAuditLogStrict(ctx.user.id, "CAREERS_APP_UPDATED", "cms_job_applications", body.applicationId, { status: nextAppStatus });
    return NextResponse.json({ ok: true });
  }

  if (!body.leadId || !isUuid(body.leadId)) {
    return NextResponse.json({ ok: false, error: "Valid leadId required." }, { status: 400 });
  }

  if (body.status !== undefined && !ALLOWED_LEAD_STATUS.has(body.status)) {
    return NextResponse.json({ ok: false, error: "Unknown lead status." }, { status: 422 });
  }
  const nextStatus = body.status;
  let cleanFollowUp: Date | null | undefined = undefined;
  if (body.followUpAt === null || body.followUpAt === "") {
    cleanFollowUp = null;
  } else if (typeof body.followUpAt === "string") {
    const dt = new Date(body.followUpAt);
    if (Number.isNaN(dt.getTime())) {
      return NextResponse.json({ ok: false, error: "The follow-up date is not valid." }, { status: 422 });
    }
    cleanFollowUp = dt;
  }

  let nextRmSet: { assignedRmId: string | null } | null = null;
  if (body.assignedRmId === null || body.assignedRmId === "") {
    nextRmSet = { assignedRmId: null };
  } else if (typeof body.assignedRmId === "string" && isUuid(body.assignedRmId)) {
    const [rmUser] = await db
      .select({ id: users.id, role: users.role })
      .from(users)
      .where(eq(users.id, body.assignedRmId))
      .limit(1);
    if (!rmUser || (rmUser.role !== "SUPER_ADMIN" && rmUser.role !== "RM")) {
      return NextResponse.json({ ok: false, error: "Assignee must be RM or Super Admin." }, { status: 422 });
    }
    nextRmSet = { assignedRmId: rmUser.id };
  }

  const [leadRow] = await db
    .update(crmLeads)
    .set({
      ...(nextStatus ? { status: nextStatus } : {}),
      ...(typeof body.staffNotes === "string" ? { staffNotes: body.staffNotes.trim().slice(0, 1200) } : {}),
      ...(typeof body.priority === "boolean" ? { priority: body.priority } : {}),
      ...(cleanFollowUp !== undefined ? { followUpAt: cleanFollowUp } : {}),
      ...(nextRmSet ?? { assignedRmId: sql`coalesce(${crmLeads.assignedRmId}, ${ctx.user.id})` }),
    })
    .where(eq(crmLeads.id, body.leadId))
    .returning({ id: crmLeads.id });
  if (!leadRow) return NextResponse.json({ ok: false, error: "That lead no longer exists. Refresh the list." }, { status: 404 });

  await writeAuditLogStrict(ctx.user.id, "CRM_LEAD_UPDATED", "crm_leads", body.leadId, { status: nextStatus });
  return NextResponse.json({ ok: true });
}

async function handlePOST(req: Request) {
  if (!hasDatabase()) return NextResponse.json({ ok: false, error: "Unavailable" }, { status: 503 });
  const ctx = await getSessionContext(req);
  if (!ctx || !isBillingOrRmRole(ctx.user.role)) return NextResponse.json({ ok: false, error: "Forbidden" }, { status: 403 });

  const body = await readJsonBody<{ leadIds?: unknown; status?: string }>(req, 16 * 1024);
  const rawIds = Array.isArray(body?.leadIds) ? body.leadIds.filter((id): id is string => isUuid(id)).slice(0, 50) : [];
  if (rawIds.length === 0 || !body?.status || !ALLOWED_LEAD_STATUS.has(body.status)) {
    return NextResponse.json({ ok: false, error: "Select leads and a valid status." }, { status: 422 });
  }

  const db = getDb();
  const updated = await db.update(crmLeads).set({ status: body.status }).where(inArray(crmLeads.id, rawIds)).returning({ id: crmLeads.id });
  await writeAuditLogStrict(ctx.user.id, "CRM_LEADS_BULK_STATUS", "crm_leads", null, { count: updated.length, status: body.status });
  return NextResponse.json({ ok: true, updatedCount: updated.length });
}

async function handleDELETE(req: Request) {
  if (!hasDatabase()) return NextResponse.json({ ok: false, error: "Unavailable" }, { status: 503 });
  const ctx = await getSessionContext(req);
  if (!ctx || !isSuperAdmin(ctx.user.role)) {
    return NextResponse.json({ ok: false, error: "Only Super Admin may delete leads." }, { status: 403 });
  }
  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id || !isUuid(id)) return NextResponse.json({ ok: false, error: "Valid lead id required." }, { status: 400 });

  const db = getDb();
  const removed = await db.delete(crmLeads).where(eq(crmLeads.id, id)).returning({ id: crmLeads.id });
  if (!removed.length) return NextResponse.json({ ok: false, error: "That lead was already removed. Refresh the list." }, { status: 404 });
  await writeAuditLogStrict(ctx.user.id, "CRM_LEAD_DELETED", "crm_leads", id);
  return NextResponse.json({ ok: true });
}

export const GET = safeRoute(handleGET);
export const PATCH = safeRoute(handlePATCH);
export const POST = safeRoute(handlePOST);
export const DELETE = safeRoute(handleDELETE);
