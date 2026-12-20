import { NextResponse } from "next/server";
import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { eraseMemberAccount, profiles, safetyReports, sessions, users } from "@justshadi/db";
import { canActOnRole, getSessionContext, isStaffRole, isSuperAdmin, readJsonBody, writeAuditLogStrict } from "@/lib/auth";
import { getDb, hasDatabase } from "@/lib/db";
import { isUuid } from "@/lib/guards";
import { invalidateDirectoryCache } from "@/lib/profile-service";
import { safeRoute } from "@/lib/api-safe";

const json = (body: Record<string, unknown>, status = 200) => NextResponse.json(body, { status });

async function handleGET(req: Request) {
  if (!hasDatabase()) return NextResponse.json({ ok: false, reports: [], deletionRequests: [] });
  const ctx = await getSessionContext(req);
  if (!ctx || !isStaffRole(ctx.user.role)) return NextResponse.json({ ok: false, error: "Forbidden" }, { status: 403 });

  const db = getDb();
  const [reportsRaw, deletionRequests] = await Promise.all([
    db
      .select()
      .from(safetyReports)
      // Open reports first, so a busy week can never push an unhandled report out of the list.
      .orderBy(sql`(${safetyReports.status} = 'OPEN') DESC`, desc(safetyReports.createdAt))
      .limit(120),
    db
      .select({ id: users.id, memberCode: users.memberCode, updatedAt: users.updatedAt })
      .from(users)
      .where(eq(users.accountStatus, "DELETION_PENDING")),
  ]);

  const userIds = [
    ...new Set(
      reportsRaw.flatMap((r) => [r.reporterId, r.reportedUserId]).filter((v): v is string => Boolean(v))
    ),
  ];
  const userMap = new Map<string, { memberCode: string; name: string; status: string }>();
  if (userIds.length > 0) {
    const rows = await db
      .select({
        id: users.id,
        memberCode: users.memberCode,
        accountStatus: users.accountStatus,
        firstName: profiles.firstName,
        lastName: profiles.lastName,
      })
      .from(users)
      .leftJoin(profiles, eq(profiles.userId, users.id))
      .where(inArray(users.id, userIds));
    for (const u of rows) {
      userMap.set(u.id, {
        memberCode: u.memberCode,
        name: u.firstName ? `${u.firstName} ${u.lastName ?? ""}`.trim() : u.memberCode,
        status: u.accountStatus,
      });
    }
  }

  return NextResponse.json({
    ok: true,
    reports: reportsRaw.map((r) => {
      const rep = r.reporterId ? userMap.get(r.reporterId) : null;
      const target = userMap.get(r.reportedUserId);
      return {
        ...r,
        reporterLabel: rep ? `${rep.name} (${rep.memberCode})` : "Anonymous / Erased",
        reportedLabel: target ? `${target.name} (${target.memberCode})` : r.reportedUserId,
        reportedStatus: target?.status ?? "UNKNOWN",
      };
    }),
    deletionRequests,
  });
}

