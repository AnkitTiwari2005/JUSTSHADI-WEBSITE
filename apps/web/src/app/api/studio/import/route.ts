import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { and, eq, inArray, sql } from "drizzle-orm";
import {
  biodataIntakeItems,
  crmLeads,
  generateRandomHex,
  memberNotes,
  partnerPreferences,
  platformSettings,
  profiles,
  sha256Hex,
  subscriptions,
  users,
} from "@justshadi/db";
import { COMMUNITY_CANONICAL_MAP, LEGAL_MIN_AGE, computeAgeFromDob } from "@justshadi/shared";
import { isValidIsoDate } from "@justshadi/shared/utils";
import { getSessionContext, isBillingOrRmRole, isSuperAdmin, normalizeIndianMobile, readJsonBody, writeAuditLogStrict } from "@/lib/auth";
import { getDb, hasDatabase } from "@/lib/db";
import { isUuid } from "@/lib/guards";
import { invalidateDirectoryCache } from "@/lib/profile-service";
import { safeRoute } from "@/lib/api-safe";
import {
  DIET_VALUES,
  buildProfileExtensionFields,
  MARITAL_VALUES,
  capStr,
  extractCsvExtensions,
  sanitizeHobbies,
} from "@/lib/studio-import-helpers";

interface ImportRow {
  firstName: string;
  lastName: string;
  gender: "bride" | "groom";
  dob: string;
  mobile: string;
  communitySlug: string;
  subCaste?: string;
  religion?: string;
  maritalStatus?: string;
  ownGotra?: string;
  maternalGotra?: string;
  grandmotherGotra?: string;
  citySlug: string;
  stateSlug?: string;
  metroCluster?: string;
  countryCode?: string;
  nriResidencyStatus?: string;
  nativeCity?: string;
  ownHouse?: boolean;
  heightCm?: number;
  weightKg?: number;
  complexion?: string;
  bloodGroup?: string;
  motherTongue?: string;
  educationTier?: string;
  educationDetail?: string;
  college?: string;
  professionSector?: string;
  occupationTitle?: string;
  employerName?: string;
  incomeBracketPersonal?: string;
  diet?: string;
  birthTime?: string;
  birthTimeUnknown?: boolean;
  birthPlace?: string;
  rashi?: string;
  nakshatra?: string;
  charan?: number;
  manglikStatus?: string;
  familyType?: string;
  fatherOccupation?: string;
  motherOccupation?: string;
  siblingsSummary?: string;
  hobbies?: string[];
  bioShort?: string;
  staffNotes?: string;
  leadId?: string;
}

function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let cur = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]!;
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === "," && !inQuotes) {
      result.push(cur.trim());
      cur = "";
    } else {
      cur += ch;
    }
  }
  result.push(cur.trim());
  return result;
}

const MAX_CSV_ROWS = 250;

const SECOND_CHECK_MESSAGE =
  "Second check is on: a different operator (or a Super Admin) must approve this from the 'Second check' queue.";
class QueueItemTaken extends Error {}

function describeImportRowError(err: unknown): string {
  const e = (err && typeof err === "object" ? err : {}) as {
    code?: unknown;
    message?: unknown;
    cause?: { code?: unknown; message?: unknown; detail?: unknown };
  };
  const code = String(e.cause?.code ?? e.code ?? "");
  const msg = String(e.cause?.message ?? e.message ?? "");
  if (code === "22001") {
    const m = msg.match(/varying\((\d+)\)/i);
    return m
      ? `text field exceeds ${m[1]} character limit (shorten Education, Occupation, or Family text)`
      : "text field exceeds maximum allowed length";
  }
  if (code === "23505") return "mobile number or member record already exists";
  if (code === "22007" || code === "22008") return "invalid date of birth format";
  if (code === "23503") return "missing reference record (check FREE membership plan or city/community)";
  if (code === "23502") return "a required profile column was empty";
  return "database rejected this profile entry";
}

