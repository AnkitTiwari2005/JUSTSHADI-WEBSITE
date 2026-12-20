import { NextResponse } from "next/server";
import { and, desc, eq, gt, inArray } from "drizzle-orm";
import {
  generateRandomHex,
  memberNotes,
  partnerPreferences,
  profileMedia,
  profiles,
  savedKundlis,
  sessions,
  sha256Hex,
  subscriptions,
  users,
} from "@justshadi/db";
import { COMMUNITY_CANONICAL_MAP } from "@justshadi/shared";
import {
  canActOnRole,
  getSessionContext,
  isBillingOrRmRole,
  isStaffRole,
  readJsonBody,
  writeAuditLogStrict,
} from "@/lib/auth";
import { getDb, hasDatabase } from "@/lib/db";
import { isUuid } from "@/lib/guards";
import { MAX_MEDIA_FILE_BYTES, MAX_MEDIA_REQUEST_BYTES, storeMemberMedia, type AllowedMediaVisibility } from "@/lib/media-storage";
import { invalidateDirectoryCache } from "@/lib/profile-service";

const NO_STORE = { "Cache-Control": "no-store" } as const;

export async function GET(req: Request, context: { params: Promise<{ id: string }> }) {
  if (!hasDatabase()) return NextResponse.json({ ok: false, error: "Database unavailable." }, { status: 503 });
  const ctx = await getSessionContext(req);
  if (!ctx || !isStaffRole(ctx.user.role)) return NextResponse.json({ ok: false, error: "Forbidden" }, { status: 403 });

  const { id } = await context.params;
  if (!isUuid(id)) return NextResponse.json({ ok: false, error: "Invalid member id." }, { status: 400 });

  const db = getDb();
  const [userRow] = await db
    .select({
      id: users.id,
      memberCode: users.memberCode,
      phoneE164: users.phoneE164,
      email: users.email,
      role: users.role,
      accountStatus: users.accountStatus,
      officeCreated: users.officeCreated,
      phoneVerifiedAt: users.phoneVerifiedAt,
      activationExpiresAt: users.activationExpiresAt,
      lastLoginAt: users.lastLoginAt,
      createdAt: users.createdAt,
    })
    .from(users)
    .where(eq(users.id, id))
    .limit(1);

  if (!userRow || (userRow.role !== "MEMBER" && userRow.role !== "PARENT_DELEGATE")) {
    return NextResponse.json({ ok: false, error: "Member not found." }, { status: 404 });
  }

  const canSeeIds = isBillingOrRmRole(ctx.user.role);
  const [[profile], [prefs], mediaRows, subs, kundlis, notes] = await Promise.all([
    db.select().from(profiles).where(eq(profiles.userId, id)).limit(1),
    db.select().from(partnerPreferences).where(eq(partnerPreferences.userId, id)).limit(1),
    db.select().from(profileMedia).where(eq(profileMedia.userId, id)).orderBy(desc(profileMedia.isPrimary), desc(profileMedia.createdAt)),
    db
      .select()
      .from(subscriptions)
      .where(and(eq(subscriptions.userId, id), eq(subscriptions.status, "ACTIVE"), gt(subscriptions.endsAt, new Date())))
      .orderBy(desc(subscriptions.endsAt))
      .limit(3),
    db.select().from(savedKundlis).where(eq(savedKundlis.userId, id)).orderBy(desc(savedKundlis.createdAt)).limit(15),
    db.select().from(memberNotes).where(eq(memberNotes.userId, id)).orderBy(desc(memberNotes.createdAt)).limit(50),
  ]);

  const authorIds = [...new Set(notes.map((n) => n.authorUserId).filter((v): v is string => Boolean(v)))];
  const authorMap = new Map<string, string>();
  if (authorIds.length > 0) {
    const authors = await db
      .select({ id: users.id, email: users.email, memberCode: users.memberCode })
      .from(users)
      .where(inArray(users.id, authorIds));
    for (const a of authors) authorMap.set(a.id, a.email ?? a.memberCode);
  }

  return NextResponse.json(
    {
      ok: true,
      user: userRow,
      profile: profile ?? null,
      preferences: prefs ?? null,
      media: mediaRows
        .filter((m) => canSeeIds || m.mediaType !== "GOVT_ID")
        .map((m) => ({
          id: m.id,
          mediaType: m.mediaType,
          isPrimary: m.isPrimary,
          visibility: m.visibility,
          approvalStatus: m.approvalStatus,
          createdAt: m.createdAt,
          previewUrl: m.storageKeyWatermarked?.startsWith("/images/") ? m.storageKeyWatermarked : `/api/media/${m.id}`,
        })),
      subscriptions: subs,
      savedKundlis: kundlis,
      notes: notes.map((n) => ({
        ...n,
        authorLabel: n.authorUserId ? (authorMap.get(n.authorUserId) ?? "Staff") : "System",
      })),
    },
    { headers: NO_STORE }
  );
}

