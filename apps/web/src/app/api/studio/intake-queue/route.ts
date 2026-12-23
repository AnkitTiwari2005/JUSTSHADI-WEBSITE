import { revalidateTag } from "next/cache";
import { and, count, desc, eq, gte, ilike, inArray, or, sql, type SQL } from "drizzle-orm";
import {
  biodataIntakeItems,
  decryptAtRest,
  encryptAtRest,
  generateRandomHex,
  isEncryptionConfigured,
  mediaBlobs,
  platformSettings,
  users,
  type DeskConfig,
  type IntakeQueueDraftPayload,
} from "@justshadi/db";
import { isSuperAdmin, readJsonBody, writeAuditLogStrict } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { isUuid } from "@/lib/guards";
import { likePattern, requireStudio, studioError, studioJson } from "@/lib/studio-server";
import { safeRoute } from "@/lib/api-safe";

const MAX_ITEMS_PER_ENQUEUE = 6;
const MAX_PHOTOS_PER_ITEM = 6;
const MAX_PHOTO_BASE64_BYTES = 650_000;
const VALID_STATUSES = new Set(["TO_CHECK", "IN_PROGRESS", "SECOND_CHECK", "APPROVED", "REJECTED"]);

function cap(raw: unknown, max: number): string {
  return typeof raw === "string" ? raw.trim().slice(0, max) : "";
}

function sanitizeDraftPayload(raw: unknown): IntakeQueueDraftPayload {
  const src = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  return {
    coreForm: src.coreForm && typeof src.coreForm === "object" ? (src.coreForm as Record<string, unknown>) : {},
    extendedForm:
      src.extendedForm && typeof src.extendedForm === "object" ? (src.extendedForm as Record<string, unknown>) : {},
    staffNotes: typeof src.staffNotes === "string" ? src.staffNotes.slice(0, 1500) : "",
    autoFilledKeys: Array.isArray(src.autoFilledKeys)
      ? src.autoFilledKeys.map((k) => String(k)).slice(0, 50)
      : [],
    checkKeys: Array.isArray(src.checkKeys) ? src.checkKeys.map((k) => String(k)).slice(0, 50) : [],
    additionalMobiles: Array.isArray(src.additionalMobiles)
      ? src.additionalMobiles
          .slice(0, 8)
          .map((m) => {
            const o = (m && typeof m === "object" ? m : {}) as Record<string, unknown>;
            return { label: String(o.label ?? "").slice(0, 32), mobile: String(o.mobile ?? "").slice(0, 16) };
          })
          .filter((m) => m.mobile)
      : [],
    ...(typeof src.leadId === "string" && isUuid(src.leadId) ? { leadId: src.leadId } : {}),
  };
}

interface IncomingPhotoBlob {
  mimeType?: string;
  dataBase64?: string;
}

async function storeIntakeBlobs(
  db: ReturnType<typeof getDb>,
  itemId: string,
  photos: unknown
): Promise<string[]> {
  if (!Array.isArray(photos) || photos.length === 0) return [];
  const sealed = isEncryptionConfigured();
  const keys: string[] = [];

  for (const raw of photos.slice(0, MAX_PHOTOS_PER_ITEM)) {
    const p = (raw && typeof raw === "object" ? raw : {}) as IncomingPhotoBlob;
    const rawB64 = typeof p.dataBase64 === "string" ? p.dataBase64 : "";
    const cleaned = rawB64.replace(/^data:[^;]+;base64,/, "").trim();
    if (!cleaned || cleaned.length > MAX_PHOTO_BASE64_BYTES * 1.4) continue;

    const mimeType =
      p.mimeType === "image/png" || p.mimeType === "image/webp" ? p.mimeType : "image/jpeg";
    const key = `intake-${itemId.slice(0, 8)}-${generateRandomHex(8)}`;
    const payload = sealed ? encryptAtRest(cleaned, key) : cleaned;
    await db.insert(mediaBlobs).values({ mediaKey: key, mimeType, dataBase64: payload });
    keys.push(key);
  }
  return keys;
}

async function cleanupIntakeBlobs(db: ReturnType<typeof getDb>, keys: string[] | null | undefined) {
  if (!keys || keys.length === 0) return;
  await db.delete(mediaBlobs).where(inArray(mediaBlobs.mediaKey, keys));
}

