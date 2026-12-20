import { NextResponse } from "next/server";
import { and, desc, eq, ilike, inArray, or } from "drizzle-orm";
import { consultationBookings, profiles, savedKundlis, users } from "@justshadi/db";
import { getSessionContext, isBillingOrRmRole, readJsonBody, writeAuditLogStrict } from "@/lib/auth";
import { getDb, hasDatabase } from "@/lib/db";
import { isUuid } from "@/lib/guards";
import { safeRoute } from "@/lib/api-safe";

function escapeLike(raw: string): string {
  return raw.replace(/[\\%_]/g, "\\$&");
}

async function handleGET(req: Request) {
  if (!hasDatabase()) return NextResponse.json({ ok: false, bookings: [], horoscopes: [] }, { status: 503 });
  const ctx = await getSessionContext(req);
  if (!ctx || !isBillingOrRmRole(ctx.user.role)) return NextResponse.json({ ok: false, error: "Forbidden" }, { status: 403 });

  const { searchParams } = new URL(req.url);
  const statusFilter = searchParams.get("status") ?? "ALL";
  const q = (searchParams.get("q") ?? "").trim().slice(0, 80);

  const db = getDb();
  const bookingFilters = [];
  if (statusFilter === "RESERVED" || statusFilter === "COMPLETED" || statusFilter === "CANCELLED") {
    bookingFilters.push(eq(consultationBookings.status, statusFilter));
  }
  if (q) {
    const p = `%${escapeLike(q)}%`;
    bookingFilters.push(
      or(ilike(consultationBookings.bookingRef, p), ilike(consultationBookings.name, p), ilike(consultationBookings.mobile, p))!
    );
  }

  const horoscopeFilter = q
    ? or(
        ilike(profiles.firstName, `%${escapeLike(q)}%`),
        ilike(profiles.lastName, `%${escapeLike(q)}%`),
        ilike(users.memberCode, `%${escapeLike(q)}%`),
        ilike(profiles.rashi, `%${escapeLike(q)}%`),
        ilike(profiles.nakshatra, `%${escapeLike(q)}%`)
      )
    : undefined;

  const [bookingsRaw, staffUsers, horoscopesRaw, savedCharts] = await Promise.all([
    db
      .select()
      .from(consultationBookings)
      .where(bookingFilters.length ? and(...bookingFilters) : undefined)
      .orderBy(desc(consultationBookings.slotDate), desc(consultationBookings.createdAt))
      .limit(100),
    db
      .select({ id: users.id, email: users.email, memberCode: users.memberCode, role: users.role })
      .from(users)
      .where(inArray(users.role, ["SUPER_ADMIN", "RM"])),
    db
      .select({
        userId: profiles.userId,
        memberCode: users.memberCode,
        firstName: profiles.firstName,
        lastName: profiles.lastName,
        gender: profiles.gender,
        dob: profiles.dob,
        birthTime: profiles.birthTime,
        birthPlace: profiles.birthPlace,
        rashi: profiles.rashi,
        nakshatra: profiles.nakshatra,
        charan: profiles.charan,
        manglikStatus: profiles.manglikStatus,
      })
      .from(profiles)
      .innerJoin(users, eq(profiles.userId, users.id))
      .where(horoscopeFilter)
      .orderBy(desc(profiles.updatedAt))
      .limit(40),
    db
      .select({
        id: savedKundlis.id,
        userId: savedKundlis.userId,
        label: savedKundlis.label,
        personPayload: savedKundlis.personPayload,
        computedSummary: savedKundlis.computedSummary,
        createdAt: savedKundlis.createdAt,
      })
      .from(savedKundlis)
      .orderBy(desc(savedKundlis.createdAt))
      .limit(40),
  ]);

  const staffMap = new Map(staffUsers.map((s) => [s.id, s.email ?? s.memberCode]));

  return NextResponse.json({
    ok: true,
    bookings: bookingsRaw.map((b) => ({
      ...b,
      assignedStaffLabel: b.assignedStaffId ? (staffMap.get(b.assignedStaffId) ?? "Staff") : null,
    })),
    staffList: staffUsers,
    horoscopes: horoscopesRaw,
    savedCharts,
  });
}

async function handlePATCH(req: Request) {
  if (!hasDatabase()) return NextResponse.json({ ok: false, error: "Unavailable" }, { status: 503 });
  const ctx = await getSessionContext(req);
  if (!ctx || !isBillingOrRmRole(ctx.user.role)) return NextResponse.json({ ok: false, error: "Forbidden" }, { status: 403 });

  const body = await readJsonBody<{
    bookingId?: string;
    status?: string;
    assignedStaffId?: string | null;
    staffNotes?: string;
  }>(req, 16 * 1024);
  if (!body?.bookingId || !isUuid(body.bookingId)) {
    return NextResponse.json({ ok: false, error: "Valid bookingId is required." }, { status: 400 });
  }

  const allowedStatus = new Set(["RESERVED", "COMPLETED", "CANCELLED"]);
  if (body.status !== undefined && !allowedStatus.has(body.status)) {
    return NextResponse.json({ ok: false, error: "Unknown booking status." }, { status: 422 });
  }
  const nextStatus = body.status;
  const db = getDb();

  let cleanStaffId: string | null | undefined = undefined;
  if (body.assignedStaffId === null || body.assignedStaffId === "") {
    cleanStaffId = null;
  } else if (typeof body.assignedStaffId === "string" && isUuid(body.assignedStaffId)) {
    const [st] = await db
      .select({ id: users.id, role: users.role })
      .from(users)
      .where(eq(users.id, body.assignedStaffId))
      .limit(1);
    if (!st || (st.role !== "SUPER_ADMIN" && st.role !== "RM")) {
      return NextResponse.json({ ok: false, error: "Assignee must be RM or Super Admin staff." }, { status: 422 });
    }
    cleanStaffId = st.id;
  }

  // Note: priorityStatus is NEVER editable here — it is settled solely by verified Razorpay checkout/webhook.
  const [updated] = await db
    .update(consultationBookings)
    .set({
      ...(nextStatus ? { status: nextStatus } : {}),
      ...(cleanStaffId !== undefined ? { assignedStaffId: cleanStaffId } : {}),
      ...(typeof body.staffNotes === "string" ? { staffNotes: body.staffNotes.trim().slice(0, 1200) } : {}),
    })
    .where(eq(consultationBookings.id, body.bookingId))
    .returning();

  if (!updated) return NextResponse.json({ ok: false, error: "Consultation booking not found." }, { status: 404 });

  await writeAuditLogStrict(ctx.user.id, "STUDIO_CONSULTATION_UPDATED", "consultation_bookings", body.bookingId, {
    status: nextStatus,
    bookingRef: updated.bookingRef,
  });

  return NextResponse.json({ ok: true, booking: updated });
}

export const GET = safeRoute(handleGET);
export const PATCH = safeRoute(handlePATCH);
