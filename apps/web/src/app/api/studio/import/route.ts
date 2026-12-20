import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import {
  generateRandomHex,
  partnerPreferences,
  profiles,
  sha256Hex,
  subscriptions,
  users,
} from "@justshadi/db";
import { COMMUNITY_CANONICAL_MAP, LEGAL_MIN_AGE, computeAgeFromDob } from "@justshadi/shared";
import { isValidIsoDate } from "@justshadi/shared/utils";
import { getSessionContext, isBillingOrRmRole, normalizeIndianMobile, readJsonBody, writeAuditLogStrict } from "@/lib/auth";
import { getDb, hasDatabase } from "@/lib/db";
import { invalidateDirectoryCache } from "@/lib/profile-service";
import { safeRoute } from "@/lib/api-safe";

interface ImportRow {
  firstName: string;
  lastName: string;
  gender: "bride" | "groom";
  dob: string;
  mobile: string;
  communitySlug: string;
  ownGotra?: string;
  citySlug: string;
  heightCm?: number;
  weightKg?: number;
  educationDetail?: string;
  occupationTitle?: string;
  diet?: string;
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

const DIET_VALUES = new Set(["pure_veg", "no_onion_garlic", "jain", "eggetarian", "non_veg"]);
const MAX_CSV_ROWS = 250;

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
    const firstName = cols[idx("first_name")] || cols[idx("firstname")] || "";
    const lastName = cols[idx("last_name")] || cols[idx("lastname")] || "Member";
    const mobile = cols[idx("mobile")] || "";
    if (!firstName || !mobile) {
      dropped.push(`Row ${i + 1} (${firstName || "no name"}): first_name and mobile are both required`);
      continue;
    }
    const rawGender = (cols[idx("gender")] || "bride").toLowerCase();
    const h = Number(cols[idx("height_cm")] || 0);
    const w = Number(cols[idx("weight_kg")] || 0);
    out.push({
      firstName,
      lastName,
      gender: rawGender === "groom" ? "groom" : "bride",
      // No more silent default DOB (it fabricated an age for members with a missing/garbled date): the row is rejected below.
      dob: cols[idx("dob")] || "",
      mobile,
      communitySlug: cols[idx("community_slug")] || cols[idx("community")] || "agarwal",
      ownGotra: cols[idx("own_gotra")] || cols[idx("gotra")] || undefined,
      citySlug: cols[idx("city_slug")] || cols[idx("city")] || "new-delhi",
      heightCm: Number.isFinite(h) && h >= 120 && h <= 225 ? Math.round(h) : undefined,
      weightKg: Number.isFinite(w) && w >= 35 && w <= 160 ? Math.round(w) : undefined,
      educationDetail: cols[idx("education")] || undefined,
      occupationTitle: cols[idx("occupation")] || undefined,
      diet: cols[idx("diet")] || "pure_veg",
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

  const body = await readJsonBody<{ mode?: "single" | "csv"; csvText?: string; row?: ImportRow }>(req);
  if (!body) return NextResponse.json({ ok: false, error: "Invalid request payload." }, { status: 400 });
  const str = (v: unknown, max = 120) => (typeof v === "string" ? v.trim().slice(0, max) : "");
  const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : undefined);
  // The single-row path used to trust the raw JSON object (a missing/non-string field threw a 500 mid-import).
  const coerceRow = (r: Partial<Record<keyof ImportRow, unknown>>): ImportRow => ({
    firstName: str(r.firstName, 60),
    lastName: str(r.lastName, 60) || "Member",
    gender: r.gender === "groom" ? "groom" : "bride",
    dob: str(r.dob, 10),
    mobile: str(r.mobile, 20),
    communitySlug: str(r.communitySlug, 60) || "agarwal",
    ownGotra: str(r.ownGotra, 60) || undefined,
    citySlug: str(r.citySlug, 60) || "new-delhi",
    heightCm: num(r.heightCm) && num(r.heightCm)! >= 120 && num(r.heightCm)! <= 225 ? Math.round(num(r.heightCm)!) : undefined,
    weightKg: num(r.weightKg) && num(r.weightKg)! >= 35 && num(r.weightKg)! <= 160 ? Math.round(num(r.weightKg)!) : undefined,
    educationDetail: str(r.educationDetail) || undefined,
    occupationTitle: str(r.occupationTitle) || undefined,
    diet: str(r.diet, 32) || "pure_veg",
  });
  const parsed =
    body.mode === "csv"
      ? parseCsvRows(typeof body.csvText === "string" ? body.csvText.slice(0, 400_000) : "")
      : { rows: body.row && typeof body.row === "object" ? [coerceRow(body.row)] : [], dropped: [] as string[], truncated: false };
  const rows: ImportRow[] = [];
  const preSkipped: string[] = [...parsed.dropped];
  for (const r of parsed.rows) {
    if (!r.firstName || !r.mobile) preSkipped.push(`${r.firstName || "Row"} (first name and mobile are both required)`);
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
  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL ?? (process.env.NODE_ENV === "production" ? "" : "http://localhost:3000");
  if (!baseUrl) {
    // Activation links carry a one-time secret: never build them against a guessed host.
    return NextResponse.json({ ok: false, error: "NEXT_PUBLIC_SITE_URL is not configured; cannot create activation links." }, { status: 503 });
  }
  const createdLinks: { firstName: string; mobile: string; memberCode: string; activationUrl: string }[] = [];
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

      const rawComm = r.communitySlug.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-");
      const comm = COMMUNITY_CANONICAL_MAP[rawComm] ?? (rawComm || "agarwal");
      const citySlug = r.citySlug.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "new-delhi";

      await tx.insert(profiles).values({
        userId: u.id,
        createdFor: r.gender === "bride" ? "daughter" : "son",
        gender: r.gender,
        firstName: r.firstName.trim().slice(0, 60),
        lastName: (r.lastName || "Family").trim().slice(0, 60),
        dob: r.dob,
        religion: comm === "jain" ? "jain" : comm === "sikh" ? "sikh" : "hindu",
        communitySlug: comm,
        ownGotra: r.ownGotra?.trim().slice(0, 60) ?? null,
        citySlug,
        metroCluster: ["delhi", "new-delhi", "rohini", "gurugram", "noida", "faridabad"].includes(citySlug)
          ? "delhi-ncr"
          : null,
        heightCm: r.heightCm ?? null,
        weightKg: r.weightKg ?? null,
        educationDetail: r.educationDetail?.trim().slice(0, 120) ?? null,
        occupationTitle: r.occupationTitle?.trim().slice(0, 120) ?? "Verified Family Profile",
        diet: r.diet?.trim().slice(0, 32) ?? "pure_veg",
        officeBiodataVerified: true,
        onboardingStage: 2,
        profileCompletionPct: 55,
        hideEmployerPublicly: true,
      });

      await tx.insert(partnerPreferences).values({
        userId: u.id,
        preferredGender: r.gender === "groom" ? "bride" : "groom",
        ageMin: 21,
        ageMax: 35,
        acceptedCommunities: [comm],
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


    });
    } catch (err) {
      console.error("[studio/import] row failed:", err);
      skipped.push(`${r.firstName} (could not be created)`);
      continue;
    }

    createdLinks.push({
      firstName: r.firstName,
      mobile,
      memberCode,
      activationUrl: `${baseUrl}/activate/${rawActivationToken}`,
    });
  }

  await writeAuditLogStrict(ctx.user.id, "OFFICE_BIODATA_IMPORT", "users", null, {
    importedCount: createdLinks.length,
    skippedCount: skipped.length,
  });

  if (createdLinks.length > 0) invalidateDirectoryCache();

  // The response carries one-time activation secrets: never cache it.
  return NextResponse.json(
    { ok: true, importedCount: createdLinks.length, createdLinks, skipped, truncated: parsed.truncated, maxRows: MAX_CSV_ROWS },
    { headers: { "Cache-Control": "no-store" } }
  );
}

export const POST = safeRoute(handlePOST);
