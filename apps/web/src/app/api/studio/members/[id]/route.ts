import { NextResponse } from "next/server";
import { and, desc, eq, gt, inArray, isNull, ne, sql } from "drizzle-orm";
import {
  auditLogs,
  biodataIntakeItems,
  eraseMemberAccount,
  generateRandomHex,
  mediaBlobs,
  memberNotes,
  partnerPreferences,
  notifications,
  profileMedia,
  profiles,
  savedKundlis,
  sessions,
  sha256Hex,
  subscriptions,
  users,
} from "@justshadi/db";
import { COMMUNITY_CANONICAL_MAP, LEGAL_MIN_AGE, computeAgeFromDob } from "@justshadi/shared";
import { isValidIsoDate } from "@justshadi/shared/utils";
import {
  canActOnRole,
  isSuperAdmin,
  getSessionContext,
  isBillingOrRmRole,
  isStaffRole,
  readJsonBody,
  writeAuditLogStrict,
} from "@/lib/auth";
import { getDb, hasDatabase } from "@/lib/db";
import { isUuid } from "@/lib/guards";
import { MAX_MEDIA_FILE_BYTES, MAX_MEDIA_REQUEST_BYTES, readCappedFormData, storeMemberMedia, type AllowedMediaVisibility } from "@/lib/media-storage";
import { invalidateDirectoryCache } from "@/lib/profile-service";
import { safeRoute } from "@/lib/api-safe";
import { sanitizeBirthTime } from "@/lib/studio-import-helpers";

const NO_STORE = { "Cache-Control": "no-store" } as const;

// Closed value sets (they mirror the onboarding schema). Free text here used to be stored verbatim and then silently
// broke matching, filters and the Kundli screens.
const DIET_VALUES = new Set(["pure_veg", "no_onion_garlic", "jain", "eggetarian", "non_veg"]);
const MANGLIK_VALUES = new Set(["non_manglik", "manglik", "anshik_manglik", "dont_know"]);
const MARITAL_VALUES = new Set(["never_married", "divorced", "awaiting_divorce", "widow_widower", "annulled"]);

async function handleGET(req: Request, context: { params: Promise<{ id: string }> }) {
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
  const [[profile], [prefs], mediaRows, subs, kundlis, notes, intakeRows] = await Promise.all([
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
    db
      .select({
        id: biodataIntakeItems.id,
        queueNumber: biodataIntakeItems.queueNumber,
        sourceFormat: biodataIntakeItems.sourceFormat,
        filename: biodataIntakeItems.filename,
        rawText: biodataIntakeItems.rawText,
        approvedAt: biodataIntakeItems.approvedAt,
        createdAt: biodataIntakeItems.createdAt,
      })
      .from(biodataIntakeItems)
      .where(eq(biodataIntakeItems.approvedUserId, id))
      .orderBy(desc(biodataIntakeItems.createdAt))
      .limit(5),
  ]);

  const blobKeys = mediaRows.map((m) => m.storageKeyOriginal).filter(Boolean);
  const blobMimeMap = new Map<string, string>();
  if (blobKeys.length > 0) {
    const blobs = await db
      .select({ mediaKey: mediaBlobs.mediaKey, mimeType: mediaBlobs.mimeType })
      .from(mediaBlobs)
      .where(inArray(mediaBlobs.mediaKey, blobKeys));
    for (const b of blobs) blobMimeMap.set(b.mediaKey, b.mimeType);
  }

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
          mimeType: blobMimeMap.get(m.storageKeyOriginal) ?? null,
          isPrimary: m.isPrimary,
          visibility: m.visibility,
          approvalStatus: m.approvalStatus,
          createdAt: m.createdAt,
          previewUrl: m.storageKeyWatermarked?.startsWith("/images/") ? m.storageKeyWatermarked : `/api/media/${m.id}`,
        })),
      sourceBiodatas: intakeRows,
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