async function handlePOST(req: Request) {
  if (!hasDatabase()) return NextResponse.json({ ok: false, error: "Unavailable" }, { status: 503 });
  const ctx = await getSessionContext(req);
  if (!ctx || !isStaffRole(ctx.user.role)) return NextResponse.json({ ok: false, error: "Forbidden" }, { status: 403 });

  const body = await readJsonBody<{
    action?: "resolve_report" | "dismiss_report" | "suspend_user" | "purge_deleted_user";
    reportId?: string;
    targetUserId?: string;
  }>(req);
  if (!body) return NextResponse.json({ ok: false, error: "Invalid request payload." }, { status: 400 });
  const db = getDb();

  if ((body.action === "resolve_report" || body.action === "dismiss_report") && body.reportId && isUuid(body.reportId)) {
    const next = body.action === "resolve_report" ? "RESOLVED" : "DISMISSED";
    // Only an OPEN report can be closed: a second click (or a second moderator) must not overwrite who handled it.
    const [closed] = await db
      .update(safetyReports)
      .set({ status: next, resolvedById: ctx.user.id, resolvedAt: new Date() })
      .where(and(eq(safetyReports.id, body.reportId), eq(safetyReports.status, "OPEN")))
      .returning({ id: safetyReports.id });
    if (!closed) {
      const [exists] = await db.select({ id: safetyReports.id }).from(safetyReports).where(eq(safetyReports.id, body.reportId)).limit(1);
      return exists
        ? json({ ok: false, error: "This report has already been handled." }, 409)
        : json({ ok: false, error: "That report no longer exists. Refresh the list." }, 404);
    }
    await writeAuditLogStrict(ctx.user.id, next === "RESOLVED" ? "SAFETY_REPORT_RESOLVED" : "SAFETY_REPORT_DISMISSED", "safety_reports", body.reportId);
    return NextResponse.json({ ok: true });
  }

  if (body.action === "suspend_user" && body.targetUserId && isUuid(body.targetUserId)) {
    if (body.targetUserId === ctx.user.id) {
      return NextResponse.json({ ok: false, error: "Cannot suspend your own active session." }, { status: 400 });
    }
    const [target] = await db
      .select({ id: users.id, role: users.role, accountStatus: users.accountStatus })
      .from(users)
      .where(eq(users.id, body.targetUserId))
      .limit(1);
    if (!target) return json({ ok: false, error: "User not found." }, 404);
    // Suspending an account that is waiting for erasure would block the legally required deletion.
    if (target.accountStatus === "DELETION_PENDING") {
      return json({ ok: false, error: "This member has asked for deletion. Handle it from the erasure queue instead." }, 409);
    }
    if (!canActOnRole(ctx.user.role, target.role)) {
      return json({ ok: false, error: "You cannot take action on an account of equal or higher staff rank." }, 403);
    }

    const targetId = body.targetUserId;
    const reportId = body.reportId && isUuid(body.reportId) ? body.reportId : null;
    await db.transaction(async (tx) => {
      await tx.update(users).set({ accountStatus: "SUSPENDED", updatedAt: new Date() }).where(eq(users.id, targetId));
      await tx.update(profiles).set({ isPaused: true }).where(eq(profiles.userId, targetId));
      await tx.update(sessions).set({ revokedAt: new Date() }).where(eq(sessions.userId, targetId));
      if (reportId) {
        await tx
          .update(safetyReports)
          .set({ status: "SUSPENDED", resolvedById: ctx.user.id, resolvedAt: new Date() })
          .where(eq(safetyReports.id, reportId));
      }
    });
    invalidateDirectoryCache({ hiddenUserId: targetId });
    await writeAuditLogStrict(ctx.user.id, "ACCOUNT_SUSPENDED", "users", targetId, { reportId });
    return json({ ok: true });
  }

  if (body.action === "purge_deleted_user" && body.targetUserId && isUuid(body.targetUserId)) {
    if (!isSuperAdmin(ctx.user.role)) {
      return NextResponse.json({ ok: false, error: "Only Super Admin may execute hard DPDP erasure." }, { status: 403 });
    }
    const [target] = await db
      .select({ id: users.id, role: users.role, accountStatus: users.accountStatus })
      .from(users)
      .where(eq(users.id, body.targetUserId))
      .limit(1);
    if (!target) return json({ ok: false, error: "User not found." }, 404);
    if (target.accountStatus !== "DELETION_PENDING") {
      return json({ ok: false, error: "Only accounts with a pending deletion request can be purged." }, 409);
    }
    if (target.role !== "MEMBER" && target.role !== "PARENT_DELEGATE") {
      return json({ ok: false, error: "Staff accounts cannot be purged from here." }, 403);
    }

    const targetId = body.targetUserId;
    await writeAuditLogStrict(ctx.user.id, "DPDP_ERASURE_EXECUTED", "users", targetId, { memberRole: target.role });
    await eraseMemberAccount(db, targetId);
    await db.delete(users).where(eq(users.id, targetId));
    invalidateDirectoryCache({ hiddenUserId: targetId });
    return json({ ok: true });
  }

  return NextResponse.json({ ok: false, error: "Invalid safety action." }, { status: 400 });
}

export const GET = safeRoute(handleGET);
export const POST = safeRoute(handlePOST);