function istTodayStartUtc(): Date {
  const nowIst = new Date(Date.now() + 5.5 * 60 * 60 * 1000);
  const y = nowIst.getUTCFullYear();
  const m = nowIst.getUTCMonth();
  const d = nowIst.getUTCDate();
  return new Date(Date.UTC(y, m, d) - 5.5 * 60 * 60 * 1000);
}

async function handleGET(req: Request) {
  const gate = await requireStudio(req, "billing");
  if (!gate.ok) return gate.response;
  const { ctx } = gate;

  const sp = new URL(req.url).searchParams;
  const statusParam = (sp.get("status") ?? "TO_CHECK").toUpperCase();
  const onlyMine = sp.get("onlyMine") === "1";
  const q = (sp.get("q") ?? "").trim().slice(0, 80);

  const conds: SQL[] = [];
  if (statusParam === "TO_CHECK") {
    conds.push(inArray(biodataIntakeItems.status, ["TO_CHECK", "IN_PROGRESS"]));
  } else if (statusParam === "SECOND_CHECK" || statusParam === "APPROVED" || statusParam === "REJECTED") {
    conds.push(eq(biodataIntakeItems.status, statusParam));
  } else if (statusParam !== "ALL" && VALID_STATUSES.has(statusParam)) {
    conds.push(eq(biodataIntakeItems.status, statusParam));
  }

  if (onlyMine) {
    conds.push(
      or(
        eq(biodataIntakeItems.claimedById, ctx.user.id),
        eq(biodataIntakeItems.firstCheckedById, ctx.user.id),
        eq(biodataIntakeItems.createdById, ctx.user.id)
      )!
    );
  }

  if (q) {
    const cleanedHash = q.startsWith("#") ? q.slice(1).trim() : q;
    const maybeNum = /^\d{1,7}$/.test(cleanedHash) ? Number(cleanedHash) : null;
    const pattern = likePattern(q);
    conds.push(
      or(
        ...(maybeNum !== null ? [eq(biodataIntakeItems.queueNumber, maybeNum)] : []),
        ilike(biodataIntakeItems.candidateName, pattern),
        ilike(biodataIntakeItems.filename, pattern),
        ilike(biodataIntakeItems.mobile, pattern),
        ilike(biodataIntakeItems.cityLabel, pattern)
      )!
    );
  }

  const db = getDb();
  const todayStart = istTodayStartUtc();
  const weekStart = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

  const [
    [settings],
    statusCountsRaw,
    [withMeRow],
    [myTodayRow],
    [myWeekRow],
    itemsRaw,
    staffUsers,
    teamTodayRows,
    teamWeekRows,
    teamAllRows,
  ] = await Promise.all([
    db.select().from(platformSettings).where(eq(platformSettings.id, 1)).limit(1),
    db.select({ status: biodataIntakeItems.status, n: count() }).from(biodataIntakeItems).groupBy(biodataIntakeItems.status),
    db
      .select({ n: count() })
      .from(biodataIntakeItems)
      .where(
        and(
          eq(biodataIntakeItems.claimedById, ctx.user.id),
          inArray(biodataIntakeItems.status, ["TO_CHECK", "IN_PROGRESS", "SECOND_CHECK"])
        )
      ),
    db
      .select({ n: count() })
      .from(biodataIntakeItems)
      .where(
        and(
          eq(biodataIntakeItems.status, "APPROVED"),
          eq(biodataIntakeItems.reviewedById, ctx.user.id),
          gte(biodataIntakeItems.approvedAt, todayStart)
        )
      ),
    db
      .select({ n: count() })
      .from(biodataIntakeItems)
      .where(
        and(
          eq(biodataIntakeItems.status, "APPROVED"),
          eq(biodataIntakeItems.reviewedById, ctx.user.id),
          gte(biodataIntakeItems.approvedAt, weekStart)
        )
      ),
    db
      .select({
        id: biodataIntakeItems.id,
        queueNumber: biodataIntakeItems.queueNumber,
        status: biodataIntakeItems.status,
        sourceFormat: biodataIntakeItems.sourceFormat,
        filename: biodataIntakeItems.filename,
        candidateName: biodataIntakeItems.candidateName,
        gender: biodataIntakeItems.gender,
        age: biodataIntakeItems.age,
        cityLabel: biodataIntakeItems.cityLabel,
        mobile: biodataIntakeItems.mobile,
        photoCount: biodataIntakeItems.photoCount,
        claimedById: biodataIntakeItems.claimedById,
        firstCheckedById: biodataIntakeItems.firstCheckedById,
        reviewedById: biodataIntakeItems.reviewedById,
        approvedUserId: biodataIntakeItems.approvedUserId,
        rejectionReason: biodataIntakeItems.rejectionReason,
        createdAt: biodataIntakeItems.createdAt,
        updatedAt: biodataIntakeItems.updatedAt,
      })
      .from(biodataIntakeItems)
      .where(conds.length ? and(...conds) : undefined)
      .orderBy(sql`(${biodataIntakeItems.claimedById} = ${ctx.user.id}) DESC`, desc(biodataIntakeItems.updatedAt))
      .limit(120),
    db
      .select({ id: users.id, email: users.email, memberCode: users.memberCode, role: users.role })
      .from(users)
      .where(inArray(users.role, ["SUPER_ADMIN", "RM"])),
    db
      .select({ userId: biodataIntakeItems.reviewedById, n: count() })
      .from(biodataIntakeItems)
      .where(and(eq(biodataIntakeItems.status, "APPROVED"), gte(biodataIntakeItems.approvedAt, todayStart)))
      .groupBy(biodataIntakeItems.reviewedById),
    db
      .select({ userId: biodataIntakeItems.reviewedById, n: count() })
      .from(biodataIntakeItems)
      .where(and(eq(biodataIntakeItems.status, "APPROVED"), gte(biodataIntakeItems.approvedAt, weekStart)))
      .groupBy(biodataIntakeItems.reviewedById),
    db
      .select({ userId: biodataIntakeItems.reviewedById, n: count() })
      .from(biodataIntakeItems)
      .where(eq(biodataIntakeItems.status, "APPROVED"))
      .groupBy(biodataIntakeItems.reviewedById),
  ]);

  const countMap = new Map(statusCountsRaw.map((r) => [r.status, Number(r.n ?? 0)]));
  const toCheckCount = (countMap.get("TO_CHECK") ?? 0) + (countMap.get("IN_PROGRESS") ?? 0);
  const inProgressCount = countMap.get("IN_PROGRESS") ?? 0;
  const secondCheckCount = countMap.get("SECOND_CHECK") ?? 0;
  const approvedCount = countMap.get("APPROVED") ?? 0;
  const rejectedCount = countMap.get("REJECTED") ?? 0;

  const staffMap = new Map(
    staffUsers.map((s) => [s.id, (s.email ? s.email.split("@")[0] : s.memberCode) ?? s.memberCode])
  );
  const tToday = new Map(teamTodayRows.map((r) => [r.userId ?? "", Number(r.n ?? 0)]));
  const tWeek = new Map(teamWeekRows.map((r) => [r.userId ?? "", Number(r.n ?? 0)]));
  const tAll = new Map(teamAllRows.map((r) => [r.userId ?? "", Number(r.n ?? 0)]));

  const teamProgress = staffUsers.map((s) => ({
    userId: s.id,
    label: s.email ?? s.memberCode,
    role: s.role,
    approvedToday: tToday.get(s.id) ?? 0,
    last7Days: tWeek.get(s.id) ?? 0,
    allTime: tAll.get(s.id) ?? 0,
  }));

  return studioJson({
    ok: true,
    secondCheckEnabled: Boolean(settings?.deskConfig?.intakeSecondCheck),
    kpis: {
      toCheck: toCheckCount,
      inProgress: inProgressCount,
      secondCheck: secondCheckCount,
      withMe: Number(withMeRow?.n ?? 0),
      myApprovedToday: Number(myTodayRow?.n ?? 0),
      myApprovedWeek: Number(myWeekRow?.n ?? 0),
      approvedTotal: approvedCount,
      rejectedTotal: rejectedCount,
      totalAll: toCheckCount + secondCheckCount + approvedCount + rejectedCount,
    },
    items: itemsRaw.map((item) => ({
      ...item,
      claimedByLabel: item.claimedById ? (staffMap.get(item.claimedById) ?? "Staff") : null,
      firstCheckedByLabel: item.firstCheckedById ? (staffMap.get(item.firstCheckedById) ?? "Staff") : null,
      reviewedByLabel: item.reviewedById ? (staffMap.get(item.reviewedById) ?? "Staff") : null,
    })),
    teamProgress,
  });
}