export async function PATCH(req: Request, context: { params: Promise<{ id: string }> }) {
  if (!hasDatabase()) return NextResponse.json({ ok: false, error: "Database unavailable." }, { status: 503 });
  const ctx = await getSessionContext(req);
  if (!ctx || !isStaffRole(ctx.user.role)) return NextResponse.json({ ok: false, error: "Forbidden" }, { status: 403 });

  const { id } = await context.params;
  if (!isUuid(id)) return NextResponse.json({ ok: false, error: "Invalid member id." }, { status: 400 });

  const body = await readJsonBody<Record<string, unknown>>(req, 64 * 1024);
  if (!body) return NextResponse.json({ ok: false, error: "Invalid request payload." }, { status: 400 });

  const db = getDb();
  const [target] = await db.select().from(users).where(eq(users.id, id)).limit(1);
  if (!target || (target.role !== "MEMBER" && target.role !== "PARENT_DELEGATE")) {
    return NextResponse.json({ ok: false, error: "Only member accounts can be edited here." }, { status: 403 });
  }

  const strOpt = (key: string, max = 120) =>
    typeof body[key] === "string" ? String(body[key]).trim().slice(0, max) : undefined;
  const numOpt = (key: string, min: number, max: number) => {
    if (body[key] === undefined || body[key] === null || body[key] === "") return undefined;
    const n = Number(body[key]);
    return Number.isFinite(n) && n >= min && n <= max ? Math.round(n) : undefined;
  };

  const nextStatus = body.accountStatus;
  if (nextStatus === "ACTIVE" || nextStatus === "PAUSED" || nextStatus === "SUSPENDED") {
    if (!canActOnRole(ctx.user.role, target.accountStatus === "DELETION_PENDING" ? "SUPER_ADMIN" : target.role)) {
      return NextResponse.json({ ok: false, error: "Insufficient role rank to change account status." }, { status: 403 });
    }
    if (target.accountStatus === "DELETION_PENDING") {
      return NextResponse.json({ ok: false, error: "Account is awaiting DPDP erasure and cannot be restored." }, { status: 409 });
    }
    await db.transaction(async (tx) => {
      await tx.update(users).set({ accountStatus: nextStatus, updatedAt: new Date() }).where(eq(users.id, id));
      await tx.update(profiles).set({ isPaused: nextStatus !== "ACTIVE", updatedAt: new Date() }).where(eq(profiles.userId, id));
      if (nextStatus === "SUSPENDED") {
        await tx.update(sessions).set({ revokedAt: new Date() }).where(eq(sessions.userId, id));
      }
    });
  }

  const rawComm = strOpt("communitySlug", 60);
  const cleanComm = rawComm
    ? COMMUNITY_CANONICAL_MAP[rawComm.toLowerCase()] ?? rawComm.toLowerCase().replace(/[^a-z0-9-]+/g, "-")
    : undefined;
  const rawCity = strOpt("citySlug", 60);
  const cleanCity = rawCity ? rawCity.toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^-|-$/g, "") : undefined;

  const updates: Record<string, unknown> = { updatedAt: new Date() };
  const firstName = strOpt("firstName", 60);
  const lastName = strOpt("lastName", 60);
  const subCaste = strOpt("subCaste", 60);
  const ownGotra = strOpt("ownGotra", 60);
  const maternalGotra = strOpt("maternalGotra", 60);
  const grandmotherGotra = strOpt("grandmotherGotra", 60);
  const educationDetail = strOpt("educationDetail", 140);
  const college = strOpt("college", 120);
  const occupationTitle = strOpt("occupationTitle", 120);
  const employerName = strOpt("employerName", 120);
  const incomeBracketPersonal = strOpt("incomeBracketPersonal", 48);
  const diet = strOpt("diet", 32);
  const manglikStatus = strOpt("manglikStatus", 24);
  const maritalStatus = strOpt("maritalStatus", 32);
  const rashi = strOpt("rashi", 40);
  const nakshatra = strOpt("nakshatra", 40);
  const fatherOccupation = strOpt("fatherOccupation", 100);
  const motherOccupation = strOpt("motherOccupation", 100);
  const siblingsSummary = strOpt("siblingsSummary", 180);
  const bioShort = strOpt("bioShort", 1200);
  const heightCm = numOpt("heightCm", 120, 225);
  const weightKg = numOpt("weightKg", 35, 160);

  if (firstName) updates.firstName = firstName;
  if (lastName) updates.lastName = lastName;
  if (cleanComm) updates.communitySlug = cleanComm;
  if (cleanCity) updates.citySlug = cleanCity;
  if (subCaste !== undefined) updates.subCaste = subCaste || null;
  if (ownGotra !== undefined) updates.ownGotra = ownGotra || null;
  if (maternalGotra !== undefined) updates.maternalGotra = maternalGotra || null;
  if (grandmotherGotra !== undefined) updates.grandmotherGotra = grandmotherGotra || null;
  if (heightCm !== undefined) updates.heightCm = heightCm;
  if (weightKg !== undefined) updates.weightKg = weightKg;
  if (educationDetail !== undefined) updates.educationDetail = educationDetail || null;
  if (college !== undefined) updates.college = college || null;
  if (occupationTitle !== undefined) updates.occupationTitle = occupationTitle || null;
  if (employerName !== undefined) updates.employerName = employerName || null;
  if (incomeBracketPersonal !== undefined) updates.incomeBracketPersonal = incomeBracketPersonal || null;
  if (diet !== undefined) updates.diet = diet || null;
  if (manglikStatus !== undefined) updates.manglikStatus = manglikStatus || "dont_know";
  if (maritalStatus !== undefined) updates.maritalStatus = maritalStatus || "never_married";
  if (rashi !== undefined) updates.rashi = rashi || null;
  if (nakshatra !== undefined) updates.nakshatra = nakshatra || null;
  if (fatherOccupation !== undefined) updates.fatherOccupation = fatherOccupation || null;
  if (motherOccupation !== undefined) updates.motherOccupation = motherOccupation || null;
  if (siblingsSummary !== undefined) updates.siblingsSummary = siblingsSummary || null;
  if (bioShort !== undefined) updates.bioShort = bioShort || null;

  if (typeof body.isElite === "boolean" && isBillingOrRmRole(ctx.user.role)) updates.isElite = body.isElite;
  if (typeof body.officeBiodataVerified === "boolean" && isBillingOrRmRole(ctx.user.role)) {
    updates.officeBiodataVerified = body.officeBiodataVerified;
  }
  if (typeof body.blueShieldVerified === "boolean") {
    if (!isBillingOrRmRole(ctx.user.role)) {
      return NextResponse.json({ ok: false, error: "Only RM or Super Admin can toggle Blue-Shield status." }, { status: 403 });
    }
    updates.blueShieldVerified = body.blueShieldVerified;
  }
  if (typeof body.isPaused === "boolean") updates.isPaused = body.isPaused;

  if (Object.keys(updates).length > 1) {
    await db.update(profiles).set(updates).where(eq(profiles.userId, id));
  }

  invalidateDirectoryCache();
  await writeAuditLogStrict(ctx.user.id, "STUDIO_MEMBER_UPDATED", "profiles", id, {
    fields: Object.keys(updates).filter((k) => k !== "updatedAt"),
    accountStatus: nextStatus ?? undefined,
  });

  return NextResponse.json({ ok: true });
}