async function handlePATCH(req: Request, context: { params: Promise<{ id: string }> }) {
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

  const [existingProfile] = await db.select().from(profiles).where(eq(profiles.userId, id)).limit(1);
  if (!existingProfile) {
    return NextResponse.json({ ok: false, error: "Member profile not found." }, { status: 404 });
  }

  const invalid: string[] = [];
  const strOpt = (key: string, max = 120) =>
    typeof body[key] === "string" ? String(body[key]).trim().slice(0, max) : undefined;
  const numOpt = (key: string, min: number, max: number) => {
    if (body[key] === undefined || body[key] === null || body[key] === "") return undefined;
    const n = Number(body[key]);
    if (Number.isFinite(n) && n >= min && n <= max) return Math.round(n);
    invalid.push(`${key} must be between ${min} and ${max}`);
    return undefined;
  };
  const enumOpt = (key: string, allowed: Set<string>) => {
    const v = strOpt(key, 40);
    if (v === undefined || v === "") return undefined;
    if (allowed.has(v)) return v;
    invalid.push(`${key} has an unsupported value`);
    return undefined;
  };

  const rawComm = strOpt("communitySlug", 48);
  const cleanComm = rawComm
    ? (COMMUNITY_CANONICAL_MAP[rawComm.toLowerCase()] ?? rawComm.toLowerCase().replace(/[^a-z0-9-]+/g, "-")).slice(0, 48)
    : undefined;
  const rawCity = strOpt("citySlug", 60);
  const cleanCity = rawCity ? rawCity.toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^-|-$/g, "") : undefined;

  const updates: Record<string, unknown> = { updatedAt: new Date() };
  const firstName = strOpt("firstName", 60);
  const lastName = strOpt("lastName", 60);
  const genderOpt = enumOpt("gender", new Set(["bride", "groom"]));
  const dobOpt = strOpt("dob", 10);
  const birthTimeOpt = strOpt("birthTime", 12);
  const birthPlaceOpt = strOpt("birthPlace", 120);
  const birthTimeUnknownOpt = typeof body.birthTimeUnknown === "boolean" ? body.birthTimeUnknown : undefined;
  const subCaste = strOpt("subCaste", 60);
  const ownGotra = strOpt("ownGotra", 60);
  const maternalGotra = strOpt("maternalGotra", 60);
  const grandmotherGotra = strOpt("grandmotherGotra", 60);
  const educationDetail = strOpt("educationDetail", 140);
  const college = strOpt("college", 120);
  const occupationTitle = strOpt("occupationTitle", 120);
  const employerName = strOpt("employerName", 120);
  const incomeBracketPersonal = strOpt("incomeBracketPersonal", 48);
  const diet = enumOpt("diet", DIET_VALUES);
  const manglikStatus = enumOpt("manglikStatus", MANGLIK_VALUES);
  const maritalStatus = enumOpt("maritalStatus", MARITAL_VALUES);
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
  const effectiveGender = genderOpt ?? (existingProfile.gender === "groom" ? "groom" : "bride");
  const effectiveDob = dobOpt !== undefined && dobOpt !== "" ? dobOpt : existingProfile.dob;
  if (dobOpt !== undefined && dobOpt !== "") {
    if (!isValidIsoDate(dobOpt)) {
      invalid.push("dob must be a valid YYYY-MM-DD date");
    }
  }
  if (genderOpt !== undefined || (dobOpt !== undefined && dobOpt !== "")) {
    const minAge = effectiveGender === "groom" ? LEGAL_MIN_AGE.GROOM : LEGAL_MIN_AGE.BRIDE;
    const computedAge = computeAgeFromDob(effectiveDob);
    if (computedAge === null || computedAge < minAge) {
      invalid.push(`dob/gender must meet legal minimum age of ${minAge}`);
    }
  }
  // Date of birth and gender are identity facts that the ID check vouches for, and moderators cannot see the ID documents.
  // The editor sends every field on each save, so only a real change needs the higher role.
  const identityChanged =
    (genderOpt !== undefined && genderOpt !== existingProfile.gender) ||
    (dobOpt !== undefined && dobOpt !== "" && dobOpt !== existingProfile.dob);
  if (identityChanged && !isBillingOrRmRole(ctx.user.role)) {
    return NextResponse.json({ ok: false, error: "Only an RM or Super Admin can change date of birth or gender." }, { status: 403 });
  }
  if (genderOpt) updates.gender = genderOpt;
  if (dobOpt !== undefined && dobOpt !== "") updates.dob = dobOpt;
  if (birthTimeOpt !== undefined) {
    const birthTime = birthTimeOpt ? sanitizeBirthTime(birthTimeOpt) : null;
    if (birthTime === undefined) invalid.push("birthTime must be HH:MM (or HH:MM AM/PM)");
    else updates.birthTime = birthTime;
  }
  if (birthTimeUnknownOpt !== undefined) updates.birthTimeUnknown = birthTimeUnknownOpt;
  if (birthPlaceOpt !== undefined) updates.birthPlace = birthPlaceOpt || null;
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
  else if (body.diet === "") updates.diet = null; // "Not stated" chosen by the desk
  if (manglikStatus !== undefined) updates.manglikStatus = manglikStatus || "dont_know";
  if (maritalStatus !== undefined) updates.maritalStatus = maritalStatus;
  else if (body.maritalStatus === "") updates.maritalStatus = "";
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

  // Nothing is written for a rejected value: the person sees exactly which field to fix.
  if (invalid.length) {
    return NextResponse.json({ ok: false, error: `Please correct: ${invalid.join("; ")}.` }, { status: 422 });
  }
  const nextStatus = body.accountStatus;
  if (body.accountStatus !== undefined && nextStatus !== "ACTIVE" && nextStatus !== "PAUSED" && nextStatus !== "SUSPENDED") {
    return NextResponse.json({ ok: false, error: "Unknown account status." }, { status: 422 });
  }
  const statusReason = strOpt("reason", 200);
  let statusChanged = false;
  if (nextStatus === "ACTIVE" || nextStatus === "PAUSED" || nextStatus === "SUSPENDED") {
    if (target.accountStatus === "DELETION_PENDING") {
      return NextResponse.json(
        { ok: false, error: "This account is awaiting erasure. A Super Admin can cancel the deletion request first." },
        { status: 409 }
      );
    }
    // Moderators may pause or suspend (a safety action) but only an RM / Super Admin may bring a member back.
    if (nextStatus === "ACTIVE" && !isBillingOrRmRole(ctx.user.role)) {
      return NextResponse.json({ ok: false, error: "Restoring an account needs an RM or Super Admin." }, { status: 403 });
    }
    if (!canActOnRole(ctx.user.role, target.role)) {
      return NextResponse.json({ ok: false, error: "Insufficient role rank to change account status." }, { status: 403 });
    }
    if (target.accountStatus === nextStatus) {
      return NextResponse.json({ ok: false, error: `The account is already ${nextStatus.toLowerCase()}.` }, { status: 409 });
    }
    await db.transaction(async (tx) => {
      await tx.update(users).set({ accountStatus: nextStatus, updatedAt: new Date() }).where(eq(users.id, id));
      await tx.update(profiles).set({ isPaused: nextStatus !== "ACTIVE", updatedAt: new Date() }).where(eq(profiles.userId, id));
      if (nextStatus === "SUSPENDED") {
        await tx.update(sessions).set({ revokedAt: new Date() }).where(and(eq(sessions.userId, id), isNull(sessions.revokedAt)));
      }
      await tx.insert(auditLogs).values({
        actorUserId: ctx.user.id,
        action: `STUDIO_ACCOUNT_${nextStatus}`,
        targetTable: "users",
        targetId: id,
        metadata: { from: target.accountStatus, to: nextStatus, reason: statusReason ?? null },
      });
    });
    statusChanged = true;
  }

  const fieldsChanged = Object.keys(updates).filter((k) => k !== "updatedAt");
  if (!statusChanged && fieldsChanged.length === 0) {
    return NextResponse.json({ ok: false, error: "There was nothing to update." }, { status: 422 });
  }
  if (fieldsChanged.length) {
    await db.update(profiles).set(updates).where(eq(profiles.userId, id));
    await writeAuditLogStrict(ctx.user.id, "STUDIO_MEMBER_UPDATED", "profiles", id, { fields: fieldsChanged });
  }

  invalidateDirectoryCache(
    statusChanged ? (nextStatus === "ACTIVE" ? { shownUserId: id } : { hiddenUserId: id }) : undefined
  );
  return NextResponse.json({ ok: true });
}

