import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { mediaBlobs, profileMedia, profiles, safetyReports, sessions, users } from "@justshadi/db";
import { getSessionContext, isStaffRole, isSuperAdmin, readJsonBody, writeAuditLog } from "@/lib/auth";
import { getDb, hasDatabase } from "@/lib/db";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(req: Request) {
  if (!hasDatabase()) return NextResponse.json({ ok: false, reports: [], deletionRequests: [] });
  const ctx = await getSessionContext(req);
  if (!ctx || !isStaffRole(ctx.user.role)) return NextResponse.json({ ok: false, error: "Forbidden" }, { status: 403 });

  const db = getDb();
  const reports = await db.select().from(safetyReports).orderBy(desc(safetyReports.createdAt)).limit(50);
  const deletionRequests = await db
    .select({ id: users.id, memberCode: users.memberCode, updatedAt: users.updatedAt })
    .from(users)
    .where(eq(users.accountStatus, "DELETION_PENDING"));

  return NextResponse.json({ ok: true, reports, deletionRequests });
}

export async function POST(req: Request) {
  if (!hasDatabase()) return NextResponse.json({ ok: false, error: "Unavailable" }, { status: 503 });
  const ctx = await getSessionContext(req);
  if (!ctx || !isStaffRole(ctx.user.role)) return NextResponse.json({ ok: false, error: "Forbidden" }, { status: 403 });

  const body = await readJsonBody<{
    action?: "resolve_report" | "suspend_user" | "purge_deleted_user";
    reportId?: string;
    targetUserId?: string;
  }>(req);
  if (!body) return NextResponse.json({ ok: false, error: "Invalid request payload." }, { status: 400 });
  const db = getDb();

  if (body.action === "resolve_report" && body.reportId && UUID_RE.test(body.reportId)) {
    await db
      .update(safetyReports)
      .set({ status: "RESOLVED", resolvedById: ctx.user.id, resolvedAt: new Date() })
      .where(eq(safetyReports.id, body.reportId));
    await writeAuditLog(ctx.user.id, "SAFETY_REPORT_RESOLVED", "safety_reports", body.reportId);
    return NextResponse.json({ ok: true });
  }

  if (body.action === "suspend_user" && body.targetUserId && UUID_RE.test(body.targetUserId)) {
    if (body.targetUserId === ctx.user.id) {
      return NextResponse.json({ ok: false, error: "Cannot suspend your own active session." }, { status: 400 });
    }
    const [target] = await db.select({ id: users.id }).from(users).where(eq(users.id, body.targetUserId)).limit(1);
    if (!target) return NextResponse.json({ ok: false, error: "User not found." }, { status: 404 });

    await db
      .update(users)
      .set({ accountStatus: "SUSPENDED", updatedAt: new Date() })
      .where(eq(users.id, body.targetUserId));
    await db.update(profiles).set({ isPaused: true }).where(eq(profiles.userId, body.targetUserId));
    await db.update(sessions).set({ revokedAt: new Date() }).where(eq(sessions.userId, body.targetUserId));
    if (body.reportId && UUID_RE.test(body.reportId)) {
      await db
        .update(safetyReports)
        .set({ status: "SUSPENDED", resolvedById: ctx.user.id, resolvedAt: new Date() })
        .where(eq(safetyReports.id, body.reportId));
    }
    await writeAuditLog(ctx.user.id, "ACCOUNT_SUSPENDED", "users", body.targetUserId);
    return NextResponse.json({ ok: true });
  }

  if (body.action === "purge_deleted_user" && body.targetUserId && UUID_RE.test(body.targetUserId)) {
    if (!isSuperAdmin(ctx.user.role)) {
      return NextResponse.json({ ok: false, error: "Only Super Admin may execute hard DPDP erasure." }, { status: 403 });
    }
    const [target] = await db.select({ id: users.id }).from(users).where(eq(users.id, body.targetUserId)).limit(1);
    if (!target) return NextResponse.json({ ok: false, error: "User not found." }, { status: 404 });

    const mediaRows = await db.select().from(profileMedia).where(eq(profileMedia.userId, body.targetUserId));
    for (const m of mediaRows) {
      await db.delete(mediaBlobs).where(eq(mediaBlobs.mediaKey, m.storageKeyOriginal));
      if (m.storageKeyWatermarked && m.storageKeyWatermarked !== m.storageKeyOriginal) {
        await db.delete(mediaBlobs).where(eq(mediaBlobs.mediaKey, m.storageKeyWatermarked));
      }
    }
    await db.delete(users).where(eq(users.id, body.targetUserId));
    await writeAuditLog(ctx.user.id, "DPDP_ERASURE_EXECUTED", "users", body.targetUserId);
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ ok: false, error: "Invalid safety action." }, { status: 400 });
}