export async function POST(req: Request, context: { params: Promise<{ id: string }> }) {
  if (!hasDatabase()) return NextResponse.json({ ok: false, error: "Database unavailable." }, { status: 503 });
  const ctx = await getSessionContext(req);
  if (!ctx || !isStaffRole(ctx.user.role)) return NextResponse.json({ ok: false, error: "Forbidden" }, { status: 403 });

  const { id } = await context.params;
  if (!isUuid(id)) return NextResponse.json({ ok: false, error: "Invalid member id." }, { status: 400 });

  const db = getDb();
  const [target] = await db.select().from(users).where(eq(users.id, id)).limit(1);
  if (!target || (target.role !== "MEMBER" && target.role !== "PARENT_DELEGATE")) {
    return NextResponse.json({ ok: false, error: "Member account not found." }, { status: 404 });
  }

  const contentType = req.headers.get("content-type") ?? "";
  if (contentType.includes("multipart/form-data")) {
    if (!isBillingOrRmRole(ctx.user.role)) {
      return NextResponse.json({ ok: false, error: "Only RM or Super Admin may upload member portraits." }, { status: 403 });
    }
    const form = await req.formData();
    const file = form.get("file");
    if (!(file instanceof File)) return NextResponse.json({ ok: false, error: "Portrait file is required." }, { status: 400 });
    if (file.size > MAX_MEDIA_FILE_BYTES) {
      return NextResponse.json({ ok: false, error: "Maximum file size is 3.5 MB." }, { status: 413 });
    }
    const rawVis = String(form.get("visibility") ?? "");
    const visibility: AllowedMediaVisibility | undefined =
      rawVis === "ALL_SIGNED_IN" || rawVis === "ACCEPTED_ONLY" || rawVis === "ON_REQUEST" ? rawVis : undefined;
    const rawBuf = Buffer.from(await file.arrayBuffer());
    const stored = await storeMemberMedia(db, {
      targetUserId: id,
      mediaType: "PHOTO",
      declaredMime: (file.type || "image/jpeg").toLowerCase(),
      rawBuf,
      visibility,
      setPrimary: form.get("setPrimary") !== "false",
    });
    if (!stored.ok) return NextResponse.json({ ok: false, error: stored.error }, { status: stored.status });
    await writeAuditLogStrict(ctx.user.id, "STUDIO_MEMBER_PHOTO_UPLOADED", "profile_media", stored.mediaId, { targetUserId: id });
    return NextResponse.json({ ok: true, mediaId: stored.mediaId, url: stored.url }, { headers: NO_STORE });
  }

  const body = await readJsonBody<{
    action?: "reissue_activation" | "add_note" | "set_primary_photo" | "set_photo_visibility" | "upload_member_photo";
    note?: string;
    category?: string;
    mediaId?: string;
    visibility?: AllowedMediaVisibility;
    mimeType?: string;
    dataBase64?: string;
    setPrimary?: boolean;
  }>(req, MAX_MEDIA_REQUEST_BYTES);
  if (!body) return NextResponse.json({ ok: false, error: "Invalid request payload." }, { status: 400 });

  if (body.action === "reissue_activation") {
    if (!isBillingOrRmRole(ctx.user.role)) {
      return NextResponse.json({ ok: false, error: "Only RM or Super Admin may generate activation links." }, { status: 403 });
    }
    if (target.accountStatus === "SUSPENDED" || target.accountStatus === "DELETION_PENDING") {
      return NextResponse.json({ ok: false, error: "Cannot issue activation link for suspended or deleting account." }, { status: 409 });
    }
    const baseUrl = process.env.NEXT_PUBLIC_SITE_URL ?? (process.env.NODE_ENV === "production" ? "" : "http://localhost:3000");
    if (!baseUrl) {
      return NextResponse.json({ ok: false, error: "NEXT_PUBLIC_SITE_URL is not configured." }, { status: 503 });
    }
    const rawToken = generateRandomHex(24);
    const tokenHash = sha256Hex(rawToken);
    const expiresAt = new Date(Date.now() + 48 * 60 * 60 * 1000);
    await db
      .update(users)
      .set({ activationTokenHash: tokenHash, activationExpiresAt: expiresAt, updatedAt: new Date() })
      .where(eq(users.id, id));
    await writeAuditLogStrict(ctx.user.id, "STUDIO_ACTIVATION_LINK_ISSUED", "users", id, { memberCode: target.memberCode });
    return NextResponse.json(
      { ok: true, activationUrl: `${baseUrl}/activate/${rawToken}`, expiresAt: expiresAt.toISOString() },
      { headers: NO_STORE }
    );
  }

  if (body.action === "add_note") {
    const cleanNote = String(body.note ?? "").trim().slice(0, 1500);
    if (cleanNote.length < 2) return NextResponse.json({ ok: false, error: "Enter a short staff note." }, { status: 422 });
    const allowedCats = new Set(["GENERAL", "VERIFICATION", "MATCHMAKING", "SAFETY"]);
    const category = typeof body.category === "string" && allowedCats.has(body.category) ? body.category : "GENERAL";
    const [created] = await db
      .insert(memberNotes)
      .values({ userId: id, authorUserId: ctx.user.id, category, note: cleanNote })
      .returning();
    await writeAuditLogStrict(ctx.user.id, "STUDIO_MEMBER_NOTE_ADDED", "member_notes", created?.id ?? null, { targetUserId: id, category });
    return NextResponse.json({ ok: true, note: created });
  }

  if (body.action === "set_primary_photo" && body.mediaId && isUuid(body.mediaId)) {
    const [m] = await db
      .select()
      .from(profileMedia)
      .where(and(eq(profileMedia.id, body.mediaId), eq(profileMedia.userId, id), eq(profileMedia.mediaType, "PHOTO")))
      .limit(1);
    if (!m) return NextResponse.json({ ok: false, error: "Photo not found for this member." }, { status: 404 });
    await db.transaction(async (tx) => {
      await tx.update(profileMedia).set({ isPrimary: false }).where(and(eq(profileMedia.userId, id), eq(profileMedia.mediaType, "PHOTO")));
      await tx.update(profileMedia).set({ isPrimary: true, approvalStatus: "APPROVED" }).where(eq(profileMedia.id, m.id));
    });
    invalidateDirectoryCache();
    await writeAuditLogStrict(ctx.user.id, "STUDIO_PRIMARY_PHOTO_SET", "profile_media", m.id, { targetUserId: id });
    return NextResponse.json({ ok: true });
  }

  if (body.action === "set_photo_visibility" && body.mediaId && isUuid(body.mediaId)) {
    if (!isBillingOrRmRole(ctx.user.role)) {
      return NextResponse.json({ ok: false, error: "Only RM or Super Admin may change member photo visibility." }, { status: 403 });
    }
    if (body.visibility !== "ALL_SIGNED_IN" && body.visibility !== "ACCEPTED_ONLY" && body.visibility !== "ON_REQUEST") {
      return NextResponse.json({ ok: false, error: "Invalid visibility level." }, { status: 422 });
    }
    const [m] = await db
      .update(profileMedia)
      .set({ visibility: body.visibility })
      .where(and(eq(profileMedia.id, body.mediaId), eq(profileMedia.userId, id), eq(profileMedia.mediaType, "PHOTO")))
      .returning();
    if (!m) return NextResponse.json({ ok: false, error: "Photo not found." }, { status: 404 });
    invalidateDirectoryCache();
    await writeAuditLogStrict(ctx.user.id, "STUDIO_PHOTO_VISIBILITY_SET", "profile_media", m.id, { visibility: body.visibility });
    return NextResponse.json({ ok: true });
  }

  if (body.action === "upload_member_photo") {
    if (!isBillingOrRmRole(ctx.user.role)) {
      return NextResponse.json({ ok: false, error: "Only RM or Super Admin may upload member portraits." }, { status: 403 });
    }
    const cleaned = (body.dataBase64 ?? "").replace(/^data:[^;]+;base64,/, "");
    if (!cleaned) return NextResponse.json({ ok: false, error: "Missing image payload." }, { status: 400 });
    const stored = await storeMemberMedia(db, {
      targetUserId: id,
      mediaType: "PHOTO",
      declaredMime: (body.mimeType ?? "image/jpeg").toLowerCase(),
      rawBuf: Buffer.from(cleaned, "base64"),
      visibility: body.visibility,
      setPrimary: body.setPrimary !== false,
    });
    if (!stored.ok) return NextResponse.json({ ok: false, error: stored.error }, { status: stored.status });
    await writeAuditLogStrict(ctx.user.id, "STUDIO_MEMBER_PHOTO_UPLOADED", "profile_media", stored.mediaId, { targetUserId: id });
    return NextResponse.json({ ok: true, mediaId: stored.mediaId, url: stored.url }, { headers: NO_STORE });
  }

  return NextResponse.json({ ok: false, error: "Invalid member action." }, { status: 400 });
}