// A CSV row is imported exactly as written: an empty cell stays empty. These only read the same word written differently.
const snake = (v: string) => v.trim().toLowerCase().replace(/[\s/-]+/g, "_");
const CSV_GENDERS: Record<string, "bride" | "groom"> = {
  bride: "bride", female: "bride", f: "bride", girl: "bride", "वधू": "bride", "महिला": "bride",
  groom: "groom", male: "groom", m: "groom", boy: "groom", "वर": "groom", "पुरुष": "groom",
};
const MARITAL_ALIASES: Record<string, string> = {
  unmarried: "never_married", single: "never_married", widow: "widow_widower", widower: "widow_widower", widowed: "widow_widower",
};

function parseCsvRows(csvText: string): { rows: ImportRow[]; dropped: string[]; truncated: boolean } {
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) return { rows: [], dropped: [], truncated: false };
  const headers = parseCsvLine(lines[0]!).map((h) => h.toLowerCase());
  const idx = (key: string) => headers.indexOf(key);

  const out: ImportRow[] = [];
  const dropped: string[] = [];
  for (let i = 1; i < Math.min(lines.length, MAX_CSV_ROWS + 1); i++) {
    const cols = parseCsvLine(lines[i]!);
    const getCol = (...names: string[]) => {
      for (const n of names) {
        const j = idx(n);
        if (j >= 0 && cols[j]) return cols[j]!;
      }
      return "";
    };
    const firstName = getCol("first_name", "firstname");
    const lastName = getCol("last_name", "lastname");
    const mobile = getCol("mobile");
    if (!firstName || !mobile) {
      dropped.push(`Row ${i + 1} (${firstName || "no name"}): first_name and mobile are both required`);
      continue;
    }
    // Gender decides the legal age and who sees the profile, so it is never guessed.
    const gender = CSV_GENDERS[getCol("gender").trim().toLowerCase()];
    if (!gender) {
      dropped.push(`Row ${i + 1} (${firstName}): gender is required, write bride or groom`);
      continue;
    }
    const h = Number(getCol("height_cm") || 0);
    const w = Number(getCol("weight_kg") || 0);
    const ext = extractCsvExtensions(getCol);
    const maritalRaw = snake(getCol("marital_status", "marital"));
    if (ext.manglikStatus) ext.manglikStatus = snake(ext.manglikStatus);
    out.push({
      firstName,
      lastName,
      gender,
      // No more silent default DOB (it fabricated an age for members with a missing/garbled date): the row is rejected below.
      dob: getCol("dob"),
      mobile,
      communitySlug: getCol("community_slug", "community"),
      ownGotra: getCol("own_gotra", "gotra") || undefined,
      citySlug: getCol("city_slug", "city"),
      heightCm: Number.isFinite(h) && h >= 120 && h <= 225 ? Math.round(h) : undefined,
      weightKg: Number.isFinite(w) && w >= 35 && w <= 160 ? Math.round(w) : undefined,
      educationDetail: getCol("education") || undefined,
      occupationTitle: getCol("occupation") || undefined,
      diet: snake(getCol("diet")) || undefined,
      ...ext,
      ...(maritalRaw ? { maritalStatus: MARITAL_ALIASES[maritalRaw] ?? maritalRaw } : {}),
    });
  }
  return { rows: out, dropped, truncated: lines.length - 1 > MAX_CSV_ROWS };
}

