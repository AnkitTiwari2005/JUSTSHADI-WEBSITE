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
import { COMMUNITY_CANONICAL_MAP } from "@justshadi/shared";
import { getSessionContext, isStaffRole, normalizeIndianMobile, readJsonBody, writeAuditLog } from "@/lib/auth";
import { getDb, hasDatabase } from "@/lib/db";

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

function parseCsvRows(csvText: string): ImportRow[] {
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) return [];
  const headers = parseCsvLine(lines[0]!).map((h) => h.toLowerCase());
  const idx = (key: string) => headers.indexOf(key);

  const out: ImportRow[] = [];
  for (let i = 1; i < Math.min(lines.length, 251); i++) {
    const cols = parseCsvLine(lines[i]!);
    const firstName = cols[idx("first_name")] || cols[idx("firstname")] || "";
    const lastName = cols[idx("last_name")] || cols[idx("lastname")] || "Member";
    const mobile = cols[idx("mobile")] || "";
    if (!firstName || !mobile) continue;
    const rawGender = (cols[idx("gender")] || "bride").toLowerCase();
    const h = Number(cols[idx("height_cm")] || 0);
    const w = Number(cols[idx("weight_kg")] || 0);
    out.push({
      firstName,
      lastName,
      gender: rawGender === "groom" ? "groom" : "bride",
      dob: /^\d{4}-\d{2}-\d{2}$/.test(cols[idx("dob")] || "") ? cols[idx("dob")]! : "1998-05-15",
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
  return out;
}

export async function POST(req: Request) {
  if (!hasDatabase()) return NextResponse.json({ ok: false, error: "Database unavailable." }, { status: 503 });
  const ctx = await getSessionContext(req);
  if (!ctx || !isStaffRole(ctx.user.role)) {
    return NextResponse.json({ ok: false, error: "Staff RBAC required." }, { status: 403 });
  }

  const body = await readJsonBody<{ mode?: "single" | "csv"; csvText?: string; row?: ImportRow }>(req);
  if (!body) return NextResponse.json({ ok: false, error: "Invalid request payload." }, { status: 400 });
  const rows: ImportRow[] = body.mode === "csv" ? parseCsvRows(body.csvText ?? "") : body.row ? [body.row] : [];

  if (rows.length === 0) {
    return NextResponse.json({ ok: false, error: "Provide valid biodata fields or a CSV with header + data rows." }, { status: 422 });
  }

  const db = getDb();
  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "https://justshadi-preview.vercel.app";
  const createdLinks: { firstName: string; mobile: string; memberCode: string; activationUrl: string }[] = [];
  const skipped: string[] = [];

  for (const r of rows) {
    const mobile = normalizeIndianMobile(r.mobile);
    if (!/^[6-9][0-9]{9}$/.test(mobile)) {
      skipped.push(`${r.firstName} (invalid mobile)`);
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

    const [u] = await db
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

    if (!u) continue;

    const rawComm = r.communitySlug.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-");
    const comm = COMMUNITY_CANONICAL_MAP[rawComm] ?? (rawComm || "agarwal");
    const citySlug = r.citySlug.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "new-delhi";

    await db.insert(profiles).values({
      userId: u.id,
      createdFor: r.gender === "bride" ? "daughter" : "son",
      gender: r.gender,
      firstName: r.firstName.trim().slice(0, 60),
      lastName: (r.lastName || "Family").trim().slice(0, 60),
      dob: /^\d{4}-\d{2}-\d{2}$/.test(r.dob) ? r.dob : "1998-05-15",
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

    await db.insert(partnerPreferences).values({
      userId: u.id,
      preferredGender: r.gender === "groom" ? "bride" : "groom",
      ageMin: 21,
      ageMax: 35,
      acceptedCommunities: [comm],
      excludeSameGotra: true,
    });

    await db.insert(subscriptions).values({
      userId: u.id,
      planCode: "FREE",
      billingCycle: "OFFICE_MANUAL",
      status: "ACTIVE",
      activatedManuallyById: ctx.user.id,
      endsAt: new Date("2028-12-31T23:59:59Z"),
    });

    createdLinks.push({
      firstName: r.firstName,
      mobile,
      memberCode,
      activationUrl: `${baseUrl}/activate/${rawActivationToken}`,
    });
  }

  await writeAuditLog(ctx.user.id, "OFFICE_BIODATA_IMPORT", "users", null, {
    importedCount: createdLinks.length,
    skippedCount: skipped.length,
  });

  return NextResponse.json({
    ok: true,
    importedCount: createdLinks.length,
    createdLinks,
    skipped,
  });
}