async function handlePOST(req: Request, context: { params: Promise<{ id: string }> }) {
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
    // Refuse oversized uploads before they are buffered in memory.
    const declaredLen = Number(req.headers.get("content-length") ?? "0");
    if (Number.isFinite(declaredLen) && declaredLen > MAX_MEDIA_REQUEST_BYTES) {
      return NextResponse.json({ ok: false, error: "Maximum file size is 3.5 MB." }, { status: 413 });
    }
    const parsed = await readCappedFormData(req);
    if (parsed === "too_large") return NextResponse.json({ ok: false, error: "Maximum file size is 3.5 MB." }, { status: 413 });
    if (!parsed) return NextResponse.json({ ok: false, error: "Upload could not be read. Please try again." }, { status: 400 });
    const form = parsed;
    const file = form.get("file");
    if (!(file instanceof File)) return NextResponse.json({ ok: false, error: "Portrait file is required." }, { status: 400 });
    if (file.size > MAX_MEDIA_FILE_BYTES) {
      return NextResponse.json({ ok: false, error: "Maximum file size is 3.5 MB." }, { status: 413 });
    }
    const rawType = String(form.get("mediaType") ?? "PHOTO");
    const mediaType = rawType === "BIODATA_DOC" ? "BIODATA_DOC" : "PHOTO";
    const rawVis = String(form.get("visibility") ?? "");
    const visibility: AllowedMediaVisibility | undefined =
      rawVis === "ALL_SIGNED_IN" || rawVis === "ACCEPTED_ONLY" || rawVis === "ON_REQUEST" ? rawVis : undefined;
    const rawBuf = Buffer.from(await file.arrayBuffer());
    const stored = await storeMemberMedia(db, {
      targetUserId: id,
      mediaType,
      declaredMime: (file.type || (mediaType === "BIODATA_DOC" ? "application/pdf" : "image/jpeg")).toLowerCase(),
      rawBuf,
      visibility,
      setPrimary: mediaType === "PHOTO" && form.get("setPrimary") !== "false",
      uploadedByStaff: true,
    });
    if (!stored.ok) return NextResponse.json({ ok: false, error: stored.error }, { status: stored.status });
    await writeAuditLogStrict(
      ctx.user.id,
      mediaType === "BIODATA_DOC" ? "STUDIO_MEMBER_BIODATA_UPLOADED" : "STUDIO_MEMBER_PHOTO_UPLOADED",
      "profile_media",
      stored.mediaId,
      { targetUserId: id }
    );
    return NextResponse.json({ ok: true, mediaId: stored.mediaId, url: stored.url }, { headers: NO_STORE });
  }

  const body = await readJsonBody<{
    action?:
      | "reissue_activation"
      | "add_note"
      | "set_primary_photo"
      | "remove_member_photo"
      | "set_photo_visibility"
      | "upload_member_photo"
      | "force_logout"
      | "unlock"
      | "cancel_deletion";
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
    const allowedCats = new Set(["GENERAL", "VERIFICATION", "MATCHMAKING", "SAFETY", "BIODATA_SOURCE"]);
    const category = typeof body.category === "string" && allowedCats.has(body.category) ? body.category : "GENERAL";
    const maxLen = category === "BIODATA_SOURCE" ? 4000 : 1500;
    const cleanNote = String(body.note ?? "").trim().slice(0, maxLen);
    if (cleanNote.length < 2) return NextResponse.json({ ok: false, error: "Enter a short staff note." }, { status: 422 });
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

  if (body.action === "remove_member_photo" && body.mediaId && isUuid(body.mediaId)) {
    if (!isBillingOrRmRole(ctx.user.role)) {
      return NextResponse.json({ ok: false, error: "Only RM or Super Admin may remove member photos." }, { status: 403 });
    }
    const [m] = await db
      .select()
      .from(profileMedia)
      .where(and(eq(profileMedia.id, body.mediaId), eq(profileMedia.userId, id), eq(profileMedia.mediaType, "PHOTO")))
      .limit(1);
    if (!m) return NextResponse.json({ ok: false, error: "Photo not found for this member." }, { status: 404 });

    await db.transaction(async (tx) => {
      await tx.delete(profileMedia).where(eq(profileMedia.id, m.id));
      const blobKeys = [m.storageKeyOriginal, m.storageKeyWatermarked].filter((k): k is string => Boolean(k));
      if (blobKeys.length > 0) {
        await tx.delete(mediaBlobs).where(inArray(mediaBlobs.mediaKey, blobKeys));
      }
      if (m.isPrimary) {
        const [replacement] = await tx
          .select({ id: profileMedia.id })
          .from(profileMedia)
          .where(and(eq(profileMedia.userId, id), eq(profileMedia.mediaType, "PHOTO"), ne(profileMedia.id, m.id)))
          .orderBy(sql`(${profileMedia.approvalStatus} = 'APPROVED') DESC`, desc(profileMedia.createdAt))
          .limit(1);
        if (replacement) {
          await tx.update(profileMedia).set({ isPrimary: true }).where(eq(profileMedia.id, replacement.id));
        }
      }
    });
    invalidateDirectoryCache();
    await writeAuditLogStrict(ctx.user.id, "STUDIO_MEMBER_PHOTO_REMOVED", "profile_media", m.id, { targetUserId: id });
    return NextResponse.json({ ok: true }, { headers: NO_STORE });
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
      uploadedByStaff: true,
    });
    if (!stored.ok) return NextResponse.json({ ok: false, error: stored.error }, { status: stored.status });
    await writeAuditLogStrict(ctx.user.id, "STUDIO_MEMBER_PHOTO_UPLOADED", "profile_media", stored.mediaId, { targetUserId: id });
    return NextResponse.json({ ok: true, mediaId: stored.mediaId, url: stored.url }, { headers: NO_STORE });
  }

  if (body.action === "force_logout") {
    if (!isBillingOrRmRole(ctx.user.role)) {
      return NextResponse.json({ ok: false, error: "Only RM or Super Admin may sign a member out everywhere." }, { status: 403 });
    }
    const revoked = await db
      .update(sessions)
      .set({ revokedAt: new Date() })
      .where(and(eq(sessions.userId, id), isNull(sessions.revokedAt)))
      .returning({ id: sessions.id });
    await writeAuditLogStrict(ctx.user.id, "STUDIO_MEMBER_FORCE_LOGOUT", "users", id, { sessions: revoked.length });
    return NextResponse.json({ ok: true, revoked: revoked.length }, { headers: NO_STORE });
  }

  if (body.action === "unlock") {
    if (!isBillingOrRmRole(ctx.user.role)) {
      return NextResponse.json({ ok: false, error: "Only RM or Super Admin may unlock an account." }, { status: 403 });
    }
    await db.update(users).set({ failedLoginAttempts: 0, lockedUntil: null, updatedAt: new Date() }).where(eq(users.id, id));
    await writeAuditLogStrict(ctx.user.id, "STUDIO_MEMBER_UNLOCKED", "users", id);
    return NextResponse.json({ ok: true }, { headers: NO_STORE });
  }

  if (body.action === "cancel_deletion") {
    if (!isSuperAdmin(ctx.user.role)) {
      return NextResponse.json({ ok: false, error: "Only a Super Admin may cancel a deletion request." }, { status: 403 });
    }
    const [restored] = await db
      .update(users)
      .set({ accountStatus: "PAUSED", updatedAt: new Date() })
      .where(and(eq(users.id, id), eq(users.accountStatus, "DELETION_PENDING")))
      .returning({ id: users.id });
    if (!restored) return NextResponse.json({ ok: false, error: "This account is not waiting for deletion." }, { status: 409 });
    await db.update(profiles).set({ isPaused: true, updatedAt: new Date() }).where(eq(profiles.userId, id));
    await db.insert(notifications).values({
      userId: id,
      kind: "ACCOUNT_RESTORED",
      title: "Your deletion request was cancelled",
      body: "Our team cancelled the pending deletion. Your profile is paused: unpause it from your profile settings whenever you are ready.",
      href: "/app",
    });
    await writeAuditLogStrict(ctx.user.id, "STUDIO_DELETION_CANCELLED", "users", id);
    return NextResponse.json({ ok: true }, { headers: NO_STORE });
  }

  return NextResponse.json({ ok: false, error: "Invalid member action." }, { status: 400 });
}