async function handlePOST(req: Request) {
  if (!hasDatabase()) return NextResponse.json({ ok: false, error: "Database unavailable." }, { status: 503 });
  const ctx = await getSessionContext(req);
  // Creating accounts on behalf of families is an RM / Super Admin task (not for content moderators).
  if (!ctx || !isBillingOrRmRole(ctx.user.role)) {
    return NextResponse.json({ ok: false, error: "RM or Super Admin access required." }, { status: 403 });
  }

  const body = await readJsonBody<{
    mode?: "single" | "csv";
    csvText?: string;
    row?: ImportRow;
    queueItemId?: string;
    sourceFormat?: string;
    filename?: string;
    photoCount?: number;
  }>(req);
  if (!body) return NextResponse.json({ ok: false, error: "Invalid request payload." }, { status: 400 });
  const str = (v: unknown, max = 120) => (typeof v === "string" ? v.trim().slice(0, max) : "");
  const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : undefined);
  const bool = (v: unknown) => (typeof v === "boolean" ? v : undefined);
  // The single-row path used to trust the raw JSON object (a missing/non-string field threw a 500 mid-import).
  const coerceRow = (r: Partial<Record<keyof ImportRow, unknown>>): ImportRow => ({
    firstName: str(r.firstName, 60),
    lastName: str(r.lastName, 60),
    gender: r.gender === "groom" ? "groom" : "bride",
    dob: str(r.dob, 10),
    mobile: str(r.mobile, 20),
    communitySlug: str(r.communitySlug, 48),
    subCaste: capStr(r.subCaste, 60),
    religion: str(r.religion, 32) || undefined,
    maritalStatus: str(r.maritalStatus, 32) || undefined,
    ownGotra: str(r.ownGotra, 60) || undefined,
    maternalGotra: capStr(r.maternalGotra, 60),
    grandmotherGotra: capStr(r.grandmotherGotra, 60),
    citySlug: str(r.citySlug, 60),
    stateSlug: str(r.stateSlug, 60) || undefined,
    metroCluster: str(r.metroCluster, 40) || undefined,
    countryCode: str(r.countryCode, 4) || undefined,
    nriResidencyStatus: capStr(r.nriResidencyStatus, 40),
    nativeCity: capStr(r.nativeCity, 80),
    ownHouse: bool(r.ownHouse),
    heightCm: num(r.heightCm) && num(r.heightCm)! >= 120 && num(r.heightCm)! <= 225 ? Math.round(num(r.heightCm)!) : undefined,
    weightKg: num(r.weightKg) && num(r.weightKg)! >= 35 && num(r.weightKg)! <= 160 ? Math.round(num(r.weightKg)!) : undefined,
    complexion: capStr(r.complexion, 24),
    bloodGroup: capStr(r.bloodGroup, 8),
    motherTongue: str(r.motherTongue, 32) || undefined,
    educationTier: str(r.educationTier, 32) || undefined,
    educationDetail: capStr(r.educationDetail, 140),
    college: capStr(r.college, 120),
    professionSector: str(r.professionSector, 48) || undefined,
    occupationTitle: capStr(r.occupationTitle, 120),
    employerName: capStr(r.employerName, 120),
    incomeBracketPersonal: capStr(r.incomeBracketPersonal, 48),
    diet: str(r.diet, 32) || undefined,
    birthTime: str(r.birthTime, 12) || undefined,
    birthTimeUnknown: bool(r.birthTimeUnknown),
    birthPlace: capStr(r.birthPlace, 120),
    rashi: capStr(r.rashi, 40),
    nakshatra: capStr(r.nakshatra, 40),
    charan: num(r.charan),
    manglikStatus: str(r.manglikStatus, 32) || undefined,
    familyType: str(r.familyType, 32) || undefined,
    fatherOccupation: capStr(r.fatherOccupation, 100),
    motherOccupation: capStr(r.motherOccupation, 100),
    siblingsSummary: capStr(r.siblingsSummary, 180),
    hobbies: sanitizeHobbies(r.hobbies),
    bioShort: capStr(r.bioShort, 480),
    staffNotes: capStr(r.staffNotes, 1500),
    leadId: typeof r.leadId === "string" && isUuid(r.leadId) ? r.leadId : undefined,
  });
  const parsed =
    body.mode === "csv"
      ? parseCsvRows(typeof body.csvText === "string" ? body.csvText.slice(0, 400_000) : "")
      : { rows: body.row && typeof body.row === "object" ? [coerceRow(body.row)] : [], dropped: [] as string[], truncated: false };
  const rows: ImportRow[] = [];
  const preSkipped: string[] = [...parsed.dropped];
  for (const r of parsed.rows) {
    if (!r.firstName || !r.mobile) preSkipped.push(`${r.firstName || "Row"} (first name and mobile are both required)`);
    else if (r.maritalStatus && !MARITAL_VALUES.has(r.maritalStatus)) preSkipped.push(`${r.firstName} (marital status "${r.maritalStatus}" is not one of ${[...MARITAL_VALUES].join(", ")})`);
    else if (r.diet && !DIET_VALUES.has(r.diet)) preSkipped.push(`${r.firstName} (diet "${r.diet}" is not one of ${[...DIET_VALUES].join(", ")})`);
    else rows.push(r);
  }

  if (rows.length === 0) {
    return NextResponse.json(
      { ok: false, error: "No valid rows to import. Provide biodata fields, or a CSV with a header row and data rows.", skipped: preSkipped },
      { status: 422 }
    );
  }

  const db = getDb();

  // Maker-checker is decided HERE. The screen hiding a button is not a control.
  const queueItemId = body.mode !== "csv" && typeof body.queueItemId === "string" && isUuid(body.queueItemId) ? body.queueItemId : null;
  const [settings] = await db.select().from(platformSettings).where(eq(platformSettings.id, 1)).limit(1);
  const needsSecondCheck = Boolean(settings?.deskConfig?.intakeSecondCheck) && !isSuperAdmin(ctx.user.role);
  if (needsSecondCheck && !queueItemId) {
    return NextResponse.json({ ok: false, error: SECOND_CHECK_MESSAGE }, { status: 403 });
  }
  if (queueItemId) {
    const [queued] = await db.select().from(biodataIntakeItems).where(eq(biodataIntakeItems.id, queueItemId)).limit(1);
    if (!queued) return NextResponse.json({ ok: false, error: "Queue item not found." }, { status: 404 });
    if (queued.status === "APPROVED" || queued.status === "REJECTED") {
      return NextResponse.json({ ok: false, error: "This queue item is already approved or rejected." }, { status: 409 });
    }
    if (needsSecondCheck && (queued.status !== "SECOND_CHECK" || !queued.firstCheckedById || queued.firstCheckedById === ctx.user.id)) {
      return NextResponse.json({ ok: false, error: SECOND_CHECK_MESSAGE }, { status: 403 });
    }
  }
  let queueTaken = false;

  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL ?? (process.env.NODE_ENV === "production" ? "" : "http://localhost:3000");
  if (!baseUrl) {
    // Activation links carry a one-time secret: never build them against a guessed host.
    return NextResponse.json({ ok: false, error: "NEXT_PUBLIC_SITE_URL is not configured; cannot create activation links." }, { status: 503 });
  }
  const createdLinks: {
    userId: string;
    firstName: string;
    mobile: string;
    memberCode: string;
    activationUrl: string;
  }[] = [];
  const skipped: string[] = [...preSkipped];

  for (const r of rows) {
    const mobile = normalizeIndianMobile(r.mobile);
    if (!/^[6-9][0-9]{9}$/.test(mobile)) {
      skipped.push(`${r.firstName} (invalid mobile)`);
      continue;
    }
    if (!isValidIsoDate(r.dob)) {
      skipped.push(`${r.firstName} (missing or invalid date of birth)`);
      continue;
    }
    const minAge = r.gender === "groom" ? LEGAL_MIN_AGE.GROOM : LEGAL_MIN_AGE.BRIDE;
    const importAge = computeAgeFromDob(r.dob);
    if (importAge === null || importAge < minAge) {
      skipped.push(`${r.firstName} (below legal marriage age of ${minAge})`);
      continue;
    }
    const [dupe] = await db.select().from(users).where(eq(users.phoneE164, mobile)).limit(1);
    if (dupe) {
      skipped.push(`${r.firstName} (${mobile} already exists)`);
      continue;
    }

    const rawActivationToken = generateRandomHex(24);
    const tokenHash = sha256Hex(rawActivationToken);
    const expiresAt = new Date(Date.now() + 48 * 60 * 60 * 1000);
    const memberCode = `JS-OFF-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
    let createdUserId = "";

    try {
    await db.transaction(async (tx) => {
      const [u] = await tx
        .insert(users)
        .values({
          memberCode,
          phoneE164: mobile,
          role: "MEMBER",
          accountStatus: "ACTIVE",
          officeCreated: true,
          activationTokenHash: tokenHash,
          activationExpiresAt: expiresAt,
        })
        .returning();

      if (!u) throw new Error("user insert returned no row");
      createdUserId = u.id;

      const rawComm = r.communitySlug.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-");
      const comm = (COMMUNITY_CANONICAL_MAP[rawComm] ?? rawComm).slice(0, 48);
      const citySlug = r.citySlug.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

      // Approve the queue item in the same transaction: it can produce one account, and only if that account exists.
      if (queueItemId) {
        const claimed = await tx
          .update(biodataIntakeItems)
          .set({ status: "APPROVED", approvedUserId: u.id, reviewedById: ctx.user.id, claimedById: null, approvedAt: new Date(), updatedAt: new Date() })
          .where(and(eq(biodataIntakeItems.id, queueItemId), inArray(biodataIntakeItems.status, needsSecondCheck ? ["SECOND_CHECK"] : ["TO_CHECK", "IN_PROGRESS", "SECOND_CHECK"])))
          .returning({ id: biodataIntakeItems.id });
        if (claimed.length === 0) throw new QueueItemTaken();
      } else if (body.mode !== "csv") {
        // Record direct single-biodata Workspace creations in the shared queue so KPIs & team progress stay accurate.
        const now = new Date();
        const safePhotoCount =
          typeof body.photoCount === "number" && Number.isFinite(body.photoCount)
            ? Math.max(0, Math.min(6, Math.floor(body.photoCount)))
            : 0;
        await tx.insert(biodataIntakeItems).values({
          status: "APPROVED",
          sourceFormat: str(body.sourceFormat, 32) || "Workspace",
          filename: str(body.filename, 180),
          candidateName: `${r.firstName} ${r.lastName}`.trim().slice(0, 140),
          gender: r.gender,
          age: importAge,
          cityLabel: citySlug,
          mobile,
          rawText: "",
          draftPayload: {},
          photoKeys: [],
          photoCount: safePhotoCount,
          reviewedById: ctx.user.id,
          createdById: ctx.user.id,
          approvedUserId: u.id,
          approvedAt: now,
          createdAt: now,
          updatedAt: now,
        });
      }

      const ext = buildProfileExtensionFields({
        ...r,
        communitySlug: comm,
        citySlug,
      });

      await tx.insert(profiles).values({
        userId: u.id,
        createdFor: r.gender === "bride" ? "daughter" : "son",
        gender: r.gender,
        firstName: r.firstName.trim().slice(0, 60),
        lastName: r.lastName.trim().slice(0, 60),
        dob: r.dob,
        religion: ext.religion,
        communitySlug: comm,
        subCaste: ext.subCaste,
        maritalStatus: ext.maritalStatus,
        childrenStatus: ext.maritalStatus === "never_married" ? "none" : "",
        ownGotra: r.ownGotra?.trim().slice(0, 60) ?? null,
        maternalGotra: ext.maternalGotra,
        grandmotherGotra: ext.grandmotherGotra,
        citySlug,
        stateSlug: ext.stateSlug,
        metroCluster:
          ext.metroCluster ??
          (["delhi", "new-delhi", "rohini", "north-delhi", "gurugram", "noida", "faridabad"].includes(citySlug)
            ? "delhi-ncr"
            : null),
        countryCode: ext.countryCode,
        nriResidencyStatus: ext.nriResidencyStatus,
        nativeCity: ext.nativeCity,
        ownHouse: ext.ownHouse,
        heightCm: r.heightCm ?? null,
        weightKg: r.weightKg ?? null,
        complexion: ext.complexion,
        bloodGroup: ext.bloodGroup,
        motherTongue: ext.motherTongue,
        educationTier: ext.educationTier,
        educationDetail: capStr(r.educationDetail, 140) ?? null,
        college: ext.college,
        professionSector: ext.professionSector,
        occupationTitle: capStr(r.occupationTitle, 120) ?? null,
        employerName: ext.employerName,
        incomeBracketPersonal: ext.incomeBracketPersonal,
        diet: ext.diet,
        birthTime: ext.birthTime,
        birthTimeUnknown: ext.birthTimeUnknown,
        birthPlace: ext.birthPlace,
        birthLat: ext.birthLat,
        birthLng: ext.birthLng,
        birthTz: ext.birthTz,
        rashi: ext.rashi,
        nakshatra: ext.nakshatra,
        charan: ext.charan,
        manglikStatus: ext.manglikStatus,
        familyType: ext.familyType,
        fatherOccupation: ext.fatherOccupation,
        motherOccupation: ext.motherOccupation,
        siblingsSummary: ext.siblingsSummary,
        hobbies: ext.hobbies,
        bioShort: ext.bioShort,
        officeBiodataVerified: true,
        onboardingStage: ext.onboardingStage,
        profileCompletionPct: ext.profileCompletionPct,
        hideEmployerPublicly: true,
      });

      await tx.insert(partnerPreferences).values({
        userId: u.id,
        preferredGender: r.gender === "groom" ? "bride" : "groom",
        ageMin: 21,
        ageMax: 35,
        acceptedReligions: ext.religion ? [ext.religion] : [],
        acceptedCommunities: comm ? [comm] : [],
        acceptedMaritalStatuses:
          !ext.maritalStatus || ext.maritalStatus === "never_married" ? ["never_married"] : ["never_married", ext.maritalStatus],
        excludeSameGotra: true,
      });

      await tx.insert(subscriptions).values({
        userId: u.id,
        planCode: "FREE",
        billingCycle: "OFFICE_MANUAL",
        status: "ACTIVE",
        activatedManuallyById: ctx.user.id,
        endsAt: new Date("2028-12-31T23:59:59Z"),
      });

      if (r.staffNotes && r.staffNotes.length >= 2) {
        await tx.insert(memberNotes).values({
          userId: u.id,
          authorUserId: ctx.user.id,
          category: "GENERAL",
          note: r.staffNotes,
        });
      }

      if (r.leadId) {
        await tx
          .update(crmLeads)
          .set({
            status: "CONVERTED",
            assignedRmId: sql`coalesce(${crmLeads.assignedRmId}, ${ctx.user.id})`,
          })
          .where(eq(crmLeads.id, r.leadId));
      }
    });
    } catch (err) {
      if (err instanceof QueueItemTaken) {
        queueTaken = true;
        continue;
      }
      console.error("[studio/import] row failed:", err);
      skipped.push(`${r.firstName} (${describeImportRowError(err)})`);
      continue;
    }

    createdLinks.push({
      userId: createdUserId,
      firstName: r.firstName,
      mobile,
      memberCode,
      activationUrl: `${baseUrl}/activate/${rawActivationToken}`,
    });
  }

  if (queueTaken) {
    return NextResponse.json({ ok: false, error: "This queue item was just processed by someone else." }, { status: 409 });
  }

  await writeAuditLogStrict(ctx.user.id, "OFFICE_BIODATA_IMPORT", "users", null, {
    importedCount: createdLinks.length,
    skippedCount: skipped.length,
    ...(queueItemId ? { queueItemId } : {}),
  });

  if (createdLinks.length > 0) invalidateDirectoryCache();

  // The response carries one-time activation secrets: never cache it.
  return NextResponse.json(
    {
      ok: createdLinks.length > 0 || skipped.length === 0,
      importedCount: createdLinks.length,
      createdLinks,
      skipped,
      ...(createdLinks.length === 0 && skipped.length > 0 ? { error: skipped[0] } : {}),
      truncated: parsed.truncated,
      maxRows: MAX_CSV_ROWS,
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}

export const POST = safeRoute(handlePOST);
