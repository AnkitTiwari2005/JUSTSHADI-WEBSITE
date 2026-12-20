import { NextResponse } from "next/server";
import { and, count, desc, eq, gt, ilike, inArray, or, sql, type SQL } from "drizzle-orm";
import { profileMedia, profiles, subscriptions, users } from "@justshadi/db";
import { computeAgeFromDob } from "@justshadi/shared";
import { getSessionContext, isStaffRole } from "@/lib/auth";
import { getDb, hasDatabase } from "@/lib/db";
import { safeRoute } from "@/lib/api-safe";

function escapeLike(raw: string): string {
  return raw.replace(/[\\%_]/g, "\\$&");
}

async function handleGET(req: Request) {
  if (!hasDatabase()) return NextResponse.json({ ok: false, members: [], total: 0 }, { status: 503 });
  const ctx = await getSessionContext(req);
  if (!ctx || !isStaffRole(ctx.user.role)) {
    return NextResponse.json({ ok: false, error: "Authorized Rohini Staff sign-in required." }, { status: 403 });
  }

  const { searchParams } = new URL(req.url);
  const q = (searchParams.get("q") ?? "").trim().slice(0, 80);
  const gender = searchParams.get("gender");
  const status = searchParams.get("status");
  const verified = searchParams.get("verified");
  const source = searchParams.get("source");
  const community = (searchParams.get("community") ?? "").trim().slice(0, 48);
  const sort = searchParams.get("sort") ?? "newest";
  const pageRaw = Number(searchParams.get("page") ?? 1);
  const limitRaw = Number(searchParams.get("limit") ?? 25);
  const limit = Number.isFinite(limitRaw) ? Math.max(5, Math.min(50, Math.round(limitRaw))) : 25;
  const page = Number.isFinite(pageRaw) ? Math.max(1, Math.round(pageRaw)) : 1;

  const filters: SQL[] = [inArray(users.role, ["MEMBER", "PARENT_DELEGATE"])];
  if (gender === "bride" || gender === "groom") filters.push(eq(profiles.gender, gender));
  if (status === "ACTIVE" || status === "PAUSED" || status === "SUSPENDED" || status === "DELETION_PENDING") {
    filters.push(eq(users.accountStatus, status));
  }
  if (verified === "blue_shield") filters.push(eq(profiles.blueShieldVerified, true));
  else if (verified === "office") filters.push(eq(profiles.officeBiodataVerified, true));
  else if (verified === "unverified") filters.push(eq(profiles.blueShieldVerified, false));

  if (source === "office") filters.push(eq(users.officeCreated, true));
  else if (source === "self") filters.push(eq(users.officeCreated, false));

  if (community) filters.push(eq(profiles.communitySlug, community.toLowerCase()));

  if (q) {
    const pattern = `%${escapeLike(q)}%`;
    filters.push(
      or(
        ilike(users.memberCode, pattern),
        ilike(users.phoneE164, pattern),
        ilike(users.email, pattern),
        ilike(profiles.firstName, pattern),
        ilike(profiles.lastName, pattern),
        ilike(profiles.citySlug, pattern),
        ilike(profiles.ownGotra, pattern),
        ilike(profiles.occupationTitle, pattern)
      )!
    );
  }

  const whereClause = and(...filters);
  const db = getDb();

  const orderBy =
    sort === "completion"
      ? [desc(profiles.profileCompletionPct), desc(profiles.createdAt)]
      : sort === "login"
        ? [sql`${users.lastLoginAt} DESC NULLS LAST`, desc(profiles.createdAt)]
        : [desc(profiles.createdAt)];

  const [[totalRow], rows] = await Promise.all([
    db
      .select({ value: count() })
      .from(profiles)
      .innerJoin(users, eq(profiles.userId, users.id))
      .where(whereClause),
    db
      .select({
        userId: users.id,
        memberCode: users.memberCode,
        phoneE164: users.phoneE164,
        email: users.email,
        accountStatus: users.accountStatus,
        officeCreated: users.officeCreated,
        phoneVerifiedAt: users.phoneVerifiedAt,
        lastLoginAt: users.lastLoginAt,
        createdAt: users.createdAt,
        firstName: profiles.firstName,
        lastName: profiles.lastName,
        gender: profiles.gender,
        dob: profiles.dob,
        religion: profiles.religion,
        communitySlug: profiles.communitySlug,
        ownGotra: profiles.ownGotra,
        citySlug: profiles.citySlug,
        occupationTitle: profiles.occupationTitle,
        educationDetail: profiles.educationDetail,
        blueShieldVerified: profiles.blueShieldVerified,
        officeBiodataVerified: profiles.officeBiodataVerified,
        isElite: profiles.isElite,
        isPaused: profiles.isPaused,
        profileCompletionPct: profiles.profileCompletionPct,
      })
      .from(profiles)
      .innerJoin(users, eq(profiles.userId, users.id))
      .where(whereClause)
      .orderBy(...orderBy)
      .limit(limit)
      .offset((page - 1) * limit),
  ]);

  const ids = rows.map((r) => r.userId);
  const photoMap = new Map<string, { primaryUrl: string | null; photoCount: number }>();
  const tierMap = new Map<string, string>();

  if (ids.length > 0) {
    const [mediaRows, subRows] = await Promise.all([
      db
        .select({
          id: profileMedia.id,
          userId: profileMedia.userId,
          storageKeyWatermarked: profileMedia.storageKeyWatermarked,
          isPrimary: profileMedia.isPrimary,
        })
        .from(profileMedia)
        .where(and(inArray(profileMedia.userId, ids), eq(profileMedia.mediaType, "PHOTO"))),
      db
        .select({ userId: subscriptions.userId, planCode: subscriptions.planCode })
        .from(subscriptions)
        .where(and(inArray(subscriptions.userId, ids), eq(subscriptions.status, "ACTIVE"), gt(subscriptions.endsAt, new Date()))),
    ]);

    for (const m of mediaRows) {
      const cur = photoMap.get(m.userId) ?? { primaryUrl: null, photoCount: 0 };
      cur.photoCount += 1;
      const url = m.storageKeyWatermarked?.startsWith("/images/") ? m.storageKeyWatermarked : `/api/media/${m.id}`;
      if (m.isPrimary || !cur.primaryUrl) cur.primaryUrl = url;
      photoMap.set(m.userId, cur);
    }
    for (const s of subRows) {
      if (!tierMap.has(s.userId) || s.planCode !== "FREE") tierMap.set(s.userId, s.planCode);
    }
  }

  const total = Number(totalRow?.value ?? 0);
  return NextResponse.json({
    ok: true,
    page,
    limit,
    total,
    totalPages: Math.max(1, Math.ceil(total / limit)),
    members: rows.map((r) => {
      const ph = photoMap.get(r.userId);
      return {
        ...r,
        age: computeAgeFromDob(r.dob),
        primaryPhotoUrl: ph?.primaryUrl ?? "/images/no-portrait.svg",
        photoCount: ph?.photoCount ?? 0,
        activePlanCode: tierMap.get(r.userId) ?? "FREE",
      };
    }),
  });
}

export const GET = safeRoute(handleGET);