async function handlePOST(req: Request) {
  const gate = await requireStudio(req, "billing");
  if (!gate.ok) return gate.response;
  const { ctx } = gate;

  const body = await readJsonBody<Record<string, unknown>>(req, 4 * 1024 * 1024);
  if (!body) return studioError(400, "Invalid intake queue payload.");
  const action = typeof body.action === "string" ? body.action : "";
  const db = getDb();

  if (action === "enqueue") {
    const rawItems = Array.isArray(body.items) ? body.items.slice(0, MAX_ITEMS_PER_ENQUEUE) : [];
    if (rawItems.length === 0) return studioError(422, "Provide at least one biodata item to enqueue.");

    const created: { id: string; queueNumber: number }[] = [];
    for (const raw of rawItems) {
      const it = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
      const draftPayload = sanitizeDraftPayload(it.draftPayload);
      const id = crypto.randomUUID();
      const photoKeys = await storeIntakeBlobs(db, id, it.photos);
      const [inserted] = await db
        .insert(biodataIntakeItems)
        .values({
          id,
          status: "TO_CHECK",
          sourceFormat: cap(it.sourceFormat, 32) || "Manual",
          filename: cap(it.filename, 180),
          candidateName: cap(it.candidateName, 140) || "Untitled Biodata",
          gender: it.gender === "groom" ? "groom" : it.gender === "bride" ? "bride" : null,
          age: typeof it.age === "number" && Number.isFinite(it.age) ? Math.max(18, Math.min(99, Math.round(it.age))) : null,
          cityLabel: cap(it.cityLabel, 80) || null,
          mobile: cap(it.mobile, 20) || null,
          rawText: typeof it.rawText === "string" ? it.rawText.slice(0, 30_000) : "",
          draftPayload,
          photoKeys,
          photoCount: photoKeys.length,
          createdById: ctx.user.id,
        })
        .returning({ id: biodataIntakeItems.id, queueNumber: biodataIntakeItems.queueNumber });
      if (inserted) created.push(inserted);
    }

    await writeAuditLogStrict(ctx.user.id, "INTAKE_QUEUE_ADDED", "biodata_intake_items", null, {
      count: created.length,
    });
    return studioJson({ ok: true, created });
  }

  if (action === "open_items") {
    const rawIds = Array.isArray(body.itemIds) ? body.itemIds.filter((x): x is string => isUuid(x)).slice(0, 25) : [];
    if (rawIds.length === 0) return studioError(422, "Select one or more queue rows first.");

    const rows = await db
      .select()
      .from(biodataIntakeItems)
      .where(inArray(biodataIntakeItems.id, rawIds));
    if (rows.length === 0) return studioError(404, "No matching queue items found.");

    // Mark TO_CHECK items as IN_PROGRESS claimed by the opening operator cleanly
    const claimIds = rows
      .filter((r) => r.status === "TO_CHECK" || (r.status === "IN_PROGRESS" && !r.claimedById))
      .map((r) => r.id);
    if (claimIds.length > 0) {
      await db
        .update(biodataIntakeItems)
        .set({ status: "IN_PROGRESS", claimedById: ctx.user.id, updatedAt: new Date() })
        .where(inArray(biodataIntakeItems.id, claimIds));
    }

    const allKeys = [...new Set(rows.flatMap((r) => r.photoKeys ?? []))];
    const blobMap = new Map<string, { mimeType: string; dataBase64: string }>();
    if (allKeys.length > 0) {
      const blobRows = await db.select().from(mediaBlobs).where(inArray(mediaBlobs.mediaKey, allKeys));
      for (const b of blobRows) {
        let plain = b.dataBase64;
        if (isEncryptionConfigured()) {
          try {
            plain = decryptAtRest(b.dataBase64, b.mediaKey);
          } catch {
            plain = b.dataBase64;
          }
        }
        blobMap.set(b.mediaKey, { mimeType: b.mimeType, dataBase64: plain });
      }
    }

    const hydrated = rows.map((r) => ({
      id: r.id,
      queueNumber: r.queueNumber,
      status: claimIds.includes(r.id) ? "IN_PROGRESS" : r.status,
      sourceFormat: r.sourceFormat,
      filename: r.filename,
      candidateName: r.candidateName,
      rawText: r.rawText,
      draftPayload: r.draftPayload,
      firstCheckedById: r.firstCheckedById,
      approvedUserId: r.approvedUserId,
      photos: (r.photoKeys ?? [])
        .map((key) => {
          const b = blobMap.get(key);
          return b ? { key, mimeType: b.mimeType, dataUrl: `data:${b.mimeType};base64,${b.dataBase64}` } : null;
        })
        .filter((x): x is NonNullable<typeof x> => Boolean(x)),
    }));

    return studioJson({ ok: true, items: hydrated });
  }

  if (action === "save_draft") {
    const itemId = typeof body.itemId === "string" && isUuid(body.itemId) ? body.itemId : null;
    if (!itemId) return studioError(400, "Valid itemId required.");
    const [existing] = await db.select().from(biodataIntakeItems).where(eq(biodataIntakeItems.id, itemId)).limit(1);
    if (!existing) return studioError(404, "Queue item not found.");

    const draftPayload = sanitizeDraftPayload(body.draftPayload);
    let nextKeys = existing.photoKeys ?? [];
    if (Array.isArray(body.photos)) {
      await cleanupIntakeBlobs(db, existing.photoKeys);
      nextKeys = await storeIntakeBlobs(db, existing.id, body.photos);
    }

    await db
      .update(biodataIntakeItems)
      .set({
        candidateName: cap(body.candidateName, 140) || existing.candidateName,
        gender: body.gender === "groom" ? "groom" : body.gender === "bride" ? "bride" : existing.gender,
        age:
          typeof body.age === "number" && Number.isFinite(body.age)
            ? Math.max(18, Math.min(99, Math.round(body.age)))
            : existing.age,
        cityLabel: cap(body.cityLabel, 80) || existing.cityLabel,
        mobile: cap(body.mobile, 20) || existing.mobile,
        ...(typeof body.rawText === "string" ? { rawText: body.rawText.slice(0, 30_000) } : {}),
        draftPayload,
        photoKeys: nextKeys,
        photoCount: nextKeys.length,
        claimedById: existing.claimedById ?? ctx.user.id,
        updatedAt: new Date(),
      })
      .where(eq(biodataIntakeItems.id, itemId));

    return studioJson({ ok: true });
  }

  if (action === "submit_second_check") {
    const itemId = typeof body.itemId === "string" && isUuid(body.itemId) ? body.itemId : null;
    if (!itemId) return studioError(400, "Valid itemId required.");
    const [existing] = await db.select().from(biodataIntakeItems).where(eq(biodataIntakeItems.id, itemId)).limit(1);
    if (!existing) return studioError(404, "Queue item not found.");

    const draftPayload = sanitizeDraftPayload(body.draftPayload);
    await db
      .update(biodataIntakeItems)
      .set({
        status: "SECOND_CHECK",
        candidateName: cap(body.candidateName, 140) || existing.candidateName,
        gender: body.gender === "groom" ? "groom" : body.gender === "bride" ? "bride" : existing.gender,
        age:
          typeof body.age === "number" && Number.isFinite(body.age)
            ? Math.max(18, Math.min(99, Math.round(body.age)))
            : existing.age,
        cityLabel: cap(body.cityLabel, 80) || existing.cityLabel,
        mobile: cap(body.mobile, 20) || existing.mobile,
        draftPayload,
        firstCheckedById: ctx.user.id,
        claimedById: null,
        updatedAt: new Date(),
      })
      .where(eq(biodataIntakeItems.id, itemId));

    await writeAuditLogStrict(ctx.user.id, "INTAKE_QUEUE_SECOND_CHECK", "biodata_intake_items", itemId);
    return studioJson({ ok: true });
  }

  if (action === "mark_approved") {
    const itemId = typeof body.itemId === "string" && isUuid(body.itemId) ? body.itemId : null;
    const approvedUserId = typeof body.approvedUserId === "string" && isUuid(body.approvedUserId) ? body.approvedUserId : null;
    if (!itemId) return studioError(400, "Valid itemId required.");
    const [existing] = await db.select().from(biodataIntakeItems).where(eq(biodataIntakeItems.id, itemId)).limit(1);
    if (!existing) return studioError(404, "Queue item not found.");

    // Prevent the same non-Super-Admin operator from self-approving their own SECOND_CHECK item
    const [settings] = await db.select().from(platformSettings).where(eq(platformSettings.id, 1)).limit(1);
    const secondCheckOn = Boolean(settings?.deskConfig?.intakeSecondCheck);
    if (
      secondCheckOn &&
      !isSuperAdmin(ctx.user.role) &&
      existing.firstCheckedById &&
      existing.firstCheckedById === ctx.user.id
    ) {
      return studioError(403, "Second check must be approved by a different staff operator or Super Admin.");
    }

    await db
      .update(biodataIntakeItems)
      .set({
        status: "APPROVED",
        reviewedById: ctx.user.id,
        approvedUserId: approvedUserId ?? existing.approvedUserId,
        claimedById: null,
        approvedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(biodataIntakeItems.id, itemId));
    await cleanupIntakeBlobs(db, existing.photoKeys);
    await writeAuditLogStrict(ctx.user.id, "INTAKE_QUEUE_APPROVED", "biodata_intake_items", itemId, {
      approvedUserId,
    });
    return studioJson({ ok: true });
  }

  if (action === "reject_item") {
    const rawIds = Array.isArray(body.itemIds)
      ? body.itemIds.filter((x): x is string => isUuid(x)).slice(0, 25)
      : typeof body.itemId === "string" && isUuid(body.itemId)
        ? [body.itemId]
        : [];
    if (rawIds.length === 0) return studioError(400, "Select queue item(s) to reject.");

    const reason = cap(body.reason, 300) || "Incomplete or unusable biodata file";
    const rows = await db
      .select({ id: biodataIntakeItems.id, photoKeys: biodataIntakeItems.photoKeys })
      .from(biodataIntakeItems)
      .where(inArray(biodataIntakeItems.id, rawIds));

    await db
      .update(biodataIntakeItems)
      .set({
        status: "REJECTED",
        rejectionReason: reason,
        reviewedById: ctx.user.id,
        claimedById: null,
        updatedAt: new Date(),
      })
      .where(inArray(biodataIntakeItems.id, rawIds));

    for (const r of rows) {
      await cleanupIntakeBlobs(db, r.photoKeys);
    }
    await writeAuditLogStrict(ctx.user.id, "INTAKE_QUEUE_REJECTED", "biodata_intake_items", rawIds[0] ?? null, {
      count: rawIds.length,
      reason,
    });
    return studioJson({ ok: true, rejectedCount: rows.length });
  }

  if (action === "toggle_second_check") {
    if (!isSuperAdmin(ctx.user.role)) {
      return studioError(403, "Only Super Admin may toggle Second Check before approval.");
    }
    const enabled = Boolean(body.enabled);
    const [cur] = await db.select().from(platformSettings).where(eq(platformSettings.id, 1)).limit(1);
    const prev = (cur?.deskConfig ?? {}) as DeskConfig;
    await db
      .update(platformSettings)
      .set({
        deskConfig: { ...prev, intakeSecondCheck: enabled },
        updatedAt: new Date(),
      })
      .where(eq(platformSettings.id, 1));
    revalidateTag("site-runtime");
    await writeAuditLogStrict(ctx.user.id, "INTAKE_SECOND_CHECK_TOGGLED", "platform_settings", "1", { enabled });
    return studioJson({ ok: true, secondCheckEnabled: enabled });
  }

  if (action === "delete_item") {
    if (!isSuperAdmin(ctx.user.role)) {
      return studioError(403, "Only Super Admin may delete queue items.");
    }
    const itemId = typeof body.itemId === "string" && isUuid(body.itemId) ? body.itemId : null;
    if (!itemId) return studioError(400, "Valid itemId required.");
    const [existing] = await db
      .select({ id: biodataIntakeItems.id, photoKeys: biodataIntakeItems.photoKeys })
      .from(biodataIntakeItems)
      .where(eq(biodataIntakeItems.id, itemId))
      .limit(1);
    if (!existing) return studioError(404, "Queue item not found.");
    await db.delete(biodataIntakeItems).where(eq(biodataIntakeItems.id, itemId));
    await cleanupIntakeBlobs(db, existing.photoKeys);
    await writeAuditLogStrict(ctx.user.id, "INTAKE_QUEUE_DELETED", "biodata_intake_items", itemId);
    return studioJson({ ok: true });
  }

  return studioError(400, "Unsupported intake queue action.");
}

export const GET = safeRoute(handleGET);
export const POST = safeRoute(handlePOST);