async function handleDELETE(req: Request, context: { params: Promise<{ id: string }> }) {
  if (!hasDatabase()) return NextResponse.json({ ok: false, error: "Database unavailable." }, { status: 503 });
  const ctx = await getSessionContext(req);
  if (!ctx || !isSuperAdmin(ctx.user.role)) {
    return NextResponse.json({ ok: false, error: "Only Super Admin may permanently delete member profiles." }, { status: 403 });
  }

  const { id } = await context.params;
  if (!isUuid(id)) return NextResponse.json({ ok: false, error: "Invalid member id." }, { status: 400 });

  const body = await readJsonBody<{ confirmMemberCode?: string }>(req, 4 * 1024);
  const db = getDb();
  const [target] = await db
    .select({
      id: users.id,
      role: users.role,
      memberCode: users.memberCode,
      phoneE164: users.phoneE164,
      accountStatus: users.accountStatus,
    })
    .from(users)
    .where(eq(users.id, id))
    .limit(1);

  if (!target) return NextResponse.json({ ok: false, error: "Member not found." }, { status: 404 });
  if (target.role !== "MEMBER" && target.role !== "PARENT_DELEGATE") {
    return NextResponse.json({ ok: false, error: "Only member accounts can be deleted here." }, { status: 403 });
  }

  const typed = typeof body?.confirmMemberCode === "string" ? body.confirmMemberCode.trim().toUpperCase() : "";
  if (typed !== target.memberCode.toUpperCase()) {
    return NextResponse.json(
      { ok: false, error: `Type ${target.memberCode} to confirm permanent profile deletion.` },
      { status: 422 }
    );
  }

  if (!target.phoneE164.startsWith("del-")) {
    const erased = await eraseMemberAccount(db, id);
    if (!erased.ok && erased.reason !== "already_erased") {
      return NextResponse.json(
        { ok: false, error: erased.reason === "not_found" ? "Member not found." : "Only member accounts can be deleted here." },
        { status: erased.reason === "not_found" ? 404 : 403 }
      );
    }
  }

  await writeAuditLogStrict(ctx.user.id, "STUDIO_MEMBER_DELETED", "users", id, {
    memberCode: target.memberCode,
    role: target.role,
    previousStatus: target.accountStatus,
  });
  await db.delete(users).where(eq(users.id, id));
  invalidateDirectoryCache({ hiddenUserId: id });
  return NextResponse.json({ ok: true, deletedMemberCode: target.memberCode }, { headers: NO_STORE });
}

export const GET = safeRoute(handleGET);
export const PATCH = safeRoute(handlePATCH);
export const POST = safeRoute(handlePOST);
export const DELETE = safeRoute(handleDELETE);
