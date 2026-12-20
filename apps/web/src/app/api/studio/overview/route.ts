import { NextResponse } from "next/server";
import { count, desc, eq, gte, inArray, sql } from "drizzle-orm";
import {
  auditLogs,
  cmsJobApplications,
  consultationBookings,
  crmLeads,
  gstInvoices,
  platformSettings,
  profileMedia,
  profiles,
  safetyReports,
  subscriptions,
  users,
} from "@justshadi/db";
import { getSessionContext, isStaffRole } from "@/lib/auth";
import { getDb, hasDatabase } from "@/lib/db";
import { safeRoute } from "@/lib/api-safe";

async function handleGET(req: Request) {
  if (!hasDatabase()) return NextResponse.json({ ok: false, error: "Database unavailable." }, { status: 503 });
  const ctx = await getSessionContext(req);
  if (!ctx || !isStaffRole(ctx.user.role)) {
    return NextResponse.json({ ok: false, error: "Authorized Rohini Staff sign-in required." }, { status: 403 });
  }

  const db = getDb();
  const since30 = new Date(Date.now() - 29 * 24 * 60 * 60 * 1000);
  const since7 = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

  const [
    [settings],
    [totalProfiles],
    [blueShieldCount],
    [pendingMedia],
    [openReports],
    [newLeads],
    [invCount],
    [jobApps],
    [delQueue],
    [upcomingConsults],
    [activePaidSubs],
    [newMembers7d],
    logsRaw,
    memberSeriesRows,
    leadSeriesRows,
    bookingSeriesRows,
  ] = await Promise.all([
    db.select().from(platformSettings).where(eq(platformSettings.id, 1)).limit(1),
    db.select({ value: count() }).from(profiles),
    db.select({ value: count() }).from(profiles).where(eq(profiles.blueShieldVerified, true)),
    db.select({ value: count() }).from(profileMedia).where(eq(profileMedia.approvalStatus, "PENDING")),
    db.select({ value: count() }).from(safetyReports).where(eq(safetyReports.status, "OPEN")),
    db.select({ value: count() }).from(crmLeads).where(eq(crmLeads.status, "NEW")),
    db.select({ value: count(), sum: sql<number>`coalesce(sum(${gstInvoices.totalInr}), 0)` }).from(gstInvoices),
    db.select({ value: count() }).from(cmsJobApplications),
    db.select({ value: count() }).from(users).where(eq(users.accountStatus, "DELETION_PENDING")),
    db.select({ value: count() }).from(consultationBookings).where(eq(consultationBookings.status, "RESERVED")),
    db
      .select({ value: count() })
      .from(subscriptions)
      .where(sql`${subscriptions.status} = 'ACTIVE' AND ${subscriptions.planCode} <> 'FREE' AND ${subscriptions.endsAt} > now()`),
    db.select({ value: count() }).from(profiles).where(gte(profiles.createdAt, since7)),
    db.select().from(auditLogs).orderBy(desc(auditLogs.createdAt)).limit(40),
    db
      .select({
        day: sql<string>`to_char(${profiles.createdAt} AT TIME ZONE 'Asia/Kolkata', 'YYYY-MM-DD')`,
        n: count(),
      })
      .from(profiles)
      .where(gte(profiles.createdAt, since30))
      .groupBy(sql`to_char(${profiles.createdAt} AT TIME ZONE 'Asia/Kolkata', 'YYYY-MM-DD')`),
    db
      .select({
        day: sql<string>`to_char(${crmLeads.createdAt} AT TIME ZONE 'Asia/Kolkata', 'YYYY-MM-DD')`,
        n: count(),
      })
      .from(crmLeads)
      .where(gte(crmLeads.createdAt, since30))
      .groupBy(sql`to_char(${crmLeads.createdAt} AT TIME ZONE 'Asia/Kolkata', 'YYYY-MM-DD')`),
    db
      .select({
        day: sql<string>`to_char(${consultationBookings.createdAt} AT TIME ZONE 'Asia/Kolkata', 'YYYY-MM-DD')`,
        n: count(),
      })
      .from(consultationBookings)
      .where(gte(consultationBookings.createdAt, since30))
      .groupBy(sql`to_char(${consultationBookings.createdAt} AT TIME ZONE 'Asia/Kolkata', 'YYYY-MM-DD')`),
  ]);

  const actorIds = [...new Set(logsRaw.map((l) => l.actorUserId).filter((v): v is string => Boolean(v)))];
  const actorMap = new Map<string, string>();
  if (actorIds.length > 0) {
    const actors = await db
      .select({ id: users.id, email: users.email, memberCode: users.memberCode, role: users.role })
      .from(users)
      .where(inArray(users.id, actorIds));
    for (const a of actors) {
      actorMap.set(a.id, a.email ?? `${a.memberCode} (${a.role})`);
    }
  }

  const mMap = new Map(memberSeriesRows.map((r) => [r.day, Number(r.n ?? 0)]));
  const lMap = new Map(leadSeriesRows.map((r) => [r.day, Number(r.n ?? 0)]));
  const bMap = new Map(bookingSeriesRows.map((r) => [r.day, Number(r.n ?? 0)]));
  const series: { d: string; members: number; leads: number; bookings: number }[] = [];
  for (let i = 29; i >= 0; i--) {
    const istDate = new Date(Date.now() + 5.5 * 60 * 60 * 1000 - i * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    series.push({
      d: istDate,
      members: mMap.get(istDate) ?? 0,
      leads: lMap.get(istDate) ?? 0,
      bookings: bMap.get(istDate) ?? 0,
    });
  }

  return NextResponse.json({
    ok: true,
    staffUser: { id: ctx.user.id, role: ctx.user.role, email: ctx.user.email, memberCode: ctx.user.memberCode },
    settings,
    kpis: {
      totalProfiles: Number(totalProfiles?.value ?? 0),
      blueShieldCount: Number(blueShieldCount?.value ?? 0),
      pendingMedia: Number(pendingMedia?.value ?? 0),
      openReports: Number(openReports?.value ?? 0),
      newLeads: Number(newLeads?.value ?? 0),
      totalInvoices: Number(invCount?.value ?? 0),
      totalGstRevenueInr: Number(invCount?.sum ?? 0),
      jobApplications: Number(jobApps?.value ?? 0),
      deletionQueue: Number(delQueue?.value ?? 0),
      upcomingConsults: Number(upcomingConsults?.value ?? 0),
      activePaidSubs: Number(activePaidSubs?.value ?? 0),
      newMembers7d: Number(newMembers7d?.value ?? 0),
    },
    series,
    // Audit details (target ids, free-text metadata, e-mail addresses) are for Super Admins only.
    auditLogs: logsRaw.map((l) => ({
      ...l,
      ...(ctx.user.role === "SUPER_ADMIN" ? {} : { metadata: null, targetId: null }),
      actorLabel: l.actorUserId ? (actorMap.get(l.actorUserId) ?? "Staff/Member") : "System",
    })),
  });
}

export const GET = safeRoute(handleGET);
