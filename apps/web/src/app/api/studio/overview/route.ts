import { NextResponse } from "next/server";
import { count, desc, eq } from "drizzle-orm";
import {
  auditLogs,
  cmsJobApplications,
  crmLeads,
  gstInvoices,
  platformSettings,
  profileMedia,
  profiles,
  safetyReports,
  users,
} from "@justshadi/db";
import { getSessionContext, isStaffRole } from "@/lib/auth";
import { getDb, hasDatabase } from "@/lib/db";

export async function GET(req: Request) {
  if (!hasDatabase()) return NextResponse.json({ ok: false, error: "Database unavailable." }, { status: 503 });
  const ctx = await getSessionContext(req);
  if (!ctx || !isStaffRole(ctx.user.role)) {
    return NextResponse.json({ ok: false, error: "Authorized Rohini Staff sign-in required." }, { status: 403 });
  }

  const db = getDb();
  const [settings] = await db.select().from(platformSettings).where(eq(platformSettings.id, 1)).limit(1);
  const [totalProfiles] = await db.select({ value: count() }).from(profiles);
  const [pendingMedia] = await db
    .select({ value: count() })
    .from(profileMedia)
    .where(eq(profileMedia.approvalStatus, "PENDING"));
  const [openReports] = await db
    .select({ value: count() })
    .from(safetyReports)
    .where(eq(safetyReports.status, "OPEN"));
  const [newLeads] = await db.select({ value: count() }).from(crmLeads).where(eq(crmLeads.status, "NEW"));
  const [invCount] = await db.select({ value: count() }).from(gstInvoices);
  const [jobApps] = await db.select({ value: count() }).from(cmsJobApplications);
  const [delQueue] = await db
    .select({ value: count() })
    .from(users)
    .where(eq(users.accountStatus, "DELETION_PENDING"));

  const logs = await db.select().from(auditLogs).orderBy(desc(auditLogs.createdAt)).limit(25);

  return NextResponse.json({
    ok: true,
    staffUser: { id: ctx.user.id, role: ctx.user.role, email: ctx.user.email },
    settings,
    kpis: {
      totalProfiles: Number(totalProfiles?.value ?? 0),
      pendingMedia: Number(pendingMedia?.value ?? 0),
      openReports: Number(openReports?.value ?? 0),
      newLeads: Number(newLeads?.value ?? 0),
      totalInvoices: Number(invCount?.value ?? 0),
      jobApplications: Number(jobApps?.value ?? 0),
      deletionQueue: Number(delQueue?.value ?? 0),
    },
    auditLogs: logs,
  });
}
