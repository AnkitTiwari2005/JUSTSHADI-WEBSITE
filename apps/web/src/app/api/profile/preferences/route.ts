import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import "@justshadi/shared/schemas"; // zod settings (messages, no eval) must load before any schema is built
import { partnerPreferences } from "@justshadi/db";
import { getSessionContext, readJsonBody, writeAuditLog } from "@/lib/auth";
import { forbidStaff } from "@/lib/guards";
import { getDb, hasDatabase } from "@/lib/db";
import { safeRoute } from "@/lib/api-safe";

const StringListSchema = z.array(z.string().trim().min(1).max(60)).max(50);

const PreferencesPatchSchema = z.object({
  ageMin: z.coerce.number().int().min(18).max(75).optional(),
  ageMax: z.coerce.number().int().min(18).max(75).optional(),
  heightMinCm: z.coerce.number().int().min(120).max(225).optional(),
  heightMaxCm: z.coerce.number().int().min(120).max(225).optional(),
  weightMinKg: z.coerce.number().int().min(35).max(160).optional(),
  weightMaxKg: z.coerce.number().int().min(35).max(160).optional(),
  excludeSameGotra: z.boolean().optional(),
  excludeMaternalGotra: z.boolean().optional(),
  preferNonSmoker: z.boolean().optional(),
  preferNonDrinker: z.boolean().optional(),
  preferManglikMatch: z.boolean().optional(),
  preferKundliGunaMin: z.coerce.number().int().min(0).max(36).optional(),
  acceptedReligions: StringListSchema.optional(),
  acceptedCommunities: StringListSchema.optional(),
  acceptedDiets: StringListSchema.optional(),
  acceptedCities: StringListSchema.optional(),
  strictDealbreakers: StringListSchema.optional(),
});

async function handlePATCH(req: Request) {
  if (!hasDatabase()) {
    return NextResponse.json({ ok: false, error: "Database unavailable." }, { status: 503 });
  }
  const ctx = await getSessionContext(req);
  if (!ctx) return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  const staffBlocked = forbidStaff(ctx);
  if (staffBlocked) return staffBlocked;
  if (ctx.actingAsDelegate && !ctx.actingAsDelegate.permissions.canEditProfile) {
    return NextResponse.json({ ok: false, error: "The member has not given you permission to edit their profile or partner preferences." }, { status: 403 });
  }

  const rawBody = await readJsonBody<Record<string, unknown>>(req);
  if (!rawBody) return NextResponse.json({ ok: false, error: "Invalid JSON body." }, { status: 400 });
  const parsed = PreferencesPatchSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message ?? "Invalid preference values." }, { status: 422 });
  }
  const body = parsed.data;

  const minLegalAge = ctx.preferences?.preferredGender === "groom" ? 21 : 18;
  const ageMin = Math.max(minLegalAge, Math.min(75, body.ageMin ?? ctx.preferences?.ageMin ?? 21));
  const ageMax = Math.max(ageMin, Math.min(75, body.ageMax ?? ctx.preferences?.ageMax ?? 35));
  const heightMinCm = Math.max(120, Math.min(225, body.heightMinCm ?? ctx.preferences?.heightMinCm ?? 150));
  const heightMaxCm = Math.max(heightMinCm, Math.min(225, body.heightMaxCm ?? ctx.preferences?.heightMaxCm ?? 190));
  const weightMinKg =
    typeof body.weightMinKg === "number" ? Math.max(35, Math.min(160, body.weightMinKg)) : undefined;
  const weightMaxKg =
    typeof body.weightMaxKg === "number"
      ? Math.max(weightMinKg ?? ctx.preferences?.weightMinKg ?? 35, Math.min(160, body.weightMaxKg))
      : undefined;

  const db = getDb();
  await db
    .update(partnerPreferences)
    .set({
      ageMin,
      ageMax,
      heightMinCm,
      heightMaxCm,
      ...(weightMinKg !== undefined ? { weightMinKg } : {}),
      ...(weightMaxKg !== undefined ? { weightMaxKg } : {}),
      ...(body.excludeSameGotra !== undefined ? { excludeSameGotra: body.excludeSameGotra } : {}),
      ...(body.excludeMaternalGotra !== undefined ? { excludeMaternalGotra: body.excludeMaternalGotra } : {}),
      ...(body.preferNonSmoker !== undefined ? { preferNonSmoker: body.preferNonSmoker } : {}),
      ...(body.preferNonDrinker !== undefined ? { preferNonDrinker: body.preferNonDrinker } : {}),
      ...(body.preferManglikMatch !== undefined ? { preferManglikMatch: body.preferManglikMatch } : {}),
      ...(body.preferKundliGunaMin !== undefined ? { preferKundliGunaMin: body.preferKundliGunaMin } : {}),
      ...(body.acceptedReligions !== undefined ? { acceptedReligions: body.acceptedReligions } : {}),
      ...(body.acceptedCommunities !== undefined ? { acceptedCommunities: body.acceptedCommunities } : {}),
      ...(body.acceptedDiets !== undefined ? { acceptedDiets: body.acceptedDiets } : {}),
      ...(body.acceptedCities !== undefined ? { acceptedCities: body.acceptedCities } : {}),
      ...(body.strictDealbreakers !== undefined ? { strictDealbreakers: body.strictDealbreakers } : {}),
      updatedAt: new Date(),
    })
    .where(eq(partnerPreferences.userId, ctx.effectiveUserId));

  await writeAuditLog(ctx.user.id, "PARTNER_PREFERENCES_UPDATED", "partner_preferences", ctx.effectiveUserId);
  return NextResponse.json({ ok: true, message: "Partner preferences & Must-Have switches updated." });
}

export const PATCH = safeRoute(handlePATCH);
